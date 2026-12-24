import { QueryClient } from '@tanstack/react-query';
import { keep, recall } from './remember';

const KEY = ['life', 'snoozes'];
const client = () => new QueryClient();

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  localStorage.setItem('sb-x-auth-token', '{}');
});
afterEach(() => vi.useRealTimers());

const saved = () => {
  const qc = client();
  const stop = keep(qc);
  qc.setQueryData(KEY, new Map([['a', '2027-01-04']]));
  vi.advanceTimersByTime(2000);
  stop();
};

describe('the last screen', () => {
  it('comes back with its maps still maps', () => {
    saved();
    const qc = client();
    expect(recall(qc)).toBe(true);
    expect(qc.getQueryData(KEY)).toEqual(new Map([['a', '2027-01-04']]));
  });
  it('stays hidden from somebody who is not signed in', () => {
    saved();
    localStorage.removeItem('sb-x-auth-token');
    const qc = client();
    expect(recall(qc)).toBe(false);
    expect(qc.getQueryData(KEY)).toBeUndefined();
  });
  it('is not shown after a week', () => {
    saved();
    vi.advanceTimersByTime(8 * 864e5);
    expect(recall(client())).toBe(false);
  });
  it('survives a broken copy', () => {
    localStorage.setItem('ebatoria.data', '{');
    expect(recall(client())).toBe(false);
    expect(localStorage.getItem('ebatoria.data')).toBeNull();
  });
});
