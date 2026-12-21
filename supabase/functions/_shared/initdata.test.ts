// @vitest-environment node
import { checkInitData } from './initdata';

const TOKEN = '123456:test-token-for-unit-tests';
const SIGNED_AT = 1_766_300_000;
const minutesLater = (m: number) => new Date((SIGNED_AT + m * 60) * 1000);

// Hash computed with Python's hmac module, a separate implementation from the Web Crypto code under test.
const LAUNCH = new URLSearchParams({
  query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
  user: JSON.stringify({ id: 279058397, first_name: 'Test', language_code: 'ru' }),
  auth_date: String(SIGNED_AT),
  hash: '704efcfe6e47e590abcbcdc68f8968f4fe6a74ba42a1fa86eb17953bb75594fd',
}).toString();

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
    expect(await checkInitData(`auth_date=${SIGNED_AT}&hash=00`, TOKEN, minutesLater(1))).toEqual({ ok: false, reason: 'malformed' });
  });
});
