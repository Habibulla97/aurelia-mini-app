import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  claimInitialAdminPasscode,
  getAdminAuthStatus,
  issueAdminSessionToken,
  verifyAdminAuthorizationHeader,
  verifyAdminPasscode,
} from './lib/adminAuth';
import {
  extractProductsWithGemini,
  fetchTelegramContentFromInput,
  getGeminiClient,
  InlineImageInput,
  ParsedCatalogProduct,
  processTelegramWebhookUpdate,
  TelegramUpdatePayload,
} from './lib/telegramAi';
import { searchYouTubeVideos } from './api/youtube/search';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

const pendingWebhookProducts: ParsedCatalogProduct[] = [];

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
    const activeTab = body.activeTab === 'china' ? 'Xitoy tovarlari' : 'Asosiy katalog';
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
      'Siz "Aurelia" universal savdo platformasining aqlli AI maslahatchisisiz.',
      langInstruction,
      `Hozirgi faol bo‘lim: ${activeTab}.`,
      'Foydalanuvchiga mahsulot tanlash, model va o‘lchamlarni solishtirish, sovg‘a g‘oyalari, to‘lov usullari (Click, Payme, Karta) va yetkazib berish (Toshkent kuryer 30 000 so‘m yoki olib ketish bepul) bo‘yicha amaliy tavsiyalar bering.',
      'Javoblaringizni ixcham, foydali va o‘qishga qulay qilib tuzing.',
      catalogContext ? `Katalogdagi mavjud mahsulotlar ro‘yxati:\n${catalogContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: { systemInstruction },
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

app.get('/api/admin/auth', async (req, res) => {
  const status = getAdminAuthStatus();
  const authenticated = await verifyAdminAuthorizationHeader(req.header('authorization'));
  res.json({
    ok: true,
    configured: status.configured,
    needsSetup: status.needsSetup,
    authenticated,
  });
});

app.post('/api/admin/auth', (req, res) => {
  const body = (req.body || {}) as { action?: unknown; passcode?: unknown };
  const action = body.action === 'claim' ? 'claim' : 'login';
  const passcode = typeof body.passcode === 'string' ? body.passcode : '';

  if (action === 'claim') {
    const result = claimInitialAdminPasscode(passcode);
    if (!result.ok || !result.token) {
      res.status(400).json({ ok: false, error: result.error || 'Parol o‘rnatilmadi.' });
      return;
    }
    res.json({ ok: true, token: result.token });
    return;
  }

  const status = getAdminAuthStatus();
  if (status.needsSetup) {
    res.status(403).json({ ok: false, needsSetup: true, error: 'Avval admin parolini o‘rnating.' });
    return;
  }

  if (!verifyAdminPasscode(passcode)) {
    res.status(401).json({ ok: false, error: 'Admin paroli noto‘g‘ri.' });
    return;
  }

  res.json({ ok: true, token: issueAdminSessionToken() });
});

app.post('/api/telegram/parse', async (req, res) => {
  try {
    const isAdmin = await verifyAdminAuthorizationHeader(req.header('authorization'));
    if (!isAdmin) {
      res.status(401).json({ ok: false, error: 'Admin ruxsati talab qilinadi.' });
      return;
    }

    const body = req.body as {
      mode?: unknown;
      content?: unknown;
      imageBase64?: unknown;
      mimeType?: unknown;
      usdRate?: unknown;
      cnyRate?: unknown;
    };

    const mode =
      body.mode === 'json' || body.mode === 'channel' || body.mode === 'image'
        ? body.mode
        : 'text';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const usdRate = Math.max(1000, Math.min(100000, Number(body.usdRate) || 12800));
    const cnyRate = Math.max(200, Math.min(20000, Number(body.cnyRate) || 1800));

    let preparedText = '';
    const images: InlineImageInput[] = [];

    if (mode === 'image') {
      const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const mimeType =
        typeof body.mimeType === 'string' && body.mimeType.startsWith('image/')
          ? body.mimeType
          : 'image/jpeg';

      if (!cleanBase64 || cleanBase64.length > 7_000_000) {
        res.status(400).json({
          ok: false,
          error: 'Rasm fayli bo‘sh yoki juda katta (maksimal 5 MB skrinshot yuklang).',
        });
        return;
      }

      images.push({ mimeType, data: cleanBase64 });
      preparedText = content;
    } else if (mode === 'channel') {
      if (!content) {
        res.status(400).json({ ok: false, error: 'Telegram kanal yoki post havolasini kiriting.' });
        return;
      }
      const fetched = await fetchTelegramContentFromInput(content);
      if (fetched.error || (!fetched.preparedText && fetched.images.length === 0)) {
        res.status(fetched.reason ? 422 : 400).json({
          ok: false,
          reason: fetched.reason,
          error: fetched.error || 'Telegramdan ma’lumot olinmadi.',
        });
        return;
      }
      preparedText = fetched.preparedText;
      images.push(...fetched.images);
    } else if (mode === 'json') {
      if (!content) {
        res.status(400).json({ ok: false, error: 'JSON fayl ma’lumotlarini yuklang.' });
        return;
      }
      let parsedJson: { messages?: unknown[] };
      try {
        parsedJson = JSON.parse(content) as { messages?: unknown[] };
      } catch {
        res
          .status(400)
          .json({ ok: false, error: 'JSON fayl formati noto‘g‘ri (Telegram result.json bo‘lishi kerak).' });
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
          text = msgObj.text_entities.map((part) => (part as { text?: string })?.text || '').join('');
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
      if (!content) {
        res.status(400).json({ ok: false, error: 'Tahlil qilish uchun matn yoki havola kiriting.' });
        return;
      }
      if (/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\//i.test(content)) {
        const fetched = await fetchTelegramContentFromInput(content);
        if (fetched.preparedText || fetched.images.length > 0) {
          preparedText = fetched.preparedText;
          images.push(...fetched.images);
        } else {
          preparedText = content;
        }
      } else {
        preparedText = content;
      }
    }

    const products = await extractProductsWithGemini({
      rawText: preparedText,
      images,
      usdRate,
      cnyRate,
    });

    if (products.length === 0) {
      res.status(422).json({
        ok: false,
        error:
          'Narxli mahsulotlar ajratib olinmadi. Mahsulot nomi va narxi aniq ko‘rsatilganligini tekshiring.',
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
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret && req.header('x-telegram-bot-api-secret-token') !== secret) {
      res.status(403).json({ ok: false });
      return;
    }

    const update = req.body as TelegramUpdatePayload;
    await processTelegramWebhookUpdate(update, (items) => {
      items.forEach((item) => {
        if (pendingWebhookProducts.length >= 100) pendingWebhookProducts.shift();
        pendingWebhookProducts.push(item);
      });
    });

    res.json({ ok: true });
  } catch {
    res.status(200).json({ ok: true });
  }
});

app.post('/api/telegram/setup-webhook', async (req, res) => {
  try {
    const isAdmin = await verifyAdminAuthorizationHeader(req.header('authorization'));
    if (!isAdmin) {
      res.status(401).json({ ok: false, error: 'Admin ruxsati talab qilinadi.' });
      return;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      res.status(500).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN sozlanmagan.' });
      return;
    }

    const body = req.body as { webhookUrl?: unknown };
    const candidate = typeof body?.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    if (!/^https:\/\/.+/i.test(candidate)) {
      res.status(400).json({
        ok: false,
        error: 'Webhook faqat HTTPS manzilda (masalan Vercel) ulanadi.',
      });
      return;
    }

    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const payload: Record<string, string> = { url: candidate };
    if (secret) payload.secret_token = secret;

    const tgRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    const data = (await tgRes.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
    } | null;

    if (!tgRes.ok || !data?.ok) {
      res.status(502).json({
        ok: false,
        error: data?.description || 'Telegram setWebhook xatosi',
      });
      return;
    }

    res.json({ ok: true, webhookUrl: candidate });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Server xatosi',
    });
  }
});

app.get('/api/telegram/pending', async (req, res) => {
  const isAdmin = await verifyAdminAuthorizationHeader(req.header('authorization'));
  if (!isAdmin) {
    res.status(401).json({ ok: false, error: 'Admin ruxsati talab qilinadi.' });
    return;
  }
  res.json({ ok: true, products: pendingWebhookProducts });
});

app.post('/api/telegram/clear-pending', async (req, res) => {
  const isAdmin = await verifyAdminAuthorizationHeader(req.header('authorization'));
  if (!isAdmin) {
    res.status(401).json({ ok: false, error: 'Admin ruxsati talab qilinadi.' });
    return;
  }
  pendingWebhookProducts.length = 0;
  res.json({ ok: true });
});

app.get('/api/youtube/search', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : 'yangi gadjetlar tovarlar obzor';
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

app.get('/api/telegram/check', async (req, res) => {
  const isAdmin = await verifyAdminAuthorizationHeader(req.header('authorization'));
  if (!isAdmin) {
    res.status(401).json({ ok: false, error: 'Admin ruxsati talab qilinadi.' });
    return;
  }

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
