import {
  Cpu,
  Play,
  Upload,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Zap,
} from 'lucide-react';

export default function Header({
  boards,
  selectedBoard,
  onSelectBoard,
  health,
  isCompiling,
  isFlashing,
  onCompileOnly,
  onCompileAndFlash,
  onOpenSettings,
}) {
  const cliReady = health?.arduino?.cliInstalled && health?.arduino?.esp32CoreInstalled;
  const busy = isCompiling || isFlashing;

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
            AI Vibe-Coding &amp; WebSerial Flasher
          </p>
        </div>
      </div>

      {/* Center Controls: Board + Health */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
          <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
          <select
            value={selectedBoard.fqbn}
            onChange={(e) => {
              const found = boards.find((b) => b.fqbn === e.target.value);
              if (found) onSelectBoard(found);
            }}
            disabled={busy}
            className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer"
          >
            {boards.map((b) => (
              <option key={b.fqbn} value={b.fqbn} className="bg-slate-900 text-slate-200">
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onOpenSettings}
          title="查看環境狀態"
          className={`hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
            cliReady
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
          }`}
        >
          {cliReady ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>編譯環境就緒</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>需設定 arduino-cli</span>
            </>
          )}
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onCompileOnly}
          disabled={busy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {isCompiling && !isFlashing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
          ) : (
            <Play className="w-3.5 h-3.5 text-cyan-400" />
          )}
          <span>編譯檢查</span>
        </button>

        <button
          onClick={onCompileAndFlash}
          disabled={busy}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-md shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {isFlashing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{isFlashing ? '燒錄中...' : '編譯並燒錄到 ESP32'}</span>
        </button>

        <button
          onClick={onOpenSettings}
          title="AI 與燒錄設定"
          className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
