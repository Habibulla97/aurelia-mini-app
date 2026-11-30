import { useState } from 'react';
import { Product } from '../types';

const PALETTES: Record<Product['artKey'], { bg1: string; bg2: string; main: string; accent: string }> = {
  monstera: { bg1: '#e6f2ed', bg2: '#d2e7df', main: '#165b4e', accent: '#c89d6c' },
  fikus: { bg1: '#e2efe9', bg2: '#c9e2d7', main: '#0f463c', accent: '#c89d6c' },
  pot: { bg1: '#f3ece3', bg2: '#e7dac9', main: '#7a4b2a', accent: '#165b4e' },
  soil: { bg1: '#efe8df', bg2: '#dfd2c2', main: '#573c28', accent: '#1f613b' },
};

export function BotanicalArt({ variant = 'monstera' }: { variant?: Product['artKey'] }) {
  const p = PALETTES[variant] || PALETTES.monstera;
  const gradId = `grad_${variant}`;
  return (
    <svg
      viewBox="0 0 240 160"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
      </defs>
      <rect width="240" height="160" fill={`url(#${gradId})`} />
      <circle cx="120" cy="76" r="46" fill="#ffffff" fillOpacity="0.55" />
      <path d="M94 114 L146 114 L139 144 L101 144 Z" fill={p.main} />
      <rect x="91" y="109" width="58" height="7" rx="3" fill={p.accent} />
      <path d="M120 109 C118 82 104 54 82 44 C86 68 100 88 120 109 Z" fill={p.main} />
      <path
        d="M120 109 C122 80 136 52 158 42 C154 66 140 87 120 109 Z"
        fill={p.main}
        fillOpacity="0.88"
      />
      <path d="M120 109 C114 74 116 42 120 26 C126 44 128 74 120 109 Z" fill={p.accent} />
      <path
        d="M106 96 C88 86 72 86 62 94 C76 101 92 102 106 96 Z"
        fill={p.main}
        fillOpacity="0.78"
      />
      <path
        d="M134 96 C152 86 168 86 178 94 C164 101 148 102 134 96 Z"
        fill={p.main}
        fillOpacity="0.78"
      />
    </svg>
  );
}

export function ProductImage({
  product,
  alt,
  contain = false,
  className = '',
}: {
  product: Product;
  alt: string;
  contain?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!product.imageUrl || failed) {
    return (
      <div className={`w-full h-full ${className}`}>
        <BotanicalArt variant={product.artKey} />
      </div>
    );
  }

  return (
    <img
      src={product.imageUrl}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full ${contain ? 'object-contain' : 'object-cover'} ${className}`}
    />
  );
}
