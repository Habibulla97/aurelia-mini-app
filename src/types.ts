export type StoreTab = 'plants' | 'china' | 'media';
export type CatalogTab = 'plants' | 'china';
export type LangCode = 'uz' | 'ru' | 'en';
export type ThemeMode = 'light' | 'dark';

export interface ProductTranslation {
  name: string;
  description: string;
  category: string;
}

export interface Product {
  id: string;
  storeTab: CatalogTab;
  name: string;
  category: string;
  categoryLabel: string;
  size: string;
  price: number;
  stockText: string;
  imageUrl: string;
  artKey: 'monstera' | 'fikus' | 'pot' | 'soil';
  light: string;
  watering: string;
  inStock: boolean;
  description: string;
  tr: {
    ru: ProductTranslation;
    en: ProductTranslation;
  };
  careTip: string;
}

export interface AddonItem {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  emoji: string;
}

export interface DeliveryOption {
  id: string;
  label: string;
  meta: string;
  fee: number;
}

export interface PaymentMethod {
  id: string;
  label: string;
  badge: string;
}

export type OrderStatus =
  | 'Yangi'
  | 'Tasdiqlandi'
  | 'Yetkazilmoqda'
  | 'Yakunlandi'
  | 'Bekor qilindi';

export interface OrderHistoryEntry {
  id: string;
  at: string;
  actor: string;
  summary: string;
  details: string[];
}

export interface OrderItem {
  id: string;
  name: string;
  size: string;
  price: number;
  qty: number;
  storeTab?: CatalogTab;
}

export interface OrderRecord {
  orderId: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  customer: {
    name: string;
    phone: string;
    address: string;
  };
  delivery: {
    id: string;
    label: string;
    fee: number;
  };
  paymentMethod: string;
  items: OrderItem[];
  addons: { id: string; name: string; price: number }[];
  grandTotal: number;
  history: OrderHistoryEntry[];
  tg?: {
    id: number;
    username: string;
    name: string;
  } | null;
}

export interface MediaLinkItem {
  id: string;
  ownerId?: string;
  type: 'youtube' | 'website';
  title: string;
  url: string;
  description: string;
  curated?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  at: string;
}
