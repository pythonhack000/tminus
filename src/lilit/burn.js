import { hoursLeft, left, num } from './data.js';

const DAY_H = 24;
export const SOON_H = 14 * DAY_H;
const SHOWN = 5;
const LIVE_MS = 30 * 6e4;
// Просроченное горит слабее, чем заявка с последними часами: деньги и шаг по идее подождут день, дедлайн нет.
const LATE_WEIGHT = { step: DAY_H, owed: 1.5 * DAY_H };
const CARD_DELAY = DAY_H; // нерешённая карточка легче заявки с тем же сроком
const SHELVED = ['запущено', 'на полке'];

const nextOf = t => t.next ?? t.steps.find(s => !s[1])?.[0];
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const inTime = (dl, now) => hoursLeft(dl, now) > 0 && hoursLeft(dl, now) < SOON_H;

/** Что горит во всём приложении, самое срочное первым. tab, seg и id говорят, где это лежит. */
export function burning({ tracks = [], ideas = [], play = [], opps = [], decided = [], later = {} }, now = Date.now()) {
  const hot = [
    ...tracks.filter(t => !t.result && t.stage < 3 && inTime(t.dl, now)).map(t => ({
      kind: 'track', tab: 'opps', seg: 'pipe', id: t.id, t: t.t, left: left(t.dl, now), next: nextOf(t) && lower1(nextOf(t)), at: hoursLeft(t.dl, now),
    })),
    ...ideas.filter(i => i.due && i.due < now && !SHELVED.includes(i.st)).map(i => ({
      kind: 'step', tab: 'ideas', seg: 'atlas', id: i.id, t: i.t, next: i.next && lower1(i.next), at: LATE_WEIGHT.step,
    })),
    ...play.filter(p => p.due && p.due < now).map(p => ({
      kind: 'owed', tab: 'money', seg: 'income', id: p.id, t: p.n, usd: num(p.usd), at: LATE_WEIGHT.owed,
    })),
    ...opps.filter(o => !decided.includes(o.id) && !(later[o.id] > now) && inTime(o.dl, now)).map(o => ({
      kind: 'card', tab: 'opps', seg: 'stack', id: o.id, t: o.t, left: left(o.dl, now), at: hoursLeft(o.dl, now) + CARD_DELAY,
    })),
  ].sort((a, b) => a.at - b.at).slice(0, SHOWN);
  const [busy] = tracks.filter(t => t.now && now - t.nowAt < LIVE_MS).sort((a, b) => b.nowAt - a.nowAt)
    .map(t => ({ kind: 'busy', tab: 'opps', seg: 'pipe', id: t.id, t: t.t, doing: t.now }));
  return busy ? [...hot.slice(0, 1), busy, ...hot.slice(1)] : hot;
}

const then = (next, lead) => (next ? ` ${lead} ${next}.` : '');
export const BURN = {
  track: [
    h => `«${h.t}», осталось ${h.left}.${then(h.next, 'Дальше')} Шевелись, {ты}.`,
    h => `Вот что у тебя горит, {бля}: «${h.t}», ${h.left}.${then(h.next, 'Сейчас же:')}`,
    h => `Сюда смотри, {ты}. «${h.t}», ${h.left} до конца.${then(h.next, 'Садись и делай:')}`,
    h => `Ещё ${h.left}, и «${h.t}» проёбан.${then(h.next, 'Спасай:')}`,
  ],
  step: [
    h => `По «${h.t}» ты обещал шаг и слился, {бля}.${then(h.next, 'Вот он:')}`,
    h => `«${h.t}» просрочена. Идея ждёт, а ты листаешь хуйню.${then(h.next, 'Дальше')}`,
    h => `Срок по «${h.t}» вышел, {ты}.${then(h.next, 'Доделай:')}`,
  ],
  owed: [
    h => `Тебе должны $${h.usd} за «${h.t}» и молчат, суки. Пиши им сегодня.`,
    h => `$${h.usd} за «${h.t}» так и не пришли, {бля}. Выбивай, пока не забыли, кто ты.`,
    h => `Вот твои $${h.usd}, {ты}: «${h.t}». Обещали и зажали. Пинай.`,
  ],
  card: [
    h => `«${h.t}» закроется через ${h.left}. Беру или нахуй, решай уже, {ты}.`,
    h => `Эта тикает, {бля}: «${h.t}», ${h.left}. Свайпай, не еби мозг.`,
    h => `Не решил по «${h.t}», а там ${h.left}. Пальцем двинь, {ты}.`,
  ],
  busy: [
    h => `А тут Клод пашет за тебя: «${h.t}», ${lower1(h.doing)}.`,
    h => `«${h.t}» делается прямо сейчас, без тебя, {бля}: ${lower1(h.doing)}.`,
  ],
};
