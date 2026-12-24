import { inTime, troubleOf } from './sending';

describe('troubleOf', () => {
  it('throws away only what the server will never take', () => {
    expect(troubleOf({ context: { status: 422 } })).toBe('refused');
    expect(troubleOf({ status: 400, statusCode: '413' })).toBe('refused');
  });

  it('keeps a note when it is the login that ran out', () => {
    expect(troubleOf({ context: { status: 403 } })).toBe('door');
    expect(troubleOf({ status: 400, statusCode: '403' })).toBe('door');
  });

  it('tells a dead server from a dead network', () => {
    expect(troubleOf({ context: { status: 502 } })).toBe('server');
    expect(troubleOf(new TypeError('Failed to fetch'))).toBe('offline');
    expect(troubleOf({ context: new TypeError('Load failed') })).toBe('offline');
  });
});

describe('inTime', () => {
  it('gives up on a request that hangs', async () => {
    await expect(inTime(new Promise(() => {}), 5)).rejects.toThrow('no answer in time');
    await expect(inTime(Promise.resolve('ok'), 5)).resolves.toBe('ok');
  });
});
