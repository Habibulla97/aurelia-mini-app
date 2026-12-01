import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Bot,
  CheckCircle2,
  Copy,
  FileJson,
  FileSpreadsheet,
  ImagePlus,
  Link2,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useEffect, useState } from 'react';
import {
  db,
  getSheetsAccessToken,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { formatUZS } from '../i18n';
import { SHEET_ID } from '../utils/catalog';

interface ParsedItem {
  name: string;
  categoryLabel: string;
  price: number;
  size: string;
  stockText: string;
  description: string;
  imageUrl: string;
}

interface SheetTabInfo {
  sheetId: number;
  title: string;
}

interface TelegramImportModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  getAuthToken: () => Promise<string | null>;
  onSignInGoogle: () => Promise<boolean | void>;
  onRefreshCatalog: () => Promise<void>;
  onToast: (msg: string) => void;
}

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var body = JSON.parse(e.postData.contents || "{}");
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheets()[0];
  var headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
  var items = body.products || [];
  items.forEach(function(item, idx) {
    var rowId = "tg_" + Date.now() + "_" + idx;
    var map = {
      id: rowId, nomi: item.name, kategoriya: item.categoryLabel,
      price_uzs: item.price, size_label: item.size || "Standart",
      stock_status: item.stockText || "Mavjud",
      image_url: item.imageUrl || "", description: item.description || ""
    };
    if (headers.length >= 4 && headers[0]) {
      sheet.appendRow(headers.map(function(h) {
        var key = String(h).toLowerCase().replace(/[^a-z0-9_]/g, "");
        return map[key] !== undefined ? map[key] : "";
      }));
    } else {
      sheet.appendRow([map.id, map.nomi, map.kategoriya, map.price_uzs, map.size_label, map.stock_status, map.image_url, map.description]);
    }
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export function TelegramImportModal({
  open,
  onClose,
  user,
  getAuthToken,
  onSignInGoogle,
  onRefreshCatalog,
  onToast,
}: TelegramImportModalProps) {
  const [mode, setMode] = useState<'text' | 'image' | 'channel' | 'json'>('text');
  const [textInput, setTextInput] = useState('');
  const [channelInput, setChannelInput] = useState('https://t.me/Xitoychina_original');
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [imageMimeType, setImageMimeType] = useState('image/jpeg');
  const [imageCaption, setImageCaption] = useState('');
  const [usdRate, setUsdRate] = useState(12800);
  const [cnyRate, setCnyRate] = useState(1800);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingSheets, setSavingSheets] = useState(false);
  const [settingWebhook, setSettingWebhook] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewItems, setPreviewItems] = useState<ParsedItem[]>([]);

  // Google Sheets OAuth state
  const [sheetTabs, setSheetTabs] = useState<SheetTabInfo[]>([]);
  const [selectedSheetTitle, setSelectedSheetTitle] = useState('');
  const [loadingTabs, setLoadingTabs] = useState(false);
  const [confirmSheetsWrite, setConfirmSheetsWrite] = useState(false);

  const sheetsToken = getSheetsAccessToken();
  const isAdminEmail =
    Boolean(user?.emailVerified) && user?.email === 'hamdamovhabibulla@gmail.com';
  const webhookUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/telegram/webhook` : '';

  useEffect(() => {
    if (!open || !sheetsToken) {
      setSheetTabs([]);
      setSelectedSheetTitle('');
      return;
    }

    let cancelled = false;
    setLoadingTabs(true);
    fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${sheetsToken}` },
      }
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { sheets?: Array<{ properties?: { sheetId?: number; title?: string } }> }) => {
        if (cancelled) return;
        const tabs = (data.sheets || [])
          .map((s) => ({
            sheetId: Number(s.properties?.sheetId || 0),
            title: String(s.properties?.title || '').trim(),
          }))
          .filter((t) => t.title.length > 0);
        setSheetTabs(tabs);
        if (tabs.length > 0) {
          setSelectedSheetTitle((prev) =>
            tabs.some((t) => t.title === prev) ? prev : tabs[0].title
          );
        }
      })
      .catch(() => {
        if (!cancelled) setSheetTabs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingTabs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, sheetsToken]);

  if (!open) return null;

  const getAdminHeaders = async (includeJson = true): Promise<Record<string, string>> => {
    const token = await getAuthToken();
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  const runParse = async (
    parseMode: 'text' | 'json' | 'channel' | 'image',
    content: string,
    imageBase64?: string,
    mimeType?: string
  ) => {
    setErrorMsg('');
    setConfirmSheetsWrite(false);
    setParsing(true);
    try {
      const res = await fetch('/api/telegram/parse', {
        method: 'POST',
        headers: await getAdminHeaders(true),
        body: JSON.stringify({
          mode: parseMode,
          content,
          imageBase64,
          mimeType,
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
      onToast(`${data.products.length} ta mahsulot AI orqali ajratildi`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setParsing(false);
    }
  };

  const handleImageFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Iltimos, faqat rasm yoki skrinshot (.png, .jpg, .webp) tanlang.');
      return;
    }
    if (file.size > 4_800_000) {
      setErrorMsg('Rasm hajmi 4.8 MB dan oshmasligi kerak.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setImagePreviewUrl(result);
        setImageMimeType(file.type || 'image/jpeg');
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleJsonUpload = (e: ChangeEvent<HTMLInputElement>) => {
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
      const res = await fetch('/api/telegram/pending', {
        headers: await getAdminHeaders(false),
      });
      const data = (await res.json()) as { products?: ParsedItem[]; error?: string };
      if (!res.ok) {
        throw new Error(data?.error || 'Admin ruxsati talab qilinadi');
      }
      const list = Array.isArray(data.products) ? data.products : [];
      if (list.length === 0) {
        setErrorMsg('Bot webhook orqali hozircha yangi mahsulot kelmagan.');
      } else {
        setPreviewItems(list);
        onToast(`${list.length} ta yangi bot xabari yuklandi`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Serverdan tekshirib bo‘lmadi');
    } finally {
      setParsing(false);
    }
  };

  const handleActivateWebhook = async () => {
    setErrorMsg('');
    setSettingWebhook(true);
    try {
      const res = await fetch('/api/telegram/setup-webhook', {
        method: 'POST',
        headers: await getAdminHeaders(true),
        body: JSON.stringify({ webhookUrl }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Webhook ulanmadi');
      }
      onToast('Telegram Bot webhook muvaffaqiyatli ulandi');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Webhook xatosi');
    } finally {
      setSettingWebhook(false);
    }
  };

  const handleWriteToGoogleSheets = async () => {
    const token = getSheetsAccessToken();
    if (!token) {
      setErrorMsg('Avval "Google Sheets ulash" tugmasini bosib ruxsat bering.');
      return;
    }
    if (!selectedSheetTitle) {
      setErrorMsg('Google Sheets varag‘ini tanlang.');
      return;
    }
    if (previewItems.length === 0) return;

    setSavingSheets(true);
    setErrorMsg('');
    try {
      const rangeHeader = `${selectedSheetTitle}!1:1`;
      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(rangeHeader)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!headerRes.ok) {
        throw new Error(`Google Sheets o‘qishda xato (${headerRes.status}). Qayta kiring.`);
      }
      const headerData = (await headerRes.json()) as { values?: string[][] };
      const headers = (headerData.values?.[0] || []).map((h) =>
        String(h).toLowerCase().replace(/[^a-z0-9_]/g, '')
      );

      const rowsToAppend = previewItems.map((item, idx) => {
        const rowId = `tg_${Date.now()}_${idx}`;
        const fieldMap: Record<string, string | number> = {
          id: rowId,
          kod: rowId,
          nomi: item.name,
          name: item.name,
          title: item.name,
          mahsulot: item.name,
          tovar: item.name,
          kategoriya: item.categoryLabel,
          category: item.categoryLabel,
          tur: item.categoryLabel,
          price_uzs: item.price,
          narxi: item.price,
          price: item.price,
          narx: item.price,
          size_label: item.size || 'Standart',
          olchami: item.size || 'Standart',
          size: item.size || 'Standart',
          stock_status: item.stockText || 'Mavjud',
          holati: item.stockText || 'Mavjud',
          status: item.stockText || 'Mavjud',
          image_url: item.imageUrl || '',
          rasm: item.imageUrl || '',
          image: item.imageUrl || '',
          description: item.description || '',
          tavsif: item.description || '',
        };

        if (headers.length >= 4) {
          return headers.map((h) => (fieldMap[h] !== undefined ? fieldMap[h] : ''));
        }
        return [
          rowId,
          item.name,
          item.categoryLabel,
          item.price,
          item.size || 'Standart',
          item.stockText || 'Mavjud',
          item.imageUrl || '',
          item.description || '',
        ];
      });

      const appendRange = `${selectedSheetTitle}!A1`;
      const appendRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: rowsToAppend }),
        }
      );

      if (!appendRes.ok) {
        const errBody = await appendRes.text();
        throw new Error(`Google Sheets yozishda xato (${appendRes.status}): ${errBody.slice(0, 120)}`);
      }

      await fetch('/api/telegram/clear-pending', {
        method: 'POST',
        headers: await getAdminHeaders(false),
      }).catch(() => {});
      await onRefreshCatalog();
      onToast(`${previewItems.length} ta mahsulot "${selectedSheetTitle}" jadvaliga yozildi!`);
      setConfirmSheetsWrite(false);
      setPreviewItems([]);
      setTextInput('');
      setImagePreviewUrl('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sheets yozishda xato');
    } finally {
      setSavingSheets(false);
    }
  };

  const handleSaveToFirestore = async () => {
    if (!user || !isAdminEmail) {
      setErrorMsg('Ilova bazasiga saqlash uchun admin Gmail hisobi bilan kiring.');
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
            .slice(0, 48) || 'asosiy_katalog';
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
            imageUrl:
              item.imageUrl && /^https?:\/\/.+/.test(item.imageUrl)
                ? item.imageUrl.slice(0, 500)
                : '',
            description: (item.description || 'Saralangan sifatli mahsulot.').slice(0, 500),
            source: 'telegram_import',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
      }

      await fetch('/api/telegram/clear-pending', {
        method: 'POST',
        headers: await getAdminHeaders(false),
      }).catch(() => {});
      onToast(`${previewItems.length} ta tovar katalogga saqlandi`);
      setPreviewItems([]);
      setTextInput('');
      setImagePreviewUrl('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 animate-slide-up sm:animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl surface-muted border flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-main" />
            </div>
            <div>
              <h2 className="text-base font-bold text-main">
                Aurelia · AI Katalog & Google Sheets
              </h2>
              <p className="text-[11px] text-muted-app">
                Telegram havola, xabar yoki skrinshotni AI orqali Google Sheets va ilovaga joylash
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
          {/* Google Sheets OAuth Connection Card */}
          <div className="p-3 rounded-2xl surface-card-alt border flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-main shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-main truncate">
                  {sheetsToken
                    ? `Google Sheets ulandi (${user?.email || 'OAuth faol'})`
                    : 'Google Sheets ulanmagan'}
                </div>
                <div className="text-[11px] text-muted-app truncate">
                  {sheetsToken
                    ? loadingTabs
                      ? 'Varaqlar yuklanmoqda...'
                      : `${sheetTabs.length} ta varaq aniqlandi`
                    : 'AI natijalarini bevosita jadvalga yozish uchun Google bilan kiring'}
                </div>
              </div>
            </div>
            {sheetsToken ? (
              <span className="px-2.5 py-1 rounded-xl surface-muted border text-[11px] font-bold text-main flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Faol</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="glow-btn px-3 py-1.5 rounded-xl accent-fill text-xs font-bold"
              >
                Google Sheets ulash
              </button>
            )}
          </div>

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

          {/* 4 Input Mode Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl surface-muted border">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'text' ? 'accent-fill' : 'text-sub'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Matn / Link</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'image' ? 'accent-fill' : 'text-sub'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Skrinshot</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('channel')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'channel' ? 'accent-fill' : 'text-sub'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Kanal & Bot</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('json')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                mode === 'json' ? 'accent-fill' : 'text-sub'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>TG JSON</span>
            </button>
          </div>

          {mode === 'text' && (
            <div className="space-y-2.5">
              <p className="text-xs text-sub">
                Kanaldan nusxalangan xabarni yoki aniq post havolasini (masalan,{' '}
                <code>https://t.me/kanal/123</code>) joylang — AI avtomatik tahlil qiladi:
              </p>
              <textarea
                rows={5}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={`Masalan:\n1) Simisiz naushnik Pro 2, narxi 18$\n2) https://t.me/kanal_nomi/456`}
                className="app-input w-full p-3 rounded-2xl border text-xs sm:text-sm"
              />
              <button
                type="button"
                disabled={parsing || !textInput.trim()}
                onClick={() => runParse('text', textInput)}
                className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-xs sm:text-sm font-bold disabled:opacity-50"
              >
                {parsing ? 'AI tahlil qilmoqda...' : 'AI bilan qayta ishlash'}
              </button>
            </div>
          )}

          {mode === 'image' && (
            <div className="space-y-3 p-4 rounded-2xl surface-card-alt border">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <label className="glow-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl surface-muted border text-xs font-bold text-main cursor-pointer shrink-0">
                  <ImagePlus className="w-4 h-4" />
                  <span>Skrinshot / rasm tanlash</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-muted-app">
                  Telegram post skrinshoti yoki mahsulot rasmidan narx va nomini AI o‘qib oladi
                </span>
              </div>

              {imagePreviewUrl && (
                <div className="space-y-2.5">
                  <img
                    src={imagePreviewUrl}
                    alt="Tanlangan skrinshot"
                    className="max-h-56 rounded-2xl border border-app-soft mx-auto object-contain bg-black/5"
                  />
                  <input
                    type="text"
                    value={imageCaption}
                    onChange={(e) => setImageCaption(e.target.value)}
                    placeholder="Qo‘shimcha izoh (masalan: narxi dollar yoki so‘mda) — ixtiyoriy"
                    className="app-input w-full px-3 py-2 rounded-xl border text-xs"
                  />
                  <button
                    type="button"
                    disabled={parsing}
                    onClick={() =>
                      runParse('image', imageCaption, imagePreviewUrl, imageMimeType)
                    }
                    className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-xs sm:text-sm font-bold disabled:opacity-50"
                  >
                    {parsing ? 'AI rasmni o‘qimoqda...' : 'Skrinshotdan AI bilan ajratish'}
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'json' && (
            <div className="space-y-3 p-4 rounded-2xl surface-card-alt border text-center">
              <Upload className="w-7 h-7 text-main mx-auto" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-main">
                  Telegram Desktop → Export chat history → JSON (`result.json`)
                </p>
                <p className="text-[11px] text-muted-app">
                  Guruhdagi oxirgi mahsulot postlari avtomatik o‘qib olinadi.
                </p>
              </div>
              <label className="glow-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl accent-fill text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{parsing ? 'Yuklanmoqda...' : 'result.json faylini tanlash'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {mode === 'channel' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-sub">
                  Ochiq Telegram kanal yoki aniq post havolasi (`t.me/kanal` yoki `t.me/kanal/123`)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    placeholder="https://t.me/kanal/123"
                    className="app-input flex-1 px-3 py-2 rounded-xl border text-xs"
                  />
                  <button
                    type="button"
                    disabled={parsing}
                    onClick={() => runParse('channel', channelInput)}
                    className="glow-btn px-4 py-2 rounded-xl accent-fill text-xs font-bold shrink-0"
                  >
                    {parsing ? 'O‘qilmoqda...' : 'O‘qish'}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl surface-card-alt border space-y-2.5">
                <div className="text-xs font-bold text-main">
                  24/7 Bot → AI → Google Sheets Avtomatizatsiyasi
                </div>
                <p className="text-[11px] text-muted-app leading-relaxed">
                  Botga xabar, post havolasi yoki skrinshot tashlasangiz — AI tahlil qilib
                  avtomatik Google Sheets jadvaliga yozadi:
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

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={settingWebhook}
                    onClick={handleActivateWebhook}
                    className="glow-btn px-3 py-1.5 rounded-xl accent-fill text-xs font-bold flex items-center gap-1.5"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>{settingWebhook ? 'Ulanmoqda...' : 'Bot Webhookni 1-bosishda ulash'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={pullBotPending}
                    className="px-3 py-1.5 rounded-xl surface-muted border text-xs font-semibold text-main flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Bot xabarlarini tekshirish</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET).catch(() => {});
                      onToast('Google Apps Script kodi nusxalandi');
                    }}
                    className="px-3 py-1.5 rounded-xl surface-muted border text-xs font-semibold text-main flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sheets Apps Script nusxalash</span>
                  </button>
                </div>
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
            <div className="space-y-3 pt-2 border-t border-app-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-main">
                  Tayyor mahsulotlar ({previewItems.length} ta)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewItems([]);
                    setConfirmSheetsWrite(false);
                  }}
                  className="text-[11px] text-rose-500 font-semibold"
                >
                  Tozalash
                </button>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                {previewItems.map((item, idx) => (
                  <div
                    key={`${item.name}_${idx}`}
                    className="p-2.5 rounded-xl surface-card-alt border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-main truncate">{item.name}</div>
                      <div className="text-[11px] text-muted-app">
                        {item.categoryLabel} · {item.size} ·{' '}
                        <span className="font-bold text-main tabular-nums">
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

              {/* Google Sheets Target Selector + Explicit Confirmation Step */}
              {sheetsToken && sheetTabs.length > 0 && (
                <div className="p-3 rounded-2xl surface-card-alt border space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-main">
                      Google Sheets varag‘i:
                    </label>
                    <select
                      value={selectedSheetTitle}
                      onChange={(e) => {
                        setSelectedSheetTitle(e.target.value);
                        setConfirmSheetsWrite(false);
                      }}
                      className="app-input px-2.5 py-1.5 rounded-xl border text-xs font-semibold"
                    >
                      {sheetTabs.map((tab) => (
                        <option key={tab.sheetId} value={tab.title}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!confirmSheetsWrite ? (
                    <button
                      type="button"
                      onClick={() => setConfirmSheetsWrite(true)}
                      className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Google Sheets&apos;ga yozish ({previewItems.length} qator)</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl surface-card border space-y-2">
                      <p className="text-[11px] font-semibold text-main">
                        Tasdiqlaysizmi? {previewItems.length} ta mahsulot «{selectedSheetTitle}»
                        jadvaliga qo‘shiladi va Mini App yangilanadi.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmSheetsWrite(false)}
                          className="px-3 py-1.5 rounded-xl surface-muted border text-xs font-semibold text-sub"
                        >
                          Bekor qilish
                        </button>
                        <button
                          type="button"
                          disabled={savingSheets}
                          onClick={handleWriteToGoogleSheets}
                          className="glow-btn flex-1 py-1.5 px-3 rounded-xl accent-fill text-xs font-bold"
                        >
                          {savingSheets ? 'Yozilmoqda...' : 'Tasdiqlash va yozish'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Direct Firestore Save (Admin fallback or mirror) */}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToFirestore}
                className="glow-btn w-full py-2.5 px-4 rounded-2xl surface-muted border text-main text-xs sm:text-sm font-bold"
              >
                {saving
                  ? 'Saqlanmoqda...'
                  : `Ilovaning tezkor katalogiga saqlash (${previewItems.length} ta)`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
