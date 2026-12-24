import { EST, bigLeft, fmtDate, hoursLeft, plural } from './data.js';

export const WORK_H = 5; // часов работы в день: пары, сон и SafeWay никто не отменял
const DAY_MS = 864e5;
const LATER_MIN_DAYS = 10;
const BUFFER_DAYS = 3;
const workDays = h => { const n = Math.ceil(h / WORK_H); return `${n} ${plural(n, 'день', 'дня', 'дней')}`; };

export function fit(item, now) {
  const est = EST[item.cat];
  const need = est.h.reduce((a, b) => a + b, 0);
  const wait = Math.max(...est.wait);
  const h = hoursLeft(item.dl, now);
  const avail = Math.max(0, (h / 24) * WORK_H);
  const leadDays = Math.ceil(wait + need / WORK_H + BUFFER_DAYS);
  return { need, wait, h, avail, leadDays };
}

// Приговор Лилит по часам: сколько работы по шагам против того, сколько влезет до дедлайна.
// Без срока часы не с чем сравнить, поэтому Лилит не выбирает за тебя.
export function verdict(item, now) {
  if (!item.dl) return { v: null, why: 'Срока нет, часы считать не к чему. Решай сам, не маленький.' };
  const f = fit(item, now);
  if (f.h <= 0) return { v: 'no', why: 'Уже закрыто. Опоздал, как всегда.' };
  if (f.wait > f.h / 24) return { v: 'no', why: `Рекомендацию за ${Math.floor(f.h / 24)} дн тебе никто не напишет. Нахуй.` };
  if (f.need > f.avail) return { v: 'no', why: `Работы на ${workDays(f.need)}, а осталось ${bigLeft(f.h)}. Не позорься.` };
  const back = new Date(item.dl).getTime() - Math.max(LATER_MIN_DAYS, f.leadDays) * DAY_MS;
  if (back - now > 2 * DAY_MS) return { v: 'later', back, why: `Рано. Верну ${fmtDate(back)}, запаса хватит.` };
  return { v: 'yes', why: `Работы на ${workDays(f.need)}, а впереди ${bigLeft(f.h)}. Делай, не ссы.` };
}

export const backAt = (item, now) => verdict(item, now).back ?? now + 3 * DAY_MS;
