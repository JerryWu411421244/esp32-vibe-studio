import { useState, useRef, useEffect } from 'react';
import {
  Terminal,
  Activity,
  Trash2,
  Square,
  RotateCw,
  Send,
} from 'lucide-react';

export default function BottomPanel({
  activeTab,
  onChangeTab,
  logs,
  onClearLogs,
  uploadProgress,
  isUploading,
  serialConnected,
  serialLogs,
  onInterrupt,
  onSoftReset,
  onSendSerial,
  onClearSerialLogs,
}) {
  const [serialInput, setSerialInput] = useState('');
  const logEndRef = useRef(null);
  const serialEndRef = useRef(null);

  useEffect(() => {
    if (activeTab === 'logs') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeTab]);

  useEffect(() => {
    if (activeTab === 'serial') {
      serialEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [serialLogs, activeTab]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!serialInput.trim() || !serialConnected) return;
    onSendSerial(serialInput);
    setSerialInput('');
  };

  return (
    <div className="h-56 border-t border-slate-800 bg-slate-950 flex flex-col shrink-0">
      {/* Tabs & Toolbar */}
      <div className="h-9 px-3 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => onChangeTab('serial')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'serial'
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>序列埠監控 / MicroPython REPL</span>
            {serialConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => onChangeTab('logs')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'logs'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>上傳與操作紀錄</span>
            {isUploading && (
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300">
                {uploadProgress}%
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {activeTab === 'logs' ? (
            <button
              onClick={onClearLogs}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>清除</span>
            </button>
          ) : (
            <>
              <button
                onClick={onInterrupt}
                disabled={!serialConnected}
                title="中斷目前程式 (Ctrl+C)"
                className="flex items-center gap-1 px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>停止 (Ctrl+C)</span>
              </button>
              <button
                onClick={onSoftReset}
                disabled={!serialConnected}
                title="軟重啟 ESP32 (Ctrl+D)"
                className="flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>重啟 (Ctrl+D)</span>
              </button>
              <button
                onClick={onClearSerialLogs}
                title="清除畫面"
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Upload Progress Bar */}
      {isUploading && (
        <div className="h-1.5 w-full bg-slate-900 overflow-hidden shrink-0">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {/* Body */}
      {activeTab === 'logs' ? (
        <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1">
          {logs.length === 0 ? (
            <p className="text-slate-600">
              尚未有操作紀錄。點擊上方「連接 ESP32」或「上傳到 ESP32 (main.py)」開始。
            </p>
          ) : (
            logs.map((entry, idx) => (
              <div
                key={idx}
                className={`whitespace-pre-wrap break-all leading-relaxed ${
                  entry.type === 'error'
                    ? 'text-rose-400'
                    : entry.type === 'success'
                      ? 'text-emerald-400'
                      : entry.type === 'warn'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                }`}
              >
                <span className="text-slate-600 mr-2">[{entry.time}]</span>
                {entry.text}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-3 font-mono text-xs text-emerald-300/90 whitespace-pre-wrap break-all">
            {serialLogs || (
              <span className="text-slate-600">
                點擊上方「連接 ESP32」選擇你的 USB 序列埠後，這裡會即時顯示 print() 輸出與 MicroPython REPL 訊息。
              </span>
            )}
            <div ref={serialEndRef} />
          </div>
          <form
            onSubmit={handleSend}
            className="px-3 py-1.5 border-t border-slate-800/80 flex items-center gap-2 bg-slate-900/40 shrink-0"
          >
            <input
              type="text"
              value={serialInput}
              onChange={(e) => setSerialInput(e.target.value)}
              disabled={!serialConnected}
              placeholder={
                serialConnected ? '輸入 Python 指令或文字送到 REPL (Enter)...' : '請先連接 ESP32'
              }
              className="flex-1 bg-slate-950 border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!serialConnected || !serialInput.trim()}
              className="flex items-center gap-1 px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3 h-3" />
              <span>傳送</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
