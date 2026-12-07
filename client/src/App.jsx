import { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import AiChatPanel from './components/AiChatPanel';
import CodeEditorPanel from './components/CodeEditorPanel';
import BottomPanel from './components/BottomPanel';
import SettingsModal from './components/SettingsModal';
import BoardPinoutModal from './components/BoardPinoutModal';
import { DEFAULT_BOARDS, STARTER_CODE } from './constants/boards';
import { generateMicroPythonCode } from './services/aiClient';
import {
  MicroPythonSerialClient,
  flashMicroPythonFirmware,
  isWebSerialSupported,
} from './services/micropythonSerial';

const STORAGE_AI_KEY = 'esp32_vibe_ai_config';
const STORAGE_PINS_KEY = 'esp32_vibe_board_pins';

function nowTime() {
  return new Date().toLocaleTimeString('zh-TW', { hour12: false });
}

export default function App() {
  const [selectedBoard, setSelectedBoard] = useState(DEFAULT_BOARDS[0]);
  const [pinsByBoard, setPinsByBoard] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PINS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  const currentPins = pinsByBoard[selectedBoard.id] ?? selectedBoard.defaultPins ?? [];

  const [code, setCode] = useState(STARTER_CODE);
  const [messages, setMessages] = useState([]);
  const [autoApply, setAutoApply] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isFlashingFirmware, setIsFlashingFirmware] = useState(false);
  const [needsFirmwareFlash, setNeedsFirmwareFlash] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [lastRuntimeError, setLastRuntimeError] = useState('');

  const [bottomTab, setBottomTab] = useState('serial');
  const [logs, setLogs] = useState([]);

  const serialRef = useRef(new MicroPythonSerialClient());
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialLogs, setSerialLogs] = useState('');
  const [hardwareProbe, setHardwareProbe] = useState(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pinoutOpen, setPinoutOpen] = useState(false);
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
    localStorage.setItem(STORAGE_PINS_KEY, JSON.stringify(pinsByBoard));
  }, [pinsByBoard]);

  const updateCurrentBoardPins = (nextPins) => {
    setPinsByBoard((prev) => ({ ...prev, [selectedBoard.id]: nextPins }));
  };

  const runHardwareProbe = async () => {
    try {
      appendLog('正在自動掃描連接的 ESP32 晶片與 I2C 裝置...');
      const probe = await serialRef.current.probeHardware();
      if (probe) {
        setHardwareProbe(probe);
        const i2cDesc = probe.i2c?.length ? probe.i2c.join(', ') : '無';
        appendLog(`硬體掃描完成：晶片=${probe.machine}，I2C 裝置=${i2cDesc}`, 'success');
      }
    } catch (err) {
      if (err.message.includes('Raw REPL')) {
        setNeedsFirmwareFlash(true);
      }
      appendLog(`自動掃描未進入 Raw REPL（${err.message}）`, 'warn');
    }
  };

  const ensureConnected = async (probeOnConnect = false) => {
    if (serialRef.current.isConnected()) return true;
    await serialRef.current.connect({
      baudRate: 115200,
      onData: (chunk) => {
        setSerialLogs((prev) => (prev + chunk).slice(-30000));
        if (chunk.includes('Traceback (most recent call last):')) {
          setLastRuntimeError((prev) => prev || chunk);
        }
      },
      onDisconnect: () => {
        setSerialConnected(false);
        setHardwareProbe(null);
        appendLog('ESP32 序列埠已斷開連線。', 'warn');
      },
    });
    setSerialConnected(true);
    appendLog('已成功連線至 ESP32 序列埠！', 'success');
    if (probeOnConnect) {
      await runHardwareProbe();
    }
    return true;
  };

  const handleConnectToggle = async () => {
    if (serialConnected) {
      await serialRef.current.disconnect();
      setSerialConnected(false);
      setHardwareProbe(null);
    } else {
      try {
        await ensureConnected(true);
      } catch (err) {
        appendLog(`連線失敗：${err.message}`, 'error');
        setBottomTab('logs');
      }
    }
  };

  const handleSendMessage = async (promptText, runtimeError = '', attachedImage = null) => {
    const userMsg = {
      role: 'user',
      content: runtimeError ? `請幫我修復以下錯誤：\n${runtimeError}` : promptText,
      imagePreview: attachedImage?.previewUrl || null,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsGenerating(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await generateMicroPythonCode({
        prompt: promptText,
        history,
        currentCode: code,
        boardName: selectedBoard.name,
        boardPins: currentPins,
        hardwareProbe,
        runtimeError,
        imageBase64: attachedImage?.base64 || null,
        imageMimeType: attachedImage?.mimeType || null,
        aiConfig,
      });

      if (res.detectedPins?.length > 0) {
        const formatted = res.detectedPins.map((p, idx) => ({
          id: `ai_${Date.now()}_${idx}`,
          name: p.name || '未命名元件',
          gpio: String(p.gpio ?? ''),
          mode: p.mode || '輸出/輸入',
          note: p.note || '由 AI 照片辨識',
        }));
        updateCurrentBoardPins(formatted);
        appendLog(`AI 已從照片辨識並更新 ${formatted.length} 個元件腳位！`, 'success');
      }

      const assistantMsg = {
        role: 'assistant',
        content: res.explanation || '已完成處理。',
        wiring: res.wiring || [],
        detectedPins: res.detectedPins || [],
        code: res.code || '',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (autoApply && res.code) {
        setCode(res.code);
        setLastRuntimeError('');
        appendLog('AI 已更新程式碼至編輯器 (main.py)。', 'success');
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `錯誤：${err.message}`, isError: true },
      ]);
      if (err.message.includes('API Key')) {
        setSettingsOpen(true);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunInRam = async () => {
    setIsUploading(true);
    setUploadProgress(30);
    setLastRuntimeError('');
    try {
      await ensureConnected(false);
      setBottomTab('serial');
      await serialRef.current.runInRam(code, {
        onLog: (m) => appendLog(m),
      });
      setUploadProgress(100);
      appendLog('已送出即時執行指令！', 'success');
    } catch (err) {
      appendLog(`執行失敗：${err.message}`, 'error');
      setLastRuntimeError(err.message);
      if (err.message.includes('Raw REPL')) setNeedsFirmwareFlash(true);
      setBottomTab('logs');
    } finally {
      setIsUploading(false);
    }
  };

  const handleUploadMainPy = async () => {
    setIsUploading(true);
    setUploadProgress(0);
    setLastRuntimeError('');
    setBottomTab('logs');

    try {
      await ensureConnected(false);
      await serialRef.current.uploadAndRunMainPy(code, {
        onLog: (m) => appendLog(m),
        onProgress: (p) => setUploadProgress(p),
      });
      appendLog('main.py 已儲存至 ESP32 並重新啟動執行！', 'success');
      setBottomTab('serial');
    } catch (err) {
      appendLog(`上傳失敗：${err.message}`, 'error');
      setLastRuntimeError(err.message);
      if (err.message.includes('Raw REPL')) setNeedsFirmwareFlash(true);
    } finally {
      setIsUploading(false);
    }
  };

  const flashFromArrayBuffer = async (arrayBuffer) => {
    if (serialConnected) {
      await serialRef.current.disconnect();
      setSerialConnected(false);
      setHardwareProbe(null);
    }
    setIsFlashingFirmware(true);
    setBottomTab('logs');
    setSettingsOpen(false);
    setUploadProgress(0);

    try {
      await flashMicroPythonFirmware({
        arrayBuffer,
        flashOffset: selectedBoard.flashOffset,
        baudrate: 115200,
        onLog: (m) => appendLog(m),
        onProgress: (p) => setUploadProgress(p),
      });
      setNeedsFirmwareFlash(false);
      appendLog('MicroPython 韌體燒錄完成！現在可以點擊「連接 ESP32」或「上傳到 ESP32」開始使用。', 'success');
    } catch (err) {
      appendLog(`韌體燒錄失敗：${err.message}`, 'error');
    } finally {
      setIsFlashingFirmware(false);
    }
  };

  const handleFlashFirmware = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    await flashFromArrayBuffer(arrayBuffer);
  };

  const handleFlashBuiltinFirmware = async () => {
    if (!selectedBoard.builtinFirmwarePath) return;
    setBottomTab('logs');
    appendLog('正在載入內建 ESP32 MicroPython 官方韌體...');
    try {
      const res = await fetch(selectedBoard.builtinFirmwarePath);
      if (!res.ok) throw new Error('無法讀取內建韌體檔案');
      const arrayBuffer = await res.arrayBuffer();
      await flashFromArrayBuffer(arrayBuffer);
    } catch (err) {
      appendLog(`載入內建韌體失敗：${err.message}`, 'error');
    }
  };

  const hasApiKey = Boolean(aiConfig.apiKey?.trim()) || aiConfig.provider === 'custom';

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <Header
        boards={DEFAULT_BOARDS}
        selectedBoard={selectedBoard}
        onSelectBoard={setSelectedBoard}
        isConnected={serialConnected}
        isUploading={isUploading || isFlashingFirmware}
        hasApiKey={hasApiKey}
        pinCount={currentPins.length}
        onConnectToggle={handleConnectToggle}
        onRunInRam={handleRunInRam}
        onUploadMainPy={handleUploadMainPy}
        onOpenPinout={() => setPinoutOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* HTTPS / WebSerial Warning */}
      {(!window.isSecureContext || !isWebSerialSupported()) && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-sm text-amber-200 flex items-center justify-center text-center shrink-0">
          {!window.isSecureContext
            ? '注意：目前透過非 HTTPS 連線存取，瀏覽器會停用 WebSerial 功能。請使用 HTTPS 網址開啟。'
            : '注意：目前瀏覽器不支援 WebSerial API，請改用電腦版 Chrome 或 Microsoft Edge。'}
        </div>
      )}

      {/* Auto-detect Missing MicroPython Firmware Banner */}
      {needsFirmwareFlash && selectedBoard.builtinFirmwarePath && (
        <div className="bg-cyan-500/15 border-b border-cyan-500/30 px-4 py-2.5 text-sm text-cyan-100 flex items-center justify-center gap-3 shrink-0">
          <span>偵測到這塊 ESP32 尚未安裝 MicroPython 韌體（可能原本是 Arduino 程式）。</span>
          <button
            onClick={handleFlashBuiltinFirmware}
            disabled={isFlashingFirmware}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            {isFlashingFirmware ? '正在燒錄韌體...' : '一鍵自動安裝 MicroPython 韌體'}
          </button>
          <button
            onClick={() => setNeedsFirmwareFlash(false)}
            className="text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            忽略
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <div className="w-full md:w-[40%] lg:w-[38%] h-1/2 md:h-full min-h-0">
          <AiChatPanel
            messages={messages}
            isGenerating={isGenerating}
            autoApply={autoApply}
            onToggleAutoApply={setAutoApply}
            onSendMessage={(text, err, img) => handleSendMessage(text, err, img)}
            onApplyCode={(newCode) => {
              setCode(newCode);
              setLastRuntimeError('');
              appendLog('已將選定的程式碼套用至編輯器。', 'success');
            }}
            onClearChat={() => setMessages([])}
            lastRuntimeError={lastRuntimeError}
            onFixRuntimeError={() =>
              handleSendMessage('請分析並修復這個 MicroPython 錯誤', lastRuntimeError)
            }
          />
        </div>

        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <CodeEditorPanel
              code={code}
              onChange={(val) => setCode(val)}
              onReset={() => {
                setCode(STARTER_CODE);
                setLastRuntimeError('');
              }}
            />
          </div>

          <BottomPanel
            activeTab={bottomTab}
            onChangeTab={setBottomTab}
            logs={logs}
            onClearLogs={() => setLogs([])}
            uploadProgress={uploadProgress}
            isUploading={isUploading || isFlashingFirmware}
            serialConnected={serialConnected}
            serialLogs={serialLogs}
            onInterrupt={() => serialRef.current.sendInterrupt()}
            onSoftReset={() => serialRef.current.sendSoftReset()}
            onSendSerial={(text) => serialRef.current.sendLine(text)}
            onClearSerialLogs={() => setSerialLogs('')}
          />
        </div>
      </div>

      <BoardPinoutModal
        isOpen={pinoutOpen}
        onClose={() => setPinoutOpen(false)}
        boardName={selectedBoard.name}
        pins={currentPins}
        onChangePins={updateCurrentBoardPins}
        onResetPins={() =>
          setPinsByBoard((prev) => {
            const copy = { ...prev };
            delete copy[selectedBoard.id];
            return copy;
          })
        }
        hardwareProbe={hardwareProbe}
        isConnected={serialConnected}
        onRescanHardware={runHardwareProbe}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        aiConfig={aiConfig}
        onChangeAiConfig={setAiConfig}
        selectedBoard={selectedBoard}
        onFlashFirmware={handleFlashFirmware}
        onFlashBuiltinFirmware={handleFlashBuiltinFirmware}
        isFlashingFirmware={isFlashingFirmware}
      />
    </div>
  );
}
