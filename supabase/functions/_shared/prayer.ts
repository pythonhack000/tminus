import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import { dayAt, type Hours } from './moves.ts';

const DUSHANBE = new Coordinates(38.5598, 68.787);
const MIN = 60_000;
const FRIDAY = 5;

/** Hanafi asr, 18 and 17 degrees. A mosque's own timetable may differ by a few minutes. */
export function prayerTimes(day: string): PrayerTimes {
  const [y, m, d] = day.split('-').map(Number);
  const rules = CalculationMethod.MuslimWorldLeague();
  rules.madhab = Madhab.Hanafi;
  return new PrayerTimes(DUSHANBE, new Date(y, m - 1, d), rules);
}

/** When Lilith may write: well after a prayer, never on top of it, later on Fridays, and not deep into a summer night. */
export function hoursOf(now: number): Hours {
  const day = dayAt(now), times = prayerTimes(day);
  const friday = new Date(`${day}T00:00:00Z`).getUTCDay() === FRIDAY;
  const latest = Date.parse(`${day}T22:30:00+05:00`);
  return {
    noon: times.dhuhr.getTime() + (friday ? 90 : 40) * MIN,
    dusk: times.maghrib.getTime() + 45 * MIN,
    night: Math.min(Math.max(times.isha.getTime() + 60 * MIN, Date.parse(`${day}T21:00:00+05:00`)), latest),
  };
}
