import {
  Cpu,
  Play,
  Upload,
  KeyRound,
  Plug,
  PlugZap,
  Loader2,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';

export default function Header({
  boards,
  selectedBoard,
  onSelectBoard,
  isConnected,
  isUploading,
  hasApiKey,
  pinCount,
  onConnectToggle,
  onRunInRam,
  onUploadMainPy,
  onOpenPinout,
  onOpenSettings,
}) {
  return (
    <header className="h-16 border-b border-slate-800 bg-slate-900/90 backdrop-blur px-4 flex items-center justify-between gap-3 shrink-0">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 shrink-0">
          <Zap className="w-5 h-5 text-white" />
        </div>
        <div className="hidden sm:block">
          <h1 className="text-base font-bold tracking-tight text-slate-100 leading-none">
            ESP32 Vibe Studio
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Circus Pi 實驗板 AI 開發 &amp; 一鍵上傳
          </p>
        </div>
      </div>

      {/* Center Controls: Board + Pinout + Connection */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2">
          <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
          <select
            value={selectedBoard.id}
            onChange={(e) => {
              const found = boards.find((b) => b.id === e.target.value);
              if (found) onSelectBoard(found);
            }}
            disabled={isUploading}
            className="bg-transparent text-sm font-medium text-slate-200 focus:outline-none cursor-pointer"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id} className="bg-slate-900 text-slate-200">
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onOpenPinout}
          className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-xl border border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200 font-medium transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
          <span>腳位表 ({pinCount})</span>
        </button>

        <button
          onClick={onConnectToggle}
          disabled={isUploading}
          className={`flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-xl border font-medium transition-colors cursor-pointer ${
            isConnected
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
          }`}
        >
          {isConnected ? (
            <>
              <PlugZap className="w-4 h-4" />
              <span>已連線（斷開）</span>
            </>
          ) : (
            <>
              <Plug className="w-4 h-4 text-cyan-400" />
              <span>連接 ESP32</span>
            </>
          )}
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenSettings}
          title="設定你自己的 AI API Key 與燒錄 MicroPython 韌體"
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
            hasApiKey
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 animate-pulse'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>{hasApiKey ? 'API Key 已設定' : '輸入 API Key'}</span>
        </button>

        <button
          onClick={onRunInRam}
          disabled={isUploading}
          title="不覆蓋 main.py，直接在 RAM 執行測試"
          className="hidden lg:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4 text-emerald-400" />
          <span>即時執行</span>
        </button>

        <button
          onClick={onUploadMainPy}
          disabled={isUploading}
          title="將程式儲存為 main.py 並重啟 ESP32"
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-md shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>{isUploading ? '上傳中...' : '上傳到 ESP32'}</span>
        </button>
      </div>
    </header>
  );
}
