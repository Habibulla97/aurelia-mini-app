import {
  claimInitialAdminPasscode,
  getAdminAuthStatus,
  issueAdminSessionToken,
  verifyAdminAuthorizationHeader,
  verifyAdminPasscode,
} from '../../lib/adminAuth';

export async function GET(request: Request): Promise<Response> {
  const status = getAdminAuthStatus();
  const authenticated = await verifyAdminAuthorizationHeader(
    request.headers.get('authorization')
  );
  return Response.json({
    ok: true,
    configured: status.configured,
    needsSetup: status.needsSetup,
    authenticated,
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: unknown;
      passcode?: unknown;
    } | null;

    const action = body?.action === 'claim' ? 'claim' : 'login';
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';

    if (action === 'claim') {
      const result = claimInitialAdminPasscode(passcode);
      if (!result.ok || !result.token) {
        return Response.json(
          { ok: false, error: result.error || 'Parol o‘rnatilmadi.' },
          { status: 400 }
        );
      }
      return Response.json({ ok: true, token: result.token });
    }

    const status = getAdminAuthStatus();
    if (status.needsSetup) {
      return Response.json(
        {
          ok: false,
          needsSetup: true,
          error: 'Avval admin parolini o‘rnating.',
        },
        { status: 403 }
      );
    }

    if (!verifyAdminPasscode(passcode)) {
      return Response.json(
        { ok: false, error: 'Admin paroli noto‘g‘ri.' },
        { status: 401 }
      );
    }

    return Response.json({ ok: true, token: issueAdminSessionToken() });
  } catch {
    return Response.json({ ok: false, error: 'Server xatosi' }, { status: 500 });
  }
}
