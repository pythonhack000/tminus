export const TALL = 26;
const ROOM = 148, GAP = 3, PRESSED_GAP = 2, THIN = 3, GAP_SHARE = 0.4, HALVINGS = 20;

/** Высоты плиток дня сверху вниз. Пока влезают, все в полный рост; дальше верхние давят на нижние, и чем ниже, тем тоньше. Выше ROOM стопка не бывает. */
export function pressed(n) {
  if (n * (TALL + GAP) - GAP <= ROOM) return { gap: GAP, rows: Array(n).fill(TALL) };
  const slot = (ROOM - TALL) / (n - 1), gap = Math.min(PRESSED_GAP, slot * GAP_SHARE), thin = Math.min(THIN, slot - gap);
  const rows = give => Array.from({ length: n }, (_, i) => Math.max(TALL * give ** i, thin));
  let soft = 0, hard = 1;
  for (let i = 0; i < HALVINGS; i++) {
    const give = (soft + hard) / 2;
    if (rows(give).reduce((sum, h) => sum + h, gap * (n - 1)) > ROOM) hard = give; else soft = give;
  }
  return { gap, rows: rows(soft) };
}

/** Дела дня по видам: одинаковые слова один раз и с числом. nameOf: как назвать дело без имени. */
export const byKind = (scenes, nameOf) => [...scenes.reduce((kinds, s) => {
  const words = kinds.get(s.kind) ?? new Map(), word = s.title ?? nameOf(s.kind);
  return kinds.set(s.kind, new Map(words).set(word, (words.get(word) ?? 0) + 1));
}, new Map())].map(([kind, words]) => ({ kind, words: [...words].map(([word, n]) => (n > 1 ? `${word}, ${n}` : word)) }));
