import { dayAt } from '../../supabase/functions/_shared/moves.ts';
import { prayerTimes } from '../../supabase/functions/_shared/prayer.ts';

const PRAYERS = [['fajr', 'Бомдод'], ['dhuhr', 'Пешин'], ['asr', 'Аср'], ['maghrib', 'Шом'], ['isha', 'Хуфтан']];

/** Намаз на сегодня по времени Душанбе. Отметка для себя: ни в серию, ни в счёт она не идёт. */
export function prayersOf(marks, now = Date.now()) {
  const day = dayAt(now), times = prayerTimes(day), marked = new Set(marks);
  const all = PRAYERS.map(([id, name]) => ({ id, name, at: times[id].getTime(), done: marked.has(id) }));
  const next = all.find(p => p.at > now)?.id;
  return { day, prayers: all.map(p => ({ ...p, next: p.id === next })) };
}
