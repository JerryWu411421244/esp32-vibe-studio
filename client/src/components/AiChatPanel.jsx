import { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Wrench,
  Cable,
  Check,
  Loader2,
  Trash2,
  Wand2,
  ImagePlus,
  X,
  Cpu,
} from 'lucide-react';
import { QUICK_PROMPTS } from '../constants/boards';

export default function AiChatPanel({
  messages,
  isGenerating,
  autoApply,
  onToggleAutoApply,
  onSendMessage,
  onApplyCode,
  onClearChat,
  lastRuntimeError,
  onFixRuntimeError,
}) {
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState(null); // { previewUrl, base64, mimeType }
  const endRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [header, base64] = dataUrl.split(',');
      const mimeMatch = header.match(/data:(.*?);base64/);
      setAttachedImage({
        previewUrl: dataUrl,
        base64,
        mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const text = input.trim();
    if ((!text && !attachedImage) || isGenerating) return;

    const promptToSend = text || '請辨識這張板子照片上所有元件與 GPIO 腳位，並更新腳位表。';
    const img = attachedImage;
    setInput('');
    setAttachedImage(null);
    onSendMessage(promptToSend, '', img);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 border-r border-slate-800">
      {/* Panel Header */}
      <div className="h-11 px-4 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>AI Vibe-Coding 助手</span>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => onToggleAutoApply(e.target.checked)}
              className="accent-cyan-500 rounded cursor-pointer w-3.5 h-3.5"
            />
            <span>自動套用程式</span>
          </label>
          {messages.length > 0 && (
            <button
              onClick={onClearChat}
              title="清除對話"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Runtime Error Auto-Fix Banner */}
      {lastRuntimeError && (
        <div className="m-3 mb-0 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-3 shrink-0">
          <div className="text-sm text-rose-200 line-clamp-2">
            偵測到 MicroPython 執行錯誤，可讓 AI 自動修復。
          </div>
          <button
            onClick={onFixRuntimeError}
            disabled={isGenerating}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>一鍵修錯</span>
          </button>
        </div>
      )}

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center text-center px-3 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <Wand2 className="w-6 h-6 text-cyan-400" />
            </div>
            <div className="space-y-1.5">
              <p className="text-base font-bold text-slate-100">
                說出你想讓 ESP32 做的事
              </p>
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                已內建 Circus Pi 實驗板腳位；你也可以點下方 📷 上傳板子照片讓 AI 自動辨識腳位！
              </p>
            </div>
            <div className="w-full space-y-2 pt-2">
              <p className="text-xs text-slate-500 font-semibold text-left px-1">
                快速範例（點擊直接生成）：
              </p>
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => onSendMessage(q)}
                  disabled={isGenerating}
                  className="w-full text-left text-sm p-3 rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800/80 hover:border-cyan-500/40 text-slate-200 transition-colors cursor-pointer leading-snug"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[94%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-600 text-white rounded-br-sm'
                    : msg.isError
                      ? 'bg-rose-950/70 border border-rose-500/30 text-rose-200 rounded-bl-sm'
                      : 'bg-slate-800/90 border border-slate-700/80 text-slate-100 rounded-bl-sm'
                }`}
              >
                {msg.imagePreview && (
                  <img
                    src={msg.imagePreview}
                    alt="uploaded board"
                    className="max-h-40 rounded-lg mb-2 border border-white/20"
                  />
                )}
                <p className="whitespace-pre-wrap">{msg.content}</p>

                {msg.detectedPins?.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-700/70 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Cpu className="w-4 h-4" />
                    <span>已從照片自動辨識並更新 {msg.detectedPins.length} 個元件腳位至「腳位表」！</span>
                  </div>
                )}

                {msg.wiring?.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-700/70 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Cable className="w-4 h-4" />
                      <span>使用腳位與接線說明：</span>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-300 pl-4 list-disc">
                      {msg.wiring.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {msg.code && (
                  <div className="mt-3 pt-2.5 border-t border-slate-700/70 flex justify-end">
                    <button
                      onClick={() => onApplyCode(msg.code)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>套用此程式碼</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isGenerating && (
          <div className="flex items-center gap-2 text-sm text-cyan-400 px-2 py-1">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>AI 正在分析腳位並撰寫程式...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={handleSubmit}
        className="p-3.5 border-t border-slate-800 bg-slate-900/80 shrink-0 space-y-2"
      >
        {attachedImage && (
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2">
            <img
              src={attachedImage.previewUrl}
              alt="preview"
              className="h-12 w-12 object-cover rounded-lg"
            />
            <span className="text-xs text-slate-300 flex-1">
              已附加板子照片（送出後 AI 會自動辨識腳位）
            </span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="relative flex items-end gap-2 bg-slate-950 border border-slate-800 focus-within:border-cyan-500/60 rounded-xl p-2.5 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="上傳板子或接線照片讓 AI 辨識腳位"
            className="p-2.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <ImagePlus className="w-5 h-5" />
          </button>

          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="輸入需求（例如：按下按鈕 A 就切換紅燈），或點左側圖示拍照辨識腳位..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none leading-relaxed"
          />
          <button
            type="submit"
            disabled={(!input.trim() && !attachedImage) || isGenerating}
            className="p-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
