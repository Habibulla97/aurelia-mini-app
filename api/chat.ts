import { GoogleGenAI } from '@google/genai';

export async function POST(request: Request): Promise<Response> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return Response.json(
        { error: 'GEMINI_API_KEY sozlanmagan. Muhit o‘zgaruvchisini tekshiring.' },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      message?: unknown;
      history?: unknown;
      catalogContext?: unknown;
      language?: unknown;
      activeTab?: unknown;
    } | null;

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) {
      return Response.json(
        { error: 'Xabar matni 1 dan 2000 belgigacha bo‘lishi kerak.' },
        { status: 400 }
      );
    }

    const lang = body?.language === 'ru' || body?.language === 'en' ? body.language : 'uz';
    const activeTab = body?.activeTab === 'china' ? 'Xitoy tovarlari' : 'O‘simliklar';
    const catalogContext =
      typeof body?.catalogContext === 'string' ? body.catalogContext.slice(0, 6000) : '';

    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-10) : [];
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
      'Siz "Aurelia" (Xonaki Gullar va Xitoy tovarlari) do‘konining aqlli savdo va o‘simlik parvarishi bo‘yicha maslahatchisisiz.',
      langInstruction,
      `Hozirgi faol bo‘lim: ${activeTab}.`,
      'Foydalanuvchiga xonaki gullar parvarishi (yorug‘lik, sug‘orish, tuvak, grunt), sovg‘a tanlash, yetkazib berish (Toshkent kuryer 30 000 so‘m yoki olib ketish bepul) va Xitoy tovarlari bo‘yicha amaliy tavsiyalar bering.',
      'Javoblaringizni ixcham, foydali va ro‘yxat shaklida o‘qishga qulay qilib tuzing.',
      catalogContext ? `Katalogdagi mavjud mahsulotlar ro‘yxati:\n${catalogContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: { systemInstruction },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return Response.json(
        { error: 'Gemini javob qaytarmadi. Qayta urinib ko‘ring.' },
        { status: 502 }
      );
    }

    return Response.json({ reply });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Server xatosi';
    return Response.json({ error: `AI bilan bog‘lanishda xato: ${errMsg}` }, { status: 500 });
  }
}
