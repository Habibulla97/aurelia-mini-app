import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Bot,
  CheckCircle2,
  Copy,
  FileJson,
  Link2,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatUZS } from '../i18n';

interface ParsedItem {
  name: string;
  categoryLabel: string;
  price: number;
  size: string;
  stockText: string;
  description: string;
  imageUrl: string;
}

interface TelegramImportModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  onSignInGoogle: () => Promise<boolean | void>;
  onToast: (msg: string) => void;
}

export function TelegramImportModal({
  open,
  onClose,
  user,
  onSignInGoogle,
  onToast,
}: TelegramImportModalProps) {
  const [mode, setMode] = useState<'text' | 'json' | 'channel'>('text');
  const [textInput, setTextInput] = useState('');
  const [channelInput, setChannelInput] = useState('https://t.me/Xitoychina_original');
  const [usdRate, setUsdRate] = useState(12800);
  const [cnyRate, setCnyRate] = useState(1800);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewItems, setPreviewItems] = useState<ParsedItem[]>([]);

  if (!open) return null;

  const isAdminEmail =
    Boolean(user?.emailVerified) && user?.email === 'hamdamovhabibulla@gmail.com';
  const webhookUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/telegram/webhook` : '';

  const runParse = async (parseMode: 'text' | 'json' | 'channel', content: string) => {
    setErrorMsg('');
    setParsing(true);
    try {
      const res = await fetch('/api/telegram/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: parseMode,
          content,
          usdRate,
          cnyRate,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        products?: ParsedItem[];
        error?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.products)) {
        throw new Error(data.error || 'Tahlil qilishda xatolik');
      }
      setPreviewItems(data.products);
      onToast(`${data.products.length} ta mahsulot ajratib olindi`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setParsing(false);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        runParse('json', result);
      }
    };
    reader.readAsText(file);
  };

  const pullBotPending = async () => {
    setErrorMsg('');
    setParsing(true);
    try {
      const res = await fetch('/api/telegram/pending');
      const data = (await res.json()) as { products?: ParsedItem[] };
      const list = Array.isArray(data.products) ? data.products : [];
      if (list.length === 0) {
        setErrorMsg('Bot webhook orqali hozircha yangi mahsulot kelmagan.');
      } else {
        setPreviewItems(list);
        onToast(`${list.length} ta yangi bot xabari yuklandi`);
      }
    } catch {
      setErrorMsg('Serverdan tekshirib bo‘lmadi');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveToCatalog = async () => {
    if (!user || !isAdminEmail) {
      setErrorMsg('Katalogga saqlash uchun admin Gmail hisobi bilan kiring.');
      return;
    }
    if (previewItems.length === 0) return;

    setSaving(true);
    setErrorMsg('');
    try {
      for (let i = 0; i < previewItems.length; i++) {
        const item = previewItems[i];
        const slug = item.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 32);
        const productId = `tg_${slug || 'item'}_${Date.now()}_${i}`;
        const catSlug =
          item.categoryLabel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 48) || 'xitoy_tovarlar';
        const docPath = `chinaProducts/${productId}`;

        try {
          await setDoc(doc(db, 'chinaProducts', productId), {
            id: productId,
            ownerId: user.uid,
            name: item.name.slice(0, 140),
            category: catSlug,
            categoryLabel: item.categoryLabel.slice(0, 80),
            price: Math.max(1, Math.round(item.price)),
            size: (item.size || 'Standart').slice(0, 64),
            stockText: item.stockText === 'Tugagan' ? 'Tugagan' : 'Mavjud',
            inStock: item.stockText !== 'Tugagan',
            imageUrl: item.imageUrl && /^https?:\/\/.+/.test(item.imageUrl) ? item.imageUrl.slice(0, 500) : '',
            description: (item.description || 'Xitoydan keltirilgan sifatli mahsulot.').slice(0, 500),
            source: 'telegram_import',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
      }

      await fetch('/api/telegram/clear-pending', { method: 'POST' }).catch(() => {});
      onToast(`${previewItems.length} ta tovar "Xitoy tovarlari"ga saqlandi`);
      setPreviewItems([]);
      setTextInput('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 accent-text" />
            <div>
              <h2 className="text-base font-bold text-main">
                Telegramdan Xitoy tovarlarini yuklash (Gemini AI)
              </h2>
              <p className="text-[11px] text-muted-app">
                @Xitoychina_original postlarini avtomatik tahlil qilib katalogga joylash
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 pt-4">
          {/* Admin Verification Status */}
          {!isAdminEmail && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-sub">
                Katalogga saqlash uchun admin Gmail (`hamdamovhabibulla@gmail.com`) orqali kiring.
              </div>
              <button
                type="button"
                onClick={onSignInGoogle}
                className="glow-btn px-3 py-1.5 rounded-xl accent-fill text-white text-xs font-bold"
              >
                Admin Gmail kirish
              </button>
            </div>
          )}

          {isAdminEmail && (
            <div className="p-2.5 rounded-xl accent-soft-bg border accent-soft-border flex items-center gap-2 text-xs accent-text font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Admin tasdiqlandi: {user?.email}</span>
            </div>
          )}

          {/* Currency Rates */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-sub mb-1">
                1 USD ($) kursi (so‘m)
              </label>
              <input
                type="number"
                value={usdRate}
                onChange={(e) => setUsdRate(Number(e.target.value) || 12800)}
                className="app-input w-full px-3 py-2 rounded-xl border text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-sub mb-1">
                1 Yuan (¥) kursi (so‘m)
              </label>
              <input
                type="number"
                value={cnyRate}
                onChange={(e) => setCnyRate(Number(e.target.value) || 1800)}
                className="app-input w-full px-3 py-2 rounded-xl border text-xs tabular-nums"
              />
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl surface-muted border">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'text' ? 'accent-fill text-white' : 'text-sub'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Matn / Postlar</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('json')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'json' ? 'accent-fill text-white' : 'text-sub'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Telegram JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('channel')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'channel' ? 'accent-fill text-white' : 'text-sub'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Kanal & Bot</span>
            </button>
          </div>

          {mode === 'text' && (
            <div className="space-y-2.5">
              <p className="text-xs text-sub">
                Guruhdagi tovar postlarini nusxalab shu yerga tashlang — Gemini AI nomi, narxi ($
                yoki so‘mda), o‘lchami va kategoriyasini avtomatik ajratadi:
              </p>
              <textarea
                rows={5}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={`Masalan:\n1) Qishki kurtka erkaklar uchun M-XXL, narxi 18$\n2) Ayollar krasovkasi 36-40 razmer, 240 ming so'm`}
                className="app-input w-full p-3 rounded-2xl border text-xs sm:text-sm"
              />
              <button
                type="button"
                disabled={parsing || !textInput.trim()}
                onClick={() => runParse('text', textInput)}
                className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-white text-xs sm:text-sm font-bold disabled:opacity-50"
              >
                {parsing ? 'Gemini tahlil qilmoqda...' : 'Gemini bilan qayta ishlash'}
              </button>
            </div>
          )}

          {mode === 'json' && (
            <div className="space-y-3 p-4 rounded-2xl surface-card-alt border text-center">
              <Upload className="w-7 h-7 accent-text mx-auto" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-main">
                  Telegram Desktop → Export chat history → JSON (`result.json`)
                </p>
                <p className="text-[11px] text-muted-app">
                  Guruhdagi oxirgi mahsulot postlari avtomatik o‘qib olinadi.
                </p>
              </div>
              <label className="glow-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl accent-fill text-white text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{parsing ? 'Yuklanmoqda...' : 'result.json faylini tanlash'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {mode === 'channel' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-sub">
                  Ochiq Telegram kanal havolasi
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    className="app-input flex-1 px-3 py-2 rounded-xl border text-xs"
                  />
                  <button
                    type="button"
                    disabled={parsing}
                    onClick={() => runParse('channel', channelInput)}
                    className="glow-btn px-4 py-2 rounded-xl accent-fill text-white text-xs font-bold shrink-0"
                  >
                    {parsing ? 'Yuklanmoqda...' : 'O‘qish'}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-2xl surface-card-alt border space-y-2">
                <div className="text-xs font-bold text-main">
                  Jonli Bot Webhook (yangi postlarni avtomatik olish)
                </div>
                <p className="text-[11px] text-muted-app">
                  Guruhga admin qilingan Telegram Bot webhook manzilini quyidagiga ulang:
                </p>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 surface-card px-2.5 py-1.5 rounded-xl border text-[11px] text-main truncate">
                    {webhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                      onToast('Webhook manzili nusxalandi');
                    }}
                    className="p-2 rounded-xl surface-muted border text-sub"
                    title="Nusxalash"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={pullBotPending}
                  className="px-3 py-1.5 rounded-xl surface-muted border text-xs font-semibold text-main flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Botdan kelgan tovarlarni tekshirish</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Extracted Preview List */}
          {previewItems.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-app-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-main">
                  Tayyor mahsulotlar ({previewItems.length} ta)
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewItems([])}
                  className="text-[11px] text-rose-500 font-semibold"
                >
                  Tozalash
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {previewItems.map((item, idx) => (
                  <div
                    key={`${item.name}_${idx}`}
                    className="p-2.5 rounded-xl surface-card-alt border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-main truncate">{item.name}</div>
                      <div className="text-[11px] text-muted-app">
                        {item.categoryLabel} · {item.size} ·{' '}
                        <span className="font-bold accent-text tabular-nums">
                          {formatUZS(item.price)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 shrink-0"
                      title="Olib tashlash"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToCatalog}
                className="glow-btn w-full py-3 px-4 rounded-2xl accent-fill text-white text-xs sm:text-sm font-bold"
              >
                {saving
                  ? 'Saqlanmoqda...'
                  : `"Xitoy tovarlari" katalogiga saqlash (${previewItems.length} ta)`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
