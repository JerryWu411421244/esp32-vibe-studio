export const CIRCUS_PI_DEFAULT_PINS = [
  { id: 'red_led', name: '紅燈 LED', gpio: '18', mode: '輸出 (OUT)', note: '部分批次為 IO4 或 IO18，可依板子背面/正面標示微調' },
  { id: 'yellow_led', name: '黃燈 LED', gpio: '19', mode: '輸出 (OUT)', note: '部分批次為 IO5 或 IO19' },
  { id: 'green_led', name: '綠燈 LED', gpio: '23', mode: '輸出 (OUT)', note: '部分批次為 IO23' },
  { id: 'pot', name: '藍色可變電阻', gpio: '2', mode: '類比輸入 (ADC)', note: '接在 GPIO 2，請勿把 GPIO 2 當 LED 輸出' },
  { id: 'dht11', name: 'DHT11 溫濕度', gpio: '15', mode: '數位感測 (DHT11)', note: 'MicroPython 內建 dht.DHT11(Pin(15))' },
  { id: 'oled_sda', name: 'OLED 螢幕 SDA', gpio: '21', mode: 'I2C SDA', note: '通常 I2C 位址為 0x3C' },
  { id: 'oled_scl', name: 'OLED 螢幕 SCL', gpio: '22', mode: 'I2C SCL', note: '搭配 SDA=21 使用 SoftI2C' },
  { id: 'btn_a', name: '按鈕 A', gpio: '34', mode: '輸入 (IN)', note: 'GPIO 34~39 為純輸入腳位，無內建上拉' },
  { id: 'btn_b', name: '按鈕 B', gpio: '35', mode: '輸入 (IN)', note: 'GPIO 34~39 為純輸入腳位，無內建上拉' },
  { id: 'buzzer', name: '蜂鳴器', gpio: '25', mode: 'PWM 輸出', note: '可透過 machine.PWM 控制音調' },
];

export const DEFAULT_BOARDS = [
  {
    id: 'circuspi-esp32s',
    name: 'Circus Pi ESP32 實驗板 (ESP-32S)',
    chip: 'ESP32',
    flashOffset: 0x1000,
    builtinFirmwarePath: './firmware/esp32-micropython.bin',
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC/',
    defaultPins: CIRCUS_PI_DEFAULT_PINS,
  },
  {
    id: 'esp32',
    name: '一般 ESP32 開發板 (WROOM-32)',
    chip: 'ESP32',
    flashOffset: 0x1000,
    builtinFirmwarePath: './firmware/esp32-micropython.bin',
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC/',
    defaultPins: [
      { id: 'led', name: '板載 LED', gpio: '2', mode: '輸出 (OUT)', note: '常見 DevKit 板載藍色 LED' },
    ],
  },
  {
    id: 'esp32s3',
    name: 'ESP32-S3',
    chip: 'ESP32-S3',
    flashOffset: 0x0,
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC_S3/',
    defaultPins: [],
  },
  {
    id: 'esp32c3',
    name: 'ESP32-C3',
    chip: 'ESP32-C3',
    flashOffset: 0x0,
    firmwareUrl: 'https://micropython.org/download/ESP32_GENERIC_C3/',
    defaultPins: [],
  },
];

export const STARTER_CODE = `# Circus Pi ESP32 實驗板 (MicroPython) 預設範例
# 你可以直接在左側告訴 AI 你想做什麼功能！

from machine import Pin
import time

# 若你的板子紅燈標示不同，可在上方「板載腳位表」或直接告訴 AI 修改
red_led = Pin(18, Pin.OUT)
print("Circus Pi ESP32 MicroPython 啟動完成！")

while True:
    red_led.value(1)
    print("紅燈 ON")
    time.sleep(0.8)

    red_led.value(0)
    print("紅燈 OFF")
    time.sleep(0.8)
`;

export const QUICK_PROMPTS = [
  '讓板子上的紅燈、黃燈、綠燈依序像紅綠燈一樣輪流亮起',
  '讀取 DHT11 溫濕度，並同時顯示在板子的 OLED 螢幕上',
  '讀取藍色可變電阻的數值，控制蜂鳴器發出不同音調或控制 LED 亮度',
  '按下按鈕 A 時切換紅燈亮滅，並在序列埠印出目前狀態',
];
