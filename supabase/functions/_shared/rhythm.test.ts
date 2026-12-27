import { clockOf, placeAt, placeOf, rhythmOf } from './rhythm';

const at = (day: string, time: string) => Date.parse(`${day}T${time}:00+05:00`);

describe('rhythmOf', () => {
  it('puts the workout after shom in winter and after asr in summer, with the evening right behind it', () => {
    const winter = rhythmOf('2026-12-28'), summer = rhythmOf('2027-06-21');
    expect([placeOf('sport', winter), placeOf('eve', winter)]).toEqual(['maghrib', 'isha']);
    expect([placeOf('sport', summer), placeOf('eve', summer)]).toEqual(['asr', 'maghrib']);
  });
  it('opens the desk after classes, and with dhuhr on a free day', () => {
    const sunday = rhythmOf('2026-12-27');
    expect(clockOf(rhythmOf('2026-12-28').desk)).toBe('14:50');
    expect([placeOf('desk', sunday), placeAt(at('2026-12-27', '14:00'), sunday)]).toEqual(['dhuhr', 'dhuhr']);
  });
  it('never asks him to bed before he has prayed', () => {
    for (const day of ['2026-12-28', '2027-03-28', '2027-06-21']) expect(rhythmOf(day).bed).toBeGreaterThan(rhythmOf(day).isha);
  });
});

describe('placeAt', () => {
  it('names the part that began last', () => {
    const day = '2026-12-28', r = rhythmOf(day);
    expect(['03:00', '08:00', '13:00', '15:00', '17:30', '20:00', '22:00'].map((h) => placeAt(at(day, h), r)))
      .toEqual([null, 'fajr', 'dhuhr', 'desk', 'maghrib', 'isha', 'bed']);
  });
});
