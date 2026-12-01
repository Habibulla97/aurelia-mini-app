import { X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { formatUZS, tText } from '../i18n';
import {
  LangCode,
  OrderItem,
  OrderRecord,
  OrderStatus,
  Product,
  ThemeMode,
} from '../types';
import {
  ADMIN_PIN,
  computeOrderTotal,
  DELIVERY_OPTIONS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
} from '../utils/catalog';

function StatusBadge({ status, themeMode }: { status: OrderStatus; themeMode: ThemeMode }) {
  const meta = ORDER_STATUSES.find((s) => s.id === status) || ORDER_STATUSES[0];
  const cls = themeMode === 'dark' ? meta.darkBadge : meta.lightBadge;
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls} shrink-0`}>
      {meta.label}
    </span>
  );
}

export function buildOrderSummaryText(receipt: OrderRecord): string {
  const lines = [
    `AURELIA — BUYURTMA`,
    `ID: ${receipt.orderId} (${receipt.createdAt})`,
    `Holat: ${receipt.status}`,
    `Mijoz: ${receipt.customer.name}`,
    `Tel: ${receipt.customer.phone}`,
    `Yetkazish: ${receipt.delivery.label}`,
    `Manzil: ${receipt.customer.address}`,
    `To‘lov: ${receipt.paymentMethod}`,
    `--- Mahsulotlar ---`,
    ...receipt.items.map(
      (i) => `• ${i.name} (${i.size || 'Standart'}) x${i.qty} — ${formatUZS(i.price * i.qty)}`
    ),
  ];
  if (receipt.addons.length > 0) {
    lines.push(`--- Qo‘shimchalar ---`);
    receipt.addons.forEach((a) => lines.push(`• ${a.name} — +${formatUZS(a.price)}`));
  }
  lines.push(
    `Yetkazish: ${receipt.delivery.fee === 0 ? 'Bepul' : formatUZS(receipt.delivery.fee)}`
  );
  lines.push(`JAMI: ${formatUZS(receipt.grandTotal)}`);
  return lines.join('\n');
}

interface ReceiptModalProps {
  order: OrderRecord | null;
  themeMode: ThemeMode;
  lang: LangCode;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (orderId: string) => void;
  onCancel: (orderId: string) => void;
  onDelete: (orderId: string) => void;
  onCopy: (order: OrderRecord) => void;
}

export function ReceiptModal({
  order,
  themeMode,
  lang,
  isAdmin,
  onClose,
  onEdit,
  onCancel,
  onDelete,
  onCopy,
}: ReceiptModalProps) {
  if (!order) return null;
  const isCancelled = order.status === 'Bekor qilindi';
  const editable = isAdmin || order.status === 'Yangi';
  const deletable = isAdmin || order.status === 'Yangi' || isCancelled;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto surface-card border rounded-3xl shadow-2xl p-5 sm:p-6 animate-fade-in">
        <div className="text-center pb-3 border-b border-dashed border-app">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-main">{order.orderId}</h2>
            <StatusBadge status={order.status} themeMode={themeMode} />
          </div>
          <p className="text-[11px] text-muted-app mt-0.5">{order.createdAt}</p>
        </div>

        <div className="py-3 space-y-1.5 text-xs border-b border-dashed border-app">
          <div className="flex justify-between">
            <span className="text-muted-app">{tText('Mijoz:', lang)}</span>
            <span className="font-semibold text-main">{order.customer.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-app">{tText('Telefon:', lang)}</span>
            <span className="font-semibold text-main">{order.customer.phone}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-app">{tText('Yetkazish:', lang)}</span>
            <span className="font-semibold text-main">{order.delivery.label}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-app shrink-0">{tText('Manzil:', lang)}</span>
            <span className="font-semibold text-main text-right">{order.customer.address}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-app">{tText('To‘lov:', lang)}</span>
            <span className="font-bold accent-text">{order.paymentMethod}</span>
          </div>
        </div>

        <div className="py-3 space-y-1.5 text-xs border-b border-dashed border-app tabular-nums">
          {order.items.map((i) => (
            <div key={i.id} className="flex justify-between">
              <span className="text-sub">
                {i.name} ×{i.qty}
              </span>
              <span className="font-semibold text-main">{formatUZS(i.price * i.qty, lang)}</span>
            </div>
          ))}
          {order.addons.map((a) => (
            <div key={a.id} className="flex justify-between accent-text">
              <span>+ {a.name}</span>
              <span className="font-semibold">+{formatUZS(a.price, lang)}</span>
            </div>
          ))}
          <div className="flex justify-between text-sub pt-1">
            <span>{tText('Yetkazish', lang)}</span>
            <span className="font-semibold">
              {order.delivery.fee === 0 ? 'Bepul' : formatUZS(order.delivery.fee, lang)}
            </span>
          </div>
          <div className="flex justify-between text-sm font-extrabold pt-1.5 border-t border-app-soft">
            <span className="text-main">{tText('Jami', lang)}</span>
            <span className="accent-text">{formatUZS(order.grandTotal, lang)}</span>
          </div>
        </div>

        {order.history.length > 0 && (
          <div className="mt-3 space-y-1.5 max-h-36 overflow-y-auto">
            {order.history.map((h) => (
              <div key={h.id} className="p-2 rounded-xl surface-muted border text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-main">{h.summary}</span>
                  <span className="text-[10px] text-muted-app shrink-0">{h.at}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-3.5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {editable ? (
              <button
                type="button"
                onClick={() => onEdit(order.orderId)}
                className="py-2 px-3 rounded-xl surface-muted border text-main text-xs font-bold"
              >
                Tahrirlash
              </button>
            ) : (
              <div />
            )}
            {!isCancelled && (isAdmin || order.status === 'Yangi') && (
              <button
                type="button"
                onClick={() => onCancel(order.orderId)}
                className="py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold"
              >
                Bekor qilish
              </button>
            )}
          </div>

          {deletable && (
            <button
              type="button"
              onClick={() => onDelete(order.orderId)}
              className="w-full py-2 px-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-bold"
            >
              Buyurtmani o‘chirish
            </button>
          )}

          <button
            type="button"
            onClick={() => onCopy(order)}
            className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-white text-xs sm:text-sm font-semibold"
          >
            {tText('Buyurtma matnini nusxalash', lang)}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-1.5 text-xs font-semibold text-muted-app hover:text-main"
          >
            {tText('Yopish', lang)}
          </button>
        </div>
      </div>
    </div>
  );
}

interface OrdersHistoryModalProps {
  open: boolean;
  onClose: () => void;
  orders: OrderRecord[];
  themeMode: ThemeMode;
  lang: LangCode;
  isAdmin: boolean;
  showAdminPinBox: boolean;
  onToggleAdmin: (pin: string) => void;
  onChangeStatus: (orderId: string, status: OrderStatus) => void;
  onOpenReceipt: (orderId: string) => void;
  onEditOrder: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
  onDeleteOrder: (orderId: string) => void;
}

export function OrdersHistoryModal({
  open,
  onClose,
  orders,
  themeMode,
  lang,
  isAdmin,
  showAdminPinBox,
  onToggleAdmin,
  onChangeStatus,
  onOpenReceipt,
  onEditOrder,
  onCancelOrder,
  onDeleteOrder,
}: OrdersHistoryModalProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [pin, setPin] = useState('');

  if (!open) return null;

  const filtered = orders.filter((ord) => {
    if (filter === 'active') return ord.status !== 'Bekor qilindi';
    if (filter === 'cancelled') return ord.status === 'Bekor qilindi';
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div>
            <h2 className="text-base font-bold text-main">
              {tText('Mening buyurtmalarim', lang)}
            </h2>
            <p className="text-xs text-muted-app">
              {isAdmin
                ? 'Admin rejimi faol · barcha buyurtmalarni boshqarish mumkin'
                : tText('Siz bergan buyurtmalar shu qurilmada saqlanadi', lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showAdminPinBox && (
          <div className="mt-3 p-2.5 rounded-2xl surface-card-alt border flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-main">
              Boshqaruv: {isAdmin ? 'Admin' : 'Mijoz'}
            </span>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => onToggleAdmin(ADMIN_PIN)}
                className="px-2.5 py-1 rounded-xl surface-muted border text-[11px] font-bold text-sub"
              >
                Admin rejimidan chiqish
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Admin PIN"
                  className="app-input w-28 px-2.5 py-1 rounded-xl border text-xs"
                />
                <button
                  type="button"
                  onClick={() => onToggleAdmin(pin)}
                  className="px-2.5 py-1 rounded-xl accent-fill text-white text-[11px] font-bold"
                >
                  Admin kirish
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 mt-3 mb-3">
          {[
            { id: 'all' as const, label: `${tText('Barchasi', lang)} (${orders.length})` },
            {
              id: 'active' as const,
              label: `${tText('Faol', lang)} (${
                orders.filter((o) => o.status !== 'Bekor qilindi').length
              })`,
            },
            {
              id: 'cancelled' as const,
              label: `${tText('Bekor qilingan', lang)} (${
                orders.filter((o) => o.status === 'Bekor qilindi').length
              })`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                filter === tab.id ? 'accent-fill text-white' : 'surface-muted border text-sub'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-app surface-card-alt rounded-2xl border">
              {tText('Bu filtr bo‘yicha buyurtmalar topilmadi.', lang)}
            </div>
          ) : (
            filtered.map((ord) => {
              const editable = isAdmin || ord.status === 'Yangi';
              const isCancelled = ord.status === 'Bekor qilindi';
              const deletable = isAdmin || ord.status === 'Yangi' || isCancelled;
              return (
                <div
                  key={ord.orderId}
                  className="p-3.5 rounded-2xl surface-card-alt border space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold text-main">
                          {ord.orderId}
                        </span>
                        <StatusBadge status={ord.status} themeMode={themeMode} />
                      </div>
                      <div className="text-[11px] text-muted-app mt-0.5">
                        {ord.createdAt} · {ord.delivery.label} · {ord.paymentMethod}
                      </div>
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold accent-text shrink-0 tabular-nums">
                      {formatUZS(ord.grandTotal, lang)}
                    </div>
                  </div>

                  <div className="text-xs text-sub">
                    {ord.customer.name} ({ord.customer.phone}) · {ord.customer.address}
                  </div>

                  <div className="text-xs text-main font-medium accent-soft-bg border accent-soft-border rounded-xl px-2.5 py-1.5">
                    {ord.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <label className="text-[11px] font-semibold text-muted-app shrink-0">
                        Holat:
                      </label>
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          onChangeStatus(ord.orderId, e.target.value as OrderStatus)
                        }
                        className="app-input flex-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-app-soft flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReceipt(ord.orderId);
                      }}
                      className="px-2.5 py-1.5 rounded-xl surface-muted border text-main text-xs font-semibold"
                    >
                      {tText('Chek va tarix', lang)}
                    </button>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {editable && (
                        <button
                          type="button"
                          onClick={() => onEditOrder(ord.orderId)}
                          className="px-2.5 py-1.5 rounded-xl accent-fill text-white text-xs font-semibold"
                        >
                          Tahrirlash
                        </button>
                      )}
                      {!isCancelled && (isAdmin || ord.status === 'Yangi') && (
                        <button
                          type="button"
                          onClick={() => onCancelOrder(ord.orderId)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold"
                        >
                          Bekor qilish
                        </button>
                      )}
                      {deletable && (
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(ord.orderId)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-semibold"
                        >
                          O‘chirish
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface EditOrderModalProps {
  order: OrderRecord | null;
  catalog: Product[];
  isAdmin: boolean;
  onClose: () => void;
  onSave: (
    orderId: string,
    draft: {
      items: OrderItem[];
      delivery: { id: string; label: string; fee: number };
      address: string;
      paymentMethod: string;
      status: OrderStatus;
      note: string;
    }
  ) => void;
}

export function EditOrderModal({
  order,
  catalog,
  isAdmin,
  onClose,
  onSave,
}: EditOrderModalProps) {
  const [items, setItems] = useState<OrderItem[]>(() => (order ? order.items.map((i) => ({ ...i })) : []));
  const [delivery, setDelivery] = useState(
    () =>
      order?.delivery || {
        id: 'courier_tashkent',
        label: 'Toshkent kuryer yetkazish',
        fee: 30000,
      }
  );
  const [address, setAddress] = useState(() => order?.customer.address || '');
  const [paymentMethod, setPaymentMethod] = useState(() => order?.paymentMethod || 'Click');
  const [status, setStatus] = useState<OrderStatus>(() => order?.status || 'Yangi');
  const [note, setNote] = useState('');
  const [selectedNewId, setSelectedNewId] = useState(() => catalog[0]?.id || '');

  if (!order) return null;

  const total = computeOrderTotal(items, order.addons, delivery);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    onSave(order.orderId, { items, delivery, address, paymentMethod, status, note });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <h2 className="text-base font-bold text-main">Tahrirlash · {order.orderId}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-3.5">
          <div className="divide-y divide-[var(--tg-border-soft)] rounded-2xl surface-card-alt border px-3">
            {items.map((item, idx) => (
              <div key={`${item.id}_${idx}`} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-main truncate">{item.name}</div>
                  <div className="text-[11px] text-muted-app">{formatUZS(item.price)}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev
                          .map((p, i) => (i === idx ? { ...p, qty: p.qty - 1 } : p))
                          .filter((p) => p.qty > 0)
                      )
                    }
                    className="w-7 h-7 rounded-lg surface-card border text-main font-bold text-xs"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-xs font-bold">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, qty: p.qty + 1 } : p))
                      )
                    }
                    className="w-7 h-7 rounded-lg accent-fill text-white font-bold text-xs"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>

          {catalog.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={selectedNewId}
                onChange={(e) => setSelectedNewId(e.target.value)}
                className="app-input flex-1 px-3 py-2 rounded-xl border text-xs"
              >
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    + {p.name} ({formatUZS(p.price)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const found = catalog.find((p) => p.id === selectedNewId);
                  if (!found) return;
                  setItems((prev) => {
                    const existing = prev.find((i) => i.id === found.id);
                    if (existing) {
                      return prev.map((i) =>
                        i.id === found.id ? { ...i, qty: i.qty + 1 } : i
                      );
                    }
                    return [
                      ...prev,
                      {
                        id: found.id,
                        name: found.name,
                        size: found.size,
                        price: found.price,
                        qty: 1,
                      },
                    ];
                  });
                }}
                className="px-3 py-2 rounded-xl accent-fill text-white text-xs font-bold shrink-0"
              >
                + Qo‘shish
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {DELIVERY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDelivery({ id: opt.id, label: opt.label, fee: opt.fee })}
                className={`p-2 rounded-xl border text-left text-xs ${
                  delivery.id === opt.id
                    ? 'accent-soft-bg accent-soft-border'
                    : 'surface-card border-app'
                }`}
              >
                <div className="font-bold text-main">{opt.label}</div>
                <div className="accent-text font-semibold">
                  {opt.fee === 0 ? 'Bepul' : formatUZS(opt.fee)}
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {PAYMENT_METHODS.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`py-2 px-2 rounded-xl border text-xs font-bold ${
                  paymentMethod === pm.id
                    ? 'accent-fill text-white border-transparent'
                    : 'surface-card text-sub border-app'
                }`}
              >
                {pm.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Manzil..."
            className="app-input w-full px-3 py-2 rounded-xl border text-xs"
          />

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="O‘zgarish sababi (ixtiyoriy)"
            className="app-input w-full px-3 py-2 rounded-xl border text-xs"
          />

          {isAdmin && (
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="app-input w-full px-3 py-2 rounded-xl border text-xs font-semibold"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl surface-muted border text-sub text-xs font-semibold"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={items.length === 0}
              className="glow-btn flex-1 py-2.5 px-4 rounded-xl accent-fill text-white text-xs sm:text-sm font-bold disabled:opacity-50"
            >
              Saqlash · {formatUZS(total)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  defaultName: string;
  defaultPhone: string;
  onSubmitSupport: (payload: {
    type: string;
    name: string;
    phone: string;
    message: string;
  }) => Promise<boolean>;
}

export function SupportModal({
  open,
  onClose,
  lang,
  defaultName,
  defaultPhone,
  onSubmitSupport,
}: SupportModalProps) {
  const [type, setType] = useState('Shikoyat');
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [message, setMessage] = useState('');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    if (name.trim().length < 2) {
      setErr(tText('Iltimos, ismingizni kiriting.', lang));
      return;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      setErr(tText('Iltimos, to‘g‘ri telefon raqam kiriting.', lang));
      return;
    }
    if (message.trim().length < 5) {
      setErr(tText('Iltimos, xabaringizni yozing.', lang));
      return;
    }

    setSending(true);
    const ok = await onSubmitSupport({
      type,
      name: name.trim(),
      phone: phone.trim(),
      message: message.trim(),
    });
    setSending(false);
    if (!ok) {
      setErr(tText('Xabar yuborilmadi. Qayta urinib ko‘ring.', lang));
      return;
    }
    setMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 animate-slide-up sm:animate-fade-in">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-main">
              {tText('Aloqa va shikoyat', lang)}
            </h2>
            <p className="text-xs text-muted-app">{tText('Biz bilan bog‘laning', lang)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <p className="text-xs font-bold text-main">
            {tText('Shikoyat yoki taklif yuborish', lang)}
          </p>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="app-input w-full px-3 py-2 rounded-xl border text-xs sm:text-sm"
          >
            <option value="Shikoyat">{tText('Shikoyat', lang)}</option>
            <option value="Taklif">{tText('Taklif', lang)}</option>
            <option value="Savol">{tText('Savol', lang)}</option>
          </select>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tText('Ismingiz *', lang)}
            className="app-input w-full px-3 py-2 rounded-xl border text-xs sm:text-sm"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={tText('Telefon (+998 90...) *', lang)}
            className="app-input w-full px-3 py-2 rounded-xl border text-xs sm:text-sm"
          />
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={tText('Xabaringiz *', lang)}
            className="app-input w-full px-3 py-2 rounded-xl border text-xs sm:text-sm"
          />
          {err && <p className="text-xs text-rose-500 font-semibold">{err}</p>}
          <button
            type="submit"
            disabled={sending}
            className="glow-btn w-full py-3 rounded-2xl accent-fill text-white text-sm font-bold disabled:opacity-60"
          >
            {sending ? tText('Yuborilmoqda…', lang) : tText('Yuborish', lang)}
          </button>
        </form>
      </div>
    </div>
  );
}

interface SheetSyncModalProps {
  open: boolean;
  onClose: () => void;
  plantsUrl: string;
  chinaUrl: string;
  onSaveAndSync: (plantsUrl: string, chinaUrl: string) => Promise<void>;
  onResetDefaults: () => void;
}

export function SheetSyncModal({
  open,
  onClose,
  plantsUrl,
  chinaUrl,
  onSaveAndSync,
  onResetDefaults,
}: SheetSyncModalProps) {
  const [pUrl, setPUrl] = useState(plantsUrl);
  const [cUrl, setCUrl] = useState(chinaUrl);
  const [syncing, setSyncing] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div>
            <h2 className="text-base font-bold text-main">Google Sheets orqali boshqarish</h2>
            <p className="text-xs text-muted-app">
              1-varaq (Asosiy katalog) va 2-varaq (Xitoy tovarlari) CSV havolalari
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5 pt-3.5">
          <div>
            <label className="block text-xs font-semibold text-sub mb-1">
              1-varaq CSV havolasi (Asosiy katalog)
            </label>
            <input
              type="url"
              value={pUrl}
              onChange={(e) => setPUrl(e.target.value)}
              className="app-input w-full px-3.5 py-2.5 rounded-xl border text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-sub mb-1">
              2-varaq CSV havolasi (Xitoy tovarlari)
            </label>
            <input
              type="url"
              value={cUrl}
              onChange={(e) => setCUrl(e.target.value)}
              className="app-input w-full px-3.5 py-2.5 rounded-xl border text-xs"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                await onSaveAndSync(pUrl, cUrl);
                setSyncing(false);
                onClose();
              }}
              className="glow-btn flex-1 py-2.5 px-4 rounded-xl accent-fill text-white text-xs font-bold"
            >
              {syncing ? 'Yangilanmoqda...' : 'Saqlash va yangilash'}
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                onClose();
              }}
              className="py-2.5 px-3.5 rounded-xl surface-muted border text-sub text-xs font-semibold"
            >
              Standart baza
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
