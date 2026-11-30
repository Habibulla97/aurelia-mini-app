import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type Point = { x: number; y: number };
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const GRID = 18;
const BEST_KEY = 'aurelia_snake_best_v1';

function randomFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
  const free: Point[] = [];
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snakeRef = useRef<Point[]>([
    { x: 9, y: 9 },
    { x: 8, y: 9 },
    { x: 7, y: 9 },
  ]);
  const dirRef = useRef<Dir>('RIGHT');
  const nextDirRef = useRef<Dir>('RIGHT');
  const foodRef = useRef<Point>({ x: 13, y: 9 });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });
  const [gameOver, setGameOver] = useState(false);

  const playBeep = useCallback((freq: number, dur = 0.08) => {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur + 0.01);
    } catch {
      // ignore
    }
  }, []);

  const resetGame = useCallback(() => {
    const init = [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    snakeRef.current = init;
    dirRef.current = 'RIGHT';
    nextDirRef.current = 'RIGHT';
    foodRef.current = randomFood(init);
    setScore(0);
    setGameOver(false);
  }, []);

  const changeDir = useCallback((d: Dir) => {
    const cur = dirRef.current;
    if (d === 'UP' && cur === 'DOWN') return;
    if (d === 'DOWN' && cur === 'UP') return;
    if (d === 'LEFT' && cur === 'RIGHT') return;
    if (d === 'RIGHT' && cur === 'LEFT') return;
    nextDirRef.current = d;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') changeDir('UP');
      else if (e.key === 'ArrowDown' || e.key === 's') changeDir('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a') changeDir('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd') changeDir('RIGHT');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changeDir]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const size = canvas.width;
      const cell = size / GRID;

      ctx.fillStyle = '#091526';
      ctx.fillRect(0, 0, size, size);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(size, i * cell);
        ctx.stroke();
      }

      // Apple
      const f = foodRef.current;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(f.x * cell + cell / 2, f.y * cell + cell / 2, cell * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#34d399';
      ctx.fillRect(f.x * cell + cell * 0.46, f.y * cell + cell * 0.1, cell * 0.14, cell * 0.2);

      // Snake
      snakeRef.current.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#38bdf8' : idx % 2 === 0 ? '#0ea5e9' : '#0284c7';
        const pad = idx === 0 ? 1 : 2;
        ctx.beginPath();
        ctx.roundRect(
          seg.x * cell + pad,
          seg.y * cell + pad,
          cell - pad * 2,
          cell - pad * 2,
          5
        );
        ctx.fill();
      });
    };

    draw();
    if (gameOver) return;

    const speedMs = Math.max(85, 145 - Math.floor(score / 3) * 5);
    const interval = window.setInterval(() => {
      const snake = [...snakeRef.current];
      dirRef.current = nextDirRef.current;
      const head = { ...snake[0] };

      if (dirRef.current === 'UP') head.y -= 1;
      else if (dirRef.current === 'DOWN') head.y += 1;
      else if (dirRef.current === 'LEFT') head.x -= 1;
      else head.x += 1;

      if (
        head.x < 0 ||
        head.x >= GRID ||
        head.y < 0 ||
        head.y >= GRID ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        playBeep(180, 0.25);
        setGameOver(true);
        return;
      }

      snake.unshift(head);
      if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
        playBeep(720, 0.09);
        foodRef.current = randomFood(snake);
        setScore((s) => {
          const next = s + 1;
          setBest((prev) => {
            const b = Math.max(prev, next);
            try {
              localStorage.setItem(BEST_KEY, String(b));
            } catch {
              // ignore
            }
            return b;
          });
          return next;
        });
      } else {
        snake.pop();
      }

      snakeRef.current = snake;
      draw();
    }, speedMs);

    return () => window.clearInterval(interval);
  }, [gameOver, score, playBeep]);

  return (
    <div className="h-full w-full flex flex-col items-center justify-between px-3 py-3 max-w-md mx-auto">
      {/* Score HUD */}
      <div className="w-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
          onClick={resetGame}
          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Qayta</span>
        </button>
      </div>

      {/* Canvas Board */}
      <div
        className="relative my-2 rounded-2xl overflow-hidden border border-white/15 shadow-2xl touch-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const t = e.changedTouches[0];
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            changeDir(dx > 0 ? 'RIGHT' : 'LEFT');
          } else {
            changeDir(dy > 0 ? 'DOWN' : 'UP');
          }
          touchStartRef.current = null;
        }}
      >
        <canvas ref={canvasRef} width={324} height={324} className="block w-[300px] h-[300px] sm:w-[324px] sm:h-[324px]" />

        {gameOver && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-lg font-extrabold text-white">O‘yin tugadi!</p>
            <p className="text-xs text-white/75 tabular-nums">
              Natija: {score} · Eng yaxshi: {best}
            </p>
            <button
              type="button"
              onClick={resetGame}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold shadow-lg"
            >
              Yana o‘ynash
            </button>
          </div>
        )}
      </div>

      {/* Touch D-Pad */}
      <div className="grid grid-cols-3 gap-1.5 w-44">
        <div />
        <button
          type="button"
          onClick={() => changeDir('UP')}
          className="h-11 rounded-xl bg-white/10 active:bg-sky-500/50 border border-white/15 text-white flex items-center justify-center"
          aria-label="Tepaga"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => changeDir('LEFT')}
          className="h-11 rounded-xl bg-white/10 active:bg-sky-500/50 border border-white/15 text-white flex items-center justify-center"
          aria-label="Chapga"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => changeDir('DOWN')}
          className="h-11 rounded-xl bg-white/10 active:bg-sky-500/50 border border-white/15 text-white flex items-center justify-center"
          aria-label="Pastga"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => changeDir('RIGHT')}
          className="h-11 rounded-xl bg-white/10 active:bg-sky-500/50 border border-white/15 text-white flex items-center justify-center"
          aria-label="O‘ngga"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
