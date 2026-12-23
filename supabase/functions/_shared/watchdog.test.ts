import { describe, expect, it } from 'vitest';
import { dushanbeDate, scoutMark, scoutMissed } from './watchdog';
import { heardAs, LILITH } from './voice';

// 2026-12-09 is a Wednesday, a scout day; 2026-12-10 is a Thursday.
const at = (iso: string) => new Date(iso);

describe('scout watchdog', () => {
  it('dates the day in Dushanbe time, not UTC', () => {
    expect(dushanbeDate(at('2026-12-08T20:00:00Z'))).toBe('2026-12-09');
    expect(dushanbeDate(at('2026-12-08T18:00:00Z'))).toBe('2026-12-08');
  });

  it('keys the scout mark by the Dushanbe day', () => {
    expect(scoutMark(at('2026-12-09T04:20:00Z'))).toBe('scout:2026-12-09');
  });

  it('stays quiet before 10:00 Dushanbe on a scout day', () => {
    expect(scoutMissed(at('2026-12-09T04:59:00Z'), new Set())).toBeNull();
  });

  it('alerts after 10:00 when the scout sent no summary', () => {
    const alert = scoutMissed(at('2026-12-09T05:00:00Z'), new Set());
    expect(alert?.key).toBe('scout-missed:2026-12-09');
    expect(alert?.text).toMatch(heardAs(LILITH.bot.scoutSlept(10)));
  });

  it('stays quiet when the scout reported', () => {
    expect(scoutMissed(at('2026-12-09T06:00:00Z'), new Set(['scout:2026-12-09']))).toBeNull();
  });

  it('alerts once per day', () => {
    expect(scoutMissed(at('2026-12-09T06:00:00Z'), new Set(['scout-missed:2026-12-09']))).toBeNull();
  });

  it('ignores days the scout does not run', () => {
    expect(scoutMissed(at('2026-12-10T08:00:00Z'), new Set())).toBeNull();
  });
});
