import { prayerTimes } from './prayer.ts';
import { DUSHANBE_TZ } from './time.ts';

/**
 * Where in his day a thing stands. The parts hang on the prayers and on the end of classes, never on an hour of their own,
 * so the same list holds in December, when shom is at five, and in June, when it is at eight.
 */
export const PARTS = ['fajr', 'dhuhr', 'desk', 'asr', 'sport', 'maghrib', 'eve', 'isha', 'bed'] as const;
export type Part = (typeof PARTS)[number];
/** The parts the day is really cut into: sport and eve always fall on one of these. */
export const PLACES = ['fajr', 'dhuhr', 'desk', 'asr', 'maghrib', 'isha', 'bed'] as const;
export type Place = (typeof PLACES)[number];
export type Rhythm = Record<Part, number>;

const MIN = 60_000;
const DESK = { classes: '14:50', free: '10:00' };
const BED = '21:30', AFTER_ISHA = 30 * MIN;
/** Light left between asr and shom that is enough for football. With less of it the workout waits for the evening. */
const LIGHT = 120 * MIN;
const SATURDAY = 6;
/** No classes. */
export const isFree = (day: string): boolean => [0, SATURDAY].includes(new Date(`${day}T00:00:00Z`).getUTCDay());

let last: { day: string; rhythm: Rhythm } | null = null;
export function rhythmOf(day: string): Rhythm {
  if (last?.day === day) return last.rhythm;
  const t = prayerTimes(day), clock = (hour: string) => Date.parse(`${day}T${hour}:00+05:00`);
  const [fajr, dhuhr, asr, maghrib, isha] = [t.fajr, t.dhuhr, t.asr, t.maghrib, t.isha].map((x) => x.getTime());
  const light = maghrib - asr >= LIGHT;
  const rhythm = {
    fajr, dhuhr, desk: clock(isFree(day) ? DESK.free : DESK.classes), asr, sport: light ? asr : maghrib,
    maghrib, eve: light ? maghrib : isha, isha, bed: Math.max(clock(BED), isha + AFTER_ISHA),
  };
  last = { day, rhythm };
  return rhythm;
}

export const placeOf = (part: Part, rhythm: Rhythm): Place => PLACES.find((p) => rhythm[p] === rhythm[part])!;
/** The part of the day this moment falls into. Before dawn it is still nobody's. */
export const placeAt = (at: number, rhythm: Rhythm): Place | null =>
  PLACES.reduce<Place | null>((was, p) => (rhythm[p] <= at && (!was || rhythm[p] >= rhythm[was]) ? p : was), null);

const hour = new Intl.DateTimeFormat('en-GB', { timeZone: DUSHANBE_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const clockOf = (at: number): string => hour.format(at);
