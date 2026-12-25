import { EST, fmtDate, fmtDl, hoursLeft, num } from './data.js';

const DAY_H = 24, CLASH_MS = 5 * 864e5;
const hours = h => (h < 10 ? String(Math.round(h * 10) / 10).replace('.', ',') : num(h));

/** Во что ввязывается, тремя цифрами: сколько приза на каждого, сколько народу и сколько часов в день до срока. */
export function oddsOf(item, now) {
  const need = EST[item.cat].h.reduce((a, b) => a + b, 0), days = hoursLeft(item.dl, now) / DAY_H;
  const work = !Number.isFinite(days) ? [`${hours(need)} ч`, 'работы'] : days < 1 ? [`${hours(need)} ч`, 'работы сегодня'] : [`${hours(need / days)} ч`, 'в день до срока'];
  return [...item.odds, work];
}

/** Уже взятое, чей срок стоит вплотную перед этим: делать придётся вместе. */
export function clashOf(item, tracks, now) {
  if (!item.dl) return null;
  const till = Date.parse(item.dl);
  return tracks.filter(t => t.dl && t.stage < 3 && !t.result && t.id !== item.id)
    .map(t => ({ t: t.t, at: Date.parse(t.dl) })).filter(t => t.at > now && Math.abs(till - t.at) < CLASH_MS)
    .sort((a, b) => Math.abs(till - a.at) - Math.abs(till - b.at))[0] ?? null;
}

/** Строки под цифрами: только то, без чего не решить, не больше `most`. Сперва за что бьёмся, потом срок, помеха последней. */
export function linesOf(item, tracks, now, most = Infinity) {
  const clash = clashOf(item, tracks, now), { prizes = [], aim } = item.brief ?? {};
  return [
    ...(prizes.length ? [['Призы', prizes.join(',\n')]] : []),
    ...(aim ? [['Целимся', aim]] : []),
    ...(item.dl ? [['Сдать до', fmtDl(item.dl)]] : []),
    ...item.facts.map(f => [f.label, f.value]),
    ...(item.s ? [['Почему', item.s]] : []),
  ].slice(0, clash ? most - 1 : most).concat(clash ? [['Мешает', `${clash.t}, ${fmtDate(clash.at)}`]] : []);
}
