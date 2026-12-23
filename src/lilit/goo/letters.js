/* What it writes with its whole body: how the letters are built, which words it knows, and when each of them is the right one. */
window.LilitLetters = (() => {
  const { any, pick } = window.LilitKit,
    TALL = 1.35,
    WIDE = 0.86,
    GAP = 0.46,
    LINE = 0.62,
    MEMORY = 16; // the size of a letter, what lies between two of them and between two lines, in R; so many words go by before one comes again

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
    Ъ: [
      [0, 0, 0.3, 0],
      [0.3, 0, 0.3, 1],
      [0.3, 0.48, 0.8, 0.5],
      [0.8, 0.5, 0.98, 0.75],
      [0.98, 0.75, 0.8, 1],
      [0.8, 1, 0.3, 1],
    ],
    О: [
      [0.5, 0, 0.04, 0.32],
      [0.04, 0.32, 0.04, 0.68],
      [0.04, 0.68, 0.5, 1],
      [0.5, 1, 0.96, 0.68],
      [0.96, 0.68, 0.96, 0.32],
      [0.96, 0.32, 0.5, 0],
    ],
    В: [
      [0, 0, 0, 1],
      [0, 0, 0.72, 0.1],
      [0.72, 0.1, 0.66, 0.42],
      [0.66, 0.42, 0, 0.48],
      [0.62, 0.46, 0.92, 0.74],
      [0.92, 0.74, 0.7, 1],
      [0.7, 1, 0, 1],
    ],
    Г: [
      [0, 0, 0, 1],
      [0, 0, 0.9, 0],
    ],
    М: [
      [0, 0, 0, 1],
      [0, 0, 0.5, 0.62],
      [0.5, 0.62, 1, 0],
      [1, 0, 1, 1],
    ],
    Ш: [
      [0, 0, 0, 1],
      [0.5, 0, 0.5, 1],
      [1, 0, 1, 1],
      [0, 1, 1, 1],
    ],
    Ю: [
      [0, 0, 0, 1],
      [0, 0.5, 0.36, 0.5],
      [0.68, 0, 0.38, 0.3],
      [0.38, 0.3, 0.38, 0.7],
      [0.38, 0.7, 0.68, 1],
      [0.68, 1, 1, 0.7],
      [1, 0.7, 1, 0.3],
      [1, 0.3, 0.68, 0],
    ],
    Ц: [
      [0, 0, 0, 1],
      [0.86, 0, 0.86, 1],
      [0, 1, 1, 1],
      [1, 1, 1, 1.22],
    ],
    1: [
      [0.18, 0.24, 0.55, 0],
      [0.55, 0, 0.55, 1],
      [0.22, 1, 0.88, 1],
    ],
    2: [
      [0.08, 0.2, 0.45, 0],
      [0.45, 0, 0.9, 0.24],
      [0.9, 0.24, 0.08, 1],
      [0.08, 1, 0.95, 1],
    ],
    3: [
      [0.06, 0.1, 0.5, 0],
      [0.5, 0, 0.88, 0.24],
      [0.88, 0.24, 0.42, 0.48],
      [0.42, 0.48, 0.95, 0.74],
      [0.95, 0.74, 0.5, 1],
      [0.5, 1, 0.04, 0.9],
    ],
    '!': [
      [0.5, 0, 0.5, 0.66],
      [0.5, 0.98, 0.5, 1],
    ],
    '?': [
      [0.12, 0.2, 0.5, 0],
      [0.5, 0, 0.9, 0.26],
      [0.9, 0.26, 0.5, 0.5],
      [0.5, 0.5, 0.5, 0.68],
      [0.5, 0.98, 0.5, 1],
    ],
  };
  const WORDS = {
    idle: [
      'ХУЙ',
      'БЛЯ',
      'СУКА',
      'НАХУЙ',
      'ПИЗДА',
      'ЕБАТЬ',
      'БЛЯТЬ',
      'ХА',
      'ЧЕ',
      'ЕБУ',
      'КИСА',
      'ПИЗДЕЦ',
      'ГОВНО',
      'ЖОПА',
      'ХУЛИ?',
      'ЕБАШЬ!',
      'ОХУЕЛ?',
      'ИДИ НАХУЙ',
      'НУ ТЫ СУКА',
      'ВСЕ ХУЙНЯ',
      'ЧЕ ЗА ХУЙНЯ',
      'МНЕ СКУЧНО',
      'Я ТУТ ЦАРЬ',
      'НЕ ЕБИ МОЗГ',
      'ГДЕ БАБКИ?',
    ],
    done: ['ЕСТЬ!', 'НА!', 'ГОТОВО', 'НА ЖРИ', 'ОХУЕННО', 'Я БОГИНЯ'],
    ask: ['ЭЙ!', 'НУ?', 'ЧЕ?', 'ТЫ ГДЕ?', 'ОТВЕТЬ!'],
    night: ['СПИ!', 'СПАТЬ!', 'ИДИ СПАТЬ'],
    hungry: ['ЖРАТЬ!', 'Я СДОХНУ'],
    meet: ['ЧЕ?', 'НИХУЯ', 'ТЫ КТО?', 'ЕБАТЬ!'],
    anger: ['СУКА!', 'БЛЯТЬ!', 'ОТЪЕБИСЬ', 'УБЬЮ НАХУЙ'],
    time: ['ЭЙ!', 'ВРЕМЯ!', 'ПОРА СУКА'],
    yes: ['ДА!', 'БЕРУ', 'ЕСТЬ!', 'МОЕ!'],
    no: ['НАХУЙ', 'НЕТ!', 'ХУЙ', 'В ЖОПУ'],
    later: ['ЖДУ', 'НУ НУ', 'ПОТОМ ЖЕ'],
    money: ['БАБКИ', 'БАБЛО!', 'ГДЕ БАБКИ?'],
    music: ['ГРОМЧЕ!', 'ДАВАЙ!'],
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
  /** Words, each on a line of its own, about their middle, in R: n strokes for its lumps, the strokes that are left over when there are more, the letters (where they stand, in what order), how wide and how high it all is, how high it reaches (the mark over a Й stands above the rest) and what hangs between the letters. A stroke ends with the number of its letter. */
  const written = (text, n) => {
    const lines = text.split(' '),
      pitch = TALL + LINE,
      tall = lines.length * pitch - LINE,
      letters = lines.flatMap((word, row) => {
        const wide = word.length * (WIDE + GAP) - GAP;
        return [...word].map((c, i) => ({ c, row, x: i * (WIDE + GAP) - wide / 2 + WIDE / 2, y: row * pitch - tall / 2 + TALL / 2 }));
      });
    const placed = letters.map(({ c, x, y }, i) =>
        LETTERS[c].map(([a, b, p, q]) => [x + (a - 0.5) * WIDE, y + (b - 0.5) * TALL, x + (p - 0.5) * WIDE, y + (q - 0.5) * TALL, i]),
      ),
      all = placed.flat(),
      order = [...all].sort((a, b) => long(b) - long(a)),
      own = all.length > n ? all.filter(s => order.indexOf(s) < n) : cut(all, n);
    return {
      wide: Math.max(...lines.map(w => w.length * (WIDE + GAP) - GAP)),
      tall,
      top: Math.min(...all.map(([, b, , q]) => Math.min(b, q))),
      strokes: own,
      rest: all.length > n ? order.slice(n) : [],
      letters,
      links: lines.flatMap((_, row) => {
        const from = letters.findIndex(l => l.row === row);
        return threads(placed.filter((_, i) => letters[i].row === row)).map((q, i) => ({ ...q, i: from + i }));
      }),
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
