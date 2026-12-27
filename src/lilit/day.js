import { dayAt } from '../../supabase/functions/_shared/moves.ts';
import { prayerTimes } from '../../supabase/functions/_shared/prayer.ts';
import { PRAYER_NAMES, PRAYERS as IDS, setMark } from '../../supabase/functions/_shared/sets.ts';

export const PRAYERS = IDS.map(id => [id, PRAYER_NAMES[id]]);
// До чего длится каждый. Иша держится до конца суток: отметки живут по дням.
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

const SENT = ['step', 'work', 'track', 'pick'];
/** Начатые заявки, поиск новой и то, что уже ушло: одно дело, строки внутри него. Одна строка стоит сама. */
export function gather(tasks) {
  const lines = tasks.filter(t => SENT.includes(t.kind)), [first] = lines;
  if (lines.length < 2) return tasks;
  const skipped = lines.every(t => t.skipped), left = lines.some(t => t.at === null && !t.skipped);
  const sent = { id: 'send', place: first.place, from: first.from, lines, skipped, at: left || skipped ? null : Math.max(...lines.map(t => t.at ?? 0)) };
  return tasks.flatMap(t => (t === first ? [sent] : lines.includes(t) ? [] : [t]));
}

const FOLDED = 3;
/** Свёрнутый день: первые несделанные дела с самого утра. Те, что она прямо сейчас вычёркивает, лежат на своих местах. */
export function shortDay(tasks, held) {
  const next = tasks.filter(t => t.at === null && !t.skipped).slice(0, FOLDED);
  return tasks.filter(t => next.includes(t) || (t.lines ?? [t]).some(l => held.includes(l.id)));
}

/** Перед делами каждой части дня встаёт её имя. */
export const byParts = tasks => tasks.flatMap((t, i) => (tasks[i - 1]?.place === t.place ? [t] : [{ id: `part:${t.place}`, head: t.place, from: t.from }, t]));
