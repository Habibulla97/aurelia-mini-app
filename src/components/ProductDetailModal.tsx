import { X } from 'lucide-react';
import { formatUZS, getProductCategoryLabel, getProductDesc, getProductTitle, tText } from '../i18n';
import { LangCode, Product } from '../types';
import { ProductImage } from './BotanicalArt';

interface ProductDetailModalProps {
  product: Product | null;
  lang: LangCode;
  qtyInCart: number;
  matchingPot: Product | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onAddProduct: (productId: string) => void;
}

export function ProductDetailModal({
  product,
  lang,
  qtyInCart,
  matchingPot,
  onClose,
  onUpdateQty,
  onAddProduct,
}: ProductDetailModalProps) {
  if (!product) return null;

  const title = getProductTitle(product, lang);
  const desc = getProductDesc(product, lang);
  const catLabel = getProductCategoryLabel(product, lang);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl animate-slide-up sm:animate-fade-in">
        <div className="relative aspect-square w-full accent-soft-bg overflow-hidden">
          <ProductImage product={product} alt={title} contain />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full surface-card text-main font-bold text-xs flex items-center justify-center shadow-sm"
            aria-label={tText('Yopish', lang)}
          >
            <X className="w-4 h-4" />
          </button>
          <span className="absolute bottom-3 left-3.5 px-2.5 py-1 rounded-full surface-card text-main text-[11px] font-semibold">
            {catLabel} · {product.size}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-main">{title}</h2>
              <p className="text-xs font-semibold accent-text">{tText(product.stockText, lang)}</p>
            </div>
            <div className="text-base font-extrabold accent-text shrink-0 tabular-nums">
              {formatUZS(product.price, lang)}
            </div>
          </div>

          <p className="text-xs sm:text-sm text-sub leading-relaxed">{desc}</p>

          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-sub">
            <span className="font-bold text-amber-600 dark:text-amber-400">
              {tText('Eslatma:', lang)}{' '}
            </span>
            {tText(product.careTip, lang)}
          </div>

          {matchingPot && matchingPot.id !== product.id && product.storeTab !== 'china' && (
            <div className="p-3 rounded-2xl accent-soft-bg border accent-soft-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold accent-text">
                  {tText('Komplekt taklifi', lang)}
                </div>
                <div className="text-xs font-semibold text-main truncate">
                  {getProductTitle(matchingPot, lang)} ({formatUZS(matchingPot.price, lang)})
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddProduct(matchingPot.id)}
                className="glow-btn px-3 py-1.5 rounded-xl surface-card border accent-soft-border accent-text text-xs font-bold shrink-0"
              >
                {tText('+ Tuvak', lang)}
              </button>
            </div>
          )}

          <div className="pt-1">
            {qtyInCart > 0 ? (
              <div className="flex items-center justify-between accent-soft-bg border accent-soft-border rounded-2xl p-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateQty(product.id, -1)}
                  className="w-9 h-9 rounded-xl surface-card text-main font-bold text-base"
                >
                  −
                </button>
                <div className="text-center">
                  <div className="text-xs font-bold accent-text tabular-nums">
                    Savatda: {qtyInCart} dona
                  </div>
                  <div className="text-[11px] text-muted-app tabular-nums">
                    {formatUZS(product.price * qtyInCart, lang)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateQty(product.id, 1)}
                  className="w-9 h-9 rounded-xl accent-fill text-white font-bold text-base"
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onAddProduct(product.id);
                  onClose();
                }}
                className="glow-btn w-full py-3 px-4 rounded-2xl accent-fill text-white text-sm font-bold transition"
              >
                {product.inStock
                  ? `+ Savatga qo‘shish · ${formatUZS(product.price, lang)}`
                  : tText('Hozircha tugagan', lang)}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
