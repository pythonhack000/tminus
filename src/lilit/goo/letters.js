/* What it writes with its whole body: how the letters are built, which words it knows, and when each of them is the right one. */
window.LilitLetters = (() => {
  const { any, pick } = window.LilitKit,
    TALL = 1.35,
    WIDE = 0.86,
    GAP = 0.46,
    MEMORY = 9; // the size of a letter and what lies between two of them, in R; so many words go by before one comes again

  /* Stroke by stroke: x and y of both ends in a letter one wide and one high. */
  const LETTERS = {
    А: [
      [0.5, 0, 0, 1],
      [0.5, 0, 1, 1],
      [0.22, 0.66, 0.78, 0.66],
    ],
    Б: [
      [0, 0, 0, 1],
      [0, 0, 0.85, 0],
      [0, 0.46, 0.7, 0.48],
      [0.7, 0.48, 0.92, 0.75],
      [0.92, 0.75, 0.7, 1],
      [0.7, 1, 0, 1],
    ],
    Д: [
      [0.5, 0, 0.16, 0.8],
      [0.5, 0, 0.84, 0.8],
      [0, 0.8, 1, 0.8],
      [0, 0.8, 0, 1.08],
      [1, 0.8, 1, 1.08],
    ],
    Е: [
      [0, 0, 0, 1],
      [0, 0, 0.85, 0],
      [0, 0.5, 0.7, 0.5],
      [0, 1, 0.85, 1],
    ],
    Ж: [
      [0.5, 0, 0.5, 1],
      [0, 0, 1, 1],
      [1, 0, 0, 1],
    ],
    З: [
      [0.06, 0.1, 0.5, 0],
      [0.5, 0, 0.88, 0.24],
      [0.88, 0.24, 0.42, 0.48],
      [0.42, 0.48, 0.95, 0.74],
      [0.95, 0.74, 0.5, 1],
      [0.5, 1, 0.04, 0.9],
    ],
    И: [
      [0, 0, 0, 1],
      [0, 1, 1, 0],
      [1, 0, 1, 1],
    ],
    Й: [
      [0, 0, 0, 1],
      [0, 1, 1, 0],
      [1, 0, 1, 1],
      [0.3, -0.3, 0.7, -0.3],
    ],
    К: [
      [0, 0, 0, 1],
      [0, 0.5, 0.9, 0],
      [0, 0.5, 0.9, 1],
    ],
    Л: [
      [0.45, 0, 0, 1],
      [0.45, 0, 1, 1],
    ],
    Н: [
      [0, 0, 0, 1],
      [1, 0, 1, 1],
      [0, 0.5, 1, 0.5],
    ],
    П: [
      [0, 0, 0, 1],
      [0, 0, 1, 0],
      [1, 0, 1, 1],
    ],
    Р: [
      [0, 0, 0, 1],
      [0, 0, 0.7, 0.02],
      [0.7, 0.02, 0.92, 0.27],
      [0.92, 0.27, 0.7, 0.54],
      [0.7, 0.54, 0, 0.56],
    ],
    С: [
      [0.92, 0.14, 0.5, 0],
      [0.5, 0, 0.05, 0.35],
      [0.05, 0.35, 0.05, 0.68],
      [0.05, 0.68, 0.5, 1],
      [0.5, 1, 0.92, 0.86],
    ],
    Т: [
      [0, 0, 1, 0],
      [0.5, 0, 0.5, 1],
    ],
    У: [
      [0, 0, 0.52, 0.56],
      [1, 0, 0.22, 1],
    ],
    Ы: [
      [0, 0, 0, 1],
      [0, 0.48, 0.42, 0.5],
      [0.42, 0.5, 0.58, 0.75],
      [0.58, 0.75, 0.42, 1],
      [0.42, 1, 0, 1],
      [1, 0, 1, 1],
    ],
    Х: [
      [0, 0, 1, 1],
      [1, 0, 0, 1],
    ],
    Ч: [
      [0, 0, 0.05, 0.45],
      [0.05, 0.45, 1, 0.52],
      [1, 0, 1, 1],
    ],
    Ь: [
      [0, 0, 0, 1],
      [0, 0.46, 0.7, 0.48],
      [0.7, 0.48, 0.92, 0.75],
      [0.92, 0.75, 0.7, 1],
      [0.7, 1, 0, 1],
    ],
    Э: [
      [0.08, 0.14, 0.5, 0],
      [0.5, 0, 0.95, 0.35],
      [0.95, 0.35, 0.95, 0.68],
      [0.95, 0.68, 0.5, 1],
      [0.5, 1, 0.08, 0.86],
      [0.36, 0.5, 0.95, 0.5],
    ],
    Я: [
      [1, 0, 1, 1],
      [1, 0, 0.3, 0.04],
      [0.3, 0.04, 0.12, 0.28],
      [0.12, 0.28, 0.4, 0.52],
      [0.4, 0.52, 1, 0.52],
      [0.55, 0.52, 0, 1],
    ],
  };
  const WORDS = {
    idle: ['ХУЙ', 'БЛЯ', 'СУКА', 'НАХУЙ', 'ПИЗДА', 'ЕБАТЬ', 'БЛЯТЬ', 'ХА', 'ЧЕ', 'ТЫ', 'НУ', 'ИДИ', 'ЕБУ', 'КИСА'],
    done: ['ЕСТЬ', 'НА', 'ХА', 'БЛЯТЬ'],
    ask: ['ЭЙ', 'НУ', 'ЧЕ', 'ТЫ'],
    night: ['СПИ', 'СПАТЬ'],
    hungry: ['ЖРАТЬ'],
    meet: ['ЧЕ', 'НИХУЯ', 'ТЫ', 'ЕБАТЬ'],
    anger: ['СУКА', 'БЛЯТЬ', 'ЕБАТЬ'],
    time: ['ЭЙ', 'НУ', 'СУКА'],
    yes: ['ДА', 'БЕРУ', 'ЕСТЬ'],
    no: ['НАХУЙ', 'НЕТ', 'ХУЙ'],
    later: ['ЖДУ', 'НУ'],
    money: ['БАБКИ', 'ЕСТЬ'],
  };
  const long = s => Math.hypot(s[2] - s[0], s[3] - s[1]);
  /** The same strokes as exactly n of them: the longest ones are cut until there are enough. */
  const cut = (strokes, n) => {
    const all = [...strokes];
    while (all.length < n) {
      const s = all.reduce((p, q) => (long(q) > long(p) ? q : p)),
        m = [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2];
      all.splice(all.indexOf(s), 1, [s[0], s[1], ...m, ...s.slice(4)], [...m, ...s.slice(2)]);
    }
    return all;
  };
  /** Sticky threads between two letters that stand next to each other: from the last stroke that ends on this side to the first one on the other, never at the same height twice. */
  const threads = letters =>
    letters.slice(1).flatMap((next, i) => {
      const ends = (all, side) =>
        all
          .flatMap(([a, b, p, q]) => [
            [a, b],
            [p, q],
          ])
          .sort((u, v) => (v[0] - u[0]) * side)
          .slice(0, 3);
      const from = ends(letters[i], 1),
        to = ends(next, -1),
        pairs = from
          .flatMap(a => to.map(b => [a, b]))
          .sort((u, v) => Math.abs(u[0][1] - u[1][1]) + u[1][0] - u[0][0] - Math.abs(v[0][1] - v[1][1]) - v[1][0] + v[0][0]);
      return [pairs[0]].map(([a, b]) => ({ from: a, to: b, w: any(0.018, 0.03) }));
    });
  /** A word as n strokes about its middle, in R, how wide it is, how high it reaches (the mark over a Й stands above the rest) and what hangs between its letters. */
  const written = (word, n) => {
    const letters = [...word],
      wide = letters.length * WIDE + (letters.length - 1) * GAP;
    const placed = letters.map((c, i) =>
      LETTERS[c].map(([a, b, p, q]) => [
        i * (WIDE + GAP) - wide / 2 + a * WIDE,
        (b - 0.5) * TALL,
        i * (WIDE + GAP) - wide / 2 + p * WIDE,
        (q - 0.5) * TALL,
      ]),
    );
    return {
      wide,
      tall: TALL,
      top: Math.min(...placed.flat().map(([, b, , q]) => Math.min(b, q))),
      strokes: cut(placed.flat(), n),
      links: threads(placed),
    };
  };
  /** One of the words for the occasion, not one of the last few unless there is no other. */
  const choose = (about, said) => {
    const all = WORDS[about],
      fresh = all.filter(w => !said.includes(w));
    return pick(fresh.length ? fresh : all);
  };
  return { LETTERS, WORDS, MEMORY, cut, written, choose };
})();
