import { burning } from './burn.js';
import { bigLeft, hoursLeft, left } from './data.js';

const HOUR = 36e5;
const LIVE_MS = 0.5 * HOUR;
const NEWS_MS = 3 * 24 * HOUR;
const DOING = 2, HOT = 3;
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const stepOf = t => t.next ?? t.steps.find(s => !s[1])?.[0];
const byDeadline = (a, b) => new Date(a.dl) - new Date(b.dl);

// Ничего не горит: вперёд выходит ближайший дедлайн, как бы далеко он ни был.
const nearest = (tracks, now) => tracks.filter(t => t.stage < 3 && t.dl && hoursLeft(t.dl, now) > 0).sort(byDeadline).slice(0, 1)
  .map(t => ({ kind: 'track', tab: 'opps', seg: 'pipe', id: t.id, t: t.t, left: left(t.dl, now), next: stepOf(t) && lower1(stepOf(t)), at: hoursLeft(t.dl, now) }));

/** Первый экран: что горит из взятого, что делают сессии и чьих ответов он ждёт. Нерешённые карточки не горят, они лежат в стопке. */
export function nowOf(st, now = Date.now()) {
  const open = st.tracks.filter(t => !t.result), sent = open.filter(t => t.stage === 3);
  const burns = burning({ ...st, opps: [] }, now).filter(h => h.kind !== 'busy');
  const savable = burns.find(h => h.left);
  const hot = savable ? [savable, ...burns.filter(h => h !== savable)] : burns;
  return {
    hot: (hot.length ? hot.slice(0, HOT) : nearest(open, now)).map(h => (h.left ? { ...h, big: bigLeft(h.at) } : h)),
    doing: open.filter(t => t.now && now - t.nowAt < NEWS_MS).sort((a, b) => b.nowAt - a.nowAt).slice(0, DOING)
      .map(t => ({ id: t.id, t: t.t, now: t.now, at: t.nowAt, live: now - t.nowAt < LIVE_MS })),
    waiting: sent.filter(t => t.resultsAt).sort((a, b) => a.resultsAt - b.resultsAt)
      .map(t => ({ id: t.id, t: t.t, at: t.resultsAt, late: t.resultsAt < now })),
    silent: sent.filter(t => !t.resultsAt).length,
  };
}
