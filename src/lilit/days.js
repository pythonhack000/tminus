import { hoursLeft } from './data.js';
import { WORK_H } from './fit.js';

const DAY_MS = 864e5;

/**
 * Срок днями: сперва дни работы, за ними дни, когда ждёшь чужих людей, дальше запас.
 * Без срока остаются одни дни работы. `short` это сколько дней не хватает, `due` это на каком дне стоят шаги со своим сроком.
 */
export function daysPlan({ hours = 0, wait = 0, dl, marks = [] }, now) {
  const h = hoursLeft(dl, now), work = Math.ceil(hours / WORK_H);
  const have = !dl ? work : h <= 0 ? 0 : Math.max(Math.round(h / 24), 1);
  const spare = have - work - wait;
  const due = [...new Set(marks.map(at => Math.max(Math.floor((at - now) / DAY_MS), 0)))].filter(d => d < have);
  return { have, work, wait, spare: Math.max(spare, 0), short: dl ? Math.max(-spare, 0) : 0, due };
}
