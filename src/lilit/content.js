import { dayKey } from './data.js';
import { buildWeek, unwritten } from './week.js';

export const CLIPS = 3;
/** Стол: чем ближе к публикации, тем выше. С каждой стадии один шаг вперёд. */
export const DESK = [['Готово', 'Выложил'], ['Черновик', 'Готово'], ['Идея', 'Пишу']];
export const NEXT = { 'Идея': 'Черновик', 'Черновик': 'Готово', 'Готово': 'Опубликовано' };

const num = n => Math.round(n).toLocaleString('ru-RU');
/** Как снять каждый кусок серии, чтобы его досмотрели. */
export const tipsOf = run => [
  ['Результат первой же фразой, до всякого «привет».', 'Покажи экран или вещь, о которой говоришь.'],
  ['Одна ошибка, без оправданий.', 'Скажи, сколько времени она сожрала.'],
  [`Цифра вслух: ${num(run.got)} из ${num(run.tjs)} сомони.`, 'Одно обещание на неделю. Через неделю покажешь, сдержал ли.'],
];

const SPOKEN = 2.3; // слов в секунду, спокойная речь на камеру
export const NOTE_S = 60; // кружок в Телеграме не длиннее
export const wordsOf = text => text.trim().split(/\s+/).filter(Boolean);
/** Абзацы словами; from: каким по счёту идёт первое слово абзаца. */
export function linesOf(text) {
  let from = 0;
  return text.split('\n').map(wordsOf).filter(own => own.length).map(words => {
    const line = { from, words };
    from += words.length;
    return line;
  });
}
/** Сколько секунд это читать вслух. */
export const aloud = text => Math.round(wordsOf(text).length / SPOKEN);
export const wordAt = seconds => Math.floor(seconds * SPOKEN);

/** Первая строка это крючок, остальное тело. */
export function hookOf(text) {
  const [first = '', ...rest] = text.trim().split('\n');
  return { hook: first.trim(), body: rest.join('\n').trim() };
}

/** О чём есть рассказать: что уже случилось и не попало в посты, и что впереди на этой неделе. */
export function storiesOf(st, now) {
  const today = dayKey(now);
  const ahead = buildWeek(st).filter(day => day.d > today).flatMap(day => day.e.map(([who, what, from]) => ({ who, what, from, d: day.d })));
  return { past: unwritten(st, now), ahead };
}
