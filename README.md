# ESP32 Vibe Studio (MicroPython 純前端版)

以 **Vibe-Coding** 方式撰寫 ESP32 MicroPython 程式，並透過瀏覽器 **WebSerial** 直接上傳 `main.py` 或即時執行於 ESP32 的純前端網站——**免後端伺服器、免編譯器，可直接免費部署在 GitHub Pages！**

## 功能特色

- **AI Vibe-Coding 對話開發**：用自然語言描述需求，自動生成完整 `main.py`（僅使用 MicroPython 內建標準模組）與硬體接線建議，支援錯誤自動修復。
- **多模型自由切換**：在網頁右上角「設定」可選擇 Google Gemini、OpenAI 或本機 Ollama，並填入自己的 API Key（僅存於瀏覽器 `localStorage`）。
- **免編譯一鍵上傳 / 即時執行**：
  - **即時執行**：不覆蓋 `main.py`，直接在 ESP32 RAM 執行測試。
  - **上傳到 ESP32 (`main.py`)**：透過 MicroPython Raw REPL 將程式寫入 ESP32 內部 Flash 並自動重啟。
- **內建序列埠監控與 REPL**：即時查看 `print()` 輸出、發送 `Ctrl+C` 中斷、`Ctrl+D` 軟重啟或直接輸入 Python 指令互動。
- **內建韌體燒錄工具**：若 ESP32 尚未安裝 MicroPython 韌體，可在右上角「設定」選擇官方 `.bin` 檔直接透過瀏覽器燒錄。

## 部署到 GitHub Pages（完全免費公開連結）

1. 將專案上傳至 GitHub（包含 `.github/workflows/deploy.yml`）。
2. 在 GitHub Repository 頁面進入 **Settings → Pages**。
3. **Build and deployment → Source** 選擇 **GitHub Actions**。
4. 每次推送到 `main` 分支後，GitHub Actions 會自動建置並發佈到：
   `https://<你的帳號>.github.io/<Repository名稱>/`

> 公開後，任何知道連結的人只要使用電腦版 **Chrome** 或 **Microsoft Edge** 打開網址，即可連接自己的 ESP32 使用！
