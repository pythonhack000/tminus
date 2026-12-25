import type { Place } from './rhythm.ts';

/** The short set he does after each prayer: one exercise per prayer, a different way of it every day. */
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof PRAYERS)[number];
export type Exercise = { name: string; how: string };

const SETS: Record<Prayer, { name: string; ways: string[] }> = {
  fajr: { name: 'Отжимания', ways: ['обычные, 3 по 12', 'узкие, 3 по 8', 'медленные, 3 по 6', 'широкие, 3 по 12', 'ноги на стуле, 3 по 8', 'с паузой внизу, 3 по 8'] },
  dhuhr: { name: 'Приседания', ways: ['обычные, 3 по 20', 'выпады, 3 по 10 на ногу', 'с паузой внизу, 3 по 12', 'у стены, 3 по 40 секунд'] },
  asr: { name: 'Пресс', ways: ['планка, 3 по 40 секунд', 'скручивания, 3 по 20', 'подъёмы ног лёжа, 3 по 12', 'боковая планка, 2 по 30 секунд', 'велосипед, 3 по 20'] },
  maghrib: { name: 'Турник', ways: ['подтягивания, 3 подхода', 'обратным хватом, 3 подхода', 'медленно вниз, 3 по 4', 'вис, 3 по 30 секунд', 'колени к груди, 3 по 10'] },
  // He broke an arm: the hands take the weight little by little, and always by the wall.
  isha: { name: 'Стойка', ways: ['ноги на стуле, 3 по 20 секунд', 'лицом к стене, 3 по 15 секунд', 'касания плеч в планке, 3 по 10', 'спиной к стене, 3 по 15 секунд'] },
};
const DAY = 864e5;

export const isPrayer = (what: string): what is Prayer => (PRAYERS as readonly string[]).includes(what);
export const setMark = (prayer: Prayer): string => `${prayer}+`;
export function setOf(prayer: Prayer, day: string): Exercise {
  const { name, ways } = SETS[prayer];
  return { name, how: ways[Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY) % ways.length] };
}
/** What a prayer still asks of him, by the marks of the day: to be marked as read, and a set after it. */
export const owedAt = (place: Place, marks: readonly string[]): { prayer: Prayer; read: boolean; moved: boolean } | null => {
  if (!isPrayer(place)) return null;
  const read = marks.includes(place), moved = marks.includes(setMark(place));
  return read && moved ? null : { prayer: place, read, moved };
};
