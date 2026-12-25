import { meantAt, owedAt, trainedOn, type Drill } from './sets';

describe('owedAt', () => {
  it('asks for both, then for what is left, then for nothing', () => {
    expect(owedAt('asr', [])).toEqual({ prayer: 'asr', read: false, moved: false });
    expect(owedAt('asr', ['asr', 'dhuhr+'])).toEqual({ prayer: 'asr', read: true, moved: false });
    expect(owedAt('asr', ['asr', 'asr+'])).toBeNull();
    expect(owedAt('desk', [])).toBeNull();
  });
});

describe('his own words about training', () => {
  const drill = (id: string, spot: Drill['spot'], on: string | null, done = false): Drill => ({ id, spot, words: id, done, on });
  const drills = [drill('всегда', 'all', null), drill('аср', 'asr', null), drill('не дома', 'all', '2026-12-26'), drill('футбол', 'body', '2026-12-25', true)];
  it('takes what he said for this day before what he always does', () => {
    expect(meantAt(drills, 'asr', '2026-12-25')).toBe('аср');
    expect(meantAt(drills, 'isha', '2026-12-25')).toBe('всегда');
    expect(meantAt(drills, 'asr', '2026-12-26')).toBe('не дома');
    expect(meantAt(drills, 'body', '2026-12-26')).toBeNull();
  });
  it('shows what he did on the day he did it', () => {
    expect(trainedOn(drills, '2026-12-25').map((d) => d.words)).toEqual(['футбол']);
    expect(trainedOn(drills, '2026-12-26')).toEqual([]);
  });
});
