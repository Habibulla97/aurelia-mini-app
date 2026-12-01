import crypto from 'crypto';

const FIREBASE_PROJECT_ID = 'sunlit-descent-355215';
const ADMIN_EMAIL = 'hamdamovhabibulla@gmail.com';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const SESSION_SIGNING_KEY =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

let claimedAdminHash: { salt: string; hash: string } | null = null;
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function constantTimeEquals(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function getAdminAuthStatus(): { configured: boolean; needsSetup: boolean } {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  const configured = Boolean(envPasscode || claimedAdminHash);
  return {
    configured,
    needsSetup: !configured,
  };
}

export function claimInitialAdminPasscode(passcode: string): { ok: boolean; error?: string; token?: string } {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  if (envPasscode || claimedAdminHash) {
    return { ok: false, error: 'Admin paroli allaqachon o‘rnatilgan.' };
  }

  const clean = passcode.trim();
  if (clean.length < 6 || clean.length > 128) {
    return { ok: false, error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
  claimedAdminHash = { salt, hash };

  return { ok: true, token: issueAdminSessionToken() };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const clean = passcode.trim();
  if (!clean) return false;

  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  if (envPasscode) {
    return constantTimeEquals(clean, envPasscode);
  }

  if (!claimedAdminHash) return false;
  const computed = crypto.scryptSync(clean, claimedAdminHash.salt, 64);
  const expected = Buffer.from(claimedAdminHash.hash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function issueAdminSessionToken(): string {
  const now = Date.now();
  const payload = base64UrlEncode(
    JSON.stringify({
      role: 'admin',
      iat: now,
      exp: now + SESSION_TTL_MS,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payload).digest()
  );
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payloadB64).digest()
  );
  if (!constantTimeEquals(sigB64, expectedSig)) return false;

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      role?: unknown;
      exp?: unknown;
    };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase token certs');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(86400, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + maxAgeSec * 1000,
  };
  return certs;
}

export async function verifyFirebaseAdminIdToken(idToken: string): Promise<boolean> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return false;
    const [headerB64, payloadB64, sigB64] = parts;

    const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return false;

    const certs = await getGoogleSecureTokenCerts();
    const pem = certs[header.kid];
    if (!pem) return false;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const isValidSig = verifier.verify(pem, base64UrlDecode(sigB64));
    if (!isValidSig) return false;

    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    return (
      payload.aud === FIREBASE_PROJECT_ID &&
      payload.iss === `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` &&
      typeof payload.sub === 'string' &&
      payload.sub.length > 0 &&
      typeof payload.exp === 'number' &&
      payload.exp > nowSec &&
      payload.email_verified === true &&
      payload.email === ADMIN_EMAIL
    );
  } catch {
    return false;
  }
}

export function extractBearerToken(authHeader: string | null | undefined): string {
  if (!authHeader) return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export async function verifyAdminAuthorizationHeader(
  authHeader: string | null | undefined
): Promise<boolean> {
  const token = extractBearerToken(authHeader);
  if (!token) return false;
  if (verifyAdminSessionToken(token)) return true;
  return await verifyFirebaseAdminIdToken(token);
}
