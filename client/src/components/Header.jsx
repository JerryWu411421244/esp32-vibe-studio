import {
  Cpu,
  Play,
  Upload,
  Settings,
  Plug,
  PlugZap,
  Loader2,
  Zap,
} from 'lucide-react';

export default function Header({
  boards,
  selectedBoard,
  onSelectBoard,
  isConnected,
  isUploading,
  onConnectToggle,
  onRunInRam,
  onUploadMainPy,
  onOpenSettings,
}) {
  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/90 backdrop-blur px-4 flex items-center justify-between gap-3 shrink-0">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
          <Zap className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-slate-100 leading-none">
            ESP32 Vibe Studio
          </h1>
          <p className="text-[11px] text-slate-400 mt-0.5">
            MicroPython AI Vibe-Coding &amp; WebSerial IDE
          </p>
        </div>
      </div>

      {/* Center Controls: Board + Connection */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
          <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
          <select
            value={selectedBoard.id}
            onChange={(e) => {
              const found = boards.find((b) => b.id === e.target.value);
              if (found) onSelectBoard(found);
            }}
            disabled={isUploading}
            className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id} className="bg-slate-900 text-slate-200">
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onConnectToggle}
          disabled={isUploading}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
            isConnected
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {isConnected ? (
            <>
              <PlugZap className="w-3.5 h-3.5" />
              <span>已連線 ESP32（斷開）</span>
            </>
          ) : (
            <>
              <Plug className="w-3.5 h-3.5 text-cyan-400" />
              <span>連接 ESP32</span>
            </>
          )}
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onRunInRam}
          disabled={isUploading}
          title="不覆蓋 main.py，直接在 RAM 執行測試"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-emerald-400" />
          <span>即時執行</span>
        </button>

        <button
          onClick={onUploadMainPy}
          disabled={isUploading}
          title="將程式儲存為 main.py 並重啟 ESP32"
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-md shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {isUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{isUploading ? '上傳中...' : '上傳到 ESP32 (main.py)'}</span>
        </button>

        <button
          onClick={onOpenSettings}
          title="AI 設定與刷入 MicroPython 韌體"
          className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
