export const DEFAULT_BOARDS = [
  {
    id: 'esp32',
    name: 'ESP32 Dev Module (經典款)',
    fqbn: 'esp32:esp32:esp32',
    chip: 'ESP32',
    defaultBaud: 115200,
  },
  {
    id: 'esp32s3',
    name: 'ESP32-S3 Dev Module',
    fqbn: 'esp32:esp32:esp32s3',
    chip: 'ESP32-S3',
    defaultBaud: 115200,
  },
  {
    id: 'esp32c3',
    name: 'ESP32-C3 Dev Module',
    fqbn: 'esp32:esp32:esp32c3',
    chip: 'ESP32-C3',
    defaultBaud: 115200,
  },
  {
    id: 'esp32s2',
    name: 'ESP32-S2 Dev Module',
    fqbn: 'esp32:esp32:esp32s2',
    chip: 'ESP32-S2',
    defaultBaud: 115200,
  },
  {
    id: 'esp32c6',
    name: 'ESP32-C6 Dev Module',
    fqbn: 'esp32:esp32:esp32c6',
    chip: 'ESP32-C6',
    defaultBaud: 115200,
  },
];

export const STARTER_CODE = `// ESP32 Vibe Studio 預設範例：板載 LED 閃爍 + Serial 輸出
// 你可以直接在左側告訴 AI 你想做什麼功能！

#define LED_PIN 2

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("ESP32 Vibe Studio 啟動完成！");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON");
  delay(1000);

  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(1000);
}
`;

export const QUICK_PROMPTS = [
  '讓板載 LED（GPIO 2）每 0.5 秒呼吸燈漸變閃爍',
  '連接 Wi-Fi 並啟動一個網頁伺服器，可以在手機上開關 GPIO 2 的 LED',
  '讀取 GPIO 4 的 DHT11 溫濕度感測器，每秒輸出到 Serial Monitor',
  '使用超音波感測器 HC-SR04（Trig=5, Echo=18）測距，小於 15cm 時讓蜂鳴器（GPIO 19）鳴叫',
];
