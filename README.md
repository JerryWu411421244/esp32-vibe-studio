# ESP32 Vibe Studio

以 **Vibe-Coding** 方式開發 ESP32 Arduino C++ 程式，並透過瀏覽器 **WebSerial (`esptool-js`)** 直接將韌體燒錄到 ESP32 的網頁應用。

## 功能特色

- **AI Vibe-Coding 對話開發**：用自然語言描述需求，自動生成完整 `.ino` 程式、硬體接線建議與所需函式庫，並支援「編譯失敗一鍵自動修錯」。
- **多模型支援**：可透過 `.env` 或網頁右上角「設定」切換 Google Gemini、OpenAI 或本機 Ollama（OpenAI-compatible）。
- **雲端/本機編譯 (`arduino-cli`)**：支援常見 ESP32 板卡（ESP32 Dev Module、ESP32-S3、ESP32-C3 等），並自動偵測安裝缺失的 Arduino 函式庫。
- **瀏覽器直接燒錄 (WebSerial)**：使用 Chrome / Edge 的 WebSerial API 搭配 `esptool-js`，不需額外開 Arduino IDE 即可將 `merged.bin` 直接燒錄進 ESP32。
- **內建序列埠監控 (Serial Monitor)**：燒錄完成後可直接在網站底部查看 `Serial.println()` 輸出並傳送指令。

## 安裝與啟動步驟

### 1. 安裝 Node.js 套件

```bash
npm install
npm run install:all
```

### 2. 安裝 `arduino-cli` 與 ESP32 核心（後端編譯用）

請先安裝 [arduino-cli](https://arduino.github.io/arduino-cli/latest/installation/) 並確保已加入系統 `PATH`（或在 `.env` 設定 `ARDUINO_CLI_PATH`），接著執行：

```bash
arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install esp32:esp32
```

### 3. 設定環境變數

複製 `.env.example` 為 `.env` 並填入你的 AI API Key（也可以在啟動網站後於右上角「設定」填入）：

```bash
copy .env.example .env
```

### 4. 啟動開發伺服器（本機開發）

```bash
npm run dev
```

啟動後請使用 **Chrome** 或 **Microsoft Edge** 開啟 `http://localhost:5173`（WebSerial 需要 Chromium 核心瀏覽器）。

## 公開分享給任何知道連結的人使用（不限本機）

本網站的燒錄功能採用 **WebSerial API**，會在「訪客自己的瀏覽器」直接連接插在訪客電腦上的 ESP32，因此只要將網站公開，**任何知道連結的人都可以直接用自己的電腦寫程式並燒錄到自己的 ESP32**。

> **重要**：瀏覽器規定 WebSerial 只能在 **HTTPS**（或 `localhost`）環境下運作，因此公開分享時務必透過 HTTPS 網址存取。

### 方式 A：從自己電腦快速產生公開 HTTPS 連結（免租雲端主機）

1. 先建置前端並啟動單一伺服器（Express 會同時提供前端網頁與後端編譯 API）：
   ```powershell
   npm.cmd run build
   npm.cmd start
   ```
2. 使用 [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) 產生免費 HTTPS 公開連結：
   ```powershell
   cloudflared tunnel --url http://localhost:3001
   ```
3. 將終端機顯示的 `https://xxxx.trycloudflare.com` 連結傳給任何人即可使用！

### 方式 B：使用 Docker 永久部署到雲端（Railway / Render / Fly.io / Cloud Run）

專案根目錄已附帶 [Dockerfile](./Dockerfile)（已預裝 Node.js、`arduino-cli`、`esp32:esp32` 核心與常用感測器函式庫）：

1. 將此專案推送至 GitHub，或直接使用 Docker 部署到支援 Dockerfile 的平台（如 **Railway**、**Render**、**Fly.io**、**Google Cloud Run**）。
2. 在平台環境變數設定 `GEMINI_API_KEY`（或其他供應商 Key）；若不設定，訪客也可以在網站右上角「設定」填入自己的 API Key。
3. 平台會自動提供 `https://...` 公開網址，任何知道連結的人皆可直接打開並燒錄 ESP32。

