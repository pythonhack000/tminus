// @vitest-environment node
import { createHmac } from 'node:crypto';
import { checkInitData } from './initdata';

const TOKEN = '123456:test-token-for-unit-tests';
const SIGNED_AT = 1_766_300_000;
const minutesLater = (m: number) => new Date((SIGNED_AT + m * 60) * 1000);

/** Signs launch data with node:crypto, a separate implementation from the Web Crypto code under test. */
function signed(fields: Record<string, string>, token = TOKEN): string {
  const checkString = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(checkString).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

const LAUNCH = signed({
  query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
  user: JSON.stringify({ id: 279058397, first_name: 'Test', language_code: 'ru' }),
  auth_date: String(SIGNED_AT),
});

describe('checkInitData', () => {
  it('accepts launch data signed with the bot token and returns the user id', async () => {
    expect(await checkInitData(LAUNCH, TOKEN, minutesLater(5))).toEqual({ ok: true, userId: 279058397 });
  });

  it('rejects launch data with any field changed', async () => {
    expect(await checkInitData(LAUNCH.replace('279058397', '279058398'), TOKEN, minutesLater(5))).toEqual({ ok: false, reason: 'bad_hash' });
  });

  it('rejects launch data signed by another bot', async () => {
    expect(await checkInitData(LAUNCH, '654321:another-bot', minutesLater(5))).toEqual({ ok: false, reason: 'bad_hash' });
  });

  it('rejects launch data older than the allowed age', async () => {
    expect(await checkInitData(LAUNCH, TOKEN, minutesLater(24 * 60 + 1))).toEqual({ ok: false, reason: 'expired' });
    expect(await checkInitData(LAUNCH, TOKEN, minutesLater(6), 300)).toEqual({ ok: false, reason: 'expired' });
  });

  it('rejects launch data dated in the future', async () => {
    expect(await checkInitData(LAUNCH, TOKEN, minutesLater(-10))).toEqual({ ok: false, reason: 'expired' });
  });

  it('rejects missing pieces', async () => {
    expect(await checkInitData('', TOKEN, minutesLater(1))).toEqual({ ok: false, reason: 'malformed' });
    expect(await checkInitData(LAUNCH.replace(/&hash=.*/, ''), TOKEN, minutesLater(1))).toEqual({ ok: false, reason: 'malformed' });
    expect(await checkInitData(signed({ auth_date: String(SIGNED_AT) }), TOKEN, minutesLater(1))).toEqual({ ok: false, reason: 'malformed' });
  });
});
