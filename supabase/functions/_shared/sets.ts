import type { Place } from './rhythm.ts';

/** After each prayer he does a short set of exercises. Which ones is his own business: she only says it is time. */
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof PRAYERS)[number];
export const PRAYER_NAMES: Record<Prayer, string> = { fajr: 'Фаджр', dhuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша' };

export const isPrayer = (what: string): what is Prayer => (PRAYERS as readonly string[]).includes(what);
export const setMark = (prayer: Prayer): string => `${prayer}+`;
/** What a prayer still asks of him, by the marks of the day: to be marked as read, and a set after it. */
export const owedAt = (place: Place, marks: readonly string[]): { prayer: Prayer; read: boolean; moved: boolean } | null => {
  if (!isPrayer(place)) return null;
  const read = marks.includes(place), moved = marks.includes(setMark(place));
  return read && moved ? null : { prayer: place, read, moved };
};

/** What he trained or means to, in his own words. `on`: the day; null when it goes like this from now on. */
export const SPOTS = [...PRAYERS, 'all', 'body'] as const;
export type Spot = (typeof SPOTS)[number];
export type Drill = { id: string; spot: Spot; words: string; done: boolean; on: string | null };
/** What he said he would do at this moment: for this very day, else from now on. */
export function meantAt(drills: readonly Drill[], spot: Prayer | 'body', day: string): string | null {
  const his = drills.filter((d) => !d.done && (d.spot === spot || (d.spot === 'all' && spot !== 'body')));
  return (his.findLast((d) => d.on === day) ?? his.findLast((d) => d.on === null))?.words ?? null;
}
export const trainedOn = (drills: readonly Drill[], day: string): Drill[] => drills.filter((d) => d.done && d.on === day);
