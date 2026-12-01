import { processTelegramWebhookUpdate, TelegramUpdatePayload } from '../../lib/telegramAi';

export async function POST(request: Request): Promise<Response> {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret && request.headers.get('x-telegram-bot-api-secret-token') !== secret) {
      return Response.json({ ok: false }, { status: 403 });
    }

    const update = (await request.json().catch(() => null)) as TelegramUpdatePayload | null;
    if (!update) {
      return Response.json({ ok: true });
    }

    const products = await processTelegramWebhookUpdate(update);
    return Response.json({ ok: true, extractedCount: products.length });
  } catch {
    return Response.json({ ok: true });
  }
}
