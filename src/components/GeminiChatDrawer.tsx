import { Bot, Send, Sparkles, X } from 'lucide-react';
import { FormEvent, PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { formatUZS, tText } from '../i18n';
import { CatalogTab, ChatMessage, LangCode, Product } from '../types';

interface GeminiChatDrawerProps {
  lang: LangCode;
  activeTab: CatalogTab;
  products: Product[];
  hasFloatingCartBar: boolean;
}

const STARTER_PROMPTS: Record<LangCode, string[]> = {
  uz: [
    'Uyim yorug‘ligi kam, qaysi gul mos?',
    'Monstera parvarishi qanday?',
    'Sovg‘a uchun eng yaxshi gul va tuvak?',
  ],
  ru: [
    'Какой цветок подойдёт для комнаты с полутенью?',
    'Как ухаживать за монстерой?',
    'Посоветуйте комплект в подарок',
  ],
  en: [
    'Which houseplant fits low light?',
    'How do I care for a Monstera?',
    'Best plant and pot combo for a gift?',
  ],
};

export function GeminiChatDrawer({
  lang,
  activeTab,
  products,
  hasFloatingCartBar,
}: GeminiChatDrawerProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text:
        lang === 'ru'
          ? 'Здравствуйте! Я AI-консультант магазина Aurelia. Спрашивайте про комнатные растения, уход, товары из Китая или выбор подарка!'
          : lang === 'en'
            ? 'Hello! I am the Aurelia Gemini AI advisor. Ask me about houseplants, care tips, pots, or China products!'
            : 'Salom! Men Aurelia do‘konining Gemini AI maslahatchisiman. Xonaki gullar parvarishi, tuvak-grunt tanlash yoki Xitoy tovarlari haqida bemalol so‘rang!',
      at: '',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Keep circular AI bubble floating clearly in the upper-right area of the viewport
  useEffect(() => {
    const setInitialPos = () => {
      const btnSize = 56;
      const w = window.innerWidth;
      const h = window.innerHeight;
      setPos((prev) => {
        if (!prev) {
          return {
            x: Math.max(12, w - btnSize - 18),
            y: Math.max(168, Math.min(210, Math.round(h * 0.22))),
          };
        }
        return {
          x: Math.min(Math.max(8, prev.x), Math.max(8, w - btnSize - 8)),
          y: Math.min(Math.max(16, prev.y), Math.max(16, h - btnSize - 16)),
        };
      });
    };
    setInitialPos();
    window.addEventListener('resize', setInitialPos);
    return () => window.removeEventListener('resize', setInitialPos);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const buildCatalogContext = () => {
    return products
      .slice(0, 35)
      .map(
        (p) =>
          `- ${p.name} (${p.categoryLabel}, ${p.size}) — ${formatUZS(p.price, 'uz')} [${
            p.inStock ? 'Mavjud' : 'Tugagan'
          }]`
      )
      .join('\n');
  };

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;

    setError('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
      at: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-8)
            .map((m) => ({ role: m.role, text: m.text })),
          catalogContext: buildCatalogContext(),
          language: lang,
          activeTab,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Javob olib bo‘lmadi');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: data.reply!,
          at: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const currentX = pos ? pos.x : window.innerWidth - 74;
    const currentY = pos ? pos.y : Math.max(168, Math.min(210, Math.round(window.innerHeight * 0.22)));
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: currentX,
      origY: currentY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
    }
    if (d.moved) {
      const btnSize = 56;
      const nx = Math.min(Math.max(8, d.origX + dx), window.innerWidth - btnSize - 8);
      const ny = Math.min(Math.max(16, d.origY + dy), window.innerHeight - btnSize - 16);
      setPos({ x: nx, y: ny });
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!d || !d.moved) {
      setOpen(true);
    }
  };

  return (
    <>
      {/* Circular Floating & Draggable AI Chat Bubble */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current = null;
          setIsDragging(false);
        }}
        aria-label={tText('AI Maslahatchi', lang)}
        title={tText('AI Maslahatchi', lang)}
        style={
          pos
            ? {
                left: `${pos.x}px`,
                top: `${pos.y}px`,
              }
            : {
                right: '18px',
                top: '185px',
              }
        }
        className={`glow-btn fixed z-40 w-14 h-14 rounded-full accent-fill text-white shadow-[0_10px_28px_rgba(0,115,215,0.42)] flex items-center justify-center border-2 border-white/65 backdrop-blur-md touch-none select-none cursor-grab active:cursor-grabbing ${
          isDragging ? 'scale-105' : 'ai-float-bubble'
        }`}
      >
        <div className="relative flex items-center justify-center pointer-events-none">
          <Bot className="w-6 h-6" />
          <Sparkles className="w-3.5 h-3.5 text-[#ffe6b0] absolute -top-2 -right-2" />
        </div>
      </button>

      {/* AI Chat Slide-Over Sheet */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:p-4 bg-slate-950/45 backdrop-blur-[3px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full sm:w-[420px] h-[82vh] sm:h-[600px] surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-slide-up sm:animate-fade-in">
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-app-soft flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full accent-fill text-white flex items-center justify-center border border-white/40">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-main">
                    {tText('AI Maslahatchi', lang)}
                  </h2>
                  <p className="text-[11px] text-muted-app">
                    Gullar, parvarish va tovarlar bo‘yicha yordam
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
                aria-label={tText('Yopish', lang)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'accent-fill text-white rounded-br-sm'
                          : 'surface-card-alt border text-main rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex justify-start">
                  <div className="surface-card-alt border rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-muted-app">
                    Javob tayyorlanmoqda...
                  </div>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
                  {error}
                </div>
              )}
            </div>

            {/* Starter Prompts */}
            {messages.length <= 2 && (
              <div className="px-3.5 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {STARTER_PROMPTS[lang].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="px-3 py-1.5 rounded-full surface-muted border text-[11px] font-medium text-sub whitespace-nowrap hover:opacity-90 shrink-0"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-app-soft flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Savolingizni yozing..."
                className="app-input flex-1 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="glow-btn w-10 h-10 rounded-xl accent-fill text-white flex items-center justify-center disabled:opacity-50 shrink-0"
                aria-label="Yuborish"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
