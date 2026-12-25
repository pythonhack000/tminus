import { owedAt, setOf } from './sets';

describe('setOf', () => {
  it('keeps the exercise of a prayer and changes the way every day', () => {
    const week = ['2026-12-28', '2026-12-29', '2026-12-30'].map((day) => setOf('fajr', day));
    expect(new Set(week.map((s) => s.name))).toEqual(new Set(['Отжимания']));
    expect(new Set(week.map((s) => s.how)).size).toBe(3);
    expect(setOf('fajr', '2026-12-28')).toEqual(week[0]);
  });
});

describe('owedAt', () => {
  it('asks for both, then for what is left, then for nothing', () => {
    expect(owedAt('asr', [])).toEqual({ prayer: 'asr', read: false, moved: false });
    expect(owedAt('asr', ['asr', 'dhuhr+'])).toEqual({ prayer: 'asr', read: true, moved: false });
    expect(owedAt('asr', ['asr', 'asr+'])).toBeNull();
    expect(owedAt('desk', [])).toBeNull();
  });
});
