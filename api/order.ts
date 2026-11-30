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

    const sendToTelegram = async (targetChatId: string | number) => {
      const res = await fetch(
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
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        description?: string;
        parameters?: { migrate_to_chat_id?: number };
      } | null;
      return { ok: res.ok, status: res.status, data };
    };

    let tgResult = await sendToTelegram(chatId);
    if (!tgResult.ok && tgResult.data?.parameters?.migrate_to_chat_id) {
      tgResult = await sendToTelegram(tgResult.data.parameters.migrate_to_chat_id);
    }

    if (!tgResult.ok) {
      return Response.json(
        {
          ok: false,
          error: `Telegram guruhga yuborib bo‘lmadi: ${
            tgResult.data?.description || tgResult.status
          }`,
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
