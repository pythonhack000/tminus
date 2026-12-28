import { TZ, num } from './data.js';

const DAY_MS = 864e5, SOON_DAYS = 14, NEAR_DAYS = 3;
const DAY = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: TZ });
const NBSP = '\u00a0'; // «8 февр» на две строки не рвётся
const dayOf = at => DAY.format(at).replace('.', '').replace(' ', NBSP);

export const prizeOf = r => (r.usd ? `$${num(r.usd)}` : r.award ?? 'взяли');
/** Отправленное зовётся именем работы, а конкурс и то, через кого ушло, стоят под ним. */
export const workName = w => w.name.split(':')[0];
export const nameOf = t => t.works?.map(workName).join(', ') || t.t;

// Вес слова и есть ответ: взяли, это чернее некуда, а ждущее тяжелеет, чем ближе день ответа.
const HEFT = { won: [1000, 78], near: [820, 72], soon: [600, 68], later: [420, 66], quiet: [250, 64], lost: [420, 64] };
const RANK = ['won', 'near', 'soon', 'later', 'quiet', 'lost'];

function stateOf(t, now) {
  if (t.result) return t.result.won ? 'won' : 'lost';
  if (!t.resultsAt || t.resultsAt < now) return 'quiet';
  const days = (t.resultsAt - now) / DAY_MS;
  return days <= NEAR_DAYS ? 'near' : days <= SOON_DAYS ? 'soon' : 'later';
}

// Работу помнят по компании: четыре «Engineer» на стене ничего не говорят.
const isJob = t => t.heap === 'job' && !!t.o;
const wordOf = t => (isJob(t) ? t.o.replace(/\s*\(.*\)$/, '') : nameOf(t));

function answerOf(t, state, now) {
  if (state === 'won') return prizeOf(t.result);
  if (state === 'lost') return '';
  if (t.resultsAt) return state === 'quiet' ? `молчат с ${dayOf(t.resultsAt)}` : dayOf(t.resultsAt);
  const quiet = t.submittedAt ? Math.floor((now - t.submittedAt) / DAY_MS) : 0;
  return quiet ? `${quiet}${NBSP}дн` : '';
}

export const isSent = t => !!t.result || t.stage >= 3;

/** Всё отправленное сплошным текстом: сперва взяли, потом ждут, ближний ответ впереди, потом молчат, в конце не взяли. */
export function wallOf(tracks, now) {
  return tracks.filter(isSent).map(t => {
    const state = stateOf(t, now), [wght, wdth] = HEFT[state];
    return { id: t.id, name: wordOf(t), state, mark: [isJob(t) && t.t, answerOf(t, state, now)].filter(Boolean).join(', '), wght, wdth, resultsAt: t.resultsAt ?? Infinity, sentAt: t.submittedAt ?? 0 };
  }).sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state) || a.resultsAt - b.resultsAt || a.sentAt - b.sentAt);
}

export const GROUPS = [
  { id: 'all', name: 'отправил', has: () => true },
  { id: 'won', name: 'взяли', has: w => w.state === 'won' },
  { id: 'wait', name: 'ждут', has: w => !['won', 'lost'].includes(w.state) },
  { id: 'lost', name: 'мимо', has: w => w.state === 'lost' },
];

const LADDERS = [
  { of: 'submitted', steps: [1, 5, 10, 25, 50, 100, 250], say: n => (n === 1 ? 'Первая подача' : `${n} подач`), unit: '' },
  { of: 'won', steps: [1, 3, 5, 10, 25], say: n => (n === 1 ? 'Первая победа' : n < 5 ? `${n} победы` : `${n} побед`), unit: '' },
  { of: 'prizesUsd', steps: [1000, 5000, 10000, 50000], say: n => `$${num(n)} призами`, unit: '$' },
];
/** По каждой лестнице последняя взятая ступень и следующая, с тем, сколько до неё пройдено. */
export const stepsOf = stats => LADDERS.flatMap(({ of, steps, say, unit }) => {
  const has = stats[of] ?? 0, got = steps.filter(n => n <= has).at(-1), next = steps.find(n => n > has);
  return [
    ...(got ? [{ t: say(got), got: true }] : []),
    ...(next ? [{ t: say(next), got: false, part: has / next, s: `${unit}${num(has)} из ${num(next)}` }] : []),
  ];
});
