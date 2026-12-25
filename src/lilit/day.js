import { dayAt } from '../../supabase/functions/_shared/moves.ts';
import { prayerTimes } from '../../supabase/functions/_shared/prayer.ts';

export const PRAYERS = [['fajr', 'Бомдод'], ['dhuhr', 'Пешин'], ['asr', 'Аср'], ['maghrib', 'Шом'], ['isha', 'Хуфтан']];
// До чего длится каждый. Хуфтан держится до конца суток: отметки живут по дням.
const TILL = { fajr: 'sunrise', dhuhr: 'asr', asr: 'maghrib', maghrib: 'isha' };
const DAY_MS = 864e5;

/**
 * Намаз на сегодня по времени Душанбе. Все пять входят в счёт дня.
 * current: чьё время идёт сейчас, прочитан он или нет; next: какой следующий, хоть и завтрашний.
 */
export function prayersOf(marks, now = Date.now()) {
  const day = dayAt(now), times = prayerTimes(day), marked = new Set(marks);
  const midnight = Date.parse(`${day}T00:00:00+05:00`) + DAY_MS;
  const prayers = PRAYERS.map(([id, name]) => {
    const at = times[id].getTime(), till = TILL[id] ? times[TILL[id]].getTime() : midnight, done = marked.has(id);
    return { id, name, at, till, done, state: done ? 'done' : now < at ? 'ahead' : now < till ? 'now' : 'missed' };
  });
  const [first] = PRAYERS;
  return {
    day, prayers,
    current: prayers.find(p => p.at <= now && now < p.till) ?? null,
    next: prayers.find(p => p.at > now) ?? { id: first[0], name: first[1], at: prayerTimes(dayAt(now + DAY_MS))[first[0]].getTime() },
  };
}

const NEAREST = 3;
/** День в три строки: ближайшие несделанные и те, что она прямо сейчас вычёркивает. */
export function shortDay(tasks, held) {
  const next = tasks.filter(t => t.at === null && !t.skipped).slice(0, NEAREST);
  return tasks.filter(t => next.includes(t) || held.includes(t.id));
}
