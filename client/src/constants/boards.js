export const DEFAULT_BOARDS = [
  {
    id: 'esp32',
    name: 'ESP32 (經典款 WROOM-32)',
    chip: 'ESP32',
    flashOffset: 0x1000,
    builtinFirmwarePath: './firmware/esp32-micropython.bin',
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC/',
  },
  {
    id: 'circuspi-esp32s',
    name: 'Circus Pi ESP32 實驗板 (ESP-32S)',
    chip: 'ESP32',
    flashOffset: 0x1000,
    builtinFirmwarePath: './firmware/esp32-micropython.bin',
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC/',
    pinoutHint:
      '此板為 Circus Pi ESP32 創客實驗板（ESP-32S）：可變電阻接在 GPIO 2（避免將 GPIO 2 當成板載 LED 控制），OLED 螢幕為 I2C (SDA=GPIO 21, SCL=GPIO 22)；使用板載紅/黃/綠 LED 或按鈕時請確認或詢問使用者板子上的黃色 IO 標示。',
  },
  {
    id: 'esp32s3',
    name: 'ESP32-S3',
    chip: 'ESP32-S3',
    flashOffset: 0x0,
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC_S3/',
  },
  {
    id: 'esp32c3',
    name: 'ESP32-C3',
    chip: 'ESP32-C3',
    flashOffset: 0x0,
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC_C3/',
  },
  {
    id: 'esp32c6',
    name: 'ESP32-C6',
    chip: 'ESP32-C6',
    flashOffset: 0x0,
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC_C6/',
  },
];

export const STARTER_CODE = `# ESP32 Vibe Studio (MicroPython) 預設範例
# 板載 LED (GPIO 2) 閃爍 + Serial 輸出
# 你可以直接在左側告訴 AI 你想做什麼功能！

from machine import Pin
import time

led = Pin(2, Pin.OUT)
print("ESP32 MicroPython 啟動完成！")

while True:
    led.value(1)
    print("LED ON")
    time.sleep(1)

    led.value(0)
    print("LED OFF")
    time.sleep(1)
`;

export const QUICK_PROMPTS = [
  '讓板載 LED（GPIO 2）使用 PWM 做呼吸燈漸變閃爍',
  '連接 Wi-Fi 並建立一個簡易網頁伺服器，可以在手機上開關 GPIO 2 的 LED',
  '使用內建 dht 模組讀取 GPIO 4 的 DHT11 溫濕度，每秒印出一次',
  '使用超音波感測器 HC-SR04（Trig=5, Echo=18）測距，小於 15cm 時讓蜂鳴器（GPIO 19）鳴叫',
];
