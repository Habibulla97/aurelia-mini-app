import { verifyAdminAuthorizationHeader } from '../../lib/adminAuth';

export async function POST(request: Request): Promise<Response> {
  try {
    const isAdmin = await verifyAdminAuthorizationHeader(request.headers.get('authorization'));
    if (!isAdmin) {
      return Response.json(
        { ok: false, error: 'Admin ruxsati talab qilinadi.' },
        { status: 401 }
      );
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      return Response.json(
        { ok: false, error: 'TELEGRAM_BOT_TOKEN sozlanmagan.' },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) as { webhookUrl?: unknown } | null;
    const reqUrl = new URL(request.url);
    const defaultWebhook = `${reqUrl.origin}/api/telegram/webhook`;
    const candidate =
      typeof body?.webhookUrl === 'string' && body.webhookUrl.trim()
        ? body.webhookUrl.trim()
        : defaultWebhook;

    if (!/^https:\/\/.+/i.test(candidate)) {
      return Response.json(
        { ok: false, error: 'Webhook faqat HTTPS manzilda (masalan Vercel) ulanadi.' },
        { status: 400 }
      );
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
      return Response.json(
        { ok: false, error: data?.description || 'Telegram setWebhook xatosi' },
        { status: 502 }
      );
    }

    return Response.json({ ok: true, webhookUrl: candidate });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Server xatosi' },
      { status: 500 }
    );
  }
}
