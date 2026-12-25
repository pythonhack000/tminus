import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

const DUSHANBE = new Coordinates(38.5598, 68.787);

/** Hanafi asr, 18 and 17 degrees. A mosque's own timetable may differ by a few minutes. */
export function prayerTimes(day: string): PrayerTimes {
  const [y, m, d] = day.split('-').map(Number);
  const rules = CalculationMethod.MuslimWorldLeague();
  rules.madhab = Madhab.Hanafi;
  return new PrayerTimes(DUSHANBE, new Date(y, m - 1, d), rules);
}
