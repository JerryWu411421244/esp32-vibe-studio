import { X, Cpu, Sparkles, Terminal } from 'lucide-react';

export default function SettingsModal({
  isOpen,
  onClose,
  aiConfig,
  onChangeAiConfig,
  flashBaud,
  onChangeFlashBaud,
  health,
}) {
  if (!isOpen) return null;

  const envConfigured = health?.envConfigured || {};
  const arduino = health?.arduino || {};

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>AI 模型與燒錄環境設定</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* AI Provider */}
          <div className="space-y-3">
            <label className="block font-semibold text-slate-200">AI 服務供應商</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'gemini', label: 'Google Gemini' },
                { id: 'openai', label: 'OpenAI' },
                { id: 'custom', label: 'Ollama / 自訂' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => onChangeAiConfig({ ...aiConfig, provider: p.id })}
                  className={`py-2 px-3 rounded-lg border font-medium transition-colors cursor-pointer ${
                    aiConfig.provider === p.id
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {aiConfig.provider === 'custom' && (
              <div>
                <label className="block text-slate-400 mb-1">API Base URL (OpenAI 相容)</label>
                <input
                  type="text"
                  value={aiConfig.baseUrl}
                  onChange={(e) => onChangeAiConfig({ ...aiConfig, baseUrl: e.target.value })}
                  placeholder="http://localhost:11434/v1"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            <div>
              <label className="block text-slate-400 mb-1">
                模型名稱（選填，留空則使用後端預設）
              </label>
              <input
                type="text"
                value={aiConfig.model}
                onChange={(e) => onChangeAiConfig({ ...aiConfig, model: e.target.value })}
                placeholder={
                  aiConfig.provider === 'gemini'
                    ? 'gemini-2.5-flash'
                    : aiConfig.provider === 'openai'
                      ? 'gpt-4o-mini'
                      : 'qwen2.5-coder:7b'
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                API Key（僅存於瀏覽器 localStorage；若後端 .env 已設定可留空）
              </label>
              <input
                type="password"
                value={aiConfig.apiKey}
                onChange={(e) => onChangeAiConfig({ ...aiConfig, apiKey: e.target.value })}
                placeholder={
                  envConfigured[aiConfig.provider] ? '後端 .env 已設定（可直接留空）' : '輸入 API Key...'
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Flash Baudrate */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <label className="block font-semibold text-slate-200 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
              <span>WebSerial 燒錄傳輸速率 (Baud Rate)</span>
            </label>
            <select
              value={flashBaud}
              onChange={(e) => onChangeFlashBaud(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value={115200}>115200（最穩定，相容所有 USB 轉接晶片）</option>
              <option value={460800}>460800（快速）</option>
              <option value={921600}>921600（極速，部分 CH340/CP2102 可能不穩）</option>
            </select>
          </div>

          {/* Arduino CLI Environment Status */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span>本機 arduino-cli 環境狀態</span>
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">arduino-cli：</span>
                <span className={arduino.cliInstalled ? 'text-emerald-400' : 'text-amber-400'}>
                  {arduino.cliInstalled ? `已安裝 (${arduino.version})` : '未偵測到'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ESP32 核心 (esp32:esp32)：</span>
                <span className={arduino.esp32CoreInstalled ? 'text-emerald-400' : 'text-amber-400'}>
                  {arduino.esp32CoreInstalled ? '已安裝' : '尚未安裝'}
                </span>
              </div>
              {(!arduino.cliInstalled || !arduino.esp32CoreInstalled) && (
                <pre className="mt-2 p-2 rounded bg-slate-900 text-[11px] text-slate-300 overflow-x-auto leading-relaxed">
{`# 安裝 arduino-cli 後執行：
arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install esp32:esp32`}
                </pre>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
