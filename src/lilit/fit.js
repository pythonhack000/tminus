import { EST, fmtDate, hoursLeft } from './data.js';

export const WORK_H = 5; // часов работы в день: пары, сон и SafeWay никто не отменял
const DAY_MS = 864e5;
const LATER_MIN_DAYS = 10;
const BUFFER_DAYS = 3;
// Срока нет: считаем, будто подавать на этой неделе.
const UNDATED_H = 7 * 24;
const r = n => Math.round(n);

export function fit(item, now) {
  const est = EST[item.cat];
  const need = est.h.reduce((a, b) => a + b, 0);
  const wait = Math.max(...est.wait);
  const h = item.dl ? hoursLeft(item.dl, now) : UNDATED_H;
  const avail = Math.max(0, (h / 24) * WORK_H);
  const leadDays = Math.ceil(wait + need / WORK_H + BUFFER_DAYS);
  return { need, wait, h, avail, leadDays };
}

// Приговор Лилит по часам: сколько работы по шагам против того, сколько влезет до дедлайна.
export function verdict(item, now) {
  const f = fit(item, now);
  if (f.h <= 0) return { v: 'no', why: 'Уже закрыто. Опоздал, как всегда.' };
  if (f.wait > f.h / 24) return { v: 'no', why: `Рекомендацию за ${Math.floor(f.h / 24)} дн тебе никто не напишет. Нахуй.` };
  if (f.need > f.avail) return { v: 'no', why: `${r(f.need)} ч работы, а до дедлайна влезет ${r(f.avail)}. Не позорься.` };
  const end = item.dl ? new Date(item.dl).getTime() : now + f.h * 36e5;
  const back = end - Math.max(LATER_MIN_DAYS, f.leadDays) * DAY_MS;
  if (back - now > 2 * DAY_MS) return { v: 'later', back, why: `Рано. Верну ${fmtDate(back)}, запаса хватит.` };
  return { v: 'yes', why: `${r(f.need)} ч работы, влезает ${r(f.avail)}. Делай, не ссы.` };
}

export const backAt = (item, now) => verdict(item, now).back ?? now + 3 * DAY_MS;
