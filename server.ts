import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { searchYouTubeVideos } from './api/youtube/search';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

interface ParsedChinaProduct {
  name: string;
  categoryLabel: string;
  price: number;
  size: string;
  stockText: string;
  description: string;
  imageUrl: string;
}

const pendingWebhookProducts: ParsedChinaProduct[] = [];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function extractProductsWithGemini(
  rawText: string,
  usdRate = 12800,
  cnyRate = 1800
): Promise<ParsedChinaProduct[]> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY sozlanmagan.');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Quyidagi Telegram xitoy tovarlari guruhi/kanali xabarlaridan barcha sotiladigan mahsulotlarni ajratib ol va toza O'zbek tilida tartibla.\n\nValyuta kurslari (agar narx $ yoki ¥/yuan bo'lsa so'mga aylantir):\n- 1 USD ($) = ${usdRate} so'm\n- 1 CNY (¥ / yuan) = ${cnyRate} so'm\n- Agar "120 ming" yoki "120k" yozilgan bo'lsa -> 120000.\n- Agar narx umuman ko'rsatilmagan bo'lsa yoki mahsulotga oid bo'lmagan oddiy salomlashuv/reklama xabari bo'lsa, uni ro'yxatga qo'shma.\n\nXabarlar matni:\n${rawText.slice(0, 28000)}`,
    config: {
      systemInstruction:
        'Sen Xitoy tovarlari katalogini avtomatik tuzuvchi ma’lumot tahlilchisisiz. Faqat aniq mahsulot va narxi bor yozuvlarni JSON massiv shaklida qaytar.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: 'Mahsulot nomi (qisqa va aniq, max 120 belgi)' },
            categoryLabel: {
              type: Type.STRING,
              description: 'Kategoriya: Kiyimlar, Poyabzal, Sumkalar, Aksessuarlar, Uy-ro‘zg‘or yoki Elektronika',
            },
            price: { type: Type.INTEGER, description: 'Narxi so‘mda (butun musbat son)' },
            size: { type: Type.STRING, description: 'O‘lchami yoki turi (masalan: M-XXL, 38-44, Standart)' },
            stockText: { type: Type.STRING, description: 'Mavjud yoki Tugagan' },
            description: { type: Type.STRING, description: 'Qisqa tavsif o‘zbek tilida' },
            imageUrl: { type: Type.STRING, description: 'Agar matnda rasm URL berilgan bo‘lsa yozing, aks holda bo‘sh satr' },
          },
          required: ['name', 'categoryLabel', 'price', 'size', 'stockText', 'description', 'imageUrl'],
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
        categoryLabel: String(item.categoryLabel || 'Xitoy tovarlari').trim().slice(0, 80) || 'Xitoy tovarlari',
        price: priceNum,
        size: String(item.size || 'Standart').trim().slice(0, 64) || 'Standart',
        stockText: /tugagan/i.test(String(item.stockText || '')) ? 'Tugagan' : 'Mavjud',
        description: String(item.description || 'Xitoydan keltirilgan sifatli mahsulot.').trim().slice(0, 500),
        imageUrl: safeImg,
      };
    })
    .filter((p) => p.name.length > 0 && p.price > 0);
}

app.post('/api/chat', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: 'GEMINI_API_KEY sozlanmagan. Iltimos, Secrets bo‘limidan API kalitini tekshiring.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      catalogContext?: unknown;
      language?: unknown;
      activeTab?: unknown;
    };

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Xabar matni 1 dan 2000 belgigacha bo‘lishi kerak.' });
      return;
    }

    const lang = body.language === 'ru' || body.language === 'en' ? body.language : 'uz';
    const activeTab = body.activeTab === 'china' ? 'Xitoy tovarlari' : 'O‘simliklar';
    const catalogContext =
      typeof body.catalogContext === 'string' ? body.catalogContext.slice(0, 6000) : '';

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const contents = rawHistory
      .filter(
        (item): item is { role: 'user' | 'model'; text: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { role?: string }).role === 'user' ||
            (item as { role?: string }).role === 'model') &&
          typeof (item as { text?: string }).text === 'string' &&
          (item as { text: string }).text.trim().length > 0
      )
      .map((item) => ({
        role: item.role,
        parts: [{ text: item.text.slice(0, 2000) }],
      }));

    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    const langInstruction =
      lang === 'ru'
        ? 'Отвечай дружелюбно и понятно на русском языке.'
        : lang === 'en'
          ? 'Reply warmly and clearly in English.'
          : 'O‘zbek tilida samimiy, aniq va tushunarli javob ber.';

    const systemInstruction = [
      `Siz "Aurelia" (Xonaki Gullar va Xitoy tovarlari) do‘konining aqlli savdo va o‘simlik parvarishi bo‘yicha maslahatchisisiz.`,
      langInstruction,
      `Hozirgi faol bo‘lim: ${activeTab}.`,
      `Foydalanuvchiga xonaki gullar parvarishi (yorug‘lik, sug‘orish, tuvak, grunt), sovg‘a tanlash, yetkazib berish (Toshkent kuryer 30 000 so‘m yoki olib ketish bepul) va Xitoy tovarlari bo‘yicha amaliy tavsiyalar bering.`,
      `Javoblaringizni ixcham, foydali va ro‘yxat shaklida o‘qishga qulay qilib tuzing.`,
      catalogContext ? `Katalogdagi mavjud mahsulotlar ro‘yxati:\n${catalogContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Gemini javob qaytarmadi. Qayta urinib ko‘ring.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Server xatosi';
    res.status(500).json({ error: `AI bilan bog‘lanishda xato: ${errMsg}` });
  }
});

app.post('/api/telegram/parse', async (req, res) => {
  try {
    const body = req.body as {
      mode?: unknown;
      content?: unknown;
      usdRate?: unknown;
      cnyRate?: unknown;
    };

    const mode = body.mode === 'json' || body.mode === 'channel' ? body.mode : 'text';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const usdRate = Math.max(1000, Math.min(100000, Number(body.usdRate) || 12800));
    const cnyRate = Math.max(200, Math.min(20000, Number(body.cnyRate) || 1800));

    if (!content) {
      res.status(400).json({ ok: false, error: 'Tahlil qilish uchun ma’lumot kiriting.' });
      return;
    }

    let preparedText = '';

    if (mode === 'channel') {
      const match = content.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z0-9_]{3,64})\/?$/i)
        || content.match(/^@?([a-zA-Z0-9_]{3,64})$/);
      const handle = match ? match[1] : '';
      if (!handle || !/^[a-zA-Z0-9_]{3,64}$/.test(handle)) {
        res.status(400).json({
          ok: false,
          error: 'Telegram kanal yoki guruh havolasi noto‘g‘ri.',
        });
        return;
      }

      const tgRes = await fetch(`https://t.me/s/${encodeURIComponent(handle)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!tgRes.ok) {
        res.status(502).json({ ok: false, error: `Telegram sahifasi ochilmadi (${tgRes.status}).` });
        return;
      }
      const html = await tgRes.text();
      const postBlocks = html.match(/<div class="tgme_widget_message_wrap[\s\S]*?(?=<div class="tgme_widget_message_wrap|<\/section>)/g) || [];
      if (postBlocks.length === 0) {
        res.status(422).json({
          ok: false,
          reason: 'not_public_channel',
          error: `@${handle} ochiq Telegram kanal emas (guruh yoki shaxsiy akkaunt). Eski postlar uchun Telegram Desktop'dan "Export chat history (JSON)" qilib yuklang yoki xabarlarni nusxalab joylang.`,
        });
        return;
      }

      const extractedPosts = postBlocks.slice(-25).map((block) => {
        const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
        const imgMatch = block.match(/background-image:url\('([^']+)'\)/);
        const rawMsg = textMatch
          ? textMatch[1]
              .replace(/<br\s*\/?>/gi, '\n')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .trim()
          : '';
        const imgUrl = imgMatch && /^https?:\/\//i.test(imgMatch[1]) ? imgMatch[1] : '';
        return rawMsg ? `${rawMsg}${imgUrl ? `\n[Rasm URL: ${imgUrl}]` : ''}` : '';
      }).filter(Boolean);

      if (extractedPosts.length === 0) {
        res.status(422).json({
          ok: false,
          error: 'Kanal postlaridan matnli mahsulot ma’lumotlari topilmadi.',
        });
        return;
      }
      preparedText = extractedPosts.join('\n---\n');
    } else if (mode === 'json') {
      let parsedJson: { messages?: unknown[] };
      try {
        parsedJson = JSON.parse(content) as { messages?: unknown[] };
      } catch {
        res.status(400).json({ ok: false, error: 'JSON fayl formati noto‘g‘ri (Telegram result.json bo‘lishi kerak).' });
        return;
      }
      const msgs = Array.isArray(parsedJson.messages) ? parsedJson.messages : [];
      const lines: string[] = [];
      for (const m of msgs.slice(-120)) {
        if (!m || typeof m !== 'object') continue;
        const msgObj = m as { type?: unknown; text?: unknown; text_entities?: unknown };
        if (msgObj.type && msgObj.type !== 'message') continue;
        let text = '';
        if (typeof msgObj.text === 'string') {
          text = msgObj.text;
        } else if (Array.isArray(msgObj.text)) {
          text = msgObj.text
            .map((part) => (typeof part === 'string' ? part : (part as { text?: string })?.text || ''))
            .join('');
        } else if (Array.isArray(msgObj.text_entities)) {
          text = msgObj.text_entities
            .map((part) => (part as { text?: string })?.text || '')
            .join('');
        }
        const cleaned = text.trim();
        if (cleaned.length >= 8) {
          lines.push(cleaned);
        }
      }
      if (lines.length === 0) {
        res.status(422).json({ ok: false, error: 'JSON faylda matnli xabarlar topilmadi.' });
        return;
      }
      preparedText = lines.slice(-60).join('\n---\n');
    } else {
      preparedText = content;
    }

    const products = await extractProductsWithGemini(preparedText, usdRate, cnyRate);
    if (products.length === 0) {
      res.status(422).json({
        ok: false,
        error: 'Matndan narxli mahsulotlar ajratib olinmadi. Postlarda mahsulot nomi va narxi borligini tekshiring.',
      });
      return;
    }

    res.json({ ok: true, products });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Tahlil xatosi';
    res.status(500).json({ ok: false, error: msg });
  }
});

app.post('/api/telegram/webhook', async (req, res) => {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (secret && req.header('x-telegram-bot-api-secret-token') !== secret) {
      res.status(403).json({ ok: false });
      return;
    }

    const update = req.body as {
      message?: { text?: string; caption?: string };
      channel_post?: { text?: string; caption?: string };
    };
    const msg = update?.message || update?.channel_post;
    const rawText = (msg?.caption || msg?.text || '').trim();
    if (rawText.length >= 6) {
      const items = await extractProductsWithGemini(rawText);
      items.forEach((item) => {
        if (pendingWebhookProducts.length >= 100) pendingWebhookProducts.shift();
        pendingWebhookProducts.push(item);
      });
    }
    res.json({ ok: true });
  } catch {
    res.status(200).json({ ok: true });
  }
});

app.get('/api/telegram/pending', (_req, res) => {
  res.json({ ok: true, products: pendingWebhookProducts });
});

app.post('/api/telegram/clear-pending', (_req, res) => {
  pendingWebhookProducts.length = 0;
  res.json({ ok: true });
});

app.get('/api/youtube/search', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : 'xonaki gullar parvarishi';
    const videos = await searchYouTubeVideos(q);
    res.json({ ok: true, query: q, videos });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Qidiruvda xatolik',
      videos: [],
    });
  }
});

app.get('/api/telegram/check', async (_req, res) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || '';
  if (!botToken || !chatId) {
    res.json({
      configured: false,
      hasToken: Boolean(botToken),
      hasChatId: Boolean(chatId),
    });
    return;
  }

  try {
    const [meRes, chatRes] = await Promise.all([
      fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/getMe`),
      fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getChat?chat_id=${encodeURIComponent(chatId)}`
      ),
    ]);
    const me = (await meRes.json()) as {
      ok?: boolean;
      result?: { username?: string };
      description?: string;
    };
    const chat = (await chatRes.json()) as {
      ok?: boolean;
      result?: { title?: string; type?: string };
      description?: string;
    };
    res.json({
      configured: true,
      botOk: Boolean(me.ok),
      botUsername: me.result?.username || '',
      botError: me.ok ? '' : me.description || '',
      chatOk: Boolean(chat.ok),
      chatType: chat.result?.type || '',
      chatTitle: chat.result?.title || '',
      chatError: chat.ok ? '' : chat.description || '',
    });
  } catch (err) {
    res.status(500).json({
      configured: true,
      botOk: false,
      chatOk: false,
      error: err instanceof Error ? err.message : 'Tekshirib bo‘lmadi',
    });
  }
});

app.post('/api/order', async (req, res) => {
  try {
    const payload = req.body as Record<string, unknown>;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ ok: false, error: 'Noto‘g‘ri ma’lumot' });
      return;
    }

    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const phone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
    const message = typeof payload.message === 'string' ? payload.message.trim() : '';

    if (name.length < 2 || phone.length < 6 || !message) {
      res.status(400).json({ ok: false, error: 'Majburiy maydonlar to‘ldirilmagan' });
      return;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
    if (botToken && chatId) {
      const sendToTelegram = async (targetChatId: string | number) => {
        const tgRes = await fetch(
          `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: targetChatId,
              text: message.slice(0, 4000),
            }),
          }
        );
        const data = (await tgRes.json().catch(() => null)) as {
          ok?: boolean;
          description?: string;
          parameters?: { migrate_to_chat_id?: number };
        } | null;
        return { ok: tgRes.ok, status: tgRes.status, data };
      };

      let tgResult = await sendToTelegram(chatId);
      if (!tgResult.ok && tgResult.data?.parameters?.migrate_to_chat_id) {
        tgResult = await sendToTelegram(tgResult.data.parameters.migrate_to_chat_id);
      }

      if (!tgResult.ok) {
        res.status(502).json({
          ok: false,
          error: `Telegram guruhga yuborib bo‘lmadi: ${
            tgResult.data?.description || tgResult.status
          }`,
        });
        return;
      }
    }

    res.json({ ok: true, receivedAt: new Date().toISOString() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server xatosi';
    res.status(500).json({ ok: false, error: msg });
  }
});

app.get('/download-html', (_req, res) => {
  const filePath = path.resolve(__dirname, 'dist-single', 'index.html');
  if (!fs.existsSync(filePath)) {
    res.status(404).send('HTML bundle topilmadi.');
    return;
  }
  res.download(filePath, 'index.html');
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
