import { AddonItem, CatalogTab, DeliveryOption, OrderRecord, OrderStatus, PaymentMethod, Product } from '../types';

export const SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRdc5Zt3CaOc8ASX0u4QwWueAUI_ArGuNCRQG4fI-YFyOHuMSOqICTxNm4pOu4SwpQl3d1aiq-sngOW/pub?gid=1611300316&single=true&output=csv';
export const CHINA_SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRdc5Zt3CaOc8ASX0u4QwWueAUI_ArGuNCRQG4fI-YFyOHuMSOqICTxNm4pOu4SwpQl3d1aiq-sngOW/pub?gid=1474691640&single=true&output=csv';

export const SHEET_ID = '16x4tXOdqEFbZM0mjH1HUcp8NBSqbQ4d-wyGxSaur31Q';
export const TAB_GIDS: Record<CatalogTab, string> = {
  plants: '1611300316',
  china: '1474691640',
};

export const ADMIN_PIN = '7777';

export const STORAGE_KEYS = {
  CART: 'xonaki_gullar_cart_v2',
  ADDONS: 'xonaki_gullar_addons_v2',
  ORDERS: 'xonaki_gullar_orders_v3',
  CUSTOMER: 'xonaki_gullar_customer_v2',
  SHEET_URL: 'xonaki_gullar_sheet_csv_url_v1',
  CHINA_SHEET_URL: 'xonaki_gullar_china_sheet_csv_url_v1',
  CACHED_SHEET_PRODUCTS: 'xonaki_gullar_sheet_cache_v1',
  CACHED_CHINA_PRODUCTS: 'xonaki_gullar_china_sheet_cache_v1',
  ADMIN_UNLOCKED: 'xonaki_gullar_admin_unlocked_v1',
  ACTIVE_TAB: 'xonaki_gullar_active_tab_v1',
  THEME_MODE: 'aurelia_theme_v3',
  ACCENT_COLOR: 'aurelia_accent_v3',
  PARTICLES_ENABLED: 'xonaki_gullar_particles_v1',
  LANG: 'xonaki_lang',
  MEDIA_LINKS: 'aurelia_media_links_v1',
};

export const ORDER_STATUSES: {
  id: OrderStatus;
  label: string;
  lightBadge: string;
  darkBadge: string;
}[] = [
  {
    id: 'Yangi',
    label: 'Yangi',
    lightBadge: 'bg-sky-500/15 text-sky-700 border-sky-500/30',
    darkBadge: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
  },
  {
    id: 'Tasdiqlandi',
    label: 'Tasdiqlandi',
    lightBadge: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
    darkBadge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  },
  {
    id: 'Yetkazilmoqda',
    label: 'Yetkazilmoqda',
    lightBadge: 'bg-amber-500/15 text-amber-700 border-amber-500/30',
    darkBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
  },
  {
    id: 'Yakunlandi',
    label: 'Yakunlandi',
    lightBadge: 'bg-teal-600/15 text-teal-800 border-teal-600/30',
    darkBadge: 'bg-teal-400/20 text-teal-300 border-teal-400/30',
  },
  {
    id: 'Bekor qilindi',
    label: 'Bekor qilindi',
    lightBadge: 'bg-rose-500/15 text-rose-700 border-rose-500/30',
    darkBadge: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
  },
];

export const UPSELL_ADDONS: AddonItem[] = [
  {
    id: 'winter-thermal-pack',
    name: 'Issiq qishki qadoqlash',
    subtitle: 'Salqin havoda buyurtmani himoyalovchi qo‘shimcha qadoq',
    price: 25000,
    emoji: '🧥',
  },
  {
    id: 'universal-soil',
    name: 'Maxsus grunt (10 L) + o‘g‘it',
    subtitle: 'Ildiz rivoji va yashil barglar uchun ozuqali tuproq',
    price: 48000,
    emoji: '🌱',
  },
];

export const DELIVERY_OPTIONS: DeliveryOption[] = [
  {
    id: 'courier_tashkent',
    label: 'Toshkent kuryer yetkazish',
    meta: 'Himoya qadog‘ida • kelishilgan vaqtda',
    fee: 30000,
  },
  {
    id: 'pickup',
    label: 'Olib ketish',
    meta: 'Toshkent • oldindan kelishuv asosida',
    fee: 0,
  },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'Click', label: 'Click', badge: 'Tezkor' },
  { id: 'Payme', label: 'Payme', badge: 'Onlayn' },
  { id: 'Karta o‘tkazma', label: 'Karta o‘tkazma', badge: 'P2P / Chek' },
];

export const PRESET_COLORS = [
  { name: 'Yorqin Moviy', hex: '#0098ea' },
  { name: 'Osmon Feruza', hex: '#0891b2' },
  { name: 'Zumrad', hex: '#059669' },
  { name: 'Safir Ko‘k', hex: '#2563eb' },
  { name: 'Binafsha', hex: '#7c3aed' },
  { name: 'Oltin Qahrabo', hex: '#d97706' },
];

export function formatNowUz(): string {
  return new Date().toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseCSVRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = String(csvText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' && !inQuotes) {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

function normalizeCategoryId(rawCat: string, fallbackId: string): string {
  const slug = String(rawCat || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || fallbackId;
}

function normalizeImageUrl(u: string): string {
  if (!u) return '';
  const trimmed = String(u).trim();
  const driveMatch = trimmed.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/
  );
  if (driveMatch) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w800`;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function parsePriceNumber(rawPrice: string): number {
  const clean = String(rawPrice || '').trim().toLowerCase();
  if (!clean) return 0;
  const mingMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:ming|k)\b/);
  if (mingMatch) {
    const val = parseFloat(mingMatch[1].replace(',', '.'));
    return Number.isFinite(val) && val > 0 ? Math.round(val * 1000) : 0;
  }
  const digits = clean.replace(/[^\d]/g, '');
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function mapCSVToProducts(csvText: string, tabKey: CatalogTab): Product[] {
  const rows = parseCSVRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const idxOf = (names: string[], fallbackIdx: number) => {
    for (const n of names) {
      const foundIdx = headers.indexOf(n.toLowerCase().replace(/[^a-z0-9_]/g, ''));
      if (foundIdx !== -1) return foundIdx;
    }
    return fallbackIdx;
  };

  const iId = idxOf(['id', 'kod', 'code', 'sku'], -1);
  const iName = idxOf(['nomi', 'name', 'title', 'mahsulot', 'tovar', 'название'], 1);
  const iCat = idxOf(['kategoriya', 'category', 'tur', 'bolim', 'категория'], 2);
  const iPrice = idxOf(['price_uzs', 'narxi', 'price', 'narx', 'summa', 'цена'], 3);
  const iSize = idxOf(['size_label', 'olchami', 'olcham', 'ochami', 'size', 'hajmi', 'размер'], 4);
  const iStatus = idxOf(['stock_status', 'holati', 'status', 'holat', 'stock', 'qoldiq', 'наличие'], 5);
  const iImg = idxOf(['image_url', 'rasm', 'image', 'img', 'rasmi', 'url', 'foto', 'фото'], 6);
  const iDesc = idxOf(['description', 'tavsif', 'desc', 'izoh', 'описание'], 7);
  const iNr = idxOf(['name_ru'], -1);
  const iNe = idxOf(['name_en'], -1);
  const iDr = idxOf(['description_ru'], -1);
  const iDe = idxOf(['description_en'], -1);
  const iCr = idxOf(['category_ru'], -1);
  const iCe = idxOf(['category_en'], -1);

  const mapped: Product[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const name = (cols[iName] || cols[0] || '').trim();
    if (!name) continue;

    const rawId = iId !== -1 ? (cols[iId] || '').trim() : '';
    const rawCat = (cols[iCat] || '').trim();
    const catId = normalizeCategoryId(rawCat, tabKey === 'china' ? 'xitoy_tovarlar' : 'xonaki_gullar');
    const price = parsePriceNumber(cols[iPrice] || '');
    if (!price) continue;
    const size = (cols[iSize] || 'Standart').trim();
    const imageUrl = normalizeImageUrl((cols[iImg] || '').trim());
    const stockText = (cols[iStatus] || 'Mavjud').trim();
    const description = (
      cols[iDesc] || 'Saralangan mahsulot. Toshkent bo‘ylab yetkazib berish mavjud.'
    ).trim();

    const col = (i: number) => (i !== -1 ? (cols[i] || '').trim() : '');
    const prefix = tabKey === 'china' ? 'c_' : 'p_';
    const baseSlug =
      (rawId || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 40) || 'item';
    let safeId = prefix + baseSlug;
    if (mapped.some((m) => m.id === safeId)) safeId += '_' + r;

    const hint = `${rawCat} ${name}`.toLowerCase();
    const artKey: Product['artKey'] = /grunt|tuproq|soil/.test(hint)
      ? 'soil'
      : /tuvak|pot/.test(hint)
        ? 'pot'
        : /katta|fikus|ficus/.test(hint)
          ? 'fikus'
          : 'monstera';

    mapped.push({
      id: safeId,
      storeTab: tabKey,
      name,
      category: catId,
      categoryLabel: rawCat || (tabKey === 'china' ? 'Xitoy tovarlari' : 'Xonaki gullar'),
      size,
      price,
      stockText,
      imageUrl,
      artKey,
      light: 'Yorqin tarqoq yorug‘lik',
      watering: 'Parvarishga mos',
      inStock: !/tugagan|yo‘q|yo'q|yoq|sold|нет/i.test(stockText),
      description,
      tr: {
        ru: { name: col(iNr), description: col(iDr), category: col(iCr) },
        en: { name: col(iNe), description: col(iDe), category: col(iCe) },
      },
      careTip:
        tabKey === 'china'
          ? 'Buyurtma berishdan oldin o‘lcham va modelni tekshirib oling.'
          : 'O‘simlikni harorat keskin o‘zgarishidan asrang va tuproq namligini nazorat qiling.',
    });
  }
  return mapped;
}

export async function fetchCsvWithFallback(tabKey: CatalogTab, primaryUrl: string): Promise<string> {
  const gid = TAB_GIDS[tabKey];
  const base = `https://docs.google.com/spreadsheets/d/${SHEET_ID}`;
  const urls = [
    primaryUrl,
    `${base}/gviz/tq?tqx=out:csv&headers=1&gid=${gid}`,
    `${base}/export?format=csv&gid=${gid}`,
  ].filter(Boolean);

  let lastErr = 'fetch';
  for (const u of urls) {
    try {
      const res = await fetch(u + (u.includes('?') ? '&' : '?') + '_=' + Date.now(), {
        cache: 'no-store',
      });
      if (!res.ok) {
        lastErr = 'HTTP ' + res.status;
        continue;
      }
      const text = await res.text();
      if (/^\s*<(!doctype|html)/i.test(text)) {
        lastErr = 'Jadval ochiq emas (HTML)';
        continue;
      }
      if (text.trim()) return text;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'fetch';
    }
  }
  throw new Error(lastErr);
}

export function computeOrderTotal(
  items: { price: number; qty: number }[] = [],
  addons: { price: number }[] = [],
  delivery: { fee: number } | null = null
): number {
  const itemsSum = items.reduce((s, item) => s + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
  const addonsSum = addons.reduce((s, a) => s + (Number(a.price) || 0), 0);
  const fee = delivery ? Number(delivery.fee) || 0 : 0;
  return itemsSum + addonsSum + fee;
}

export function normalizeStoredOrders(rawOrders: unknown): OrderRecord[] {
  if (!Array.isArray(rawOrders)) return [];
  return rawOrders.map((ord: Partial<OrderRecord>) => {
    const status: OrderStatus = ord.status || 'Yangi';
    const items = Array.isArray(ord.items) ? ord.items : [];
    const addons = Array.isArray(ord.addons) ? ord.addons : [];
    const delivery = ord.delivery || {
      id: 'courier_tashkent',
      label: 'Toshkent kuryer yetkazish',
      fee: 30000,
    };
    const grandTotal =
      typeof ord.grandTotal === 'number'
        ? ord.grandTotal
        : computeOrderTotal(items, addons, delivery);
    const history =
      Array.isArray(ord.history) && ord.history.length > 0
        ? ord.history
        : [
            {
              id: 'h_init_' + (ord.orderId || Math.random().toString(36).slice(2, 7)),
              at: ord.createdAt || formatNowUz(),
              actor: 'Mijoz',
              summary: `Buyurtma yaratildi (${status})`,
              details: [`Boshlang‘ich summa: ${grandTotal} so‘m`, `To‘lov: ${ord.paymentMethod || 'Click'}`],
            },
          ];

    return {
      orderId: ord.orderId || `XG-${Date.now()}`,
      status,
      createdAt: ord.createdAt || formatNowUz(),
      updatedAt: ord.updatedAt || ord.createdAt || formatNowUz(),
      customer: ord.customer || { name: '', phone: '', address: 'Ko‘rsatilmagan' },
      delivery,
      paymentMethod: ord.paymentMethod || 'Click',
      items,
      addons,
      grandTotal,
      history,
      tg: ord.tg || null,
    };
  });
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v');
        return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeHttpUrl(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
