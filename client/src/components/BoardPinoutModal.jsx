import { X, Cpu, Plus, Trash2, RotateCcw, ScanSearch } from 'lucide-react';

export default function BoardPinoutModal({
  isOpen,
  onClose,
  boardName,
  pins,
  onChangePins,
  onResetPins,
  hardwareProbe,
  isConnected,
  onRescanHardware,
}) {
  if (!isOpen) return null;

  const updatePin = (idx, field, value) => {
    const next = pins.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
    onChangePins(next);
  };

  const addPin = () => {
    onChangePins([
      ...pins,
      { id: `custom_${Date.now()}`, name: '自訂元件', gpio: '', mode: '輸出 (OUT)', note: '' },
    ]);
  };

  const removePin = (idx) => {
    onChangePins(pins.filter((_, i) => i !== idx));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-cyan-400" />
              <span>{boardName} — 元件腳位表</span>
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              AI 會直接依照這份表格撰寫程式；若你的板子批次腳位不同，可直接修改數字或拍照讓 AI 自動辨識。
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* USB Hardware Probe Result */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-semibold text-slate-200 flex items-center gap-2">
                <ScanSearch className="w-4 h-4 text-emerald-400" />
                <span>USB 連線自動掃描結果</span>
              </div>
              {hardwareProbe ? (
                <div className="text-slate-300">
                  晶片：<span className="text-cyan-300 font-mono">{hardwareProbe.machine}</span>
                  <span className="mx-2 text-slate-600">|</span>
                  I2C 裝置：
                  <span className="text-emerald-300 font-mono">
                    {hardwareProbe.i2c?.length
                      ? hardwareProbe.i2c.map((a) => (a === '0x3c' ? `${a} (OLED)` : a)).join(', ')
                      : '未偵測到 I2C 裝置'}
                  </span>
                </div>
              ) : (
                <div className="text-slate-400">
                  {isConnected ? '尚未執行掃描，點擊右側按鈕可立即掃描。' : '連接 ESP32 後會自動偵測晶片與 I2C 裝置。'}
                </div>
              )}
            </div>

            {isConnected && (
              <button
                onClick={onRescanHardware}
                className="px-3.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-medium cursor-pointer"
              >
                重新掃描硬體
              </button>
            )}
          </div>

          {/* Pinout Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">板載元件與 GPIO 對應</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={onResetPins}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>恢復預設腳位</span>
                </button>
                <button
                  onClick={addPin}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>新增元件</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {pins.map((pin, idx) => (
                <div
                  key={pin.id || idx}
                  className="grid grid-cols-12 gap-2 items-center bg-slate-950 border border-slate-800 rounded-xl p-2.5"
                >
                  <input
                    type="text"
                    value={pin.name}
                    onChange={(e) => updatePin(idx, 'name', e.target.value)}
                    placeholder="元件名稱"
                    className="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                  <div className="col-span-2 flex items-center gap-1">
                    <span className="text-slate-500 font-mono text-xs">IO</span>
                    <input
                      type="text"
                      value={pin.gpio}
                      onChange={(e) => updatePin(idx, 'gpio', e.target.value)}
                      placeholder="18"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-cyan-300 font-mono font-semibold focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <input
                    type="text"
                    value={pin.mode}
                    onChange={(e) => updatePin(idx, 'mode', e.target.value)}
                    placeholder="輸出/輸入"
                    className="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 focus:outline-none focus:border-cyan-500"
                  />
                  <input
                    type="text"
                    value={pin.note || ''}
                    onChange={(e) => updatePin(idx, 'note', e.target.value)}
                    placeholder="備註"
                    className="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    onClick={() => removePin(idx)}
                    title="刪除"
                    className="col-span-1 flex justify-center p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950/60 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold cursor-pointer"
          >
            儲存並關閉
          </button>
        </div>
      </div>
    </div>
  );
}
