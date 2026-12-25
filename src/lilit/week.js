import { dayKey, fmtTime, num } from './data.js';

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);

// Дни собираются из всего приложения: дедлайны и подачи, обещанные выплаты, шаги идей со сроком и сделанные дела.
// Третьим у события стоит, из какой оно заявки или идеи: пост о нём ляжет к ним же.
export function buildDays(st, days, deeds = []) {
  const derived = [
    ...st.tracks.filter(t => t.dl && t.stage < 3 && !t.result).map(t => [t.dl, t.t, `Дедлайн подачи, ${fmtTime(t.dl)}`, { track: t.id }]),
    ...st.tracks.filter(t => t.submittedAt).map(t => [t.submittedAt, t.t, 'Подал заявку', { track: t.id }]),
    ...st.play.filter(p => p.due).map(p => [p.due, p.n, `Обещали выплатить $${num(p.usd)}`, p.track ? { track: p.track } : undefined]),
    ...st.ideas.filter(i => i.due && i.next).map(i => [i.due, i.t, `Шаг: ${lower1(i.next)}`, { idea: i.id }]),
    ...deeds.map(x => [x.at, x.title, x.what]),
  ].map(([at, who, what, from]) => ({ d: dayKey(new Date(at).getTime()), ev: [who, what, from] }));
  const fromRow = row => {
    const track = row && st.tracks.find(t => t.trackId === row);
    if (track) return { track: track.id };
    return row && st.ideas.some(i => i.id === row) ? { idea: row } : undefined;
  };
  return days.map(day => {
    const all = [...day.e.map(([who, what, row]) => [who, what, fromRow(row)]), ...derived.filter(x => x.d === day.d).map(x => x.ev)];
    return { ...day, e: all.filter(([who, what], i) => all.findIndex(([w, t]) => w === who && t === what) === i) };
  });
}

export const buildWeek = st => buildDays(st, st.week);

/** Пост, который уже есть про это: по заявке или идее, а у остального по имени в тексте. */
export const postOf = (st, who, from) => st.drafts.find(d => (!from ? d.t.includes(who) : from.track ? d.track === from.track : d.idea === from.idea));

/** Посты дня. Обещанный на вчера и не вышедший стоит сегодня. */
export const postsOn = (st, day, today) => st.drafts.filter(p => p.day && (p.st !== 'Опубликовано' && p.day < today ? today : p.day) === day);
