/* What it writes with its whole body: how the letters are built, which words it knows, and when each of them is the right one. */
window.LilitLetters = (() => {
  const { any, pick } = window.LilitKit,
    TALL = 1.6,
    GAP = 0.45,
    LINE = 0.66,
    ARCH = 0.2,
    SLANT = 0.1,
    MEMORY = 16; // the height of a letter, what lies between two of them and between two lines, in R; how much longer the outer letters of a word hang than the middle one, how far it leans; so many words go by before one comes again
  const STEM = 0.175,
    BAR = 0.095,
    TOOTH = 0.035,
    FANG = 0.14,
    TIP = 0.05; // half the thickness of what stands and of what lies, in R; what a loose foot runs out to and how much longer it is; what a loose arm runs out to

  /* How wide it is, then stroke by stroke: x and y of both ends in a letter one wide and one high. */
  const LETTERS = {
    А: [
      0.8,
      [
        [0.5, 0, 0, 1],
        [0.5, 0, 1, 1],
        [0.2, 0.68, 0.8, 0.68],
      ],
    ],
    Б: [
      0.72,
      [
        [0, 0, 0, 1],
        [0, 0, 0.94, 0],
        [0, 0.44, 0.72, 0.44],
        [0.72, 0.44, 1, 0.62],
        [1, 0.62, 1, 0.84],
        [1, 0.84, 0.72, 1],
        [0.72, 1, 0, 1],
      ],
    ],
    В: [
      0.74,
      [
        [0, 0, 0, 1],
        [0, 0, 0.7, 0],
        [0.7, 0, 0.94, 0.16],
        [0.94, 0.16, 0.6, 0.45],
        [0.6, 0.45, 0, 0.45],
        [0.6, 0.45, 1, 0.68],
        [1, 0.68, 0.72, 1],
        [0.72, 1, 0, 1],
      ],
    ],
    Г: [
      0.62,
      [
        [0, 0, 0, 1],
        [0, 0, 1, 0],
      ],
    ],
    Д: [
      0.86,
      [
        [0.6, 0, 0.12, 0.8],
        [0.6, 0, 0.86, 0],
        [0.86, 0, 0.86, 0.8],
        [0, 0.8, 1, 0.8],
        [0, 0.8, 0, 1.06],
        [1, 0.8, 1, 1.06],
      ],
    ],
    Е: [
      0.64,
      [
        [0, 0, 0, 1],
        [0, 0, 1, 0],
        [0, 0.47, 0.8, 0.47],
        [0, 1, 1, 1],
      ],
    ],
    Ж: [
      1.06,
      [
        [0.5, 0, 0.5, 1],
        [0, 0, 0.5, 0.5],
        [1, 0, 0.5, 0.5],
        [0.5, 0.5, 0, 1],
        [0.5, 0.5, 1, 1],
      ],
    ],
    З: [
      0.7,
      [
        [0, 0.12, 0.4, 0],
        [0.4, 0, 0.92, 0.14],
        [0.92, 0.14, 0.45, 0.46],
        [0.45, 0.46, 1, 0.7],
        [1, 0.7, 0.55, 1],
        [0.55, 1, 0, 0.88],
      ],
    ],
    И: [
      0.78,
      [
        [0, 0, 0, 1],
        [0.02, 0.92, 0.98, 0.08],
        [1, 0, 1, 1],
      ],
    ],
    Й: [
      0.78,
      [
        [0, 0, 0, 1],
        [0.02, 0.92, 0.98, 0.08],
        [1, 0, 1, 1],
        [0.28, -0.22, 0.72, -0.22],
      ],
    ],
    К: [
      0.76,
      [
        [0, 0, 0, 1],
        [0.06, 0.52, 0.96, 0],
        [0.24, 0.42, 1, 1],
      ],
    ],
    Л: [
      0.8,
      [
        [0.66, 0, 0, 1],
        [0.66, 0, 1, 0],
        [1, 0, 1, 1],
      ],
    ],
    М: [
      1,
      [
        [0, 0, 0, 1],
        [0, 0, 0.5, 0.7],
        [0.5, 0.7, 1, 0],
        [1, 0, 1, 1],
      ],
    ],
    Н: [
      0.74,
      [
        [0, 0, 0, 1],
        [1, 0, 1, 1],
        [0, 0.48, 1, 0.48],
      ],
    ],
    О: [
      0.78,
      [
        [0.5, 0, 0, 0.2],
        [0, 0.2, 0, 0.8],
        [0, 0.8, 0.5, 1],
        [0.5, 1, 1, 0.8],
        [1, 0.8, 1, 0.2],
        [1, 0.2, 0.5, 0],
      ],
    ],
    П: [
      0.74,
      [
        [0, 0, 0, 1],
        [0, 0, 1, 0],
        [1, 0, 1, 1],
      ],
    ],
    Р: [
      0.72,
      [
        [0, 0, 0, 1],
        [0, 0, 0.7, 0],
        [0.7, 0, 1, 0.18],
        [1, 0.18, 1, 0.38],
        [1, 0.38, 0.7, 0.56],
        [0.7, 0.56, 0, 0.56],
      ],
    ],
    С: [
      0.72,
      [
        [1, 0.16, 0.5, 0],
        [0.5, 0, 0, 0.2],
        [0, 0.2, 0, 0.8],
        [0, 0.8, 0.5, 1],
        [0.5, 1, 1, 0.86],
      ],
    ],
    Т: [
      0.76,
      [
        [0, 0, 1, 0],
        [0.5, 0, 0.5, 1],
      ],
    ],
    У: [
      0.78,
      [
        [0, 0, 0.5, 0.58],
        [1, 0, 0.16, 1],
      ],
    ],
    Ф: [
      0.98,
      [
        [0.5, -0.06, 0.5, 1.06],
        [0.5, 0.14, 0, 0.3],
        [0, 0.3, 0, 0.6],
        [0, 0.6, 0.5, 0.76],
        [0.5, 0.76, 1, 0.6],
        [1, 0.6, 1, 0.3],
        [1, 0.3, 0.5, 0.14],
      ],
    ],
    Х: [
      0.8,
      [
        [0, 0, 1, 1],
        [1, 0, 0, 1],
      ],
    ],
    Ц: [
      0.78,
      [
        [0, 0, 0, 1],
        [0.88, 0, 0.88, 1],
        [0, 1, 0.88, 1],
        [0.88, 1, 1, 1.2],
      ],
    ],
    Ч: [
      0.72,
      [
        [0, 0, 0, 0.34],
        [0, 0.34, 0.3, 0.52],
        [0.3, 0.52, 1, 0.52],
        [1, 0, 1, 1],
      ],
    ],
    Ш: [
      1.08,
      [
        [0, 0, 0, 1],
        [0.5, 0, 0.5, 1],
        [1, 0, 1, 1],
        [0, 1, 1, 1],
      ],
    ],
    Щ: [
      1.12,
      [
        [0, 0, 0, 1],
        [0.47, 0, 0.47, 1],
        [0.94, 0, 0.94, 1],
        [0, 1, 0.94, 1],
        [0.94, 1, 1.04, 1.2],
      ],
    ],
    Ъ: [
      0.84,
      [
        [0, 0, 0.26, 0],
        [0.26, 0, 0.26, 1],
        [0.26, 0.44, 0.8, 0.44],
        [0.8, 0.44, 1, 0.72],
        [1, 0.72, 0.8, 1],
        [0.8, 1, 0.26, 1],
      ],
    ],
    Ы: [
      1.02,
      [
        [0, 0, 0, 1],
        [0, 0.44, 0.44, 0.44],
        [0.44, 0.44, 0.62, 0.72],
        [0.62, 0.72, 0.44, 1],
        [0.44, 1, 0, 1],
        [1, 0, 1, 1],
      ],
    ],
    Ь: [
      0.7,
      [
        [0, 0, 0, 1],
        [0, 0.44, 0.74, 0.44],
        [0.74, 0.44, 1, 0.72],
        [1, 0.72, 0.74, 1],
        [0.74, 1, 0, 1],
      ],
    ],
    Э: [
      0.72,
      [
        [0, 0.16, 0.5, 0],
        [0.5, 0, 1, 0.2],
        [1, 0.2, 1, 0.8],
        [1, 0.8, 0.5, 1],
        [0.5, 1, 0, 0.86],
        [0.32, 0.49, 1, 0.49],
      ],
    ],
    Ю: [
      1.12,
      [
        [0, 0, 0, 1],
        [0, 0.49, 0.42, 0.49],
        [0.7, 0, 0.42, 0.22],
        [0.42, 0.22, 0.42, 0.78],
        [0.42, 0.78, 0.7, 1],
        [0.7, 1, 1, 0.78],
        [1, 0.78, 1, 0.22],
        [1, 0.22, 0.7, 0],
      ],
    ],
    Я: [
      0.74,
      [
        [1, 0, 1, 1],
        [1, 0, 0.32, 0],
        [0.32, 0, 0, 0.2],
        [0, 0.2, 0, 0.36],
        [0, 0.36, 0.32, 0.54],
        [0.32, 0.54, 1, 0.54],
        [0.5, 0.54, 0, 1],
      ],
    ],
    1: [
      0.5,
      [
        [0, 0.22, 0.6, 0],
        [0.6, 0, 0.6, 1],
      ],
    ],
    2: [
      0.72,
      [
        [0, 0.18, 0.45, 0],
        [0.45, 0, 1, 0.2],
        [1, 0.2, 0, 1],
        [0, 1, 1, 1],
      ],
    ],
    3: [
      0.72,
      [
        [0, 0.12, 0.4, 0],
        [0.4, 0, 0.92, 0.14],
        [0.92, 0.14, 0.45, 0.46],
        [0.45, 0.46, 1, 0.7],
        [1, 0.7, 0.55, 1],
        [0.55, 1, 0, 0.88],
      ],
    ],
    '!': [
      0.26,
      [
        [0.5, 0, 0.5, 0.68],
        [0.5, 0.98, 0.5, 1],
      ],
    ],
    '?': [
      0.7,
      [
        [0, 0.18, 0.45, 0],
        [0.45, 0, 1, 0.2],
        [1, 0.2, 0.5, 0.5],
        [0.5, 0.5, 0.5, 0.68],
        [0.5, 0.98, 0.5, 1],
      ],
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
  /** Both halves of a stroke. When it has six numbers or more, the last two are its thickness at one end and at the other. */
  const halves = s => {
    const m = [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2],
      own = s.length < 6 ? s.slice(4) : s.slice(4, -2),
      [u, v] = s.slice(-2),
      mid = (u + v) / 2;
    return s.length < 6
      ? [
          [s[0], s[1], ...m, ...own],
          [...m, s[2], s[3], ...own],
        ]
      : [
          [s[0], s[1], ...m, ...own, u, mid],
          [...m, s[2], s[3], ...own, mid, v],
        ];
  };
  /** The same strokes as exactly n of them: the longest ones are cut until there are enough. */
  const cut = (strokes, n) => {
    const all = [...strokes];
    while (all.length < n) {
      const s = all.reduce((p, q) => (long(q) > long(p) ? q : p));
      all.splice(all.indexOf(s), 1, ...halves(s));
    }
    return all;
  };
  /** A letter in ink: what stands is heavy, what lies is thin, and an end that nothing else holds runs out into a point. */
  const inked = strokes => {
    const held = (x, y, own) => strokes.some(s => s !== own && [0, 2].some(k => Math.hypot(s[k] - x, s[k + 1] - y) < 0.02));
    return strokes.map(s => {
      const [a, b, p, q] = s,
        stands = Math.abs(q - b) * 1.6 > Math.abs(p - a),
        dot = long(s) < 0.05,
        foot = stands && q > 0.9 && q > b && !dot && !held(p, q, s),
        w = stands ? STEM : BAR;
      return [a, b, p, foot ? q + FANG : q, w * (dot ? 0.8 : 1), foot ? TOOTH : dot ? w * 0.8 : !stands && !held(p, q, s) ? TIP : w * 0.92];
    });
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
  const wideOf = word => [...word].reduce((sum, c) => sum + LETTERS[c][0] + GAP, -GAP);
  /** Words, each on a line of its own, about their middle, in R: n strokes for its lumps, the strokes that are left over when there are more, the letters (where they stand, half their height, in what order), how wide and how high it all is, how high it reaches (the mark over a Й stands above the rest) and what hangs between the letters. A stroke ends with the number of its letter and how thick it is at either end. */
  const written = (text, n) => {
    const lines = text.split(' '),
      pitch = TALL + LINE,
      tall = lines.length * pitch - LINE,
      letters = lines.flatMap((word, row) => {
        let edge = -wideOf(word) / 2;
        return [...word].map((c, i) => {
          const w = LETTERS[c][0],
            x = edge + w / 2,
            aside = word.length > 2 ? Math.abs((2 * i) / (word.length - 1) - 1) : 0;
          edge += w + GAP;
          return { c, row, x, w, y: row * pitch - tall / 2 + TALL / 2, half: TALL / 2, hangs: row === lines.length - 1 ? 1 + ARCH * aside ** 2 : 1 };
        });
      });
    const placed = letters.map(({ c, x, y, w, hangs }, i) => {
        const at = (u, v) => [x + (u - 0.5) * w + (0.5 - v) * SLANT * TALL, y + (Math.max(v, 0) * hangs + Math.min(v, 0) - 0.5) * TALL];
        return inked(LETTERS[c][1]).map(([a, b, p, q, from, to]) => [...at(a, b), ...at(p, q), i, from, to]);
      }),
      all = placed.flat(),
      order = [...all].sort((a, b) => long(b) - long(a)),
      own = all.length > n ? all.filter(s => order.indexOf(s) < n) : cut(all, n);
    return {
      wide: Math.max(...lines.map(wideOf)),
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
  return { LETTERS, TALL, WORDS, MEMORY, cut, written, choose };
})();
