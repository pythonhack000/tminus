import { hoursLeft } from './data.js';
import { WORK_H } from './fit.js';

const DAY_MS = 864e5;
const SHOWN = 28;

/**
 * Срок клетками, день на клетку: сперва дни работы, за ними дни, когда ждёшь чужих людей, дальше запас.
 * Без срока остаются одни дни работы. `short` это сколько дней не хватает.
 */
export function daysPlan({ hours = 0, wait = 0, dl, marks = [] }, now) {
  const h = hoursLeft(dl, now), work = Math.ceil(hours / WORK_H);
  const have = !dl ? work : h <= 0 ? 0 : Math.max(Math.round(h / 24), 1);
  const spare = have - work - wait;
  const due = new Set(marks.map(at => Math.max(Math.floor((at - now) / DAY_MS), 0)));
  const cells = Array.from({ length: Math.min(have, SHOWN) }, (_, i) => (i < work ? 'work' : i < work + wait ? 'wait' : due.has(i) ? 'due' : 'free'));
  return { have, work, wait, spare: Math.max(spare, 0), short: dl ? Math.max(-spare, 0) : 0, cells, more: Math.max(have - SHOWN, 0) };
}
