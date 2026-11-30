export async function POST(request: Request): Promise<Response> {
  try {
    const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') {
      return Response.json({ ok: false, error: 'Noto‘g‘ri ma’lumot' }, { status: 400 });
    }

    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const phone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
    const message = typeof payload.message === 'string' ? payload.message.trim() : '';

    if (name.length < 2 || phone.length < 6 || !message) {
      return Response.json(
        { ok: false, error: 'Majburiy maydonlar to‘ldirilmagan' },
        { status: 400 }
      );
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
    if (!botToken || !chatId) {
      return Response.json(
        {
          ok: false,
          error: 'TELEGRAM_BOT_TOKEN yoki TELEGRAM_ADMIN_CHAT_ID sozlanmagan',
        },
        { status: 500 }
      );
    }

    const tgRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message.slice(0, 4000),
        }),
      }
    );

    if (!tgRes.ok) {
      const tgErr = (await tgRes.json().catch(() => null)) as { description?: string } | null;
      return Response.json(
        {
          ok: false,
          error: `Telegram guruhga yuborib bo‘lmadi: ${tgErr?.description || tgRes.status}`,
        },
        { status: 502 }
      );
    }

    return Response.json({ ok: true, receivedAt: new Date().toISOString() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server xatosi';
    return Response.json({ ok: false, error: msg }, { status: 500 });
  }
}
