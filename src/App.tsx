import { GoogleAuthProvider, User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  Bot,
  Globe,
  LayoutGrid,
  MessageCircle,
  Moon,
  Palette,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Table2,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { ProductImage } from './components/BotanicalArt';
import { CartCheckoutModal } from './components/CartCheckoutModal';
import { GamesArcadeModal } from './components/GamesArcadeModal';
import { GeminiChatDrawer } from './components/GeminiChatDrawer';
import { MediaHubSection } from './components/MediaHubSection';
import {
  buildOrderSummaryText,
  EditOrderModal,
  OrdersHistoryModal,
  ReceiptModal,
  SheetSyncModal,
  SupportModal,
} from './components/OrdersModals';
import { ParticleBackground } from './components/ParticleBackground';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SlidingProductRow } from './components/SlidingProductRow';
import { TelegramImportModal } from './components/TelegramImportModal';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  setSheetsAccessToken,
} from './firebase';
import {
  formatUZS,
  getProductCategoryLabel,
  getProductDesc,
  getProductTitle,
  tText,
} from './i18n';
import {
  CatalogTab,
  LangCode,
  OrderItem,
  OrderRecord,
  OrderStatus,
  Product,
  StoreTab,
  ThemeMode,
} from './types';
import {
  CHINA_SHEET_CSV_URL,
  computeOrderTotal,
  DELIVERY_OPTIONS,
  fetchCsvWithFallback,
  formatNowUz,
  mapCSVToProducts,
  normalizeStoredOrders,
  SHEET_CSV_URL,
  STORAGE_KEYS,
  UPSELL_ADDONS,
} from './utils/catalog';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        platform?: string;
        colorScheme?: 'light' | 'dark';
        initDataUnsafe?: {
          user?: {
            id: number;
            username?: string;
            first_name?: string;
            last_name?: string;
            language_code?: string;
          };
        };
        HapticFeedback?: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
          notificationOccurred: (type: 'success' | 'warning' | 'error') => void;
        };
        ready?: () => void;
        expand?: () => void;
        openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
      };
    };
  }
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadStr(key: string, fallback: string): string {
  try {
    const val = localStorage.getItem(key);
    return val && val.trim() ? val.trim() : fallback;
  } catch {
    return fallback;
  }
}

function isUrlAdminParam(): boolean {
  try {
    return new URLSearchParams(window.location.search || '').get('admin') === '1';
  } catch {
    return false;
  }
}

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '24, 24, 27';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '24, 24, 27';
  return `${r}, ${g}, ${b}`;
}

function adjustHexBrightness(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, parseInt(clean.slice(0, 2), 16) + delta));
  const g = Math.min(255, Math.max(0, parseInt(clean.slice(2, 4), 16) + delta));
  const b = Math.min(255, Math.max(0, parseInt(clean.slice(4, 6), 16) + delta));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = loadStr(STORAGE_KEYS.THEME_MODE, '');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [accentColor, setAccentColor] = useState<string>(() => {
    const saved = loadStr(STORAGE_KEYS.ACCENT_COLOR, '#18181b');
    return /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : '#18181b';
  });

  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(() => {
    return loadStr(STORAGE_KEYS.PARTICLES_ENABLED, '1') !== '0';
  });

  const [lang, setLang] = useState<LangCode>(() => {
    const saved = loadStr(STORAGE_KEYS.LANG, '');
    if (saved === 'ru' || saved === 'en' || saved === 'uz') return saved;
    const code = (
      window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code ||
      navigator.language ||
      ''
    )
      .slice(0, 2)
      .toLowerCase();
    return code === 'ru' ? 'ru' : code === 'en' ? 'en' : 'uz';
  });

  const [activeTab, setActiveTab] = useState<StoreTab>(() => {
    const saved = loadStr(STORAGE_KEYS.ACTIVE_TAB, 'plants');
    return saved === 'china' ? 'china' : 'plants';
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [plantsProducts, setPlantsProducts] = useState<Product[]>(() =>
    loadJSON<Product[]>(STORAGE_KEYS.CACHED_SHEET_PRODUCTS, [])
  );
  const [chinaProducts, setChinaProducts] = useState<Product[]>(() =>
    loadJSON<Product[]>(STORAGE_KEYS.CACHED_CHINA_PRODUCTS, [])
  );
  const [firestoreChinaProducts, setFirestoreChinaProducts] = useState<Product[]>([]);
  const [loadStatus, setLoadStatus] = useState<Record<CatalogTab, 'loading' | 'ok' | 'error'>>({
    plants: loadJSON<Product[]>(STORAGE_KEYS.CACHED_SHEET_PRODUCTS, []).length > 0 ? 'ok' : 'loading',
    china: loadJSON<Product[]>(STORAGE_KEYS.CACHED_CHINA_PRODUCTS, []).length > 0 ? 'ok' : 'loading',
  });

  const [plantsCsvUrl, setPlantsCsvUrl] = useState<string>(() =>
    isUrlAdminParam() ? loadStr(STORAGE_KEYS.SHEET_URL, SHEET_CSV_URL) : SHEET_CSV_URL
  );
  const [chinaCsvUrl, setChinaCsvUrl] = useState<string>(() =>
    isUrlAdminParam() ? loadStr(STORAGE_KEYS.CHINA_SHEET_URL, CHINA_SHEET_CSV_URL) : CHINA_SHEET_CSV_URL
  );

  const [cart, setCart] = useState<Record<string, number>>(() =>
    loadJSON<Record<string, number>>(STORAGE_KEYS.CART, {})
  );
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>(() =>
    loadJSON<Record<string, boolean>>(STORAGE_KEYS.ADDONS, {})
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    normalizeStoredOrders(loadJSON(STORAGE_KEYS.ORDERS, []))
  );

  const [deliveryType, setDeliveryType] = useState('courier_tashkent');
  const [paymentMethod, setPaymentMethod] = useState('Click');
  const [customerName, setCustomerName] = useState(
    () => loadJSON<{ name?: string }>(STORAGE_KEYS.CUSTOMER, {}).name || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => loadJSON<{ phone?: string }>(STORAGE_KEYS.CUSTOMER, {}).phone || ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    () => loadJSON<{ address?: string }>(STORAGE_KEYS.CUSTOMER, {}).address || ''
  );

  // Firebase Auth & Server-Verified Admin state (in-memory only, never localStorage)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthModalOpen, setAdminAuthModalOpen] = useState(() => isUrlAdminParam());
  const brandTapTimesRef = useRef<number[]>([]);

  const isAdminGoogle =
    Boolean(user?.emailVerified) && user?.email === 'hamdamovhabibulla@gmail.com';
  const isAdmin = Boolean(adminToken) || isAdminGoogle;

  // Modals & Toast
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [editOrderId, setEditOrderId] = useState<string | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [tgImportOpen, setTgImportOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const haptic = useCallback((type: 'light' | 'medium' | 'success' | 'warning' | 'error' = 'light') => {
    try {
      const hf = window.Telegram?.WebApp?.HapticFeedback;
      if (!hf) return;
      if (type === 'success' || type === 'warning' || type === 'error') {
        hf.notificationOccurred(type);
      } else {
        hf.impactOccurred(type);
      }
    } catch {
      // ignore
    }
  }, []);

  // Apply theme & custom accent color CSS variables
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    document.documentElement.style.setProperty('--tg-accent', accentColor);
    document.documentElement.style.setProperty(
      '--tg-accent-hover',
      adjustHexBrightness(accentColor, themeMode === 'dark' ? 18 : 12)
    );
    document.documentElement.style.setProperty('--tg-accent-rgb', hexToRgbTuple(accentColor));

    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, themeMode);
      localStorage.setItem(STORAGE_KEYS.ACCENT_COLOR, accentColor);
      localStorage.setItem(STORAGE_KEYS.PARTICLES_ENABLED, particlesEnabled ? '1' : '0');
    } catch {
      // ignore
    }

    try {
      const webApp = window.Telegram?.WebApp;
      if (webApp) {
        webApp.setHeaderColor?.(themeMode === 'dark' ? '#09090b' : '#f2f2f5');
        webApp.setBackgroundColor?.(themeMode === 'dark' ? '#09090b' : '#f2f2f5');
      }
    } catch {
      // ignore
    }
  }, [themeMode, accentColor, particlesEnabled]);

  useEffect(() => {
    try {
      localStorage.removeItem('xonaki_gullar_admin_unlocked_v1');
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEYS.LANG, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Firebase Auth listener + load saved theme preferences from Firestore
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.emailVerified) {
        const prefPath = `users/${nextUser.uid}/preferences/theme`;
        try {
          const snap = await getDoc(doc(db, 'users', nextUser.uid, 'preferences', 'theme'));
          if (snap.exists()) {
            const data = snap.data();
            if (data.themeMode === 'light' || data.themeMode === 'dark') {
              setThemeMode(data.themeMode);
            }
            if (typeof data.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(data.accentColor)) {
              setAccentColor(data.accentColor);
            }
            if (typeof data.particlesEnabled === 'boolean') {
              setParticlesEnabled(data.particlesEnabled);
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, prefPath);
        }
      }
    });
    return () => unsub();
  }, []);

  const persistPreferencesToCloud = useCallback(
    async (nextMode: ThemeMode, nextAccent: string, nextParticles: boolean) => {
      if (!user || !user.emailVerified) return;
      const prefPath = `users/${user.uid}/preferences/theme`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'preferences', 'theme'), {
          ownerId: user.uid,
          themeMode: nextMode,
          accentColor: nextAccent,
          particlesEnabled: nextParticles,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, prefPath);
      }
    },
    [user]
  );

  // Sync Google Sheets catalogs
  const syncSheet = useCallback(async (tabKey: CatalogTab, customUrl: string) => {
    setLoadStatus((prev) => ({ ...prev, [tabKey]: 'loading' }));
    try {
      const csv = await fetchCsvWithFallback(tabKey, customUrl);
      const parsed = mapCSVToProducts(csv, tabKey);
      if (parsed.length === 0) throw new Error('Jadval bo‘sh');
      if (tabKey === 'plants') {
        setPlantsProducts(parsed);
        localStorage.setItem(STORAGE_KEYS.CACHED_SHEET_PRODUCTS, JSON.stringify(parsed));
      } else {
        setChinaProducts(parsed);
        localStorage.setItem(STORAGE_KEYS.CACHED_CHINA_PRODUCTS, JSON.stringify(parsed));
      }
      setLoadStatus((prev) => ({ ...prev, [tabKey]: 'ok' }));
    } catch {
      const cacheKey =
        tabKey === 'plants' ? STORAGE_KEYS.CACHED_SHEET_PRODUCTS : STORAGE_KEYS.CACHED_CHINA_PRODUCTS;
      const cached = loadJSON<Product[]>(cacheKey, []);
      if (cached.length > 0) {
        if (tabKey === 'plants') setPlantsProducts(cached);
        else setChinaProducts(cached);
        setLoadStatus((prev) => ({ ...prev, [tabKey]: 'ok' }));
      } else {
        setLoadStatus((prev) => ({ ...prev, [tabKey]: 'error' }));
      }
    }
  }, []);

  useEffect(() => {
    syncSheet('plants', plantsCsvUrl);
    syncSheet('china', chinaCsvUrl);
  }, [plantsCsvUrl, chinaCsvUrl, syncSheet]);

  // Live subscription to Telegram-imported China products in Firestore
  useEffect(() => {
    if (!authReady) return;
    const q = isAdminGoogle
      ? query(collection(db, 'chinaProducts'))
      : query(collection(db, 'chinaProducts'), where('inStock', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: { item: Product; ts: number }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const ts =
            data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : 0;
          rows.push({
            ts,
            item: {
              id: typeof data.id === 'string' ? data.id : d.id,
              storeTab: 'china',
              name: typeof data.name === 'string' ? data.name : 'Tovar',
              category: typeof data.category === 'string' ? data.category : 'xitoy_tovarlar',
              categoryLabel:
                typeof data.categoryLabel === 'string' ? data.categoryLabel : 'Xitoy tovarlari',
              size: typeof data.size === 'string' ? data.size : 'Standart',
              price: typeof data.price === 'number' ? data.price : 0,
              stockText: data.inStock === false ? 'Tugagan' : 'Mavjud',
              imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
              artKey: 'monstera',
              light: '',
              watering: '',
              inStock: data.inStock !== false,
              description:
                typeof data.description === 'string'
                  ? data.description
                  : 'Xitoydan keltirilgan sifatli mahsulot.',
              tr: {
                ru: { name: '', description: '', category: '' },
                en: { name: '', description: '', category: '' },
              },
              careTip: 'Buyurtma berishdan oldin o‘lcham va modelni tekshirib oling.',
            },
          });
        });
        rows.sort((a, b) => b.ts - a.ts);
        setFirestoreChinaProducts(rows.map((r) => r.item));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'chinaProducts');
      }
    );
    return () => unsub();
  }, [authReady, isAdminGoogle]);

  // Persist cart & customer
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
      localStorage.setItem(STORAGE_KEYS.ADDONS, JSON.stringify(selectedAddons));
    } catch {
      // ignore
    }
  }, [cart, selectedAddons]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.CUSTOMER,
        JSON.stringify({ name: customerName, phone: customerPhone, address: customerAddress })
      );
    } catch {
      // ignore
    }
  }, [customerName, customerPhone, customerAddress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  const mergedChinaProducts = useMemo(
    () => [...firestoreChinaProducts, ...chinaProducts],
    [firestoreChinaProducts, chinaProducts]
  );

  const allCatalog = useMemo(
    () => [...plantsProducts, ...mergedChinaProducts],
    [plantsProducts, mergedChinaProducts]
  );

  const catalogTab: CatalogTab = activeTab === 'china' ? 'china' : 'plants';
  const currentProducts = catalogTab === 'china' ? mergedChinaProducts : plantsProducts;

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    currentProducts.forEach((p) => {
      if (!map.has(p.category)) map.set(p.category, p.categoryLabel);
    });
    return [
      { id: 'all', label: tText('Barchasi', lang) },
      ...[...map.entries()].map(([id, label]) => ({ id, label: tText(label, lang) })),
    ];
  }, [currentProducts, lang]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentProducts.filter((item) => {
      const catOk = selectedCategory === 'all' || item.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      const haystack = `${getProductTitle(item, lang)} ${getProductCategoryLabel(
        item,
        lang
      )} ${item.size} ${getProductDesc(item, lang)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [currentProducts, selectedCategory, searchQuery, lang]);

  const cartEntries = useMemo(() => {
    return Object.entries(cart)
      .map(([id, qty]) => ({ product: allCatalog.find((p) => p.id === id), qty }))
      .filter((e): e is { product: Product; qty: number } => Boolean(e.product) && e.qty > 0);
  }, [cart, allCatalog]);

  const totalCartItems = cartEntries.reduce((s, e) => s + e.qty, 0);
  const productsSubtotal = cartEntries.reduce((s, e) => s + e.product.price * e.qty, 0);
  const addonsSubtotal =
    totalCartItems > 0
      ? UPSELL_ADDONS.reduce((s, a) => (selectedAddons[a.id] ? s + a.price : s), 0)
      : 0;
  const deliveryFee =
    totalCartItems > 0
      ? DELIVERY_OPTIONS.find((d) => d.id === deliveryType)?.fee || 0
      : 0;
  const grandTotal = productsSubtotal + addonsSubtotal + deliveryFee;

  const updateCartQty = (productId: string, delta: number) => {
    const prod = allCatalog.find((p) => p.id === productId);
    if (!prod) return;
    if (delta > 0 && !prod.inStock) {
      showToast(tText('Bu mahsulot hozircha tugagan', lang));
      return;
    }
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[productId] || 0) + delta);
      const copy = { ...prev };
      if (nextQty === 0) delete copy[productId];
      else copy[productId] = nextQty;
      return copy;
    });
    haptic('medium');
    if (delta > 0) {
      showToast(`${getProductTitle(prod, lang)} savatga qo‘shildi`);
    }
  };

  const postToAdmin = async (
    fields: Record<string, string>
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      if (res.ok) return { ok: true };
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 404 || res.status === 405) {
        return {
          ok: false,
          error:
            'Server API (/api/order) topilmadi (404). Statik HTML o‘rniga loyihani to‘liq server bilan (GitHub → Vercel) joylash kerak.',
        };
      }
      return {
        ok: false,
        error: data?.error || `Server xatosi (${res.status})`,
      };
    } catch {
      return {
        ok: false,
        error: tText('Buyurtma yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.', lang),
      };
    }
  };

  const submitOrder = async (): Promise<string | null> => {
    if (cartEntries.length === 0) return tText('Savat bo‘sh.', lang);
    const items: OrderItem[] = cartEntries.map(({ product, qty }) => ({
      id: product.id,
      name: product.name,
      size: product.size,
      price: product.price,
      qty,
      storeTab: product.storeTab,
    }));
    const addons = UPSELL_ADDONS.filter((a) => Boolean(selectedAddons[a.id])).map((a) => ({
      id: a.id,
      name: a.name,
      price: a.price,
    }));
    const deliveryOpt =
      DELIVERY_OPTIONS.find((d) => d.id === deliveryType) || DELIVERY_OPTIONS[0];
    const now = new Date();
    const createdAt = formatNowUz();
    const orderId = `AU-${now.getFullYear().toString().slice(-2)}${String(
      now.getMonth() + 1
    ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    const deliveryObj = { id: deliveryOpt.id, label: deliveryOpt.label, fee: deliveryOpt.fee };
    const total = computeOrderTotal(items, addons, deliveryObj);

    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    const tg = tgUser
      ? {
          id: tgUser.id,
          username: tgUser.username || '',
          name: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '),
        }
      : null;

    const receipt: OrderRecord = {
      orderId,
      status: 'Yangi',
      createdAt,
      updatedAt: createdAt,
      customer: {
        name: customerName.trim(),
        phone: customerPhone.trim(),
        address: customerAddress.trim() || 'Ko‘rsatilmagan',
      },
      delivery: deliveryObj,
      paymentMethod,
      items,
      addons,
      grandTotal: total,
      tg,
      history: [
        {
          id: `h_${Date.now()}`,
          at: createdAt,
          actor: 'Mijoz',
          summary: 'Buyurtma rasmiylashtirildi · Holat: Yangi',
          details: [],
        },
      ],
    };

    const result = await postToAdmin({
      action: 'create',
      status: 'Yangi',
      order_id: orderId,
      name: receipt.customer.name,
      phone: receipt.customer.phone,
      address: receipt.customer.address,
      delivery: deliveryObj.label,
      payment: paymentMethod,
      items: items.map((i) => `${i.name} x${i.qty}`).join(', '),
      total: String(total),
      message: buildOrderSummaryText(receipt),
    });

    if (!result.ok) {
      return (
        result.error ||
        tText('Buyurtma yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.', lang)
      );
    }

    setOrders((prev) => [receipt, ...prev].slice(0, 50));
    setCart({});
    setSelectedAddons({});
    setCartOpen(false);
    setReceiptOrderId(orderId);
    haptic('success');
    return null;
  };

  const handleSignInWithGoogle = async (): Promise<boolean> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setSheetsAccessToken(credential.accessToken);
      }
      if (result.user.emailVerified) {
        showToast(`Tasdiqlandi: ${result.user.email}`);
        haptic('success');
        return true;
      } else {
        showToast('Email tasdiqlanmagan');
        return false;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kirishda xatolik';
      if (msg.includes('unauthorized-domain')) {
        showToast('Domen Firebase ruxsatlarida yo‘q — oddiy brauzerda yoki ruxsatli domenda oching');
      } else if (msg.includes('popup')) {
        showToast('Popup oynasi ochilmadi — Telegram ichida cheklangan bo‘lishi mumkin');
      } else {
        showToast('Google kirish bekor qilindi');
      }
      return false;
    }
  };

  const handleSignOut = async () => {
    setSheetsAccessToken(null);
    await signOut(auth);
    showToast('Hisobdan chiqildi');
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    persistPreferencesToCloud(next, accentColor, particlesEnabled);
    haptic('light');
    showToast(next === 'dark' ? 'Tun rejimi yoqildi' : 'Kun rejimi yoqildi');
  };

  const handleChangeAccent = (hex: string) => {
    setAccentColor(hex);
    persistPreferencesToCloud(themeMode, hex, particlesEnabled);
  };

  const handleToggleParticles = () => {
    const next = !particlesEnabled;
    setParticlesEnabled(next);
    persistPreferencesToCloud(themeMode, accentColor, next);
  };

  const switchTab = (tab: StoreTab) => {
    setActiveTab(tab);
    setSelectedCategory('all');
    setSearchQuery('');
    if (tab !== 'media') {
      try {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_TAB, tab);
      } catch {
        // ignore
      }
    }
    haptic('light');
  };

  const getAdminAuthToken = useCallback(async (): Promise<string | null> => {
    if (adminToken) return adminToken;
    if (user && isAdminGoogle) {
      try {
        return await user.getIdToken();
      } catch {
        return null;
      }
    }
    return null;
  }, [adminToken, user, isAdminGoogle]);

  const handleLogoutAdmin = useCallback(async () => {
    setAdminToken(null);
    setTgImportOpen(false);
    setSheetModalOpen(false);
    if (isAdminGoogle) {
      setSheetsAccessToken(null);
      await signOut(auth).catch(() => {});
    }
    showToast('Admin rejimi yopildi');
  }, [isAdminGoogle, showToast]);

  const handleBrandTap = () => {
    const now = Date.now();
    const recent = [...brandTapTimesRef.current.filter((ts) => now - ts < 3000), now];
    brandTapTimesRef.current = recent;
    if (recent.length >= 5) {
      brandTapTimesRef.current = [];
      setAdminAuthModalOpen(true);
    }
  };

  const handleDeleteChinaProduct = async (productId: string) => {
    if (!isAdminGoogle) return;
    const docPath = `chinaProducts/${productId}`;
    try {
      await deleteDoc(doc(db, 'chinaProducts', productId));
      showToast('Tovar katalogdan o‘chirildi');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const activeReceiptOrder = orders.find((o) => o.orderId === receiptOrderId) || null;
  const activeEditOrder = orders.find((o) => o.orderId === editOrderId) || null;

  return (
    <div className="relative min-h-screen pb-28 selection:bg-zinc-500/25">
      {/* Ambient Drifting Particle Background */}
      <ParticleBackground
        accentColor={accentColor}
        themeMode={themeMode}
        enabled={particlesEnabled}
      />

      {/* Sticky Top Header */}
      <header className="app-header sticky top-0 z-30 backdrop-blur-md border-b">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-3 pb-3">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div
              onClick={handleBrandTap}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer select-none"
            >
              <div className="w-10 h-10 rounded-full overflow-hidden shadow-sm shrink-0 bg-black border border-white/25 flex items-center justify-center">
                <img
                  src="/assets/aistudio/image_15f46d07.png"
                  alt="Aurelia logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-main truncate">
                  Aurelia
                </h1>
                <p className="text-[11px] sm:text-xs text-muted-app truncate">
                  Toshkent ·{' '}
                  {activeTab === 'china'
                    ? tText('Xitoy tovarlari', lang)
                    : activeTab === 'media'
                      ? tText('Media va Saytlar', lang)
                      : tText('Asosiy katalog', lang)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Full-Screen Fireworks Game Button */}
              <button
                type="button"
                onClick={() => setGameOpen(true)}
                className="glow-btn px-2.5 py-2 rounded-xl text-xs font-bold accent-fill text-white flex items-center gap-1.5 shadow-sm"
                title="Salyut o‘yini"
                aria-label="Salyut o‘yini"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">{tText('O‘yin', lang)}</span>
              </button>

              {/* Theme & Color Customizer Trigger */}
              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                className="glow-btn px-2.5 py-2 rounded-xl text-xs font-semibold surface-muted border flex items-center gap-1.5"
                title={tText('Rang va Dizayn', lang)}
                aria-label={tText('Rang va Dizayn', lang)}
              >
                <Palette className="w-3.5 h-3.5 accent-text" />
                <span className="hidden md:inline whitespace-nowrap">Rang</span>
              </button>

              {/* Quick Light/Dark Toggle */}
              <button
                type="button"
                onClick={handleToggleTheme}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold surface-muted border flex items-center gap-1"
                aria-label="Kun / Tun"
              >
                {themeMode === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setSheetModalOpen(true)}
                  className="px-2.5 py-2 rounded-xl text-xs font-semibold accent-soft-bg accent-text border accent-soft-border flex items-center gap-1"
                  title="Google Sheets"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sheets</span>
                </button>
              )}

              {/* Language Switcher */}
              <button
                type="button"
                onClick={() =>
                  setLang((prev) => (prev === 'uz' ? 'ru' : prev === 'ru' ? 'en' : 'uz'))
                }
                className="px-2.5 py-2 rounded-xl text-xs font-semibold surface-muted border flex items-center gap-1"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang.toUpperCase()}</span>
              </button>

              {/* Contact / Support */}
              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold surface-muted border flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tText('Aloqa', lang)}</span>
              </button>

              {/* Orders History */}
              <button
                type="button"
                onClick={() => setOrdersOpen(true)}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold surface-muted border flex items-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tText('Buyurtmalar', lang)}</span>
                <span className="px-1.5 py-0.5 rounded-full accent-fill text-white text-[10px] font-bold tabular-nums">
                  {orders.length}
                </span>
              </button>
            </div>
          </div>

          {/* Storefront Switcher: Asosiy katalog | Xitoy tovarlari | Media va Saytlar */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl surface-muted border mb-2.5">
            <button
              type="button"
              onClick={() => switchTab('plants')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                activeTab === 'plants' ? 'glow-btn accent-fill shadow-xs' : 'text-sub'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tText('Asosiy katalog', lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('china')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                activeTab === 'china' ? 'glow-btn accent-fill shadow-xs' : 'text-sub'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tText('Xitoy tovarlari', lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('media')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                activeTab === 'media' ? 'glow-btn accent-fill shadow-xs' : 'text-sub'
              }`}
            >
              <Youtube className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tText('Media va Saytlar', lang)}</span>
            </button>
          </div>

          {/* Search & Category Pills (Catalog tabs only) */}
          {activeTab !== 'media' && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-muted-app absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'china'
                      ? tText('Kiyim, poyabzal, gadjet yoki model izlash...', lang)
                      : tText('Mahsulot nomi, kategoriya yoki model izlash...', lang)
                  }
                  className="app-input w-full pl-9 pr-9 py-2 rounded-2xl text-sm border transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full surface-card-alt border text-muted-app text-xs flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2.5 pb-0.5">
                {categories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        haptic('light');
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                        active
                          ? 'glow-btn accent-fill text-white shadow-xs'
                          : 'surface-muted border text-sub'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 pt-4">
        {activeTab === 'media' ? (
          <MediaHubSection
            user={user}
            authReady={authReady}
            lang={lang}
            onSignInWithGoogle={handleSignInWithGoogle}
            onSignOut={handleSignOut}
            onToast={showToast}
          />
        ) : (
          <>
            {/* Frosted Glass Promo Banner */}
            <div className="mb-4 p-3.5 sm:p-4 rounded-2xl surface-card border flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wider accent-text">
                  {activeTab === 'china'
                    ? tText('XITOY TOVARLARI', lang)
                    : tText('AURELIA · UNIVERSAL KATALOG', lang)}
                </p>
                <p className="text-xs leading-snug text-sub">
                  {activeTab === 'china'
                    ? isAdmin
                      ? tText(
                          'Telegram orqali AI tahlil, Google Sheets sinxronizatsiyasi va tezkor buyurtma.',
                          lang
                        )
                      : tText(
                          'Xitoydan saralangan mahsulotlar, qulay narx va Toshkent bo‘ylab tezkor buyurtma.',
                          lang
                        )
                    : tText(
                        'Saralangan mahsulotlar, minimalistik dizayn va Toshkent bo‘ylab qulay yetkazib berish.',
                        lang
                      )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setTgImportOpen(true)}
                    className="glow-btn px-3 py-2 rounded-xl accent-fill text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Bot className="w-4 h-4" />
                    <span>TG Import</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => switchTab('media')}
                  className="glow-btn px-3 py-2 rounded-xl surface-muted border text-main text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <Youtube className="w-4 h-4 text-rose-500" />
                  <span className="hidden sm:inline">Videolar</span>
                </button>
              </div>
            </div>

            {/* Smooth Sliding First Row Featured Products */}
            {!searchQuery && selectedCategory === 'all' && (
              <SlidingProductRow
                products={currentProducts}
                lang={lang}
                cart={cart}
                onSelectProduct={(p) => setDetailProduct(p)}
                onAddToCart={(p) => updateCartQty(p.id, 1)}
              />
            )}

            {/* Results Counter */}
            <div className="surface-card-alt border rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-main tabular-nums">
                {activeTab === 'china'
                  ? tText('Xitoy tovarlari', lang)
                  : tText('Asosiy katalog', lang)}{' '}
                · {filteredProducts.length} ta
              </p>
              {(selectedCategory !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className="text-xs font-bold accent-text hover:underline"
                >
                  {tText('Filterni tiklash', lang)}
                </button>
              )}
            </div>

            {/* Catalog Loading / Error / Grid */}
            {currentProducts.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-3xl surface-card border text-xs text-sub space-y-3">
                {loadStatus[catalogTab] === 'error' ? (
                  <>
                    <p>Ma’lumotlar yuklanmadi. Internetni tekshirib qayta urinib ko‘ring.</p>
                    <button
                      type="button"
                      onClick={() =>
                        syncSheet(
                          catalogTab,
                          catalogTab === 'china' ? chinaCsvUrl : plantsCsvUrl
                        )
                      }
                      className="glow-btn px-4 py-2 rounded-xl accent-fill text-white text-xs font-semibold"
                    >
                      {tText('Qayta yuklash', lang)}
                    </button>
                  </>
                ) : (
                  <p>Katalog yuklanmoqda…</p>
                )}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-3xl surface-card border space-y-2">
                <h2 className="text-sm font-bold text-main">
                  {tText('Mos mahsulot topilmadi', lang)}
                </h2>
                <p className="text-xs text-muted-app max-w-xs mx-auto">
                  {tText(
                    'Boshqa kalit so‘z bilan qidirib ko‘ring yoki barcha kategoriyalarni ko‘rsating.',
                    lang
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className="glow-btn mt-2 px-4 py-2 rounded-xl accent-fill text-white text-xs font-semibold"
                >
                  {tText('Barchasini ko‘rsatish', lang)}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {filteredProducts.map((item) => {
                  const qty = cart[item.id] || 0;
                  const title = getProductTitle(item, lang);
                  const desc = getProductDesc(item, lang);
                  return (
                    <article
                      key={item.id}
                      className="surface-card rounded-2xl border overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 transition-transform"
                    >
                      <div>
                        <div
                          onClick={() => setDetailProduct(item)}
                          className="relative aspect-[4/5] w-full overflow-hidden cursor-pointer select-none accent-soft-bg"
                        >
                          <ProductImage product={item} alt={title} />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold surface-card text-main">
                            {item.size}
                          </span>
                          <span
                            className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              item.inStock
                                ? 'accent-fill text-white'
                                : 'bg-rose-500/90 text-white'
                            }`}
                          >
                            {tText(item.stockText, lang)}
                          </span>
                          {isAdminGoogle && item.id.startsWith('tg_') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteChinaProduct(item.id);
                              }}
                              title="Telegram tovarini o‘chirish"
                              className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-sm hover:bg-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="p-2.5 sm:p-3">
                          <h2
                            onClick={() => setDetailProduct(item)}
                            className="text-xs sm:text-sm font-bold text-main leading-snug line-clamp-1 cursor-pointer hover:opacity-80"
                          >
                            {title}
                          </h2>
                          <p className="text-[11px] text-muted-app line-clamp-1 mt-0.5">{desc}</p>
                        </div>
                      </div>

                      <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-1.5 border-t border-app-soft flex items-center justify-between gap-1.5">
                        <div className="text-xs sm:text-sm font-extrabold accent-text truncate tabular-nums">
                          {formatUZS(item.price, lang)}
                        </div>

                        {qty > 0 ? (
                          <div className="flex items-center gap-1 accent-soft-bg border accent-soft-border rounded-xl p-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, -1)}
                              className="w-6 h-6 rounded-lg surface-card text-main font-bold text-xs flex items-center justify-center"
                            >
                              −
                            </button>
                            <span className="px-1 text-[11px] font-bold accent-text tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, 1)}
                              className="w-6 h-6 rounded-lg accent-fill text-white font-bold text-xs flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, 1)}
                            className="glow-btn px-2.5 py-1.5 rounded-xl accent-fill text-white text-[11px] font-semibold shrink-0 whitespace-nowrap"
                          >
                            {item.inStock ? tText('+ Savat', lang) : tText('Tugagan', lang)}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* Floating Cart Bar */}
      {totalCartItems > 0 && (
        <div className="floating-cart-gradient fixed bottom-0 inset-x-0 z-30 p-3 pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="glow-btn w-full py-3 px-4 rounded-2xl accent-fill shadow-lg flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-white/90 text-zinc-950 font-extrabold text-xs flex items-center justify-center tabular-nums">
                  {totalCartItems}
                </span>
                <span className="text-sm font-semibold">{tText('Savatni ko‘rish', lang)}</span>
              </div>
              <span className="text-sm font-bold text-zinc-200 tabular-nums">
                {formatUZS(grandTotal, lang)} →
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Gemini AI Assistant */}
      <GeminiChatDrawer
        lang={lang}
        activeTab={catalogTab}
        products={allCatalog}
        hasFloatingCartBar={totalCartItems > 0}
      />

      {/* Modals */}
      <ProductDetailModal
        product={detailProduct}
        lang={lang}
        qtyInCart={detailProduct ? cart[detailProduct.id] || 0 : 0}
        matchingPot={null}
        onClose={() => setDetailProduct(null)}
        onUpdateQty={updateCartQty}
        onAddProduct={(id) => updateCartQty(id, 1)}
      />

      <CartCheckoutModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lang={lang}
        cartEntries={cartEntries}
        selectedAddons={selectedAddons}
        deliveryType={deliveryType}
        paymentMethod={paymentMethod}
        customerName={customerName}
        customerPhone={customerPhone}
        customerAddress={customerAddress}
        onUpdateQty={updateCartQty}
        onToggleAddon={(id) =>
          setSelectedAddons((prev) => ({ ...prev, [id]: !prev[id] }))
        }
        onSetDeliveryType={setDeliveryType}
        onSetPaymentMethod={setPaymentMethod}
        onUpdateCustomer={(field, val) => {
          if (field === 'name') setCustomerName(val);
          if (field === 'phone') setCustomerPhone(val);
          if (field === 'address') setCustomerAddress(val);
        }}
        onSubmitOrder={submitOrder}
      />

      <ReceiptModal
        order={activeReceiptOrder}
        themeMode={themeMode}
        lang={lang}
        isAdmin={isAdmin}
        onClose={() => setReceiptOrderId(null)}
        onEdit={(id) => setEditOrderId(id)}
        onCancel={(id) => {
          setOrders((prev) =>
            prev.map((o) =>
              o.orderId === id
                ? {
                    ...o,
                    status: 'Bekor qilindi',
                    updatedAt: formatNowUz(),
                    history: [
                      {
                        id: `h_${Date.now()}`,
                        at: formatNowUz(),
                        actor: isAdmin ? 'Admin' : 'Mijoz',
                        summary: 'Buyurtma bekor qilindi',
                        details: [],
                      },
                      ...o.history,
                    ],
                  }
                : o
            )
          );
          showToast(`${id} bekor qilindi`);
        }}
        onDelete={(id) => {
          setOrders((prev) => prev.filter((o) => o.orderId !== id));
          setReceiptOrderId(null);
          showToast(`${id} o‘chirildi`);
        }}
        onCopy={(ord) => {
          navigator.clipboard?.writeText(buildOrderSummaryText(ord)).catch(() => {});
          showToast('Buyurtma matni nusxalandi');
        }}
      />

      <OrdersHistoryModal
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        orders={orders}
        themeMode={themeMode}
        lang={lang}
        isAdmin={isAdmin}
        showAdminPinBox={isUrlAdminParam()}
        onOpenAdminLogin={() => {
          setOrdersOpen(false);
          setAdminAuthModalOpen(true);
        }}
        onLogoutAdmin={handleLogoutAdmin}
        onChangeStatus={(id, nextStatus: OrderStatus) => {
          setOrders((prev) =>
            prev.map((o) =>
              o.orderId === id
                ? {
                    ...o,
                    status: nextStatus,
                    updatedAt: formatNowUz(),
                    history: [
                      {
                        id: `h_${Date.now()}`,
                        at: formatNowUz(),
                        actor: 'Admin',
                        summary: `Holat: ${nextStatus}`,
                        details: [],
                      },
                      ...o.history,
                    ],
                  }
                : o
            )
          );
          showToast(`${id}: ${nextStatus}`);
        }}
        onOpenReceipt={(id) => setReceiptOrderId(id)}
        onEditOrder={(id) => setEditOrderId(id)}
        onCancelOrder={(id) => {
          setOrders((prev) =>
            prev.map((o) =>
              o.orderId === id ? { ...o, status: 'Bekor qilindi', updatedAt: formatNowUz() } : o
            )
          );
          showToast(`${id} bekor qilindi`);
        }}
        onDeleteOrder={(id) => {
          setOrders((prev) => prev.filter((o) => o.orderId !== id));
          showToast(`${id} o‘chirildi`);
        }}
      />

      <EditOrderModal
        key={activeEditOrder?.orderId || 'none'}
        order={activeEditOrder}
        catalog={allCatalog.filter((p) => p.inStock)}
        isAdmin={isAdmin}
        onClose={() => setEditOrderId(null)}
        onSave={(id, draft) => {
          setOrders((prev) =>
            prev.map((o) => {
              if (o.orderId !== id) return o;
              const nextTotal = computeOrderTotal(draft.items, o.addons, draft.delivery);
              return {
                ...o,
                items: draft.items,
                delivery: draft.delivery,
                customer: { ...o.customer, address: draft.address || 'Ko‘rsatilmagan' },
                paymentMethod: draft.paymentMethod,
                status: isAdmin ? draft.status : o.status,
                grandTotal: nextTotal,
                updatedAt: formatNowUz(),
                history: [
                  {
                    id: `h_${Date.now()}`,
                    at: formatNowUz(),
                    actor: isAdmin ? 'Admin' : 'Mijoz',
                    summary: `Tahrirlandi (${formatUZS(nextTotal)})`,
                    details: draft.note ? [draft.note] : [],
                  },
                  ...o.history,
                ],
              };
            })
          );
          setEditOrderId(null);
          showToast(`${id} yangilandi`);
        }}
      />

      <SupportModal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        lang={lang}
        defaultName={customerName}
        defaultPhone={customerPhone}
        onSubmitSupport={async ({ type, name, phone, message }) => {
          const result = await postToAdmin({
            action: 'complaint',
            status: type,
            name,
            phone,
            message: `${type}: ${name} (${phone})\n\n${message}`,
          });
          if (result.ok) showToast(tText('Xabaringiz yuborildi. Rahmat!', lang));
          else if (result.error) showToast(result.error);
          return result.ok;
        }}
      />

      {isAdmin && (
        <SheetSyncModal
          open={sheetModalOpen}
          onClose={() => setSheetModalOpen(false)}
          plantsUrl={plantsCsvUrl}
          chinaUrl={chinaCsvUrl}
          onSaveAndSync={async (pUrl, cUrl) => {
            setPlantsCsvUrl(pUrl);
            setChinaCsvUrl(cUrl);
            localStorage.setItem(STORAGE_KEYS.SHEET_URL, pUrl);
            localStorage.setItem(STORAGE_KEYS.CHINA_SHEET_URL, cUrl);
            await Promise.all([syncSheet('plants', pUrl), syncSheet('china', cUrl)]);
            showToast('Jadval yangilandi');
          }}
          onResetDefaults={() => {
            setPlantsCsvUrl(SHEET_CSV_URL);
            setChinaCsvUrl(CHINA_SHEET_CSV_URL);
            localStorage.removeItem(STORAGE_KEYS.SHEET_URL);
            localStorage.removeItem(STORAGE_KEYS.CHINA_SHEET_URL);
            showToast('Standart havolalar tiklandi');
          }}
        />
      )}

      <ThemeCustomizerModal
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        lang={lang}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        accentColor={accentColor}
        onChangeAccent={handleChangeAccent}
        particlesEnabled={particlesEnabled}
        onToggleParticles={handleToggleParticles}
      />

      {isAdmin && (
        <TelegramImportModal
          open={tgImportOpen}
          onClose={() => setTgImportOpen(false)}
          user={user}
          getAuthToken={getAdminAuthToken}
          onSignInGoogle={handleSignInWithGoogle}
          onRefreshCatalog={async () => {
            await Promise.all([
              syncSheet('plants', plantsCsvUrl),
              syncSheet('china', chinaCsvUrl),
            ]);
          }}
          onToast={showToast}
        />
      )}

      <AdminAuthModal
        open={adminAuthModalOpen}
        onClose={() => setAdminAuthModalOpen(false)}
        isAdmin={isAdmin}
        isAdminGoogle={isAdminGoogle}
        hasGoogleUser={Boolean(user)}
        onAuthenticated={(token) => {
          setAdminToken(token);
          showToast('Admin rejimi faollashtirildi');
        }}
        onSignInGoogle={handleSignInWithGoogle}
        onLogoutAdmin={handleLogoutAdmin}
      />

      <GamesArcadeModal open={gameOpen} onClose={() => setGameOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 inset-x-0 z-50 pointer-events-none px-4">
          <div className="max-w-sm mx-auto accent-fill text-white text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-lg text-center border border-white/15">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
