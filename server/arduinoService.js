import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);

export const SUPPORTED_BOARDS = [
  {
    id: 'esp32',
    name: 'ESP32 Dev Module (經典款)',
    fqbn: 'esp32:esp32:esp32',
    chip: 'ESP32',
    defaultBaud: 115200,
    description: '最常見的 ESP32-WROOM-32 / DevKit V1 開發板',
  },
  {
    id: 'esp32s3',
    name: 'ESP32-S3 Dev Module',
    fqbn: 'esp32:esp32:esp32s3',
    chip: 'ESP32-S3',
    defaultBaud: 115200,
    description: '支援 AI 加速、原生 USB OTG 與更多 GPIO',
  },
  {
    id: 'esp32c3',
    name: 'ESP32-C3 Dev Module',
    fqbn: 'esp32:esp32:esp32c3',
    chip: 'ESP32-C3',
    defaultBaud: 115200,
    description: 'RISC-V 架構、低功耗 Wi-Fi + BLE 5.0',
  },
  {
    id: 'esp32s2',
    name: 'ESP32-S2 Dev Module',
    fqbn: 'esp32:esp32:esp32s2',
    chip: 'ESP32-S2',
    defaultBaud: 115200,
    description: '單核心 Wi-Fi 與原生 USB 支援',
  },
  {
    id: 'esp32c6',
    name: 'ESP32-C6 Dev Module',
    fqbn: 'esp32:esp32:esp32c6',
    chip: 'ESP32-C6',
    defaultBaud: 115200,
    description: '支援 Wi-Fi 6、BLE 5.3 與 Zigbee / Thread',
  },
];

// Common Arduino header -> Library Manager name mapping for auto-install
const HEADER_TO_LIBRARY = {
  'DHT.h': 'DHT sensor library',
  'Adafruit_Sensor.h': 'Adafruit Unified Sensor',
  'Adafruit_SSD1306.h': 'Adafruit SSD1306',
  'Adafruit_GFX.h': 'Adafruit GFX Library',
  'Adafruit_NeoPixel.h': 'Adafruit NeoPixel',
  'ArduinoJson.h': 'ArduinoJson',
  'PubSubClient.h': 'PubSubClient',
  'ESP32Servo.h': 'ESP32Servo',
  'FastLED.h': 'FastLED',
  'LiquidCrystal_I2C.h': 'LiquidCrystal I2C',
  'OneWire.h': 'OneWire',
  'DallasTemperature.h': 'DallasTemperature',
  'MPU6050.h': 'MPU6050',
  'U8g2lib.h': 'U8g2',
  'NTPClient.h': 'NTPClient',
  'AsyncTCP.h': 'AsyncTCP',
  'ESPAsyncWebServer.h': 'ESPAsyncWebServer',
};

function getCliBin() {
  return process.env.ARDUINO_CLI_PATH?.trim() || 'arduino-cli';
}

async function runCli(args, timeoutMs = 120000) {
  const bin = getCliBin();
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, {
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, stdout, stderr };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Unknown arduino-cli error',
      code: err.code,
    };
  }
}

export async function checkArduinoEnvironment() {
  const versionRes = await runCli(['version', '--format', 'json'], 10000);
  if (!versionRes.ok) {
    return {
      cliInstalled: false,
      esp32CoreInstalled: false,
      version: null,
      error: versionRes.stderr,
    };
  }

  let version = null;
  try {
    const parsed = JSON.parse(versionRes.stdout);
    version = parsed.VersionString || parsed.version || 'installed';
  } catch {
    version = versionRes.stdout.trim();
  }

  const coreRes = await runCli(['core', 'list', '--format', 'json'], 15000);
  let esp32CoreInstalled = false;
  if (coreRes.ok) {
    try {
      const cores = JSON.parse(coreRes.stdout);
      const list = Array.isArray(cores) ? cores : cores.platforms || [];
      esp32CoreInstalled = list.some((c) => c.id === 'esp32:esp32');
    } catch {
      esp32CoreInstalled = coreRes.stdout.includes('esp32:esp32');
    }
  }

  return {
    cliInstalled: true,
    esp32CoreInstalled,
    version,
  };
}

export async function installLibrary(libName) {
  const cleanName = String(libName || '').trim();
  if (!cleanName) {
    return { ok: false, error: 'Library name is required' };
  }
  return runCli(['lib', 'install', cleanName], 60000);
}

function detectMissingHeaders(errorText) {
  const missing = new Set();
  const regex = /fatal error:\s*([^\s:]+\.h):\s*No such file or directory/gi;
  let match;
  while ((match = regex.exec(errorText)) !== null) {
    const header = path.basename(match[1]);
    if (HEADER_TO_LIBRARY[header]) {
      missing.add(HEADER_TO_LIBRARY[header]);
    }
  }
  return Array.from(missing);
}

export async function compileSketch({ code, fqbn = 'esp32:esp32:esp32', libraries = [] }) {
  return enqueueCompile(() => _compileSketch({ code, fqbn, libraries }));
}

// Limit concurrent arduino-cli builds so multiple public users don't OOM the server
const MAX_CONCURRENT_COMPILES = Number(process.env.MAX_CONCURRENT_COMPILES) || 2;
let activeCompiles = 0;
const compileQueue = [];

function enqueueCompile(taskFn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeCompiles += 1;
      try {
        resolve(await taskFn());
      } catch (err) {
        reject(err);
      } finally {
        activeCompiles -= 1;
        const next = compileQueue.shift();
        if (next) next();
      }
    };

    if (activeCompiles < MAX_CONCURRENT_COMPILES) {
      run();
    } else {
      compileQueue.push(run);
    }
  });
}

async function _compileSketch({ code, fqbn = 'esp32:esp32:esp32', libraries = [] }) {
  if (!code || typeof code !== 'string') {
    return { success: false, error: '程式碼內容不可為空。' };
  }

  const env = await checkArduinoEnvironment();
  if (!env.cliInstalled) {
    return {
      success: false,
      error:
        '找不到 arduino-cli。請先安裝 arduino-cli 並將其加入系統 PATH（或在 .env 設定 ARDUINO_CLI_PATH）。',
    };
  }
  if (!env.esp32CoreInstalled) {
    return {
      success: false,
      error:
        '尚未安裝 ESP32 開發板核心。請在終端機執行：\narduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json\narduino-cli core update-index\narduino-cli core install esp32:esp32',
    };
  }

  // Install any AI-requested libraries first
  const installedLogs = [];
  if (Array.isArray(libraries)) {
    for (const lib of libraries) {
      if (lib && typeof lib === 'string') {
        const res = await installLibrary(lib);
        installedLogs.push(`lib install "${lib}": ${res.ok ? 'OK' : res.stderr}`);
      }
    }
  }

  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'esp32-vibe-'));
  const sketchDir = path.join(tmpRoot, 'sketch');
  const buildDir = path.join(tmpRoot, 'build');

  try {
    await fs.mkdir(sketchDir, { recursive: true });
    await fs.mkdir(buildDir, { recursive: true });
    await fs.writeFile(path.join(sketchDir, 'sketch.ino'), code, 'utf8');

    const compileArgs = [
      'compile',
      '--fqbn',
      fqbn,
      '--output-dir',
      buildDir,
      sketchDir,
    ];

    let result = await runCli(compileArgs, 180000);

    // Auto-install missing libraries if detected and retry once
    if (!result.ok) {
      const missingLibs = detectMissingHeaders(`${result.stdout}\n${result.stderr}`);
      if (missingLibs.length > 0) {
        for (const lib of missingLibs) {
          const libRes = await installLibrary(lib);
          installedLogs.push(`auto-install "${lib}": ${libRes.ok ? 'OK' : libRes.stderr}`);
        }
        result = await runCli(compileArgs, 180000);
      }
    }

    if (!result.ok) {
      return {
        success: false,
        error: (result.stderr || result.stdout || '編譯失敗').trim(),
        stdout: result.stdout,
        installedLogs,
      };
    }

    const mergedPath = path.join(buildDir, 'sketch.ino.merged.bin');
    let mergedBinBase64 = null;
    let sizeBytes = 0;

    try {
      const buf = await fs.readFile(mergedPath);
      mergedBinBase64 = buf.toString('base64');
      sizeBytes = buf.length;
    } catch {
      return {
        success: false,
        error:
          '編譯成功但找不到 sketch.ino.merged.bin，請確認 ESP32 Arduino Core 版本是否支援 merged binary 輸出。',
        stdout: result.stdout,
      };
    }

    return {
      success: true,
      mergedBinBase64,
      sizeBytes,
      flashOffset: 0x0,
      stdout: result.stdout,
      installedLogs,
    };
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
  }
}
