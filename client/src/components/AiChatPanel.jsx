import { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Wrench,
  Package,
  Cable,
  Check,
  Loader2,
  Trash2,
  Wand2,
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
  lastCompileError,
  onFixCompileError,
}) {
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isGenerating) return;
    setInput('');
    onSendMessage(text);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 border-r border-slate-800">
      {/* Panel Header */}
      <div className="h-10 px-3 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>AI Vibe-Coding 助手</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => onToggleAutoApply(e.target.checked)}
              className="accent-cyan-500 rounded cursor-pointer"
            />
            <span>自動套用程式</span>
          </label>
          {messages.length > 0 && (
            <button
              onClick={onClearChat}
              title="清除對話"
              className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compile Error Auto-Fix Banner */}
      {lastCompileError && (
        <div className="m-2.5 mb-0 p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-rose-200 line-clamp-2">
            偵測到編譯錯誤，可讓 AI 自動分析並修正程式碼。
          </div>
          <button
            onClick={onFixCompileError}
            disabled={isGenerating}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Wrench className="w-3 h-3" />
            <span>一鍵自動修錯</span>
          </button>
        </div>
      )}

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center text-center px-3 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <Wand2 className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-200">
                用自然語言寫 ESP32 程式
              </p>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                描述你想做的感測器、Wi-Fi、LED 或馬達控制，AI 會自動生成完整 Arduino C++ 程式與接線建議。
              </p>
            </div>
            <div className="w-full space-y-1.5 pt-2">
              <p className="text-[11px] text-slate-500 font-medium text-left px-1">
                快速試試看：
              </p>
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => onSendMessage(q)}
                  disabled={isGenerating}
                  className="w-full text-left text-xs p-2.5 rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800/80 hover:border-cyan-500/40 text-slate-300 transition-colors cursor-pointer"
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
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-600 text-white rounded-br-sm'
                    : msg.isError
                      ? 'bg-rose-950/70 border border-rose-500/30 text-rose-200 rounded-bl-sm'
                      : 'bg-slate-800/90 border border-slate-700/80 text-slate-200 rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>

                {/* Wiring Info */}
                {msg.wiring?.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-700/70 space-y-1">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      <Cable className="w-3.5 h-3.5" />
                      <span>建議接線方式：</span>
                    </div>
                    <ul className="space-y-0.5 text-[11px] text-slate-300 pl-4 list-disc">
                      {msg.wiring.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Libraries Info */}
                {msg.libraries?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700/70 flex flex-wrap items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-cyan-400" />
                    {msg.libraries.map((lib, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-cyan-300"
                      >
                        {lib}
                      </span>
                    ))}
                  </div>
                )}

                {/* Apply Code Button */}
                {msg.code && (
                  <div className="mt-2.5 pt-2 border-t border-slate-700/70 flex justify-end">
                    <button
                      onClick={() => onApplyCode(msg.code, msg.libraries)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>套用此程式碼</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isGenerating && (
          <div className="flex items-center gap-2 text-xs text-cyan-400 px-2 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>AI 正在撰寫 ESP32 程式碼...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-800 bg-slate-900/80 shrink-0"
      >
        <div className="relative flex items-end gap-2 bg-slate-950 border border-slate-800 focus-within:border-cyan-500/60 rounded-xl p-2 transition-colors">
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
            placeholder="輸入你的想法，例如：幫我加上按鈕切換閃爍模式（Enter 送出）"
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none leading-relaxed"
          />
          <button
            type="submit"
            disabled={!input.trim() || isGenerating}
            className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
