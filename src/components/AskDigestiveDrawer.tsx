import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, RotateCcw, Send, Trash2, X } from 'lucide-react';
import { STORAGE_KEYS } from '../data/constants';
import { loadLocal, removeLocal, saveLocal } from '../utils/storage';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface AskDigestiveDrawerProps {
  open: boolean;
  onClose: () => void;
  contextSummary: string;
  hasRecords: boolean;
}

const SUGGESTED_QUESTIONS = [
  'Kenapa BAB bisa keras meski sudah minum air?',
  'Makanan khas Medan apa yang ramah pencernaan?',
  'Buatkan ide menu makan siang sehat dan simpel',
  'Jelaskan secara singkat cara kerja sistem imun tubuh',
];

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-cocoa-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1">
        {bulletBuffer.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineBold(item)}
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushBullets(`b-${idx}`);
      return;
    }
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1]);
      return;
    }
    flushBullets(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineBold(line)}
      </p>
    );
  });
  flushBullets('end');

  return <div className="space-y-2">{blocks}</div>;
}

export const AskDigestiveDrawer: React.FC<AskDigestiveDrawerProps> = ({
  open,
  onClose,
  contextSummary,
  hasRecords,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = loadLocal<ChatMessage[]>(STORAGE_KEYS.askHistory, []);
    return Array.isArray(saved)
      ? saved.filter(
          (m) =>
            m &&
            typeof m.id === 'string' &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.text === 'string'
        )
      : [];
  });
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingStarted, setStreamingStarted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const lastFailedPromptRef = useRef<string>('');
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (messages.length > 0) {
      saveLocal(STORAGE_KEYS.askHistory, messages.slice(-40));
    }
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: streamingStarted ? 'auto' : 'smooth' });
  }, [messages, loading, streamingStarted, errorMsg]);

  if (!open) return null;

  const submitQuestion = async (rawQuestion: string, appendUserBubble = true) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    setErrorMsg('');
    lastFailedPromptRef.current = question;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: question,
    };

    const nextHistory = appendUserBubble ? [...messages, userMsg] : [...messages];
    if (appendUserBubble) {
      setMessages(nextHistory);
      setDraft('');
    }
    setLoading(true);
    setStreamingStarted(false);

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          messages: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context: includeContext && hasRecords ? contextSummary : '',
          stream: true,
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (response.ok && contentType.includes('text/event-stream') && response.body) {
        const replyId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let accumulated = '';
        let streamError = '';
        let bubbleInserted = false;

        const appendDelta = (deltaText: string) => {
          accumulated += deltaText;
          if (!bubbleInserted) {
            bubbleInserted = true;
            setStreamingStarted(true);
            setMessages((prev) => [...prev, { id: replyId, role: 'assistant', text: accumulated }]);
          } else {
            const snapshot = accumulated;
            setMessages((prev) =>
              prev.map((m) => (m.id === replyId ? { ...m, text: snapshot } : m))
            );
          }
        };

        const processChunk = (rawChunk: string) => {
          const lines = rawChunk.split(/\r?\n/);
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            try {
              const payload = JSON.parse(jsonText) as {
                type?: string;
                text?: string;
                error?: string;
              };
              if (payload.type === 'delta' && typeof payload.text === 'string' && payload.text) {
                appendDelta(payload.text);
              } else if (payload.type === 'error' && payload.error) {
                streamError = payload.error;
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            processChunk(frame);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          processChunk(buffer);
        }

        if (streamError) {
          setErrorMsg(streamError);
          if (accumulated) {
            lastFailedPromptRef.current = '';
          }
          return;
        }

        if (!accumulated.trim()) {
          setErrorMsg('Asisten tidak mengembalikan jawaban. Silakan coba lagi.');
          return;
        }

        lastFailedPromptRef.current = '';
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !data.answer) {
        setErrorMsg(
          data.error || 'Maaf, pertanyaan belum bisa diproses saat ini. Silakan coba lagi.'
        );
        return;
      }

      const reply: ChatMessage = {
        id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.answer,
      };
      setMessages((prev) => [...prev, reply]);
      lastFailedPromptRef.current = '';
    } catch {
      setErrorMsg('Koneksi ke server terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setLoading(false);
      setStreamingStarted(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(draft, true);
  };

  const handleRetry = () => {
    if (!lastFailedPromptRef.current) return;
    void submitQuestion(lastFailedPromptRef.current, false);
  };

  const handleClear = () => {
    setMessages([]);
    removeLocal(STORAGE_KEYS.askHistory);
    setErrorMsg('');
    lastFailedPromptRef.current = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2C1A0E]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ask-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#FAF5EC] border-l border-cream-200 shadow-2xl flex flex-col animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-cream-200 bg-[#FFFDF9] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-sage-600 text-white flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2
                id="ask-drawer-title"
                className="text-base font-extrabold text-cocoa-900 leading-tight truncate"
              >
                Tanya Pencernaan
              </h2>
              <p className="text-xs text-cocoa-600 truncate">
                Tanya apa saja — pencernaan, makanan & topik umum
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Hapus obrolan"
                title="Hapus obrolan"
                className="w-9 h-9 rounded-xl text-cocoa-600 hover:bg-cream-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel tanya"
              className="w-9 h-9 rounded-xl text-cocoa-700 hover:bg-cream-100 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">
              <div className="surface-card rounded-2xl p-4 space-y-1.5">
                <p className="text-sm font-bold text-cocoa-900">Ada yang ingin ditanyakan?</p>
                <p className="text-xs text-cocoa-600 leading-relaxed">
                  Kamu bisa bertanya apa saja: mulai dari pencernaan, skala Bristol, makanan, tips
                  belajar, teknologi, hingga obrolan dan pengetahuan umum sehari-hari.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-cocoa-500 px-1">Contoh pertanyaan cepat</p>
                <div className="flex flex-col gap-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void submitQuestion(q, true)}
                      disabled={loading}
                      className="text-left px-4 py-2.5 rounded-2xl bg-[#FFFDF9] hover:bg-sage-50 border border-cream-200 hover:border-sage-200 text-xs sm:text-sm font-medium text-cocoa-800 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-cocoa-600 text-[#FFFDF9] rounded-br-md'
                      : 'bg-[#FFFDF9] border border-cream-200 text-cocoa-800 rounded-bl-md shadow-xs'
                  }`}
                >
                  {m.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                  ) : (
                    <FormattedMessageText text={m.text} />
                  )}
                </div>
              </div>
            ))
          )}

          {loading && !streamingStarted && (
            <div className="flex justify-start">
              <div className="bg-[#FFFDF9] border border-cream-200 rounded-2xl rounded-bl-md px-4 py-3 text-xs font-semibold text-sage-700">
                Sedang menyiapkan jawaban...
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 space-y-2 text-xs text-rose-900"
            >
              <p className="leading-relaxed">{errorMsg}</p>
              {lastFailedPromptRef.current && (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 font-bold text-rose-800 underline underline-offset-4 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Coba lagi
                </button>
              )}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Footer Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 sm:px-5 pt-3 pb-4 border-t border-cream-200 bg-[#FFFDF9] space-y-2.5 shrink-0"
        >
          {hasRecords && (
            <label className="flex items-center gap-2 text-xs text-cocoa-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="accent-[#476B4A] w-3.5 h-3.5 rounded"
              />
              <span>Sertakan ringkasan catatan saya agar jawaban lebih relevan</span>
            </label>
          )}

          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitQuestion(draft, true);
                }
              }}
              rows={2}
              maxLength={1000}
              placeholder="Tulis pertanyaanmu di sini..."
              aria-label="Tulis pertanyaan apa saja untuk asisten"
              className="flex-1 resize-none rounded-2xl bg-cream-50 border border-cream-200 focus:bg-white focus:border-sage-600 px-3.5 py-2.5 text-sm text-cocoa-900 outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || loading}
              aria-label="Kirim pertanyaan"
              className="w-11 h-11 rounded-2xl bg-sage-600 hover:bg-sage-700 disabled:opacity-45 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-cocoa-500 text-center">
            Untuk topik medis, jawaban bersifat edukasi umum, bukan pengganti diagnosis dokter.
          </p>
        </form>
      </div>
    </div>
  );
};
