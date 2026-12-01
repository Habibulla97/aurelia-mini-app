import { verifyAdminAuthorizationHeader } from '../../lib/adminAuth';
import {
  extractProductsWithGemini,
  fetchTelegramContentFromInput,
  InlineImageInput,
} from '../../lib/telegramAi';

export async function POST(request: Request): Promise<Response> {
  try {
    const isAdmin = await verifyAdminAuthorizationHeader(request.headers.get('authorization'));
    if (!isAdmin) {
      return Response.json(
        { ok: false, error: 'Admin ruxsati talab qilinadi.' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      mode?: unknown;
      content?: unknown;
      imageBase64?: unknown;
      mimeType?: unknown;
      usdRate?: unknown;
      cnyRate?: unknown;
    } | null;

    const mode =
      body?.mode === 'json' || body?.mode === 'channel' || body?.mode === 'image'
        ? body.mode
        : 'text';
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const usdRate = Math.max(1000, Math.min(100000, Number(body?.usdRate) || 12800));
    const cnyRate = Math.max(200, Math.min(20000, Number(body?.cnyRate) || 1800));

    let preparedText = '';
    const images: InlineImageInput[] = [];

    if (mode === 'image') {
      const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const mimeType =
        typeof body?.mimeType === 'string' && body.mimeType.startsWith('image/')
          ? body.mimeType
          : 'image/jpeg';

      if (!cleanBase64 || cleanBase64.length > 7_000_000) {
        return Response.json(
          {
            ok: false,
            error: 'Rasm fayli bo‘sh yoki juda katta (maksimal 5 MB skrinshot yuklang).',
          },
          { status: 400 }
        );
      }

      images.push({ mimeType, data: cleanBase64 });
      preparedText = content;
    } else if (mode === 'channel') {
      if (!content) {
        return Response.json(
          { ok: false, error: 'Telegram kanal yoki post havolasini kiriting.' },
          { status: 400 }
        );
      }
      const fetched = await fetchTelegramContentFromInput(content);
      if (fetched.error || (!fetched.preparedText && fetched.images.length === 0)) {
        return Response.json(
          {
            ok: false,
            reason: fetched.reason,
            error: fetched.error || 'Telegramdan ma’lumot olinmadi.',
          },
          { status: fetched.reason ? 422 : 400 }
        );
      }
      preparedText = fetched.preparedText;
      images.push(...fetched.images);
    } else if (mode === 'json') {
      if (!content) {
        return Response.json(
          { ok: false, error: 'JSON fayl ma’lumotlarini yuklang.' },
          { status: 400 }
        );
      }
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
      if (!content) {
        return Response.json(
          { ok: false, error: 'Tahlil qilish uchun matn yoki havola kiriting.' },
          { status: 400 }
        );
      }
      // If user pasted a direct t.me link inside Text mode, fetch that post automatically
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
      return Response.json(
        {
          ok: false,
          error:
            'Narxli mahsulotlar ajratib olinmadi. Mahsulot nomi va narxi aniq ko‘rsatilganligini tekshiring.',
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
