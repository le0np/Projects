import crypto from 'node:crypto';

export const COOKIE = 'kasa_session';
export const SESSION_DAYS = 30;

const mac = (secret, payload) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');

export function signSession(secret, expiresMs) {
  const payload = `kasa.${expiresMs}`;
  return `${payload}.${mac(secret, payload)}`;
}

export function verifySession(secret, value, now) {
  if (typeof value !== 'string') return false;
  const parts = value.split('.');
  if (parts.length !== 3 || parts[0] !== 'kasa') return false;
  const expected = Buffer.from(mac(secret, `${parts[0]}.${parts[1]}`));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  return Number(parts[1]) > now.getTime();
}

export function passwordMatches(expected, given) {
  if (!expected || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(given).digest();
  return crypto.timingSafeEqual(a, b);
}

export function readCookie(header, name) {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}
