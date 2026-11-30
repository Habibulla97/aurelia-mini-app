import {
  ArrowLeft,
  Brain,
  Cat,
  Gamepad2,
  Grid2x2,
  Play,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FireworksGameModal } from './FireworksGameModal';
import { Game2048 } from './games/Game2048';
import { MemoryGame } from './games/MemoryGame';
import { SnakeGame } from './games/SnakeGame';
import { TalkingTomGame } from './games/TalkingTomGame';

interface GamesArcadeModalProps {
  open: boolean;
  onClose: () => void;
}

type GameId = 'menu' | 'tom' | 'fireworks' | '2048' | 'snake' | 'memory';

const GAMES_CATALOG = [
  {
    id: 'tom' as const,
    title: 'Talking Tom',
    meta: 'Ovozli do‘st · Interaktiv',
    description:
      'Ovozingizni kulgili qilib qaytaradi, boshini silasangiz murillaydi, sut va baliq yeydi, raqsga tushadi.',
    Icon: Cat,
    accent: 'from-sky-500/25 to-indigo-500/20 border-sky-400/35 text-sky-300',
    featured: true,
  },
  {
    id: 'fireworks' as const,
    title: 'Salyut shou',
    meta: 'Uchqunlar · Multi-touch',
    description:
      'Qora ekranda barmoq tegishi bilan rang-barang salyutlar va yorqin uchqunlar portlaydi.',
    Icon: Sparkles,
    accent: 'from-violet-500/25 to-fuchsia-500/20 border-violet-400/35 text-violet-300',
    featured: false,
  },
  {
    id: '2048' as const,
    title: '2048',
    meta: 'Boshqotirma · Rekord',
    description:
      'Bir xil sonlarni surib qo‘shing va 2048 plitkasini yig‘ishga harakat qiling.',
    Icon: Grid2x2,
    accent: 'from-amber-500/25 to-orange-500/20 border-amber-400/35 text-amber-300',
    featured: false,
  },
  {
    id: 'snake' as const,
    title: 'Iloncha (Snake)',
    meta: 'Klassik arkada · Tezlik',
    description:
      'Olmalarni yeb ilonchani o‘stiring va devorlarga urilmasdan eng yuqori natijani oling.',
    Icon: Waves,
    accent: 'from-emerald-500/25 to-teal-500/20 border-emerald-400/35 text-emerald-300',
    featured: false,
  },
  {
    id: 'memory' as const,
    title: 'Xotira (Memory)',
    meta: 'Juft topish · 4×4',
    description:
      'Kartalarni ochib bir xil o‘simlik va ramzlar juftini imkon qadar kam urinishda toping.',
    Icon: Brain,
    accent: 'from-rose-500/25 to-pink-500/20 border-rose-400/35 text-rose-300',
    featured: false,
  },
];

export function GamesArcadeModal({ open, onClose }: GamesArcadeModalProps) {
  const [activeGame, setActiveGame] = useState<GameId>('menu');

  useEffect(() => {
    if (!open) {
      setActiveGame('menu');
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeGame !== 'menu') {
          setActiveGame('menu');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeGame, onClose]);

  if (!open) return null;

  if (activeGame === 'fireworks') {
    return (
      <FireworksGameModal
        open={true}
        onBack={() => setActiveGame('menu')}
        onClose={() => {
          setActiveGame('menu');
          onClose();
        }}
      />
    );
  }

  const currentMeta = GAMES_CATALOG.find((g) => g.id === activeGame);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950 text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Aurelia O‘yinlar olami"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeGame !== 'menu' ? (
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>O‘yinlar</span>
            </button>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-4 h-4 text-sky-300" />
            </div>
          )}

          <h2 className="text-sm sm:text-base font-bold truncate whitespace-nowrap">
            {activeGame === 'menu' ? 'Aurelia · O‘yinlar' : currentMeta?.title || 'O‘yin'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition"
        >
          <X className="w-4 h-4" />
          <span>Chiqish</span>
        </button>
      </header>

      {/* Main Game Viewport or Menu */}
      <main className="flex-1 overflow-y-auto">
        {activeGame === 'menu' && (
          <div className="max-w-4xl mx-auto px-4 py-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                Ko‘ngilochar o‘yinlar to‘plami
              </h3>
              <p className="text-xs sm:text-sm text-white/65">
                Talking Tom bilan gaplashing yoki mashhur mini-o‘yinlardan birini tanlang
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {GAMES_CATALOG.map((game) => {
                const Icon = game.Icon;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setActiveGame(game.id)}
                    className={`group text-left rounded-3xl p-4 sm:p-5 border bg-gradient-to-br transition hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-between gap-4 ${
                      game.featured ? 'sm:col-span-2 lg:col-span-2' : ''
                    } ${game.accent}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-white/65">
                          {game.meta}
                        </div>
                        <h4 className="text-base sm:text-lg font-extrabold text-white">
                          {game.title}
                        </h4>
                        <p className="text-xs text-white/80 leading-relaxed max-w-md">
                          {game.description}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                        <Icon className="w-6 h-6" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>O‘ynash</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeGame === 'tom' && <TalkingTomGame />}
        {activeGame === '2048' && <Game2048 />}
        {activeGame === 'snake' && <SnakeGame />}
        {activeGame === 'memory' && <MemoryGame />}
      </main>
    </div>
  );
}
