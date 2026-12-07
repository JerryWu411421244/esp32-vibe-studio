import { useState } from 'react';
import { X, KeyRound, Cpu, Upload, ExternalLink } from 'lucide-react';

export default function SettingsModal({
  isOpen,
  onClose,
  aiConfig,
  onChangeAiConfig,
  selectedBoard,
  onFlashFirmware,
  onFlashBuiltinFirmware,
  isFlashingFirmware,
}) {
  const [firmwareFile, setFirmwareFile] = useState(null);

  if (!isOpen) return null;

  const handleFlashClick = () => {
    if (!firmwareFile) return;
    onFlashFirmware(firmwareFile);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-cyan-400" />
            <span>AI API Key 與 MicroPython 韌體設定</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-sm">
          {/* AI Provider */}
          <div className="space-y-3">
            <label className="block font-semibold text-slate-100">選擇 AI 服務供應商</label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'gemini', label: 'Google Gemini' },
                { id: 'openai', label: 'OpenAI' },
                { id: 'custom', label: 'Ollama / 自訂' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => onChangeAiConfig({ ...aiConfig, provider: p.id })}
                  className={`py-2.5 px-3 rounded-xl border font-semibold transition-colors cursor-pointer ${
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
                <label className="block text-slate-300 mb-1.5">API Base URL (OpenAI 相容)</label>
                <input
                  type="text"
                  value={aiConfig.baseUrl}
                  onChange={(e) => onChangeAiConfig({ ...aiConfig, baseUrl: e.target.value })}
                  placeholder="http://localhost:11434/v1"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            <div>
              <label className="block text-slate-300 mb-1.5">模型名稱（選填）</label>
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1.5">
                你的 API Key（僅儲存於你自己的瀏覽器 localStorage）
              </label>
              <input
                type="password"
                value={aiConfig.apiKey}
                onChange={(e) => onChangeAiConfig({ ...aiConfig, apiKey: e.target.value })}
                placeholder="貼上你的 API Key..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* MicroPython Firmware Flasher */}
          <div className="pt-5 border-t border-slate-800 space-y-3">
            <div className="font-semibold text-slate-100 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>初次使用？刷入 MicroPython 韌體 (.bin)</span>
              </span>
              <a
                href={selectedBoard.firmwareUrl}
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:underline flex items-center gap-1 font-normal text-xs"
              >
                <span>官網下載 .bin</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              如果你的 ESP32 還沒裝過 MicroPython，可直接點下方按鈕一鍵安裝內建官方韌體，或自行選擇 <code>.bin</code> 檔燒錄（位址：<code>0x{selectedBoard.flashOffset.toString(16)}</code>）。
            </p>
            {selectedBoard.builtinFirmwarePath && (
              <button
                onClick={onFlashBuiltinFirmware}
                disabled={isFlashingFirmware}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{isFlashingFirmware ? '燒錄中...' : '一鍵自動安裝內建 ESP32 MicroPython 官方韌體'}</span>
              </button>
            )}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="file"
                accept=".bin"
                onChange={(e) => setFirmwareFile(e.target.files?.[0] || null)}
                className="flex-1 text-xs text-slate-300 file:mr-2.5 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
              />
              <button
                onClick={handleFlashClick}
                disabled={!firmwareFile || isFlashingFirmware}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>{isFlashingFirmware ? '燒錄中...' : '燒錄自選檔'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold cursor-pointer"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
