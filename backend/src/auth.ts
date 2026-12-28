/**
 * Auth: JWT HS256 firmado con WebCrypto + hash de contraseñas PBKDF2.
 * Todo compatible con Cloudflare Workers (sin Node crypto).
 */
const JWT_SECRET = (globalThis as any).JWT_SECRET ?? 'dev-secret-change-me';

function toBytes(input: string | ArrayBuffer | ArrayBufferView): Uint8Array {
  if (typeof input === 'string') {
    const bin = atob(input);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
}

function base64url(src: string | ArrayBuffer | ArrayBufferView): string {
  const bytes = toBytes(src);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlDecode(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4;
  const padded = pad ? b64 + '='.repeat(4 - pad) : b64;
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function hmacKey(): Promise<CryptoKey> {
  const secret = typeof JWT_SECRET === 'string' ? JWT_SECRET : 'dev-secret-change-me';
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signJwt(payload: Record<string, unknown>, expiresInSec = 7 * 24 * 3600): Promise<string> {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec }));
  const signingInput = `${header}.${body}`;
  const key = await hmacKey();
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64url(sig)}`;
}

export async function verifyJwt(token: string): Promise<Record<string, unknown> | null> {
  try {
    const [header, body, sig] = token.split('.');
    if (!header || !body || !sig) return null;
    const key = await hmacKey();
    const sigBytes = base64urlDecode(sig);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as unknown as ArrayBuffer,
      new TextEncoder().encode(`${header}.${body}`)
    );
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64urlDecode(body))) as Record<string, unknown>;
    if (payload.exp && typeof payload.exp === 'number' && Date.now() >= payload.exp * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Comparación en tiempo constante para evitar timing attacks (timingSafeEqual no
 * está disponible en SubtleCrypto de Workers).
 */
function constEq(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * PBKDF2-HMAC-SHA256 a 256 bits, 100 000 iters, sal aleatoria de 16 bytes.
 * Formato: `pbkdf2$iterations$salt$hash` (base64url).
 */
export async function hashPassword(password: string): Promise<string> {
  const iterations = 100_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), { name: 'PBKDF2' }, false, [
    'deriveBits',
  ]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as unknown as ArrayBuffer, iterations, hash: 'SHA-256' },
      key,
      256
    )
  );
  return `pbkdf2$${iterations}$${base64url(salt)}$${base64url(bits)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10);
  const salt = base64urlDecode(parts[2]);
  const expected = base64urlDecode(parts[3]);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), { name: 'PBKDF2' }, false, [
    'deriveBits',
  ]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as unknown as ArrayBuffer, iterations, hash: 'SHA-256' },
      key,
      expected.byteLength * 8
    )
  );
  return constEq(bits, expected);
}