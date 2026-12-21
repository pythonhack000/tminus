import { safeEqual } from './opportunity.ts';

/** Telegram Mini App launch data, checked the way core.telegram.org/bots/webapps describes it. */

const DAY_SECONDS = 86_400;
// Phones run a little fast or slow; a launch stamped a minute ahead is still a real launch.
const CLOCK_SKEW_SECONDS = 60;

export type InitCheck = { ok: true; userId: number } | { ok: false; reason: 'malformed' | 'bad_hash' | 'expired' };

const encoder = new TextEncoder();

async function hmac(key: Uint8Array<ArrayBuffer>, data: string): Promise<Uint8Array<ArrayBuffer>> {
  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data)));
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

function userIdOf(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const id = (JSON.parse(raw) as { id?: unknown }).id;
    return typeof id === 'number' && Number.isSafeInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export async function checkInitData(initData: string, botToken: string, now: Date, maxAgeSeconds = DAY_SECONDS): Promise<InitCheck> {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  const authDate = Number(params.get('auth_date'));
  const userId = userIdOf(params.get('user'));
  if (!hash || !Number.isInteger(authDate) || authDate <= 0 || userId === null) return { ok: false, reason: 'malformed' };

  const checkString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');
  const secret = await hmac(encoder.encode('WebAppData'), botToken);
  if (!safeEqual(hex(await hmac(secret, checkString)), hash)) return { ok: false, reason: 'bad_hash' };

  const age = now.getTime() / 1000 - authDate;
  if (age > maxAgeSeconds || age < -CLOCK_SKEW_SECONDS) return { ok: false, reason: 'expired' };
  return { ok: true, userId };
}
