import { GoogleGenAI, Type } from '@google/genai';

interface ParsedChinaProduct {
  name: string;
  categoryLabel: string;
  price: number;
  size: string;
  stockText: string;
  description: string;
  imageUrl: string;
}

async function extractProductsWithGemini(
  rawText: string,
  usdRate = 12800,
  cnyRate = 1800
): Promise<ParsedChinaProduct[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY sozlanmagan.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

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
              description:
                'Kategoriya: Kiyimlar, Poyabzal, Sumkalar, Aksessuarlar, Uy-ro‘zg‘or yoki Elektronika',
            },
            price: { type: Type.INTEGER, description: 'Narxi so‘mda (butun musbat son)' },
            size: {
              type: Type.STRING,
              description: 'O‘lchami yoki turi (masalan: M-XXL, 38-44, Standart)',
            },
            stockText: { type: Type.STRING, description: 'Mavjud yoki Tugagan' },
            description: { type: Type.STRING, description: 'Qisqa tavsif o‘zbek tilida' },
            imageUrl: {
              type: Type.STRING,
              description: 'Agar matnda rasm URL berilgan bo‘lsa yozing, aks holda bo‘sh satr',
            },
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
        categoryLabel:
          String(item.categoryLabel || 'Xitoy tovarlari').trim().slice(0, 80) || 'Xitoy tovarlari',
        price: priceNum,
        size: String(item.size || 'Standart').trim().slice(0, 64) || 'Standart',
        stockText: /tugagan/i.test(String(item.stockText || '')) ? 'Tugagan' : 'Mavjud',
        description: String(item.description || 'Xitoydan keltirilgan sifatli mahsulot.')
          .trim()
          .slice(0, 500),
        imageUrl: safeImg,
      };
    })
    .filter((p) => p.name.length > 0 && p.price > 0);
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as {
      mode?: unknown;
      content?: unknown;
      usdRate?: unknown;
      cnyRate?: unknown;
    } | null;

    const mode = body?.mode === 'json' || body?.mode === 'channel' ? body.mode : 'text';
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const usdRate = Math.max(1000, Math.min(100000, Number(body?.usdRate) || 12800));
    const cnyRate = Math.max(200, Math.min(20000, Number(body?.cnyRate) || 1800));

    if (!content) {
      return Response.json(
        { ok: false, error: 'Tahlil qilish uchun ma’lumot kiriting.' },
        { status: 400 }
      );
    }

    let preparedText = '';

    if (mode === 'channel') {
      const match =
        content.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z0-9_]{3,64})\/?$/i) ||
        content.match(/^@?([a-zA-Z0-9_]{3,64})$/);
      const handle = match ? match[1] : '';
      if (!handle || !/^[a-zA-Z0-9_]{3,64}$/.test(handle)) {
        return Response.json(
          { ok: false, error: 'Telegram kanal yoki guruh havolasi noto‘g‘ri.' },
          { status: 400 }
        );
      }

      const tgRes = await fetch(`https://t.me/s/${encodeURIComponent(handle)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!tgRes.ok) {
        return Response.json(
          { ok: false, error: `Telegram sahifasi ochilmadi (${tgRes.status}).` },
          { status: 502 }
        );
      }
      const html = await tgRes.text();
      const postBlocks =
        html.match(
          /<div class="tgme_widget_message_wrap[\s\S]*?(?=<div class="tgme_widget_message_wrap|<\/section>)/g
        ) || [];
      if (postBlocks.length === 0) {
        return Response.json(
          {
            ok: false,
            reason: 'not_public_channel',
            error: `@${handle} ochiq Telegram kanal emas (guruh yoki shaxsiy akkaunt). Eski postlar uchun Telegram Desktop'dan "Export chat history (JSON)" qilib yuklang yoki xabarlarni nusxalab joylang.`,
          },
          { status: 422 }
        );
      }

      const extractedPosts = postBlocks
        .slice(-25)
        .map((block) => {
          const textMatch = block.match(
            /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/
          );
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
        })
        .filter(Boolean);

      if (extractedPosts.length === 0) {
        return Response.json(
          { ok: false, error: 'Kanal postlaridan matnli mahsulot ma’lumotlari topilmadi.' },
          { status: 422 }
        );
      }
      preparedText = extractedPosts.join('\n---\n');
    } else if (mode === 'json') {
      let parsedJson: { messages?: unknown[] };
      try {
        parsedJson = JSON.parse(content) as { messages?: unknown[] };
      } catch {
        return Response.json(
          {
            ok: false,
            error: 'JSON fayl formati noto‘g‘ri (Telegram result.json bo‘lishi kerak).',
          },
          { status: 400 }
        );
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
        return Response.json(
          { ok: false, error: 'JSON faylda matnli xabarlar topilmadi.' },
          { status: 422 }
        );
      }
      preparedText = lines.slice(-60).join('\n---\n');
    } else {
      preparedText = content;
    }

    const products = await extractProductsWithGemini(preparedText, usdRate, cnyRate);
    if (products.length === 0) {
      return Response.json(
        {
          ok: false,
          error:
            'Matndan narxli mahsulotlar ajratib olinmadi. Postlarda mahsulot nomi va narxi borligini tekshiring.',
        },
        { status: 422 }
      );
    }

    return Response.json({ ok: true, products });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Tahlil xatosi';
    return Response.json({ ok: false, error: msg }, { status: 500 });
  }
}
