import { dayAt } from '../../supabase/functions/_shared/moves.ts';
import { prayerTimes } from '../../supabase/functions/_shared/prayer.ts';
import { setMark } from '../../supabase/functions/_shared/sets.ts';

export const PRAYERS = [['fajr', 'Бомдод'], ['dhuhr', 'Пешин'], ['asr', 'Аср'], ['maghrib', 'Шом'], ['isha', 'Хуфтан']];
// До чего длится каждый. Хуфтан держится до конца суток: отметки живут по дням.
const TILL = { fajr: 'sunrise', dhuhr: 'asr', asr: 'maghrib', maghrib: 'isha' };
const DAY_MS = 864e5;

/**
 * Намаз на сегодня по времени Душанбе. Все пять входят в счёт дня.
 * current: чьё время идёт сейчас, прочитан он или нет; next: какой следующий, хоть и завтрашний.
 * set: после какого намаза ждёт подход: после последнего прочитанного, пока он не сделан и пока не пришло время читать дальше.
 */
export function prayersOf(marks, now = Date.now()) {
  const day = dayAt(now), times = prayerTimes(day), marked = new Set(marks);
  const midnight = Date.parse(`${day}T00:00:00+05:00`) + DAY_MS;
  const prayers = PRAYERS.map(([id, name]) => {
    const at = times[id].getTime(), till = TILL[id] ? times[TILL[id]].getTime() : midnight, done = marked.has(id);
    return { id, name, at, till, done, moved: marked.has(setMark(id)), state: done ? 'done' : now < at ? 'ahead' : now < till ? 'now' : 'missed' };
  });
  const [first] = PRAYERS, read = prayers.filter(p => p.done), last = read.at(-1);
  const current = prayers.find(p => p.at <= now && now < p.till) ?? null;
  return {
    day, prayers, current, read: read.map(p => p.id),
    set: last && !last.moved && (!current || current.done) ? last.id : null,
    next: prayers.find(p => p.at > now) ?? { id: first[0], name: first[1], at: prayerTimes(dayAt(now + DAY_MS))[first[0]].getTime() },
  };
}

const NEAREST = 3;
const DAWN = 'fajr';
/**
 * День в три строки: сперва то, чему время сейчас, потом что повисло с ближайших часов, потом что впереди.
 * Те, что она прямо сейчас вычёркивает, лежат на своих местах. start: когда началась эта часть дня.
 * dawn: до асра несделанное утро стоит первым, сколько бы он ни проспал, но одну строку оставляет тому, что сейчас.
 */
export function shortDay(tasks, held, start, dawn = false) {
  const early = t => dawn && t.place === DAWN && t.from < start;
  const far = t => (early(t) ? -1 : t.from <= start ? start - t.from : DAY_MS + t.from);
  const near = [...tasks].sort((a, b) => far(a) - far(b)), open = near.filter(t => t.at === null && !t.skipped);
  const morning = open.filter(early).slice(0, NEAREST - 1);
  const rest = open.filter(t => !morning.includes(t)).sort((a, b) => early(a) - early(b));
  const next = [...morning, ...rest.slice(0, NEAREST - morning.length)];
  return near.filter(t => next.includes(t) || held.includes(t.id));
}

/** Перед делами каждой части дня встаёт её имя. */
export const byParts = tasks => tasks.flatMap((t, i) => (tasks[i - 1]?.place === t.place ? [t] : [{ id: `part:${t.place}`, head: t.place, from: t.from }, t]));
