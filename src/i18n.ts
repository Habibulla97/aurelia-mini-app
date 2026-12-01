import { LangCode, Product } from './types';

const I18N_RAW = `
Aurelia • Universal Mini Katalog|Aurelia • Универсальный мини-каталог|Aurelia • Universal mini catalog
Telegram Mini App • Toshkent bo‘ylab yetkazish|Telegram Mini App • Доставка по Ташкенту|Telegram Mini App • Delivery across Tashkent
Telegram Mini App • Xitoy tovarlari|Telegram Mini App • Товары из Китая|Telegram Mini App • China goods
Saralangan mahsulotlar|Отобранные товары|Selected products
Toshkent|Ташкент|Tashkent
Tun|Ночь|Night
Kun|День|Day
Til|Язык|Language
Buyurtmalar|Заказы|Orders
Aloqa|Связь|Contact
Asosiy katalog|Основной каталог|Main catalog
Katalog|Каталог|Catalog
Xitoy tovarlari|Товары из Китая|China goods
Media va Saytlar|Медиа и Сайты|Media & Sites
Barchasi|Все|All
Faol|Активные|Active
Bekor qilingan|Отменённые|Cancelled
Barcha mahsulotlar|Все товары|All products
AURELIA · UNIVERSAL KATALOG|AURELIA · УНИВЕРСАЛЬНЫЙ КАТАЛОГ|AURELIA · UNIVERSAL CATALOG
Saralangan mahsulotlar, minimalistik dizayn va Toshkent bo‘ylab qulay yetkazib berish.|Отборные товары, минималистичный дизайн и удобная доставка по Ташкенту.|Curated products, minimalist design and fast delivery across Tashkent.
XITOY TOVARLARI|ТОВАРЫ ИЗ КИТАЯ|CHINA GOODS
Telegram orqali AI tahlil, Google Sheets sinxronizatsiyasi va tezkor buyurtma.|AI-анализ из Telegram, синхронизация с Google Sheets и быстрый заказ.|AI parsing from Telegram, Google Sheets sync and fast checkout.
Mahsulot nomi, kategoriya yoki model izlash...|Поиск по названию, категории или модели...|Search product name, category or model...
Kiyim, poyabzal, gadjet yoki model izlash...|Одежда, обувь, гаджет или модель...|Clothes, shoes, gadget or model...
Filterni tiklash|Сбросить фильтр|Reset filter
Mos mahsulot topilmadi|Ничего не найдено|No products found
Boshqa kalit so‘z bilan qidirib ko‘ring yoki barcha kategoriyalarni ko‘rsating.|Попробуйте другое слово или покажите все категории.|Try another keyword or show all categories.
Barchasini ko‘rsatish|Показать все|Show all
Qayta yuklash|Обновить|Reload
Savatni ko‘rish|Открыть корзину|View cart
Mavjud|В наличии|In stock
Tugagan|Нет в наличии|Sold out
+ Savat|+ В корзину|+ Add
+ Qo‘shish|+ Добавить|+ Add
Eslatma:|Примечание:|Note:
Hozircha tugagan|Временно нет|Out of stock
Buyurtma berishdan oldin o‘lcham, rang va modelni tekshirib oling.|Перед заказом проверьте размер, цвет и модель.|Check size, color and model before ordering.
Sifatli va saralangan mahsulot. Toshkent bo‘ylab tezkor yetkazib berish mavjud.|Качественный и отборный товар. Доставка по Ташкенту.|Quality curated product. Fast delivery across Tashkent.
Saralangan mahsulot. Toshkent bo‘ylab yetkazib berish mavjud.|Отборный товар. Доставка по Ташкенту.|Selected product. Delivery across Tashkent available.
Standart|Стандарт|Standard
Savat va buyurtma|Корзина и заказ|Cart & order
Qo‘shimcha takliflar|Дополнительно|Extras
Maxsus sovg‘a qadog‘i|Специальная подарочная упаковка|Minimalist gift packaging
Buyurtma uchun minimalist himoya va sovg‘a qadog‘i|Минималистичная защитная и подарочная упаковка|Minimalist protective gift packaging for your order
Qo‘shimcha himoya + kafolat qadog‘i|Усиленная защита + гарантия упаковки|Extra protective + warranty packaging
Yetkazishda maksimal xavfsizlik uchun mustahkam qadoq|Усиленная упаковка для максимальной сохранности при доставке|Reinforced packaging for maximum safety during delivery
Yetkazib berish|Доставка|Delivery
Toshkent kuryer yetkazish|Курьер по Ташкенту|Courier in Tashkent
Himoya qadog‘ida • kelishilgan vaqtda|В защитной упаковке • в согласованное время|Protective packaging • at an agreed time
Olib ketish|Самовывоз|Pickup
Toshkent • oldindan kelishuv asosida|Ташкент • по предварительной договорённости|Tashkent • by prior arrangement
Ismingiz *|Ваше имя *|Your name *
Telefon (+998 90...) *|Телефон (+998 90...) *|Phone (+998 90...) *
Toshkent manzili (tuman, ko‘cha, uy) *|Адрес в Ташкенте (район, улица, дом) *|Tashkent address (district, street, house) *
Olib ketish vaqti (ixtiyoriy)|Время самовывоза (необязательно)|Pickup time (optional)
Manzilni kiriting...|Введите адрес...|Enter address...
To‘lov usuli|Способ оплаты|Payment method
Karta o‘tkazma|Перевод на карту|Card transfer
Mahsulotlar|Товары|Products
Qo‘shimchalar|Дополнения|Extras
Yetkazish|Доставка|Delivery
Jami|Итого|Total
Yuborilmoqda…|Отправка…|Sending…
Bu mahsulot hozircha tugagan|Этого товара пока нет в наличии|This product is currently sold out
Buyurtma yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.|Заказ не отправлен. Проверьте интернет и попробуйте снова.|Order not sent. Check your connection and try again.
Iltimos, ismingizni kiriting.|Пожалуйста, введите имя.|Please enter your name.
Iltimos, to‘g‘ri telefon raqam kiriting.|Пожалуйста, введите правильный номер телефона.|Please enter a valid phone number.
Savat bo‘sh.|Корзина пуста.|Your cart is empty.
Savatingiz bo‘sh|Ваша корзина пуста|Your cart is empty
Toshkent bo‘ylab yetkazish uchun manzilni kiriting.|Введите адрес для доставки по Ташкенту.|Enter an address for delivery in Tashkent.
Mijoz:|Клиент:|Customer:
Telefon:|Телефон:|Phone:
Yetkazish:|Доставка:|Delivery:
Manzil:|Адрес:|Address:
To‘lov:|Оплата:|Payment:
Buyurtma matnini nusxalash|Скопировать текст заказа|Copy order text
Yopish|Закрыть|Close
Yangi|Новый|New
Tasdiqlandi|Подтверждён|Confirmed
Yetkazilmoqda|Доставляется|On the way
Yakunlandi|Завершён|Completed
Bekor qilindi|Отменён|Cancelled
Mening buyurtmalarim|Мои заказы|My orders
Siz bergan buyurtmalar shu qurilmada saqlanadi|Ваши заказы хранятся на этом устройстве|Your orders are stored on this device
Bu filtr bo‘yicha buyurtmalar topilmadi.|Заказов по этому фильтру нет.|No orders for this filter.
Chek va tarix|Чек и история|Receipt & history
Buyurtmadagi mahsulotlar|Товары в заказе|Items in order
Aloqa va shikoyat|Связь и жалобы|Contact & complaints
Biz bilan bog‘laning|Свяжитесь с нами|Get in touch
Shikoyat yoki taklif yuborish|Отправить жалобу или предложение|Send a complaint or suggestion
Shikoyat|Жалоба|Complaint
Taklif|Предложение|Suggestion
Savol|Вопрос|Question
Xabaringiz *|Ваше сообщение *|Your message *
Yuborish|Отправить|Send
Xabaringiz yuborildi. Rahmat!|Сообщение отправлено. Спасибо!|Message sent. Thank you!
Xabar yuborilmadi. Qayta urinib ko‘ring.|Не отправлено. Попробуйте снова.|Not sent. Please try again.
Iltimos, xabaringizni yozing.|Пожалуйста, напишите сообщение.|Please write your message.
Rang va Dizayn|Цвет и Дизайн|Color & Theme
Sayt rangini tanlang|Выберите цвет сайта|Choose site color
Zarralar foni|Фон с частицами|Particle background
AI Maslahatchi|AI Консультант|AI Advisor
Saralangan vitrina|Избранная витрина|Featured showcase
O‘yin|Игра|Game
`;

const DICT: Record<'ru' | 'en', Record<string, string>> = { ru: {}, en: {} };
I18N_RAW.trim()
  .split('\n')
  .forEach((line) => {
    const parts = line.split('|');
    if (parts.length === 3) {
      DICT.ru[parts[0]] = parts[1];
      DICT.en[parts[0]] = parts[2];
    }
  });

export function tText(key: string, lang: LangCode): string {
  if (lang === 'uz' || !key) return key;
  const trimmed = key.trim();
  const translated = DICT[lang][trimmed] || trimmed;
  return translated.replace(/so‘m/g, lang === 'ru' ? 'сум' : 'UZS');
}

export function getProductTitle(product: Product, lang: LangCode): string {
  if (lang === 'ru' && product.tr.ru.name) return product.tr.ru.name;
  if (lang === 'en' && product.tr.en.name) return product.tr.en.name;
  return product.name;
}

export function getProductDesc(product: Product, lang: LangCode): string {
  if (lang === 'ru' && product.tr.ru.description) return product.tr.ru.description;
  if (lang === 'en' && product.tr.en.description) return product.tr.en.description;
  return product.description;
}

export function getProductCategoryLabel(product: Product, lang: LangCode): string {
  if (lang === 'ru' && product.tr.ru.category) return product.tr.ru.category;
  if (lang === 'en' && product.tr.en.category) return product.tr.en.category;
  return tText(product.categoryLabel, lang);
}

export function formatUZS(amount: number, lang: LangCode = 'uz'): string {
  const num = Number(amount) || 0;
  const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const unit = lang === 'ru' ? 'сум' : lang === 'en' ? 'UZS' : 'so‘m';
  return `${formatted} ${unit}`;
}
