export const CLIPS = 3;
/** Стол: чем ближе к публикации, тем выше. С каждой стадии один шаг вперёд. */
export const DESK = ['Готово', 'Черновик', 'Идея'];
/** Что он нажимает, чтобы пост шагнул дальше. */
export const STEP = { 'Готово': 'Выложил', 'Черновик': 'Готово', 'Идея': 'Пишу' };
export const NEXT = { 'Идея': 'Черновик', 'Черновик': 'Готово', 'Готово': 'Опубликовано' };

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
