import { X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { formatUZS, getProductCategoryLabel, getProductTitle, tText } from '../i18n';
import { LangCode, Product } from '../types';
import { DELIVERY_OPTIONS, PAYMENT_METHODS, UPSELL_ADDONS } from '../utils/catalog';

interface CartCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  cartEntries: { product: Product; qty: number }[];
  selectedAddons: Record<string, boolean>;
  deliveryType: string;
  paymentMethod: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  onUpdateQty: (productId: string, delta: number) => void;
  onToggleAddon: (addonId: string) => void;
  onSetDeliveryType: (deliveryId: string) => void;
  onSetPaymentMethod: (methodId: string) => void;
  onUpdateCustomer: (field: 'name' | 'phone' | 'address', value: string) => void;
  onSubmitOrder: () => Promise<string | null>;
}

export function CartCheckoutModal({
  open,
  onClose,
  lang,
  cartEntries,
  selectedAddons,
  deliveryType,
  paymentMethod,
  customerName,
  customerPhone,
  customerAddress,
  onUpdateQty,
  onToggleAddon,
  onSetDeliveryType,
  onSetPaymentMethod,
  onUpdateCustomer,
  onSubmitOrder,
}: CartCheckoutModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open || cartEntries.length === 0) return null;

  const totalCount = cartEntries.reduce((s, e) => s + e.qty, 0);
  const productsSubtotal = cartEntries.reduce((s, e) => s + e.product.price * e.qty, 0);
  const addonsSubtotal = UPSELL_ADDONS.reduce(
    (s, a) => (selectedAddons[a.id] ? s + a.price : s),
    0
  );
  const deliveryOpt = DELIVERY_OPTIONS.find((d) => d.id === deliveryType) || DELIVERY_OPTIONS[0];
  const deliveryFee = deliveryOpt.fee;
  const grandTotal = productsSubtotal + addonsSubtotal + deliveryFee;
  const isCourier = deliveryType === 'courier_tashkent';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (customerName.trim().length < 2) {
      setErrorMsg(tText('Iltimos, ismingizni kiriting.', lang));
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg(tText('Iltimos, to‘g‘ri telefon raqam kiriting.', lang));
      return;
    }
    if (isCourier && customerAddress.trim().length < 4) {
      setErrorMsg(tText('Toshkent bo‘ylab yetkazish uchun manzilni kiriting.', lang));
      return;
    }

    setSubmitting(true);
    const err = await onSubmitOrder();
    setSubmitting(false);
    if (err) setErrorMsg(err);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-main">
              {tText('Savat va buyurtma', lang)}
            </h2>
            <p className="text-xs text-muted-app tabular-nums">{totalCount} ta mahsulot</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
            aria-label={tText('Yopish', lang)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--tg-border-soft)] my-2">
          {cartEntries.map(({ product, qty }) => (
            <div key={product.id} className="py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-main truncate">
                  {getProductTitle(product, lang)}
                </h3>
                <p className="text-[11px] text-muted-app tabular-nums">
                  {getProductCategoryLabel(product, lang)} · {product.size} ·{' '}
                  {formatUZS(product.price, lang)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 surface-muted border rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(product.id, -1)}
                    className="w-7 h-7 rounded-lg surface-card text-main font-bold text-xs flex items-center justify-center"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-main tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(product.id, 1)}
                    className="w-7 h-7 rounded-lg accent-fill text-white font-bold text-xs flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
                <span className="text-xs font-bold text-main min-w-[78px] text-right tabular-nums">
                  {formatUZS(product.price * qty, lang)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Upsell Addons */}
        <div className="my-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-app mb-1.5">
            {tText('Qo‘shimcha takliflar', lang)}
          </div>
          <div className="space-y-1.5">
            {UPSELL_ADDONS.map((addon) => {
              const checked = Boolean(selectedAddons[addon.id]);
              return (
                <label
                  key={addon.id}
                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                    checked
                      ? 'accent-soft-bg accent-soft-border'
                      : 'surface-card-alt border-app-soft'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleAddon(addon.id)}
                      className="w-4 h-4 accent-[var(--tg-accent)] rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-main truncate">
                        {addon.emoji} {tText(addon.name, lang)}
                      </div>
                      <div className="text-[10px] text-muted-app truncate">
                        {tText(addon.subtitle, lang)}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold accent-text shrink-0 tabular-nums">
                    +{formatUZS(addon.price, lang)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Delivery Type */}
        <div className="mb-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-app mb-1.5">
            {tText('Yetkazib berish', lang)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DELIVERY_OPTIONS.map((opt) => {
              const active = deliveryType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetDeliveryType(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    active ? 'accent-soft-bg accent-soft-border' : 'surface-card border-app'
                  }`}
                >
                  <div className="text-xs font-bold text-main">{tText(opt.label, lang)}</div>
                  <div className="text-[11px] font-semibold accent-text mt-0.5 tabular-nums">
                    {opt.fee === 0 ? 'Bepul' : formatUZS(opt.fee, lang)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Customer Form */}
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => onUpdateCustomer('name', e.target.value)}
              placeholder={tText('Ismingiz *', lang)}
              className="app-input w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm"
            />
            <input
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => onUpdateCustomer('phone', e.target.value)}
              placeholder={tText('Telefon (+998 90...) *', lang)}
              className="app-input w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm"
            />
          </div>

          <input
            type="text"
            required={isCourier}
            value={customerAddress}
            onChange={(e) => onUpdateCustomer('address', e.target.value)}
            placeholder={
              isCourier
                ? tText('Toshkent manzili (tuman, ko‘cha, uy) *', lang)
                : tText('Olib ketish vaqti (ixtiyoriy)', lang)
            }
            className="app-input w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm"
          />

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {PAYMENT_METHODS.map((pm) => {
              const selected = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onSetPaymentMethod(pm.id)}
                  className={`py-2 px-2 rounded-xl border text-center transition ${
                    selected
                      ? 'accent-fill text-white border-transparent'
                      : 'surface-card text-sub border-app'
                  }`}
                >
                  <div className="text-xs font-bold">{tText(pm.label, lang)}</div>
                </button>
              );
            })}
          </div>

          <div className="p-3 rounded-2xl surface-card-alt border space-y-1 text-xs tabular-nums">
            <div className="flex justify-between text-sub">
              <span>{tText('Mahsulotlar', lang)}</span>
              <span className="font-semibold text-main">{formatUZS(productsSubtotal, lang)}</span>
            </div>
            {addonsSubtotal > 0 && (
              <div className="flex justify-between accent-text">
                <span>{tText('Qo‘shimchalar', lang)}</span>
                <span className="font-semibold">+{formatUZS(addonsSubtotal, lang)}</span>
              </div>
            )}
            <div className="flex justify-between text-sub">
              <span>{tText('Yetkazish', lang)}</span>
              <span className="font-semibold text-main">
                {deliveryFee === 0 ? 'Bepul' : formatUZS(deliveryFee, lang)}
              </span>
            </div>
            <div className="pt-1.5 border-t border-app-soft flex justify-between items-center text-sm font-extrabold">
              <span className="text-main">{tText('Jami', lang)}</span>
              <span className="accent-text">{formatUZS(grandTotal, lang)}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-medium text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="glow-btn w-full py-3 px-4 rounded-2xl accent-fill text-white text-sm font-bold shadow-sm transition disabled:opacity-60"
          >
            {submitting
              ? tText('Yuborilmoqda…', lang)
              : `Buyurtmani rasmiylashtirish · ${formatUZS(grandTotal, lang)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
