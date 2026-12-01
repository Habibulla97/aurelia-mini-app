import { useEffect, useRef } from 'react';
import { ThemeMode } from '../types';

interface ParticleBackgroundProps {
  accentColor: string;
  themeMode: ThemeMode;
  enabled: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  isBright: boolean;
}

export function ParticleBackground({ accentColor, themeMode, enabled }: ParticleBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count = width < 640 ? 28 : 44;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.12 - Math.random() * 0.28,
      r: 1.4 + Math.random() * 2.4,
      alpha: 0.18 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      isBright: idx % 3 === 0,
    }));

    const linkMaxDist = width < 640 ? 90 : 120;

    const render = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + Math.sin(time * 0.0006 + p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -16) {
          p.y = height + 16;
          p.x = Math.random() * width;
        }
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;

        const twinkle = 0.55 + 0.45 * Math.sin(time * 0.002 + p.phase);
        const alpha = p.alpha * twinkle * (themeMode === 'dark' ? 0.72 : 0.6);

        const colorStr =
          themeMode === 'dark'
            ? p.isBright
              ? `rgba(255, 255, 255, ${alpha})`
              : `rgba(161, 161, 170, ${alpha})`
            : p.isBright
              ? `rgba(24, 24, 27, ${alpha * 0.65})`
              : `rgba(113, 113, 122, ${alpha * 0.55})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = colorStr;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < linkMaxDist * linkMaxDist) {
            const dist = Math.sqrt(distSq);
            const lineAlpha = (1 - dist / linkMaxDist) * (themeMode === 'dark' ? 0.14 : 0.1);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle =
              themeMode === 'dark'
                ? `rgba(244, 244, 245, ${lineAlpha})`
                : `rgba(24, 24, 27, ${lineAlpha})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [accentColor, themeMode, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
