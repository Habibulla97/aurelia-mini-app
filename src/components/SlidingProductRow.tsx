import { Pause, Play, Plus } from 'lucide-react';
import { useState } from 'react';
import { formatUZS, getProductTitle, tText } from '../i18n';
import { LangCode, Product } from '../types';
import { ProductImage } from './BotanicalArt';

interface SlidingProductRowProps {
  products: Product[];
  lang: LangCode;
  cart: Record<string, number>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function SlidingProductRow({
  products,
  lang,
  cart,
  onSelectProduct,
  onAddToCart,
}: SlidingProductRowProps) {
  const [paused, setPaused] = useState(false);

  if (products.length === 0) return null;

  const featured = products.slice(0, 10);
  const trackItems = [...featured, ...featured];

  return (
    <section className="mb-5">
      <div className="surface-card-alt border rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs sm:text-sm font-bold text-main tracking-tight">
            {tText('Saralangan vitrina', lang)}
          </h2>
          <span className="text-[11px] text-muted-app tabular-nums">
            · {featured.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="px-2.5 py-1 rounded-xl surface-muted border text-[11px] font-semibold text-sub flex items-center gap-1 hover:opacity-90 transition"
          aria-label={paused ? 'Siljishni davom ettirish' : 'Siljishni to‘xtatish'}
        >
          {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          <span className="whitespace-nowrap">{paused ? 'Davom' : 'To‘xtatish'}</span>
        </button>
      </div>

      <div className="marquee-viewport relative overflow-hidden rounded-2xl py-1">
        <div
          className="marquee-track gap-3"
          style={{ animationPlayState: paused ? 'paused' : 'running' }}
        >
          {trackItems.map((item, idx) => {
            const title = getProductTitle(item, lang);
            const qty = cart[item.id] || 0;
            return (
              <div
                key={`${item.id}_${idx}`}
                className="w-40 sm:w-44 shrink-0 surface-card border rounded-2xl overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 transition-transform"
              >
                <div
                  onClick={() => onSelectProduct(item)}
                  className="cursor-pointer select-none"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden accent-soft-bg">
                    <ProductImage product={item} alt={title} />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-black/55 text-white backdrop-blur-xs">
                      {item.size}
                    </span>
                  </div>
                  <div className="p-2.5 pb-1.5">
                    <h3 className="text-xs font-bold text-main truncate">{title}</h3>
                    <div className="text-[11px] font-extrabold accent-text tabular-nums mt-0.5">
                      {formatUZS(item.price, lang)}
                    </div>
                  </div>
                </div>
                <div className="px-2.5 pb-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onAddToCart(item)}
                    className="glow-btn w-full py-1.5 px-2.5 rounded-xl accent-fill text-white text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{qty > 0 ? `${qty}` : tText('+ Savat', lang).replace('+ ', '')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
