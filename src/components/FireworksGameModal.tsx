import { Flame, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface FireworksGameModalProps {
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  hue: number;
  saturation: number;
  lightness: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  hue: number;
}

const PALETTE_HUES = [
  215, // Sapphire blue (Aurelia)
  195, // Cyan
  42,  // Gold
  330, // Magenta
  280, // Violet
  155, // Emerald
  15,  // Coral / Red-orange
  55,  // Bright yellow
];

export function FireworksGameModal({ open, onClose, onBack }: FireworksGameModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const wavesRef = useRef<Shockwave[]>([]);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [burstCount, setBurstCount] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [autoShow, setAutoShow] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cursorTrail, setCursorTrail] = useState(true);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const autoShowRef = useRef(autoShow);
  autoShowRef.current = autoShow;

  const cursorTrailRef = useRef(cursorTrail);
  cursorTrailRef.current = cursorTrail;

  const playFireworkSound = useCallback((intensity = 1) => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      // Soft filtered noise burst for firework pop/crackle
      const duration = 0.22;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.pow(1 - i / bufferSize, 2.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650 + Math.random() * 1200, now);
      filter.Q.setValueAtTime(1.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08 * Math.min(1.2, intensity), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      // Gentle bell/sparkle ping
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      const baseFreq = 420 + Math.random() * 520;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.14);
      oscGain.gain.setValueAtTime(0.035 * Math.min(1, intensity), now);
      oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }, []);

  const spawnBurst = useCallback(
    (x: number, y: number, count = 64, playAudio = true) => {
      const baseHue = PALETTE_HUES[Math.floor(Math.random() * PALETTE_HUES.length)];
      const secondaryHue = (baseHue + 45 + Math.random() * 140) % 360;
      const multiColor = Math.random() > 0.35;

      wavesRef.current.push({
        x,
        y,
        radius: 4,
        maxRadius: 48 + Math.random() * 44,
        alpha: 0.75,
        hue: baseHue,
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const ring = i % 3 === 0 ? 1.15 : i % 3 === 1 ? 0.8 : 0.48;
        const speed = (2.4 + Math.random() * 6.4) * ring;
        const hue = multiColor
          ? Math.random() > 0.45
            ? (baseHue + Math.random() * 60 - 30 + 360) % 360
            : (secondaryHue + Math.random() * 50 - 25 + 360) % 360
          : (baseHue + Math.random() * 24 - 12 + 360) % 360;

        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.015,
          size: 1.6 + Math.random() * 2.6,
          hue,
          saturation: 92 + Math.random() * 8,
          lightness: 58 + Math.random() * 18,
          gravity: 0.055 + Math.random() * 0.03,
          drag: 0.972,
          twinkle: Math.random() > 0.35,
        });
      }

      // Cap total sparks for steady 60fps performance
      if (sparksRef.current.length > 2200) {
        sparksRef.current.splice(0, sparksRef.current.length - 2200);
      }

      setBurstCount((c) => c + 1);
      setHasInteracted(true);
      if (playAudio) playFireworkSound(1);
    },
    [playFireworkSound]
  );

  const spawnTrail = useCallback((x: number, y: number, count = 6) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.6 + Math.random() * 2.4;
      const hue = PALETTE_HUES[Math.floor(Math.random() * PALETTE_HUES.length)];
      sparksRef.current.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        alpha: 0.95,
        decay: 0.022 + Math.random() * 0.018,
        size: 1.2 + Math.random() * 2,
        hue: (hue + Math.random() * 30) % 360,
        saturation: 95,
        lightness: 65,
        gravity: 0.035,
        drag: 0.96,
        twinkle: true,
      });
    }
  }, []);

  // Escape key exits cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Lock page scroll while full-screen game is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Main 60fps canvas animation loop
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    };

    resize();
    window.addEventListener('resize', resize);

    // Launch a welcoming initial firework in the center
    const welcomeTimer = window.setTimeout(() => {
      spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, 70, false);
    }, 120);

    let rafId = 0;
    let lastAuto = performance.now();

    const frame = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      // Pure black fade trail so sparks glow brightly against black monitor
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.17)';
      ctx.fillRect(0, 0, w, h);

      // Optional auto-fireworks show
      if (autoShowRef.current && now - lastAuto > 620) {
        lastAuto = now;
        const rx = w * (0.15 + Math.random() * 0.7);
        const ry = h * (0.18 + Math.random() * 0.56);
        spawnBurst(rx, ry, 58, false);
      }

      ctx.globalCompositeOperation = 'lighter';

      // Draw expanding light shockwaves
      const waves = wavesRef.current;
      for (let i = waves.length - 1; i >= 0; i--) {
        const wave = waves[i];
        wave.radius += (wave.maxRadius - wave.radius) * 0.16;
        wave.alpha *= 0.89;
        if (wave.alpha <= 0.02) {
          waves.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `hsla(${wave.hue}, 100%, 70%, ${wave.alpha * 0.45})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Update & draw sparks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const prevX = s.x;
        const prevY = s.y;

        s.vx *= s.drag;
        s.vy = s.vy * s.drag + s.gravity;
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= s.decay;

        if (s.alpha <= 0.02 || s.x < -40 || s.x > w + 40 || s.y > h + 40) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle ? 0.65 + Math.random() * 0.55 : 1;
        const drawAlpha = Math.min(1, s.alpha * flicker);

        // Glowing streak tail
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = `hsla(${s.hue}, ${s.saturation}%, ${s.lightness}%, ${drawAlpha * 0.7})`;
        ctx.lineWidth = s.size * 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Bright spark head
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue}, ${s.saturation}%, ${Math.min(92, s.lightness + 18)}%, ${drawAlpha})`;
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(welcomeTimer);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
      sparksRef.current = [];
      wavesRef.current = [];
    };
  }, [open, spawnBurst]);

  if (!open) return null;

  const handleClear = () => {
    sparksRef.current = [];
    wavesRef.current = [];
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
    setBurstCount(0);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Aurelia Salyut o‘yini"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-crosshair"
        onPointerDown={(e) => {
          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          spawnBurst(e.clientX, e.clientY, 68, true);
        }}
        onPointerMove={(e) => {
          const isDown = activePointersRef.current.has(e.pointerId) || e.buttons > 0;
          if (isDown) {
            spawnTrail(e.clientX, e.clientY, 8);
            if (Math.random() < 0.18) {
              spawnBurst(e.clientX, e.clientY, 32, false);
            }
          } else if (cursorTrailRef.current && e.pointerType === 'mouse') {
            spawnTrail(e.clientX, e.clientY, 2);
          }
        }}
        onPointerUp={(e) => {
          activePointersRef.current.delete(e.pointerId);
        }}
        onPointerCancel={(e) => {
          activePointersRef.current.delete(e.pointerId);
        }}
      />

      {/* Minimal Top Bar for Easy Controls & Instant Exit */}
      <div className="fixed top-3 inset-x-3 sm:top-4 sm:inset-x-5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold backdrop-blur-md transition"
            >
              ← O‘yinlar
            </button>
          )}
          <div className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-white">
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="text-xs font-bold tracking-wide">Aurelia · Salyut</span>
            <span className="text-[11px] text-white/70 tabular-nums pl-1 border-l border-white/20">
              {burstCount}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoShow((v) => !v)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md flex items-center gap-1 transition ${
              autoShow
                ? 'bg-blue-600/80 border-blue-400/60 text-white'
                : 'bg-white/10 border-white/15 text-white/85 hover:bg-white/20'
            }`}
            title="Avtomatik salyut"
          >
            <Flame className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Avto</span>
          </button>

          <button
            type="button"
            onClick={() => setCursorTrail((v) => !v)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md hidden sm:flex items-center gap-1 transition ${
              cursorTrail
                ? 'bg-white/20 border-white/30 text-white'
                : 'bg-white/10 border-white/15 text-white/70'
            }`}
            title="Kursor izi"
          >
            <span>Iz</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white backdrop-blur-md transition"
            aria-label={soundEnabled ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
            title={soundEnabled ? 'Ovoz yoqilgan' : 'Ovoz o‘chirilgan'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/60" />}
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white backdrop-blur-md transition"
            aria-label="Tozalash"
            title="Tozalash"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full bg-rose-500/85 hover:bg-rose-500 border border-rose-300/40 text-white text-xs font-bold backdrop-blur-md flex items-center gap-1.5 shadow-lg transition"
          >
            <X className="w-4 h-4" />
            <span>Chiqish</span>
          </button>
        </div>
      </div>

      {/* Center prompt before first tap */}
      {!hasInteracted && (
        <div className="fixed inset-x-4 bottom-10 flex justify-center pointer-events-none">
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-center text-xs sm:text-sm font-medium text-white/90 shadow-lg">
            Ekranni bosing yoki barmoq bilan suring — salyut uchqunlari sochiladi ✨
          </div>
        </div>
      )}
    </div>
  );
}
