import { describe, expect, it } from 'vitest';
import { formatDushanbe, tMinus } from './countdown';

const at = (iso: string) => new Date(iso);

describe('tMinus', () => {
  it('returns rolling when deadline is null', () => {
    const t = tMinus(null, at('2026-11-29T00:00:00Z'));
    expect(t.state).toBe('rolling');
    expect(t.urgent).toBe(false);
  });

  it('returns closed when deadline has passed', () => {
    expect(tMinus('2026-11-01T00:00:00Z', at('2026-11-29T00:00:00Z')).state).toBe('closed');
  });

  it('splits remaining time', () => {
    const t = tMinus('2026-12-05T03:00:00+05:00', at('2026-11-29T12:00:00+05:00'));
    expect(t).toMatchObject({ state: 'open', days: 5, hours: 15, minutes: 0, seconds: 0, urgent: false });
  });

  it('flags urgent under 72 hours', () => {
    const deadline = '2026-12-05T00:00:00Z';
    const justUnder = new Date(Date.parse(deadline) - (71 * 3600 + 59 * 60) * 1000);
    const exactly = new Date(Date.parse(deadline) - 72 * 3600 * 1000);
    expect(tMinus(deadline, justUnder).urgent).toBe(true);
    expect(tMinus(deadline, exactly).urgent).toBe(false);
  });
});

describe('formatDushanbe', () => {
  it('formats in Dushanbe time', () => {
    expect(formatDushanbe('2026-12-04T22:00:00Z')).toBe('05 DEC 03:00');
  });
});
