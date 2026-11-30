import {
  Cat,
  Flower2,
  Heart,
  Leaf,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  TreePine,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface CardTile {
  uid: number;
  pairId: string;
  colorClass: string;
  matched: boolean;
}

const CARD_SYMBOLS = [
  { id: 'flower', Icon: Flower2, color: 'text-rose-400' },
  { id: 'leaf', Icon: Leaf, color: 'text-emerald-400' },
  { id: 'sun', Icon: Sun, color: 'text-amber-300' },
  { id: 'moon', Icon: Moon, color: 'text-sky-300' },
  { id: 'cat', Icon: Cat, color: 'text-violet-300' },
  { id: 'heart', Icon: Heart, color: 'text-pink-400' },
  { id: 'pine', Icon: TreePine, color: 'text-teal-300' },
  { id: 'spark', Icon: Sparkles, color: 'text-cyan-300' },
];

const BEST_KEY = 'aurelia_memory_best_v1';

function buildDeck(): CardTile[] {
  const doubled = [...CARD_SYMBOLS, ...CARD_SYMBOLS].map((item, idx) => ({
    uid: idx,
    pairId: item.id,
    colorClass: item.color,
    matched: false,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export function MemoryGame() {
  const [cards, setCards] = useState<CardTile[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });
  const [locked, setLocked] = useState(false);

  const allMatched = cards.every((c) => c.matched);

  useEffect(() => {
    if (!allMatched || moves === 0) return;
    setBestMoves((prev) => {
      const next = prev === 0 ? moves : Math.min(prev, moves);
      try {
        localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [allMatched, moves]);

  const reset = () => {
    setCards(buildDeck());
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  const handleFlip = (index: number) => {
    if (locked || flipped.includes(index) || cards[index].matched) return;
    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const [a, b] = nextFlipped;
      if (cards[a].pairId === cards[b].pairId) {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, idx) => (idx === a || idx === b ? { ...c, matched: true } : c))
          );
          setFlipped([]);
          setLocked(false);
        }, 260);
      } else {
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-4 px-3 py-3 max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white">
            <span className="text-[11px] text-white/70 mr-1.5">Urinish</span>
            <span className="text-sm font-bold tabular-nums">{moves}</span>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white">
            <span className="text-[11px] text-white/70 mr-1.5">Rekord</span>
            <span className="text-sm font-bold tabular-nums text-emerald-300">
              {bestMoves > 0 ? bestMoves : '—'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={reset}
          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Qayta</span>
        </button>
      </div>

      <div className="relative w-full max-w-[330px] aspect-square grid grid-cols-4 gap-2.5 select-none">
        {cards.map((card, idx) => {
          const isRevealed = card.matched || flipped.includes(idx);
          const sym = CARD_SYMBOLS.find((s) => s.id === card.pairId);
          const Icon = sym?.Icon || Sparkles;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`rounded-2xl border flex items-center justify-center transition-all duration-200 ${
                card.matched
                  ? 'bg-emerald-500/20 border-emerald-400/50 scale-95'
                  : isRevealed
                    ? 'bg-white/20 border-sky-300/60 scale-100'
                    : 'bg-white/10 hover:bg-white/15 border-white/15 active:scale-95'
              }`}
            >
              {isRevealed ? (
                <Icon className={`w-7 h-7 ${card.colorClass}`} />
              ) : (
                <span className="text-base font-bold text-white/35">?</span>
              )}
            </button>
          );
        })}

        {allMatched && (
          <div className="absolute inset-0 rounded-3xl bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-lg font-extrabold text-white">Barakalla! Topdingiz!</p>
            <p className="text-xs text-white/75 tabular-nums">{moves} ta urinishda yechildi</p>
            <button
              type="button"
              onClick={reset}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold"
            >
              Yana o‘ynash
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-white/65 text-center">
        Bir xil juft kartalarni toping va xotirani sinang
      </p>
    </div>
  );
}
