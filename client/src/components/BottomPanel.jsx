import { useState, useRef, useEffect } from 'react';
import {
  Terminal,
  Activity,
  Trash2,
  Plug,
  PlugZap,
  Send,
} from 'lucide-react';

export default function BottomPanel({
  activeTab,
  onChangeTab,
  logs,
  onClearLogs,
  flashProgress,
  isFlashing,
  serialConnected,
  serialLogs,
  serialBaud,
  onChangeSerialBaud,
  onConnectSerial,
  onDisconnectSerial,
  onSendSerial,
  onClearSerialLogs,
}) {
  const [serialInput, setSerialInput] = useState('');
  const logEndRef = useRef(null);
  const serialEndRef = useRef(null);

  useEffect(() => {
    if (activeTab === 'build') {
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
            onClick={() => onChangeTab('build')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'build'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>編譯與燒錄紀錄</span>
            {isFlashing && (
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300">
                {flashProgress}%
              </span>
            )}
          </button>

          <button
            onClick={() => onChangeTab('serial')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'serial'
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>序列埠監控 (Serial Monitor)</span>
            {serialConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'build' ? (
            <button
              onClick={onClearLogs}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>清除</span>
            </button>
          ) : (
            <>
              <select
                value={serialBaud}
                onChange={(e) => onChangeSerialBaud(Number(e.target.value))}
                disabled={serialConnected}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-[11px] text-slate-300 focus:outline-none disabled:opacity-50"
              >
                <option value={9600}>9600 baud</option>
                <option value={115200}>115200 baud</option>
                <option value={921600}>921600 baud</option>
              </select>

              {serialConnected ? (
                <button
                  onClick={onDisconnectSerial}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-medium cursor-pointer"
                >
                  <PlugZap className="w-3 h-3" />
                  <span>斷開連線</span>
                </button>
              ) : (
                <button
                  onClick={onConnectSerial}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-medium cursor-pointer"
                >
                  <Plug className="w-3 h-3" />
                  <span>連線序列埠</span>
                </button>
              )}

              <button
                onClick={onClearSerialLogs}
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Flash Progress Bar */}
      {isFlashing && activeTab === 'build' && (
        <div className="h-1.5 w-full bg-slate-900 overflow-hidden shrink-0">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${flashProgress}%` }}
          />
        </div>
      )}

      {/* Body */}
      {activeTab === 'build' ? (
        <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1">
          {logs.length === 0 ? (
            <p className="text-slate-600">
              尚未有編譯或燒錄紀錄。點擊右上角「編譯檢查」或「編譯並燒錄到 ESP32」開始。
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
                點擊右上角「連線序列埠」選擇你的 ESP32 USB Port，即可即時查看 Serial.println() 輸出（需使用 Chrome / Edge）。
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
                serialConnected ? '輸入要傳送給 ESP32 的指令...' : '請先連線序列埠'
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
