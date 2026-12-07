import { ESPLoader, Transport } from 'esptool-js';

export function isWebSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Manages a persistent WebSerial connection to an ESP32 running MicroPython.
 * Supports Raw REPL file upload (main.py), immediate RAM execution, Ctrl-C, Ctrl-D, and Serial Monitor.
 */
export class MicroPythonSerialClient {
  constructor() {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.keepReading = false;
    this.buffer = '';
    this.onDataCallback = null;
    this.onDisconnectCallback = null;
  }

  isConnected() {
    return Boolean(this.port && this.writer);
  }

  async connect({ baudRate = 115200, onData, onDisconnect } = {}) {
    if (!isWebSerialSupported()) {
      throw new Error('目前瀏覽器不支援 WebSerial API，請使用電腦版 Chrome 或 Microsoft Edge。');
    }

    if (this.isConnected()) {
      return;
    }

    this.onDataCallback = onData;
    this.onDisconnectCallback = onDisconnect;

    const selectedPort = await navigator.serial.requestPort();

    if (!selectedPort.readable && !selectedPort.writable) {
      try {
        await selectedPort.open({ baudRate });
      } catch (err) {
        if (String(err?.message || '').toLowerCase().includes('already open')) {
          throw new Error(
            '此序列埠已被其他分頁或程式（例如 Arduino IDE / Thonny）佔用。請關閉其他佔用中的分頁或重新整理本網頁（或重插 USB 線）後再試。'
          );
        }
        throw err;
      }
    }

    this.port = selectedPort;
    try {
      // Ensure EN/IO0 are not held in reset/bootloader mode by DTR/RTS
      await this.port.setSignals({ dataTerminalReady: false, requestToSend: false });
    } catch {
      // ignore if adapter doesn't support setSignals
    }
    this.keepReading = true;
    this.buffer = '';
    this.textDecoder = new TextDecoder('utf-8', { fatal: false });
    this.textEncoder = new TextEncoder();

    if (this.port.writable && !this.port.writable.locked) {
      this.writer = this.port.writable.getWriter();
    }

    // Background read loop using raw Uint8Array reader (resilient to ESP32 reset glitches)
    (async () => {
      const portRef = this.port;
      try {
        while (this.keepReading && portRef?.readable) {
          if (portRef.readable.locked) {
            await sleep(50);
            continue;
          }
          const reader = portRef.readable.getReader();
          this.reader = reader;
          try {
            while (this.keepReading) {
              const { value, done } = await reader.read();
              if (done) break;
              if (value && value.length > 0) {
                const text = this.textDecoder.decode(value, { stream: true });
                if (text) {
                  this.buffer += text;
                  if (this.buffer.length > 20000) {
                    this.buffer = this.buffer.slice(-10000);
                  }
                  this.onDataCallback?.(text);
                }
              }
            }
          } catch (readErr) {
            // Recover from transient UART framing/break/overrun errors during ESP32 reset
            const msg = String(readErr?.name || readErr?.message || '');
            if (
              this.keepReading &&
              portRef.readable &&
              (msg.includes('Break') || msg.includes('Framing') || msg.includes('Overrun') || msg.includes('Parity'))
            ) {
              await sleep(100);
              continue;
            }
            throw readErr;
          } finally {
            try {
              reader.releaseLock();
            } catch {
              // ignore
            }
            if (this.reader === reader) {
              this.reader = null;
            }
          }
          if (!portRef.readable) break;
        }
      } catch {
        // Device unplugged or fatal stream error
      } finally {
        await this.disconnect();
        this.onDisconnectCallback?.();
      }
    })();
  }

  cleanupRefs() {
    this.keepReading = false;
    this.port = null;
    this.reader = null;
    this.writer = null;
  }

  async disconnect() {
    this.keepReading = false;
    const portRef = this.port;
    const readerRef = this.reader;
    const writerRef = this.writer;
    this.cleanupRefs();

    try {
      await readerRef?.cancel();
    } catch {
      // ignore
    }
    try {
      readerRef?.releaseLock();
    } catch {
      // ignore
    }
    try {
      writerRef?.releaseLock();
    } catch {
      // ignore
    }
    try {
      if (portRef && (portRef.readable || portRef.writable)) {
        await portRef.close();
      }
    } catch {
      // ignore
    }
  }

  async writeRaw(text) {
    if (!this.writer) {
      if (this.port?.writable && !this.port.writable.locked) {
        this.writer = this.port.writable.getWriter();
      } else {
        throw new Error('尚未連線至 ESP32。');
      }
    }
    const bytes = this.textEncoder ? this.textEncoder.encode(text) : new TextEncoder().encode(text);
    await this.writer.write(bytes);
  }

  async waitForText(target, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (this.buffer.includes(target)) {
        return true;
      }
      await sleep(30);
    }
    return false;
  }

  async enterRawRepl() {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      // Send Ctrl-C twice to interrupt any running while True loop
      await this.writeRaw('\r\x03\x03');
      await sleep(attempt === 0 ? 300 : 500);
      this.buffer = '';
      // Send Ctrl-A to enter Raw REPL
      await this.writeRaw('\x01');
      const ok = await this.waitForText('raw REPL; CTRL-B to exit', 1500);
      if (ok) {
        await sleep(50);
        return;
      }
    }
    throw new Error(
      '無法進入 MicroPython Raw REPL。請點開「序列埠監控 / REPL」確認是否有 >>> 提示字元，或按一下 ESP32 上的 EN/RST 鍵後再試。'
    );
  }

  async execRaw(pythonCode) {
    this.buffer = '';
    // Send code in chunks so we don't overflow USB-UART buffer
    const chunkSize = 256;
    for (let i = 0; i < pythonCode.length; i += chunkSize) {
      await this.writeRaw(pythonCode.slice(i, i + chunkSize));
      await sleep(15);
    }
    // Ctrl-D to execute in Raw REPL
    await this.writeRaw('\x04');

    const ok = await this.waitForText('OK', 4000);
    if (!ok) {
      throw new Error('ESP32 未回應執行確認 (OK)。');
    }

    // Wait for completion marker \x04>
    await this.waitForText('\x04>', 5000);

    // Check if MicroPython returned a Traceback error between \x04 and \x04>
    const parts = this.buffer.split('\x04');
    if (parts.length >= 2 && parts[1].trim().length > 0) {
      const errText = parts[1].replace(/>/g, '').trim();
      if (errText) {
        throw new Error(errText);
      }
    }
  }

  async exitRawRepl() {
    await this.writeRaw('\x02');
    await sleep(80);
  }

  /**
   * Upload code as main.py on ESP32 flash and soft-reset so it runs automatically.
   */
  async uploadAndRunMainPy(code, { onLog, onProgress } = {}) {
    onLog?.('正在中斷目前程式並進入 MicroPython Raw REPL...');
    onProgress?.(20);
    await this.enterRawRepl();

    onLog?.('正在寫入 main.py 至 ESP32 內部儲存空間...');
    onProgress?.(45);

    const b64 = utf8ToBase64(code);
    const chunkLen = 512;
    const chunks = [];
    for (let i = 0; i < b64.length; i += chunkLen) {
      chunks.push(b64.slice(i, i + chunkLen));
    }

    let script = "import ubinascii\nf = open('main.py', 'wb')\n";
    for (const c of chunks) {
      script += `f.write(ubinascii.a2b_base64('${c}'))\n`;
    }
    script += 'f.close()\n';

    await this.execRaw(script);
    onProgress?.(85);

    onLog?.('寫入成功！正在重新啟動 ESP32 執行 main.py...');
    await this.exitRawRepl();
    // Soft reset (Ctrl-D in normal REPL) runs boot.py -> main.py
    await this.writeRaw('\x04');
    onProgress?.(100);
  }

  /**
   * Run code immediately in RAM without overwriting main.py.
   */
  async runInRam(code, { onLog } = {}) {
    onLog?.('正在進入 MicroPython Raw REPL...');
    await this.enterRawRepl();

    onLog?.('正在傳送程式至 RAM 執行（輸出將顯示於序列埠監控）...');
    this.buffer = '';
    const chunkSize = 256;
    for (let i = 0; i < code.length; i += chunkSize) {
      await this.writeRaw(code.slice(i, i + chunkSize));
      await sleep(15);
    }
    await this.writeRaw('\x04');
  }

  async sendInterrupt() {
    await this.writeRaw('\r\x03\x03');
  }

  async sendSoftReset() {
    await this.writeRaw('\x04');
  }

  async sendLine(text) {
    await this.writeRaw(`${text}\r\n`);
  }

  /**
   * Probe connected ESP32 hardware: chip machine string & I2C devices on SDA=21, SCL=22.
   */
  async probeHardware() {
    await this.enterRawRepl();
    const probeCode = `
import os, json
from machine import Pin, SoftI2C
info = {"machine": os.uname().machine, "i2c": []}
try:
    i2c = SoftI2C(scl=Pin(22), sda=Pin(21), freq=100000)
    info["i2c"] = [hex(a) for a in i2c.scan()]
except Exception as e:
    info["i2c_err"] = str(e)
print("PROBE_JSON:" + json.dumps(info))
`;
    this.buffer = '';
    await this.writeRaw(probeCode + '\x04');
    await this.waitForText('\x04>', 3500);
    const match = this.buffer.match(/PROBE_JSON:(\{[^\r\n]+\})/);
    await this.exitRawRepl();
    if (match) {
      return JSON.parse(match[1]);
    }
    return null;
  }
}

/**
 * Flash a MicroPython .bin firmware file onto a blank ESP32 using esptool-js.
 */
export async function flashMicroPythonFirmware({
  arrayBuffer,
  flashOffset = 0x1000,
  baudrate = 115200,
  onLog,
  onProgress,
}) {
  if (!isWebSerialSupported()) {
    throw new Error('目前瀏覽器不支援 WebSerial API，請使用 Chrome 或 Edge。');
  }

  const port = await navigator.serial.requestPort();
  const transport = new Transport(port, true);

  const terminal = {
    clean() {},
    writeLine(data) {
      if (data) onLog?.(data);
    },
    write(data) {
      if (data && data.trim()) onLog?.(data.trim());
    },
  };

  const esploader = new ESPLoader({
    transport,
    baudrate,
    romBaudrate: 115200,
    terminal,
  });

  try {
    onLog?.('正在連線至 ESP32 Bootloader...');
    const chip = await esploader.main();
    onLog?.(`成功偵測晶片：${chip}`);

    const bytes = new Uint8Array(arrayBuffer);
    let binaryData = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binaryData += String.fromCharCode(bytes[i]);
    }

    onLog?.(`開始寫入 MicroPython 韌體（位址 0x${flashOffset.toString(16)}，大小 ${(bytes.length / 1024).toFixed(1)} KB）...`);
    await esploader.writeFlash({
      fileArray: [{ data: binaryData, address: flashOffset }],
      flashSize: 'keep',
      flashMode: 'keep',
      flashFreq: 'keep',
      eraseAll: false,
      compress: true,
      reportProgress: (_fileIndex, written, total) => {
        if (total > 0) {
          onProgress?.(Math.min(100, Math.round((written / total) * 100)));
        }
      },
    });

    onProgress?.(100);
    onLog?.('韌體燒錄完成！正在重新啟動 ESP32...');
    if (typeof esploader.hardReset === 'function') {
      await esploader.hardReset();
    }
  } finally {
    try {
      await transport.disconnect();
    } catch {
      // ignore
    }
    try {
      if (port.readable || port.writable) await port.close();
    } catch {
      // ignore
    }
  }
}
