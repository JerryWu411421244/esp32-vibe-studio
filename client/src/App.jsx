import { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import AiChatPanel from './components/AiChatPanel';
import CodeEditorPanel from './components/CodeEditorPanel';
import BottomPanel from './components/BottomPanel';
import SettingsModal from './components/SettingsModal';
import { DEFAULT_BOARDS, STARTER_CODE } from './constants/boards';
import { fetchHealth, fetchBoards, sendAiChat, compileSketch } from './services/api';
import { flashEsp32Binary, SerialMonitorClient, isWebSerialSupported } from './services/webSerial';

const STORAGE_AI_KEY = 'esp32_vibe_ai_config';

function nowTime() {
  return new Date().toLocaleTimeString('zh-TW', { hour12: false });
}

export default function App() {
  const [boards, setBoards] = useState(DEFAULT_BOARDS);
  const [selectedBoard, setSelectedBoard] = useState(DEFAULT_BOARDS[0]);
  const [health, setHealth] = useState(null);

  const [code, setCode] = useState(STARTER_CODE);
  const [libraries, setLibraries] = useState([]);
  const [messages, setMessages] = useState([]);
  const [autoApply, setAutoApply] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const [isCompiling, setIsCompiling] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [flashProgress, setFlashProgress] = useState(0);
  const [lastCompileError, setLastCompileError] = useState('');

  const [bottomTab, setBottomTab] = useState('build');
  const [logs, setLogs] = useState([]);

  // Serial Monitor state
  const serialRef = useRef(new SerialMonitorClient());
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialBaud, setSerialBaud] = useState(115200);
  const [serialLogs, setSerialLogs] = useState('');

  // Settings Modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [flashBaud, setFlashBaud] = useState(115200);
  const [aiConfig, setAiConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AI_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { provider: 'gemini', apiKey: '', model: '', baseUrl: 'http://localhost:11434/v1' };
  });

  const appendLog = useCallback((text, type = 'info') => {
    setLogs((prev) => [...prev, { time: nowTime(), text, type }]);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_AI_KEY, JSON.stringify(aiConfig));
  }, [aiConfig]);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        if (h?.envConfigured?.defaultProvider) {
          setAiConfig((prev) =>
            prev.apiKey ? prev : { ...prev, provider: h.envConfigured.defaultProvider }
          );
        }
      })
      .catch(() => {
        appendLog('無法連線至後端編譯伺服器（請確認已啟動 npm run dev）', 'warn');
      });

    fetchBoards()
      .then((res) => {
        if (Array.isArray(res.boards) && res.boards.length > 0) {
          setBoards(res.boards);
          setSelectedBoard(res.boards[0]);
        }
      })
      .catch(() => {});
  }, [appendLog]);

  const handleSendMessage = async (promptText, compileError = '') => {
    const userMsg = {
      role: 'user',
      content: compileError ? `請幫我修復以下編譯錯誤：\n${compileError}` : promptText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsGenerating(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await sendAiChat({
        prompt: promptText,
        history,
        currentCode: code,
        boardName: selectedBoard.name,
        fqbn: selectedBoard.fqbn,
        compileError,
        aiConfig,
      });

      const assistantMsg = {
        role: 'assistant',
        content: res.explanation || '已生成程式碼。',
        wiring: res.wiring || [],
        libraries: res.libraries || [],
        code: res.code || '',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (autoApply && res.code) {
        setCode(res.code);
        setLibraries(res.libraries || []);
        setLastCompileError('');
        appendLog('AI 已更新程式碼至編輯器。', 'success');
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `錯誤：${err.message}`, isError: true },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCompileOnly = async () => {
    setBottomTab('build');
    setIsCompiling(true);
    setLastCompileError('');
    appendLog(`開始編譯 (${selectedBoard.name} / ${selectedBoard.fqbn})...`);

    try {
      const res = await compileSketch({
        code,
        fqbn: selectedBoard.fqbn,
        libraries,
      });
      if (res.installedLogs?.length) {
        res.installedLogs.forEach((l) => appendLog(l));
      }
      appendLog(
        `編譯成功！韌體大小：${(res.sizeBytes / 1024).toFixed(1)} KB`,
        'success'
      );
      return res;
    } catch (err) {
      const msg = err.message || '編譯失敗';
      appendLog(msg, 'error');
      setLastCompileError(msg);
      return null;
    } finally {
      setIsCompiling(false);
    }
  };

  const handleCompileAndFlash = async () => {
    if (serialConnected) {
      appendLog('燒錄前自動斷開序列埠監控連線...', 'warn');
      await serialRef.current.disconnect();
      setSerialConnected(false);
    }

    const compiled = await handleCompileOnly();
    if (!compiled) return;

    setIsFlashing(true);
    setFlashProgress(0);
    setBottomTab('build');

    try {
      await flashEsp32Binary({
        mergedBinBase64: compiled.mergedBinBase64,
        flashOffset: compiled.flashOffset ?? 0x0,
        baudrate: flashBaud,
        onLog: (msg) => appendLog(msg),
        onProgress: (pct) => setFlashProgress(pct),
      });
      appendLog('ESP32 燒錄成功並已重新啟動！', 'success');
    } catch (err) {
      appendLog(`燒錄失敗：${err.message}`, 'error');
    } finally {
      setIsFlashing(false);
    }
  };

  const handleConnectSerial = async () => {
    try {
      await serialRef.current.connect({
        baudRate: serialBaud,
        onData: (chunk) => setSerialLogs((prev) => (prev + chunk).slice(-30000)),
        onDisconnect: () => setSerialConnected(false),
      });
      setSerialConnected(true);
    } catch (err) {
      appendLog(`序列埠連線失敗：${err.message}`, 'error');
      setBottomTab('build');
    }
  };

  const handleDisconnectSerial = async () => {
    await serialRef.current.disconnect();
    setSerialConnected(false);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <Header
        boards={boards}
        selectedBoard={selectedBoard}
        onSelectBoard={setSelectedBoard}
        health={health}
        isCompiling={isCompiling}
        isFlashing={isFlashing}
        onCompileOnly={handleCompileOnly}
        onCompileAndFlash={handleCompileAndFlash}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* HTTPS / WebSerial Context Warning for Public Links */}
      {(!window.isSecureContext || !isWebSerialSupported()) && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-200 flex items-center justify-center text-center shrink-0">
          {!window.isSecureContext
            ? '注意：目前透過非 HTTPS 連線存取，瀏覽器會停用 WebSerial 燒錄功能。公開分享時請使用 HTTPS 網址（如 Cloudflare Tunnel、Render、Railway 或 Cloud Run）。'
            : '注意：目前瀏覽器不支援 WebSerial API，請改用電腦版 Chrome 或 Microsoft Edge 以進行 ESP32 燒錄與序列埠監控。'}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {/* Left: AI Vibe-Coding Chat */}
        <div className="w-full md:w-[38%] lg:w-[35%] h-1/2 md:h-full min-h-0">
          <AiChatPanel
            messages={messages}
            isGenerating={isGenerating}
            autoApply={autoApply}
            onToggleAutoApply={setAutoApply}
            onSendMessage={(text) => handleSendMessage(text)}
            onApplyCode={(newCode, newLibs) => {
              setCode(newCode);
              if (newLibs) setLibraries(newLibs);
              setLastCompileError('');
              appendLog('已將選定的程式碼套用至編輯器。', 'success');
            }}
            onClearChat={() => setMessages([])}
            lastCompileError={lastCompileError}
            onFixCompileError={() =>
              handleSendMessage('請分析並修復這個編譯錯誤', lastCompileError)
            }
          />
        </div>

        {/* Right: Code Editor + Bottom Panel */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <CodeEditorPanel
              code={code}
              onChange={(val) => setCode(val)}
              onReset={() => {
                setCode(STARTER_CODE);
                setLibraries([]);
                setLastCompileError('');
              }}
            />
          </div>

          <BottomPanel
            activeTab={bottomTab}
            onChangeTab={setBottomTab}
            logs={logs}
            onClearLogs={() => setLogs([])}
            flashProgress={flashProgress}
            isFlashing={isFlashing}
            serialConnected={serialConnected}
            serialLogs={serialLogs}
            serialBaud={serialBaud}
            onChangeSerialBaud={setSerialBaud}
            onConnectSerial={handleConnectSerial}
            onDisconnectSerial={handleDisconnectSerial}
            onSendSerial={(text) => serialRef.current.send(text)}
            onClearSerialLogs={() => setSerialLogs('')}
          />
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        aiConfig={aiConfig}
        onChangeAiConfig={setAiConfig}
        flashBaud={flashBaud}
        onChangeFlashBaud={setFlashBaud}
        health={health}
      />
    </div>
  );
}
