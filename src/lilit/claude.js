import { dayKey, fmtDate } from './data.js';

const DAY_MS = 864e5, SINCE_DAYS = 14;

/** Что сделал Клод: шаги заявок, которые закрыл он, и чем живут проекты. Свежее сверху. */
export function didOf({ tracks, ideas }, now) {
  const steps = tracks.flatMap(t => t.log.map(l => ({ id: `${t.id}:${l.at}:${l.t}`, at: l.at, what: l.t, of: t.t, to: { tab: 'opps', seg: 'pipe', id: t.id, open: true } })));
  const projects = ideas.filter(i => i.project && i.state && i.at).map(i => ({ id: i.id, at: i.at, what: i.state, of: i.t, to: { tab: 'ideas', seg: 'atlas', id: i.id, open: true } }));
  return [...steps, ...projects].filter(d => d.at <= now && now - d.at < SINCE_DAYS * DAY_MS).sort((a, b) => b.at - a.at);
}

/** Сделанное по дням: «сегодня», «вчера», дальше число. */
export function byDay(did, now) {
  const names = { [dayKey(now)]: 'Сегодня', [dayKey(now - DAY_MS)]: 'Вчера' };
  const days = new Map();
  for (const d of did) {
    const key = dayKey(d.at);
    days.set(key, [...(days.get(key) ?? []), d]);
  }
  return [...days].map(([key, list]) => ({ key, name: names[key] ?? fmtDate(list[0].at), list }));
}

/** Названия отданных идей: взятых, найденных и той, что с тех пор уже не видна. */
export const namesOf = (study, { ideas, finds }) => study.ideas.map(id => [...ideas, ...finds].find(i => i.id === id)?.t ?? 'убранная идея');
