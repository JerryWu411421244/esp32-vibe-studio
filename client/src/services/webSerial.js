import { ESPLoader, Transport } from 'esptool-js';

export function isWebSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Flash a merged ESP32 binary (base64) via WebSerial + esptool-js.
 */
export async function flashEsp32Binary({
  mergedBinBase64,
  flashOffset = 0x0,
  baudrate = 115200,
  onLog,
  onProgress,
}) {
  if (!isWebSerialSupported()) {
    throw new Error('目前瀏覽器不支援 WebSerial API，請使用最新版 Chrome 或 Microsoft Edge。');
  }

  onLog?.('請在瀏覽器彈出視窗中選擇連接 ESP32 的序列埠 (COM Port)...');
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
    onLog?.(`正在連線至 ESP32（速率 ${baudrate} baud）...`);
    const chip = await esploader.main();
    onLog?.(`成功偵測晶片：${chip}`);

    // esptool-js expects a binary string where each char is a byte (atob returns this directly)
    const binaryData = atob(mergedBinBase64);

    onLog?.(`開始寫入韌體（大小：${(binaryData.length / 1024).toFixed(1)} KB）...`);
    await esploader.writeFlash({
      fileArray: [{ data: binaryData, address: flashOffset }],
      flashSize: 'keep',
      flashMode: 'keep',
      flashFreq: 'keep',
      eraseAll: false,
      compress: true,
      reportProgress: (_fileIndex, written, total) => {
        if (total > 0) {
          const pct = Math.min(100, Math.round((written / total) * 100));
          onProgress?.(pct);
        }
      },
    });

    onProgress?.(100);
    onLog?.('燒錄完成！正在重新啟動 ESP32...');

    if (typeof esploader.hardReset === 'function') {
      await esploader.hardReset();
    } else {
      await transport.setDTR(false);
      await transport.setRTS(true);
      await new Promise((r) => setTimeout(r, 100));
      await transport.setRTS(false);
    }
  } finally {
    try {
      await transport.disconnect();
    } catch {
      // ignore disconnect errors
    }
    try {
      if (port.readable || port.writable) {
        await port.close();
      }
    } catch {
      // ignore port close errors
    }
  }
}

/**
 * Simple WebSerial Monitor controller for reading & writing text to ESP32.
 */
export class SerialMonitorClient {
  constructor() {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.keepReading = false;
  }

  async connect({ baudRate = 115200, onData, onDisconnect }) {
    if (!isWebSerialSupported()) {
      throw new Error('目前瀏覽器不支援 WebSerial API，請使用 Chrome 或 Edge。');
    }

    this.port = await navigator.serial.requestPort();
    await this.port.open({ baudRate });
    this.keepReading = true;

    const decoder = new TextDecoderStream();
    this.readableStreamClosed = this.port.readable.pipeTo(decoder.writable);
    this.reader = decoder.readable.getReader();

    const encoder = new TextEncoderStream();
    this.writableStreamClosed = encoder.readable.pipeTo(this.port.writable);
    this.writer = encoder.writable.getWriter();

    (async () => {
      try {
        while (this.keepReading) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (value) onData?.(value);
        }
      } catch {
        // stream closed or device unplugged
      } finally {
        onDisconnect?.();
      }
    })();
  }

  async send(text) {
    if (!this.writer) return;
    await this.writer.write(`${text}\n`);
  }

  async disconnect() {
    this.keepReading = false;
    try {
      await this.reader?.cancel();
      await this.readableStreamClosed?.catch(() => {});
    } catch {
      // ignore
    }
    try {
      await this.writer?.close();
      await this.writableStreamClosed?.catch(() => {});
    } catch {
      // ignore
    }
    try {
      await this.port?.close();
    } catch {
      // ignore
    }
    this.port = null;
    this.reader = null;
    this.writer = null;
  }
}
