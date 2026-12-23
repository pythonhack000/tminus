import { SOON_H, burning } from './burn.js';
import { GOAL, dayKey, fmtDate, hoursLeft, left, num } from './data.js';
import { unwritten } from './week.js';

const HOUR = 36e5;
const LIVE_MS = 0.5 * HOUR;
const NEWS_MS = 3 * 24 * HOUR;
const DOING = 4;
const DONE = ['запущено', 'на полке'];
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const stepOf = t => t.next ?? t.steps.find(s => !s[1])?.[0];
const byDeadline = (a, b) => new Date(a.dl) - new Date(b.dl);

// Ничего не горит: вперёд выходит ближайший дедлайн, как бы далеко он ни был.
const nearest = (tracks, now) => tracks.filter(t => t.stage < 3 && t.dl && hoursLeft(t.dl, now) > 0).sort(byDeadline).slice(0, 1)
  .map(t => ({ kind: 'track', tab: 'opps', seg: 'pipe', id: t.id, t: t.t, left: left(t.dl, now), next: stepOf(t) && lower1(stepOf(t)), at: hoursLeft(t.dl, now) }));

function stack({ opps, decided, later }, now) {
  const pool = opps.filter(o => !decided.includes(o.id) && !(later[o.id] > now));
  const [next] = pool.filter(o => o.dl && hoursLeft(o.dl, now) > 0).sort(byDeadline);
  return {
    k: 'stack', icon: 'deck', name: 'Стопка', big: num(pool.length),
    sub: next ? `${next.t}, ${left(next.dl, now)}` : pool.length ? 'срочных нет' : 'всё разобрал',
    to: { tab: 'opps', seg: 'stack', ...(next && { id: next.id }) },
  };
}

function money({ incomes, play }, now) {
  const month = dayKey(now).slice(0, 7), sum = list => list.reduce((a, i) => a + (i.tjs ?? 0), 0);
  const owed = play.reduce((a, p) => a + p.usd, 0), late = play.some(p => p.due && p.due < now);
  return {
    k: 'money', icon: 'money', name: 'Деньги', big: num(sum(incomes.filter(i => i.date.startsWith(month)))),
    sub: owed ? `сомони за месяц, должны $${num(owed)}` : `сомони за месяц, подушка ${Math.min(100, Math.round((sum(incomes) / GOAL.tjs) * 100))}%`,
    late, to: { tab: 'money', seg: 'income', ...(owed && { id: play[0].id }) },
  };
}

function thoughts({ ideas, finds, notes }, now) {
  const alive = ideas.filter(i => !DONE.includes(i.st)), loose = notes.filter(n => !n.idea && !n.cluster).length;
  const [step] = alive.filter(i => i.next).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
  const row = { k: 'ideas', icon: 'ideas', name: 'Идеи', big: num(alive.length) };
  if (step) {
    const due = step.due ? `, до ${fmtDate(step.due)}` : '';
    return { ...row, sub: `${lower1(step.next)}${due}`, late: step.due < now, to: { tab: 'ideas', seg: 'atlas', id: step.id, open: true } };
  }
  if (finds.length) return { ...row, big: num(alive.length + finds.length), sub: `нашла ${finds.length}, ты не смотрел`, to: { tab: 'ideas', seg: 'finds' } };
  return { ...row, sub: loose ? `записей без папки: ${loose}` : 'тишина в голове', to: { tab: 'ideas', seg: 'notes' } };
}

function posts(st, now) {
  const waiting = st.drafts.filter(d => ['Черновик', 'Готово'].includes(d.st) && d.t.trim());
  const ready = waiting.find(d => d.st === 'Готово') ?? waiting[0];
  const row = { k: 'content', icon: 'content', name: 'Контент', big: num(waiting.length) };
  if (ready) return { ...row, sub: ready.st === 'Готово' ? 'готово, выложи' : 'черновик не дописан', to: { tab: 'content', id: ready.id, open: true } };
  const [fresh] = unwritten(st, now);
  return { ...row, sub: fresh ? `есть о чём: ${fresh.who}, ${lower1(fresh.what)}` : 'писать не о чем', to: { tab: 'content' } };
}

const progress = (t, now) => ({
  id: t.id, t: t.t, now: t.now, at: t.nowAt, live: now - t.nowAt < LIVE_MS, done: t.steps.filter(s => s[1]).length, all: t.steps.length,
});

/** Вся жизнь одним взглядом: что горит, что делают сессии, чьих ответов он ждёт и где стоят четыре раздела. */
export function nowOf(st, now = Date.now()) {
  const open = st.tracks.filter(t => !t.result), sent = open.filter(t => t.stage === 3);
  const burns = burning(st, now).filter(h => h.kind !== 'busy');
  const savable = burns.find(h => h.left);
  const hot = savable ? [savable, ...burns.filter(h => h !== savable)] : burns;
  return {
    hot: (hot.length ? hot : nearest(open, now)).map(h => ({ ...h, rest: h.left ? Math.min(1, h.at / SOON_H) : 0 })),
    doing: open.filter(t => t.now && now - t.nowAt < NEWS_MS).sort((a, b) => b.nowAt - a.nowAt).slice(0, DOING).map(t => progress(t, now)),
    waiting: sent.filter(t => t.resultsAt).sort((a, b) => a.resultsAt - b.resultsAt)
      .map(t => ({ id: t.id, t: t.t, at: t.resultsAt, late: t.resultsAt < now })),
    silent: sent.filter(t => !t.resultsAt).length,
    corners: [stack(st, now), money(st, now), thoughts(st, now), posts(st, now)],
  };
}
