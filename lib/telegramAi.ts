import { GoogleGenAI, Type } from '@google/genai';

export interface ParsedCatalogProduct {
  name: string;
  categoryLabel: string;
  price: number;
  size: string;
  stockText: string;
  description: string;
  imageUrl: string;
}

export interface InlineImageInput {
  mimeType: string;
  data: string; // base64 without data: prefix
}

export const DEFAULT_SHEET_ID = '16x4tXOdqEFbZM0mjH1HUcp8NBSqbQ4d-wyGxSaur31Q';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanHtmlEntities(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export async function fetchImageAsBase64(url: string): Promise<InlineImageInput | null> {
  try {
    if (!/^https?:\/\/.+/i.test(url)) return null;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    if (!contentType.startsWith('image/')) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 4_500_000) return null;
    return {
      mimeType: contentType,
      data: Buffer.from(buf).toString('base64'),
    };
  } catch {
    return null;
  }
}

export async function extractProductsWithGemini(options: {
  rawText?: string;
  images?: InlineImageInput[];
  usdRate?: number;
  cnyRate?: number;
}): Promise<ParsedCatalogProduct[]> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY sozlanmagan.');
  }

  const usdRate = Math.max(1000, Math.min(100000, Number(options.usdRate) || 12800));
  const cnyRate = Math.max(200, Math.min(20000, Number(options.cnyRate) || 1800));
  const rawText = (options.rawText || '').trim().slice(0, 28000);
  const images = Array.isArray(options.images) ? options.images.slice(0, 4) : [];

  if (!rawText && images.length === 0) {
    return [];
  }

  const promptText = [
    'Quyidagi xabar matni va/yoki skrinshot rasmlardan sotiladigan barcha mahsulotlarni ajratib ol va toza O‘zbek tilida tuzib chiq.',
    '',
    'Valyuta va narx qoidalari:',
    `- 1 USD ($) = ${usdRate} so‘m`,
    `- 1 CNY (¥ / yuan) = ${cnyRate} so‘m`,
    '- 1 RUB (₽ / rubl) = 140 so‘m',
    '- Agar "120 ming", "120k" yoki "120 000" yozilgan bo‘lsa -> 120000.',
    '- Skrinshotdagi mahsulot nomi, narxi, o‘lchami, rangi va tavsifini ham diqqat bilan o‘qi.',
    '- Agar narx umuman ko‘rsatilmagan bo‘lsa va mahsulotga oid bo‘lmagan oddiy salomlashuv/reklama xabari bo‘lsa, uni ro‘yxatga qo‘shma.',
    rawText ? `\nXabar / havola ma’lumotlari:\n${rawText}` : '\nFaqat biriktirilgan skrinshot rasmlardan mahsulotlarni ajratib ol.',
  ].join('\n');

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  for (const img of images) {
    if (img?.data && img?.mimeType) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: img.data,
        },
      });
    }
  }
  parts.push({ text: promptText });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: parts,
    config: {
      systemInstruction:
        'Sen Aurelia universal savdo platformasi uchun Telegram xabarlari, kanal postlari va skrinshotlardan mahsulot katalogini tuzuvchi AI tahlilchisisiz. Har xil toifa (elektronika, kiyim, poyabzal, sumka, aksessuar, uy-ro‘zg‘or, kosmetika, sport, boshqa tovarlar) mahsulotlarini aniq JSON massiv shaklida qaytar.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: 'Mahsulot nomi (qisqa va aniq, max 120 belgi)' },
            categoryLabel: {
              type: Type.STRING,
              description:
                'Kategoriya: Elektronika, Kiyimlar, Poyabzal, Sumkalar, Aksessuarlar, Uy-ro‘zg‘or, Kosmetika, Sport yoki Boshqa',
            },
            price: { type: Type.INTEGER, description: 'Narxi so‘mda (butun musbat son)' },
            size: {
              type: Type.STRING,
              description: 'O‘lchami, modeli yoki varianti (masalan: M-XXL, 38-44, 128GB, Standart)',
            },
            stockText: { type: Type.STRING, description: 'Mavjud yoki Tugagan' },
            description: { type: Type.STRING, description: 'Qisqa va tushunarli tavsif o‘zbek tilida' },
            imageUrl: {
              type: Type.STRING,
              description: 'Agar matnda rasm URL berilgan bo‘lsa yozing, aks holda bo‘sh satr',
            },
          },
          required: [
            'name',
            'categoryLabel',
            'price',
            'size',
            'stockText',
            'description',
            'imageUrl',
          ],
        },
      },
    },
  });

  const jsonStr = (response.text ?? '[]').trim();
  const parsed = JSON.parse(jsonStr) as unknown;
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const priceNum = Math.round(Number(item.price) || 0);
      const rawImg = typeof item.imageUrl === 'string' ? item.imageUrl.trim() : '';
      const safeImg = /^https?:\/\/.+/i.test(rawImg) ? rawImg.slice(0, 500) : '';
      return {
        name: String(item.name || '').trim().slice(0, 140),
        categoryLabel:
          String(item.categoryLabel || 'Asosiy katalog').trim().slice(0, 80) || 'Asosiy katalog',
        price: priceNum,
        size: String(item.size || 'Standart').trim().slice(0, 64) || 'Standart',
        stockText: /tugagan/i.test(String(item.stockText || '')) ? 'Tugagan' : 'Mavjud',
        description: String(item.description || 'Saralangan sifatli mahsulot.')
          .trim()
          .slice(0, 500),
        imageUrl: safeImg,
      };
    })
    .filter((p) => p.name.length > 0 && p.price > 0);
}

export async function fetchTelegramContentFromInput(input: string): Promise<{
  preparedText: string;
  images: InlineImageInput[];
  error?: string;
  reason?: string;
}> {
  const trimmed = input.trim();

  // Private channel link detection (t.me/c/<id>/<postId>)
  if (/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/c\/\d+/i.test(trimmed)) {
    return {
      preparedText: '',
      images: [],
      reason: 'private_channel',
      error:
        'Bu yopiq kanal/guruh havolasi (t.me/c/...). Yopiq guruh postini olish uchun xabarni botga Forward qiling yoki skrinshot / matnini joylang.',
    };
  }

  // Specific post link: https://t.me/<handle>/<postId> or https://t.me/s/<handle>/<postId>
  const postMatch = trimmed.match(
    /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z0-9_]{3,64})\/(\d+)/i
  );

  if (postMatch) {
    const handle = postMatch[1];
    const postId = postMatch[2];
    const embedRes = await fetch(
      `https://t.me/${encodeURIComponent(handle)}/${encodeURIComponent(postId)}?embed=1`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (!embedRes.ok) {
      return {
        preparedText: '',
        images: [],
        error: `Telegram post sahifasi ochilmadi (${embedRes.status}).`,
      };
    }
    const html = await embedRes.text();
    const textMatch = html.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const imgMatch = html.match(/background-image:url\('([^']+)'\)/);
    const rawMsg = textMatch ? cleanHtmlEntities(textMatch[1]) : '';
    const imgUrl = imgMatch && /^https?:\/\//i.test(imgMatch[1]) ? imgMatch[1] : '';

    const images: InlineImageInput[] = [];
    if (imgUrl) {
      const fetchedImg = await fetchImageAsBase64(imgUrl);
      if (fetchedImg) images.push(fetchedImg);
    }

    if (!rawMsg && images.length === 0) {
      return {
        preparedText: '',
        images: [],
        error: `Post topilmadi yoki @${handle} yopiq kanal.`,
      };
    }

    const preparedText = [
      rawMsg || `Telegram post: https://t.me/${handle}/${postId}`,
      imgUrl ? `[Rasm URL: ${imgUrl}]` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return { preparedText, images };
  }

  // Channel handle or URL: https://t.me/<handle> or @handle
  const chMatch =
    trimmed.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z0-9_]{3,64})\/?$/i) ||
    trimmed.match(/^@?([a-zA-Z0-9_]{3,64})$/);

  const handle = chMatch ? chMatch[1] : '';
  if (!handle || !/^[a-zA-Z0-9_]{3,64}$/.test(handle)) {
    return {
      preparedText: '',
      images: [],
      error: 'Telegram kanal yoki post havolasi noto‘g‘ri.',
    };
  }

  const tgRes = await fetch(`https://t.me/s/${encodeURIComponent(handle)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!tgRes.ok) {
    return {
      preparedText: '',
      images: [],
      error: `Telegram sahifasi ochilmadi (${tgRes.status}).`,
    };
  }

  const html = await tgRes.text();
  const postBlocks =
    html.match(
      /<div class="tgme_widget_message_wrap[\s\S]*?(?=<div class="tgme_widget_message_wrap|<\/section>)/g
    ) || [];

  if (postBlocks.length === 0) {
    return {
      preparedText: '',
      images: [],
      reason: 'not_public_channel',
      error: `@${handle} ochiq Telegram kanal emas. Xabarni nusxalang, skrinshot yuklang yoki botga Forward qiling.`,
    };
  }

  const extractedPosts = postBlocks
    .slice(-25)
    .map((block) => {
      const textMatch = block.match(
        /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/
      );
      const imgMatch = block.match(/background-image:url\('([^']+)'\)/);
      const rawMsg = textMatch ? cleanHtmlEntities(textMatch[1]) : '';
      const imgUrl = imgMatch && /^https?:\/\//i.test(imgMatch[1]) ? imgMatch[1] : '';
      return rawMsg ? `${rawMsg}${imgUrl ? `\n[Rasm URL: ${imgUrl}]` : ''}` : '';
    })
    .filter(Boolean);

  if (extractedPosts.length === 0) {
    return {
      preparedText: '',
      images: [],
      error: 'Kanal postlaridan matnli mahsulot ma’lumotlari topilmadi.',
    };
  }

  return {
    preparedText: extractedPosts.join('\n---\n'),
    images: [],
  };
}

export async function pushProductsToSheetsWebhook(
  products: ParsedCatalogProduct[]
): Promise<{ attempted: boolean; ok: boolean; error?: string }> {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (!webhookUrl || products.length === 0) {
    return { attempted: false, ok: false };
  }
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sheetId: DEFAULT_SHEET_ID,
        secret: process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || '',
        products,
      }),
    });
    if (!res.ok) {
      return { attempted: true, ok: false, error: `Sheets HTTP ${res.status}` };
    }
    return { attempted: true, ok: true };
  } catch (err) {
    return {
      attempted: true,
      ok: false,
      error: err instanceof Error ? err.message : 'Sheets ulanish xatosi',
    };
  }
}

async function fetchTelegramFileAsBase64(
  botToken: string,
  fileId: string
): Promise<InlineImageInput | null> {
  try {
    const metaRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const meta = (await metaRes.json().catch(() => null)) as {
      ok?: boolean;
      result?: { file_path?: string };
    } | null;
    const filePath = meta?.result?.file_path;
    if (!meta?.ok || !filePath) return null;

    const fileUrl = `https://api.telegram.org/file/bot${encodeURIComponent(botToken)}/${filePath}`;
    return await fetchImageAsBase64(fileUrl);
  } catch {
    return null;
  }
}

async function sendTelegramReply(
  botToken: string,
  chatId: number | string,
  text: string
): Promise<void> {
  try {
    await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4000),
      }),
    });
  } catch {
    // ignore reply failure
  }
}

export interface TelegramUpdatePayload {
  message?: {
    from?: { id?: number | string; username?: string };
    chat?: { id?: number | string; type?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id?: string; file_size?: number }>;
    document?: { file_id?: string; mime_type?: string };
  };
  channel_post?: {
    chat?: { id?: number | string; type?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id?: string; file_size?: number }>;
    document?: { file_id?: string; mime_type?: string };
  };
}

function isAuthorizedBotSender(
  fromId: string,
  chatId: string
): { allowed: boolean; allowlistConfigured: boolean } {
  const rawUserIds = (process.env.TELEGRAM_ADMIN_USER_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const adminChatId = (process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();

  if (rawUserIds.length > 0) {
    const allowed =
      (fromId && rawUserIds.includes(fromId)) ||
      (adminChatId !== '' && chatId === adminChatId);
    return { allowed, allowlistConfigured: true };
  }

  return { allowed: true, allowlistConfigured: false };
}

export async function processTelegramWebhookUpdate(
  update: TelegramUpdatePayload,
  onProductsExtracted?: (items: ParsedCatalogProduct[]) => void
): Promise<ParsedCatalogProduct[]> {
  const msg = update?.message || update?.channel_post;
  if (!msg) return [];

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const chatId = msg.chat?.id;
  const chatIdStr = chatId !== undefined ? String(chatId) : '';
  const fromIdStr =
    update?.message?.from?.id !== undefined ? String(update.message.from.id) : '';
  const isPrivateOrBotDirect = msg.chat?.type === 'private';

  const authCheck = isAuthorizedBotSender(fromIdStr, chatIdStr);
  if (!authCheck.allowed) {
    if (botToken && chatId && isPrivateOrBotDirect) {
      await sendTelegramReply(
        botToken,
        chatId,
        'Bu bo‘lim faqat do‘kon admini uchun. Buyurtma berish uchun Mini App katalogidan foydalaning.'
      );
    }
    return [];
  }

  let rawText = (msg.caption || msg.text || '').trim();
  if (botToken && chatId && isPrivateOrBotDirect && (rawText === '/id' || rawText === '/start')) {
    const idLine = fromIdStr ? `\n\nSizning Telegram ID: ${fromIdStr}` : '';
    const lockHint = !authCheck.allowlistConfigured
      ? '\n(Boshqa foydalanuvchilarni cheklash uchun ushbu ID raqamini TELEGRAM_ADMIN_USER_IDS sozlamasiga qo‘shing.)'
      : '';
    await sendTelegramReply(
      botToken,
      chatId,
      `Aurelia AI Admin Bot tayyor!\n\nMenga kanal post havolasi (t.me/...), mahsulot matni yoki skrinshot rasm yuboring.${idLine}${lockHint}`
    );
    return [];
  }

  const images: InlineImageInput[] = [];

  // Check for uploaded screenshot / photo
  if (botToken && Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest?.file_id) {
      const img = await fetchTelegramFileAsBase64(botToken, largest.file_id);
      if (img) images.push(img);
    }
  } else if (
    botToken &&
    msg.document?.file_id &&
    msg.document.mime_type?.startsWith('image/')
  ) {
    const img = await fetchTelegramFileAsBase64(botToken, msg.document.file_id);
    if (img) images.push(img);
  }

  // Check if message contains a Telegram post/channel link
  const linkMatch = rawText.match(
    /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?[a-zA-Z0-9_]{3,64}(?:\/\d+)?/i
  );
  if (linkMatch) {
    const fetched = await fetchTelegramContentFromInput(linkMatch[0]);
    if (fetched.preparedText) {
      rawText = `${rawText}\n\n${fetched.preparedText}`;
    }
    if (fetched.images.length > 0) {
      images.push(...fetched.images);
    }
  }

  if (rawText.length < 4 && images.length === 0) {
    return [];
  }

  const items = await extractProductsWithGemini({ rawText, images });
  if (items.length === 0) {
    if (botToken && chatId && isPrivateOrBotDirect) {
      await sendTelegramReply(
        botToken,
        chatId,
        'Mahsulot nomi va narxini ajratib bo‘lmadi. Iltimos, narxi aniq ko‘ringan post, havola yoki skrinshot yuboring.'
      );
    }
    return [];
  }

  onProductsExtracted?.(items);

  const sheetsSync = await pushProductsToSheetsWebhook(items);

  if (botToken && chatId && isPrivateOrBotDirect) {
    const lines = items.slice(0, 8).map(
      (p, idx) =>
        `${idx + 1}. ${p.name} — ${p.price.toLocaleString('ru-RU')} so‘m (${p.categoryLabel})`
    );
    const statusLine = sheetsSync.ok
      ? 'Google Sheets jadvaliga yozildi va Mini Appda yangilanadi.'
      : sheetsSync.attempted
        ? `Google Sheets yozishda xato (${sheetsSync.error}). Mini Appdagi TG Import orqali saqlashingiz mumkin.`
        : 'AI tahlil qildi. Avtomatik Google Sheets ulanishi uchun Mini App → TG Import bo‘limidagi Apps Script havolasini GOOGLE_SHEETS_WEBHOOK_URL ga qo‘shing.';

    await sendTelegramReply(
      botToken,
      chatId,
      `Aurelia AI: ${items.length} ta mahsulot aniqlandi:\n\n${lines.join('\n')}\n\n${statusLine}`
    );
  }

  return items;
}
