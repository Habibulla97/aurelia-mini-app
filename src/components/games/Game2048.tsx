import { RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type Board = number[][];
type MoveDir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const BEST_KEY = 'aurelia_2048_best_v1';

function createEmptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const empty: { r: number; c: number }[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) empty.push({ r, c });
    }
  }
  if (empty.length === 0) return board;
  const pick = empty[Math.floor(Math.random() * empty.length)];
  const next = board.map((row) => [...row]);
  next[pick.r][pick.c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(createEmptyBoard()));
}

function slideRowLeft(row: number[]): { nextRow: number[]; gained: number } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { nextRow: merged, gained };
}

function rotateCW(board: Board): Board {
  return board[0].map((_, c) => board.map((row) => row[c]).reverse());
}

function applyMove(board: Board, dir: MoveDir): { board: Board; moved: boolean; gained: number } {
  let working = board.map((r) => [...r]);
  const rotations = dir === 'LEFT' ? 0 : dir === 'DOWN' ? 1 : dir === 'RIGHT' ? 2 : 3;
  for (let i = 0; i < rotations; i++) working = rotateCW(working);

  let gained = 0;
  let moved = false;
  const slid = working.map((row) => {
    const res = slideRowLeft(row);
    gained += res.gained;
    if (res.nextRow.some((v, idx) => v !== row[idx])) moved = true;
    return res.nextRow;
  });

  let restored = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateCW(restored);
  return { board: restored, moved, gained };
}

function canMove(board: Board): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
    }
  }
  return false;
}

function tileStyle(val: number): string {
  switch (val) {
    case 0:
      return 'bg-white/10 text-transparent';
    case 2:
      return 'bg-sky-100 text-slate-900';
    case 4:
      return 'bg-sky-200 text-slate-900';
    case 8:
      return 'bg-amber-300 text-slate-950';
    case 16:
      return 'bg-orange-400 text-white';
    case 32:
      return 'bg-rose-500 text-white';
    case 64:
      return 'bg-red-600 text-white';
    case 128:
      return 'bg-emerald-400 text-slate-950';
    case 256:
      return 'bg-emerald-500 text-white';
    case 512:
      return 'bg-indigo-500 text-white';
    case 1024:
      return 'bg-violet-600 text-white';
    default:
      return 'bg-amber-400 text-slate-950 shadow-lg';
  }
}

export function Game2048() {
  const [board, setBoard] = useState<Board>(() => initBoard());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });
  const [over, setOver] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleMove = useCallback(
    (dir: MoveDir) => {
      if (over) return;
      setBoard((prev) => {
        const res = applyMove(prev, dir);
        if (!res.moved) return prev;
        const withNew = addRandomTile(res.board);
        if (res.gained > 0) {
          setScore((s) => {
            const next = s + res.gained;
            setBest((prevBest) => {
              const b = Math.max(prevBest, next);
              try {
                localStorage.setItem(BEST_KEY, String(b));
              } catch {
                // ignore
              }
              return b;
            });
            return next;
          });
        }
        if (!canMove(withNew)) {
          setOver(true);
        }
        return withNew;
      });
    },
    [over]
  );

  const reset = () => {
    setBoard(initBoard());
    setScore(0);
    setOver(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handleMove('LEFT');
      else if (e.key === 'ArrowRight') handleMove('RIGHT');
      else if (e.key === 'ArrowUp') handleMove('UP');
      else if (e.key === 'ArrowDown') handleMove('DOWN');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleMove]);

  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-4 px-3 py-3 max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white">
            <span className="text-[11px] text-white/70 mr-1.5">Ochko</span>
            <span className="text-sm font-bold tabular-nums">{score}</span>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white">
            <span className="text-[11px] text-white/70 mr-1.5">Rekord</span>
            <span className="text-sm font-bold tabular-nums text-amber-300">{best}</span>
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

      <div
        className="relative w-full max-w-[330px] aspect-square p-2.5 rounded-3xl bg-white/10 border border-white/15 grid grid-cols-4 gap-2 touch-none select-none shadow-2xl"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const s = touchStartRef.current;
          const t = e.changedTouches[0];
          if (!s || !t) return;
          const dx = t.clientX - s.x;
          const dy = t.clientY - s.y;
          if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'RIGHT' : 'LEFT');
          else handleMove(dy > 0 ? 'DOWN' : 'UP');
          touchStartRef.current = null;
        }}
      >
        {board.flatMap((row, r) =>
          row.map((val, c) => (
            <div
              key={`${r}-${c}`}
              className={`rounded-2xl flex items-center justify-center font-extrabold tabular-nums transition-all duration-150 ${
                val >= 1000 ? 'text-lg' : val >= 100 ? 'text-xl' : 'text-2xl'
              } ${tileStyle(val)}`}
            >
              {val > 0 ? val : ''}
            </div>
          ))
        )}

        {over && (
          <div className="absolute inset-0 rounded-3xl bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-lg font-extrabold text-white">Yurish qolmadi!</p>
            <p className="text-xs text-white/75 tabular-nums">Natija: {score}</p>
            <button
              type="button"
              onClick={reset}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold"
            >
              Yana o‘ynash
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-white/65 text-center">
        Bir xil sonlarni barmoq bilan surib qo‘shing (yoki klaviatura strelkalari bilan)
      </p>
    </div>
  );
}
