import { LangCode, Product } from './types';

const I18N_RAW = `
Xonaki gullar, tuvaklar va gruntlar • Mini Katalog|Комнатные цветы, горшки и грунт • Мини-каталог|Houseplants, pots & soil • Mini catalog
Telegram Mini App • Toshkent bo‘ylab yetkazish|Telegram Mini App • Доставка по Ташкенту|Telegram Mini App • Delivery across Tashkent
Telegram Mini App • Xitoy tovarlari|Telegram Mini App • Товары из Китая|Telegram Mini App • China goods
Saralangan mahsulotlar|Отобранные товары|Selected products
Toshkent|Ташкент|Tashkent
Tun|Ночь|Night
Kun|День|Day
Til|Язык|Language
Buyurtmalar|Заказы|Orders
Aloqa|Связь|Contact
O‘simliklar|Растения|Plants
Xitoy tovarlari|Товары из Китая|China goods
Media va Saytlar|Медиа и Сайты|Media & Sites
Barchasi|Все|All
Faol|Активные|Active
Bekor qilingan|Отменённые|Cancelled
Xonaki gullar|Комнатные цветы|Houseplants
Katta o‘simliklar|Крупные растения|Large plants
Barcha mahsulotlar|Все товары|All products
TOSHKENT BO‘YLAB YETKAZIB BERISH|ДОСТАВКА ПО ТАШКЕНТУ|DELIVERY ACROSS TASHKENT
Salqin ob-havoda o‘simliklar maxsus himoya qadog‘ida yuboriladi. Gul + tuvak komplektini qulay tanlang.|В холодную погоду растения отправляются в защитной упаковке. Выбирайте цветок + горшок комплектом.|In cold weather plants ship in protective packaging. Choose a plant + pot bundle.
XITOY TOVARLARI|ТОВАРЫ ИЗ КИТАЯ|CHINA GOODS
Xitoydan keltirilgan kiyim, poyabzal va aksessuarlar. Savat va buyurtma bir xil tartibda ishlaydi.|Одежда, обувь и аксессуары из Китая. Корзина и заказ работают так же.|Clothing, shoes and accessories from China. Cart and checkout work the same way.
Monstera, zamiokulkas, tuvak yoki grunt izlash...|Монстера, замиокулькас, горшок или грунт...|Monstera, ZZ plant, pot or soil...
Kiyim, krasovka, aksessuar yoki model izlash...|Одежда, кроссовки, аксессуары или модель...|Clothes, sneakers, accessories or model...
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
Komplekt taklifi|Комплект|Bundle offer
+ Tuvak|+ Горшок|+ Pot
Hozircha tugagan|Временно нет|Out of stock
Buyurtma berishdan oldin o‘lcham va modelni tekshirib oling.|Перед заказом проверьте размер и модель.|Check the size and model before ordering.
O‘simlikni harorat keskin o‘zgarishidan asrang va tuproq namligini nazorat qiling.|Берегите растение от резких перепадов температуры и следите за влажностью почвы.|Protect the plant from sudden temperature changes and keep the soil moist.
Saralangan mahsulot. Toshkent bo‘ylab yetkazib berish mavjud.|Отборный товар. Доставка по Ташкенту.|Selected product. Delivery across Tashkent available.
Standart|Стандарт|Standard
Savat va buyurtma|Корзина и заказ|Cart & order
Qo‘shimcha takliflar|Дополнительно|Extras
Issiq qishki qadoqlash|Тёплая зимняя упаковка|Warm winter packaging
Salqin havoda buyurtmani himoyalovchi qo‘shimcha qadoq|Дополнительная упаковка для защиты заказа на холоде|Extra packaging that protects your order in the cold
Maxsus grunt (10 L) + o‘g‘it|Специальный грунт (10 л) + удобрение|Special soil (10 L) + fertilizer
Ildiz rivoji va yashil barglar uchun ozuqali tuproq|Питательный грунт для роста корней и зелёной листвы|Nutrient-rich soil for root growth and lush leaves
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
