import { dayKey, fmtTime, num } from './data.js';

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);

// Неделя собирается из всего приложения: дедлайны и подачи, обещанные выплаты, шаги идей со сроком.
// Третьим у события стоит, из какой оно заявки или идеи: пост о нём ляжет к ним же.
export function buildWeek(st) {
  const derived = [
    ...st.tracks.filter(t => t.dl && t.stage < 3 && !t.result).map(t => [t.dl, t.t, `Дедлайн подачи, ${fmtTime(t.dl)}`, { track: t.id }]),
    ...st.tracks.filter(t => t.submittedAt).map(t => [t.submittedAt, t.t, 'Подал заявку', { track: t.id }]),
    ...st.play.filter(p => p.due).map(p => [p.due, p.n, `Обещали выплатить $${num(p.usd)}`, p.track ? { track: p.track } : undefined]),
    ...st.ideas.filter(i => i.due && i.next).map(i => [i.due, i.t, `Шаг: ${lower1(i.next)}`, { idea: i.id }]),
  ].map(([at, who, what, from]) => ({ d: dayKey(new Date(at).getTime()), ev: [who, what, from] }));
  const fromRow = row => {
    const track = row && st.tracks.find(t => t.trackId === row);
    if (track) return { track: track.id };
    return row && st.ideas.some(i => i.id === row) ? { idea: row } : undefined;
  };
  return st.week.map(day => {
    const all = [...day.e.map(([who, what, row]) => [who, what, fromRow(row)]), ...derived.filter(x => x.d === day.d).map(x => x.ev)];
    return { ...day, e: all.filter(([who, what], i) => all.findIndex(([w, t]) => w === who && t === what) === i) };
  });
}

/** Что уже случилось на этой неделе, а поста о нём нет. Свежее первым. */
export function unwritten(st, now = Date.now()) {
  const today = dayKey(now);
  const told = from => from && st.drafts.some(d => (from.track ? d.track === from.track : d.idea === from.idea));
  const happened = { ...st, play: [], ideas: st.ideas.map(i => ({ ...i, due: undefined })), tracks: st.tracks.map(t => ({ ...t, dl: null })) };
  return buildWeek(happened).filter(day => day.d <= today).reverse()
    .flatMap(day => day.e.map(([who, what, from]) => ({ who, what, from, d: day.d })))
    .filter(e => !told(e.from));
}
