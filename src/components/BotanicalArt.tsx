import { useState } from 'react';
import { Product } from '../types';

const PALETTES: Record<Product['artKey'], { bg1: string; bg2: string; stroke: string; fill: string }> = {
  monstera: { bg1: '#f4f4f5', bg2: '#e4e4e7', stroke: '#27272a', fill: '#18181b' },
  fikus: { bg1: '#ededf0', bg2: '#d4d4d8', stroke: '#18181b', fill: '#3f3f46' },
  pot: { bg1: '#f8f8fa', bg2: '#e4e4e7', stroke: '#3f3f46', fill: '#27272a' },
  soil: { bg1: '#e4e4e7', bg2: '#d4d4d8', stroke: '#27272a', fill: '#52525b' },
};

export function BotanicalArt({ variant = 'monstera' }: { variant?: Product['artKey'] }) {
  const p = PALETTES[variant] || PALETTES.monstera;
  const gradId = `aurelia_mono_${variant}`;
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
      <circle cx="120" cy="80" r="44" fill="#ffffff" fillOpacity="0.65" stroke={p.stroke} strokeOpacity="0.12" />
      <rect
        x="86"
        y="46"
        width="68"
        height="68"
        rx="18"
        fill="#ffffff"
        fillOpacity="0.45"
        stroke={p.stroke}
        strokeOpacity="0.2"
        strokeWidth="1.5"
      />
      <path
        d="M120 58 L142 104 M120 58 L98 104 M105 90 L135 90"
        stroke={p.fill}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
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
