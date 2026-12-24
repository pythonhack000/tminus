/* What it writes with its whole body: how the letters are built, which words it knows, and when each of them is the right one.
   A letter is a few strokes of a wet brush. A stroke goes through its points in one smooth curve and is thick where the brush is pressed: heavy stems, thin hairs, drops at the loose ends. */
window.LilitLetters = (() => {
  const { clamp, ease, mix, pick } = window.LilitKit,
    TALL = 1.6,
    ROOM = 0.33,
    LINE = 0.62,
    ARCH = 0.16,
    SLANT = 0.1,
    FINE = 0.05,
    MEMORY = 16; // the height of a letter in R; from the last stem of a letter to the first of the next one, in heights; what lies between two lines, in R; how much longer the outer letters of a word hang than the middle one, how far it leans; how far apart the points of a stroke are, in heights; so many words go by before one comes again
  // Half the thickness of a stroke from its start to its end, in heights of a letter.
  const STEM = [0.105, 0.092, 0.1],
    BOWL = [0.04, 0.118, 0.04],
    HAIR = [0.036, 0.034, 0.036],
    DROP = [0.034, 0.036, 0.072],
    LEG = [0.04, 0.1, 0.014],
    CURL = [0.075, 0.036, 0.036],
    RING = [0.036, 0.118, 0.036, 0.118, 0.036],
    HOOK = [0.075, 0.036, 0.118, 0.1, 0.036, 0.055];

  /* How far it is from the first stem to the last, then stroke by stroke: how thick, and the points it goes through, x and y, in heights of a letter. */
  const LETTERS = {
    А: [
      0.56,
      [
        [HAIR, 0.33, 0.0, 0.22, 0.36, 0.08, 0.82, -0.06, 1.0],
        [STEM, 0.33, 0, 0.44, 0.5, 0.55, 1],
        [HAIR, 0.12, 0.68, 0.3, 0.65, 0.5, 0.68],
      ],
    ],
    Б: [
      0.48,
      [
        [STEM, 0, 0, 0, 1],
        [DROP, 0, 0, 0.24, -0.005, 0.4, 0.02, 0.45, 0.17],
        [BOWL, 0, 0.45, 0.2, 0.44, 0.41, 0.52, 0.48, 0.73, 0.4, 0.93, 0.22, 1, 0, 1],
      ],
    ],
    В: [
      0.48,
      [
        [STEM, 0, 0, 0, 1],
        [BOWL, 0, 0, 0.2, -0.005, 0.38, 0.07, 0.41, 0.24, 0.33, 0.41, 0.16, 0.47, 0, 0.47],
        [BOWL, 0.1, 0.47, 0.27, 0.47, 0.45, 0.55, 0.5, 0.74, 0.42, 0.94, 0.24, 1, 0, 1],
      ],
    ],
    Г: [
      0.42,
      [
        [STEM, 0, 0, 0, 1],
        [DROP, 0, 0, 0.24, -0.01, 0.4, 0.02, 0.44, 0.18],
      ],
    ],
    Д: [
      0.56,
      [
        [LEG, 0.24, 0, 0.2, 0.45, 0.1, 0.72, 0.02, 0.86],
        [STEM, 0.44, 0, 0.45, 0.86],
        [HAIR, 0.24, 0, 0.44, 0],
        [HAIR, -0.04, 0.88, 0.56, 0.88],
        [DROP, -0.03, 0.88, -0.07, 1, -0.08, 1.13],
        [DROP, 0.55, 0.88, 0.58, 1, 0.58, 1.13],
      ],
    ],
    Е: [
      0.42,
      [
        [STEM, 0, 0, 0, 1],
        [DROP, 0, 0, 0.24, -0.01, 0.38, 0.02, 0.42, 0.15],
        [DROP, 0, 0.49, 0.18, 0.48, 0.32, 0.47],
        [DROP, 0, 1, 0.24, 1.01, 0.4, 0.98, 0.45, 0.83],
      ],
    ],
    Ж: [
      0.86,
      [
        [STEM, 0.43, 0, 0.43, 1],
        [CURL, 0, 0.05, 0.13, 0.06, 0.22, 0.22, 0.3, 0.42, 0.43, 0.5],
        [CURL, 0.86, 0.05, 0.73, 0.06, 0.64, 0.22, 0.56, 0.42, 0.43, 0.5],
        [LEG, 0.43, 0.49, 0.29, 0.54, 0.21, 0.74, 0.13, 0.94, -0.05, 1.01],
        [LEG, 0.43, 0.49, 0.57, 0.54, 0.65, 0.74, 0.73, 0.94, 0.91, 1.01],
      ],
    ],
    З: [
      0.47,
      [
        [[0.075, 0.04, 0.1, 0.034], 0.03, 0.18, 0.12, 0.02, 0.27, -0.005, 0.41, 0.09, 0.41, 0.33, 0.3, 0.45, 0.15, 0.48],
        [[0.034, 0.118, 0.11, 0.04, 0.07], 0.15, 0.48, 0.34, 0.5, 0.47, 0.64, 0.45, 0.87, 0.27, 1.01, 0.09, 0.98, 0.0, 0.83],
      ],
    ],
    И: [
      0.5,
      [
        [STEM, 0, 0, 0, 1],
        [HAIR, 0, 0.96, 0.2, 0.6, 0.5, 0.05],
        [STEM, 0.5, 0, 0.5, 1],
      ],
    ],
    Й: [
      0.5,
      [
        [STEM, 0, 0, 0, 1],
        [HAIR, 0, 0.96, 0.2, 0.6, 0.5, 0.05],
        [STEM, 0.5, 0, 0.5, 1],
        [[0.075, 0.045, 0.075], 0.1, -0.3, 0.16, -0.2, 0.26, -0.17, 0.36, -0.2, 0.42, -0.3],
      ],
    ],
    К: [
      0.5,
      [
        [STEM, 0, 0, 0, 1],
        [[0.036, 0.036, 0.036, 0.075], 0.03, 0.54, 0.17, 0.46, 0.25, 0.28, 0.33, 0.09, 0.48, 0.04],
        [LEG, 0.13, 0.47, 0.28, 0.52, 0.36, 0.72, 0.43, 0.93, 0.6, 1.01],
      ],
    ],
    Л: [
      0.52,
      [
        [[0.036, 0.05, 0.075], 0.2, 0, 0.18, 0.45, 0.12, 0.92, -0.06, 0.98],
        [HAIR, 0.2, 0, 0.5, 0],
        [STEM, 0.5, 0, 0.5, 1],
      ],
    ],
    М: [
      0.72,
      [
        [HAIR, 0.08, 0, 0.04, 0.5, 0, 1],
        [[0.09, 0.1, 0.05], 0.08, 0, 0.22, 0.42, 0.36, 0.82],
        [HAIR, 0.36, 0.82, 0.5, 0.42, 0.64, 0],
        [STEM, 0.64, 0, 0.68, 0.5, 0.7, 1],
      ],
    ],
    Н: [
      0.5,
      [
        [STEM, 0, 0, 0, 1],
        [HAIR, 0, 0.5, 0.5, 0.48],
        [STEM, 0.5, 0, 0.5, 1],
      ],
    ],
    О: [0.54, [[RING, 0.27, 0, 0.07, 0.13, 0, 0.5, 0.07, 0.87, 0.27, 1, 0.47, 0.87, 0.54, 0.5, 0.47, 0.13, 0.27, 0]]],
    П: [
      0.5,
      [
        [STEM, 0, 0, 0, 1],
        [HAIR, 0, 0, 0.5, 0],
        [STEM, 0.5, 0, 0.5, 1],
      ],
    ],
    Р: [
      0.48,
      [
        [STEM, 0, 0, 0, 1],
        [BOWL, 0, 0, 0.22, -0.005, 0.42, 0.07, 0.48, 0.28, 0.41, 0.49, 0.22, 0.57, 0, 0.57],
      ],
    ],
    С: [0.48, [[HOOK, 0.46, 0.2, 0.42, 0.05, 0.27, -0.005, 0.07, 0.13, 0, 0.5, 0.07, 0.88, 0.28, 1.005, 0.42, 0.95, 0.48, 0.82]]],
    Т: [
      0.56,
      [
        [STEM, 0.28, 0, 0.28, 1],
        [CURL, -0.02, 0.17, 0.02, 0.02, 0.14, -0.005, 0.28, 0],
        [CURL, 0.58, 0.17, 0.54, 0.02, 0.42, -0.005, 0.28, 0],
      ],
    ],
    У: [
      0.52,
      [
        [[0.1, 0.095, 0.04], 0, 0, 0.12, 0.38, 0.3, 0.64],
        [[0.036, 0.036, 0.07], 0.53, 0, 0.38, 0.5, 0.24, 0.9, 0.02, 0.96],
      ],
    ],
    Ф: [
      0.74,
      [
        [STEM, 0.37, -0.08, 0.37, 1.1],
        [BOWL, 0.37, 0.2, 0.16, 0.21, 0.02, 0.35, 0.02, 0.66, 0.16, 0.81, 0.37, 0.82],
        [BOWL, 0.37, 0.2, 0.58, 0.21, 0.72, 0.35, 0.72, 0.66, 0.58, 0.81, 0.37, 0.82],
      ],
    ],
    Х: [
      0.54,
      [
        [STEM, 0.03, 0, 0.27, 0.5, 0.53, 1],
        [HAIR, 0.52, 0, 0.27, 0.5, -0.02, 1],
      ],
    ],
    Ц: [
      0.54,
      [
        [STEM, 0, 0, 0, 1],
        [STEM, 0.48, 0, 0.48, 1],
        [HAIR, 0, 1, 0.56, 1],
        [DROP, 0.56, 1, 0.61, 1.08, 0.61, 1.2],
      ],
    ],
    Ч: [
      0.48,
      [
        [[0.1, 0.095, 0.08, 0.036], 0, 0, -0.005, 0.25, 0.05, 0.45, 0.2, 0.55, 0.48, 0.5],
        [STEM, 0.48, 0, 0.48, 1],
      ],
    ],
    Ш: [
      0.76,
      [
        [STEM, 0, 0, 0, 1],
        [STEM, 0.38, 0, 0.38, 1],
        [STEM, 0.76, 0, 0.76, 1],
        [HAIR, 0, 1, 0.76, 1],
      ],
    ],
    Щ: [
      0.8,
      [
        [STEM, 0, 0, 0, 1],
        [STEM, 0.36, 0, 0.36, 1],
        [STEM, 0.72, 0, 0.72, 1],
        [HAIR, 0, 1, 0.8, 1],
        [DROP, 0.8, 1, 0.85, 1.08, 0.85, 1.2],
      ],
    ],
    Ъ: [
      0.6,
      [
        [CURL, -0.05, 0.17, -0.03, 0.05, 0.04, -0.005, 0.16, 0],
        [STEM, 0.16, 0, 0.16, 1],
        [BOWL, 0.16, 0.45, 0.34, 0.44, 0.53, 0.52, 0.6, 0.73, 0.53, 0.93, 0.36, 1, 0.16, 1],
      ],
    ],
    Ы: [
      0.74,
      [
        [STEM, 0, 0, 0, 1],
        [BOWL, 0, 0.45, 0.17, 0.44, 0.35, 0.52, 0.43, 0.73, 0.35, 0.93, 0.18, 1, 0, 1],
        [STEM, 0.74, 0, 0.74, 1],
      ],
    ],
    Ь: [
      0.46,
      [
        [STEM, 0, 0, 0, 1],
        [BOWL, 0, 0.45, 0.18, 0.44, 0.38, 0.52, 0.46, 0.73, 0.38, 0.93, 0.2, 1, 0, 1],
      ],
    ],
    Э: [
      0.48,
      [
        [HOOK, 0.02, 0.2, 0.06, 0.05, 0.21, -0.005, 0.41, 0.13, 0.48, 0.5, 0.41, 0.88, 0.2, 1.005, 0.06, 0.95, 0, 0.82],
        [HAIR, 0.16, 0.5, 0.46, 0.5],
      ],
    ],
    Ю: [
      0.8,
      [
        [STEM, 0, 0, 0, 1],
        [HAIR, 0, 0.5, 0.28, 0.5],
        [RING, 0.54, 0, 0.35, 0.13, 0.28, 0.5, 0.35, 0.87, 0.54, 1, 0.73, 0.87, 0.8, 0.5, 0.73, 0.13, 0.54, 0],
      ],
    ],
    Я: [
      0.48,
      [
        [STEM, 0.48, 0, 0.48, 1],
        [BOWL, 0.48, 0, 0.26, -0.005, 0.06, 0.07, 0, 0.28, 0.07, 0.48, 0.26, 0.56, 0.48, 0.56],
        [LEG, 0.26, 0.54, 0.19, 0.63, 0.12, 0.9, -0.06, 1.02],
      ],
    ],
    1: [
      0.3,
      [
        [[0.03, 0.036, 0.036], 0, 0.24, 0.14, 0.16, 0.24, 0],
        [STEM, 0.24, 0, 0.24, 1],
      ],
    ],
    2: [
      0.48,
      [
        [[0.075, 0.04, 0.11, 0.09, 0.03], 0.03, 0.2, 0.1, 0.04, 0.26, -0.005, 0.43, 0.12, 0.42, 0.36, 0.24, 0.66, 0, 0.97],
        [[0.034, 0.06, 0.08, 0.03], 0, 0.97, 0.16, 0.93, 0.34, 1.01, 0.48, 0.98, 0.53, 0.84],
      ],
    ],
    3: [
      0.47,
      [
        [[0.075, 0.04, 0.1, 0.034], 0.03, 0.18, 0.12, 0.02, 0.27, -0.005, 0.41, 0.09, 0.41, 0.33, 0.3, 0.45, 0.15, 0.48],
        [[0.034, 0.118, 0.11, 0.04, 0.07], 0.15, 0.48, 0.34, 0.5, 0.47, 0.64, 0.45, 0.87, 0.27, 1.01, 0.09, 0.98, 0.0, 0.83],
      ],
    ],
    '!': [
      0.14,
      [
        [[0.12, 0.085, 0.03], 0.07, 0, 0.07, 0.7],
        [[0.09, 0.09, 0.09], 0.07, 0.97, 0.07, 0.98],
      ],
    ],
    '?': [
      0.44,
      [
        [[0.075, 0.04, 0.11, 0.08, 0.034], 0.02, 0.2, 0.09, 0.04, 0.24, -0.005, 0.42, 0.12, 0.41, 0.34, 0.26, 0.52, 0.2, 0.72],
        [[0.09, 0.09, 0.09], 0.19, 0.97, 0.19, 0.98],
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
  /** The smooth curve through the values q at the knots u. */
  const smooth = (u, q) => {
    const n = u.length - 1,
      h = u.slice(1).map((v, i) => v - u[i]),
      bend = Array(n + 1).fill(0),
      c = [0],
      d = [0];
    for (let i = 1; i < n; i++) {
      const l = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1];
      c[i] = h[i] / l;
      d[i] = (6 * ((q[i + 1] - q[i]) / h[i] - (q[i] - q[i - 1]) / h[i - 1]) - h[i - 1] * d[i - 1]) / l;
    }
    for (let i = n - 1; i > 0; i--) bend[i] = d[i] - c[i] * bend[i + 1];
    return x => {
      const i = Math.max(
          u.findLastIndex((v, k) => k < n && v <= x),
          0,
        ),
        a = (u[i + 1] - x) / h[i],
        b = 1 - a;
      return a * q[i] + b * q[i + 1] + (((a ** 3 - a) * bend[i] + (b ** 3 - b) * bend[i + 1]) * h[i] ** 2) / 6;
    };
  };
  /** A stroke as points that lie close together: x, y and half the thickness there, in heights; long: how long it is. */
  const brushed = ([press, ...points]) => {
    const x = points.filter((_, i) => i % 2 === 0),
      y = points.filter((_, i) => i % 2),
      u = [0];
    for (let i = 1; i < x.length; i++) u.push(u[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]));
    const long = u.at(-1),
      [X, Y] = [smooth(u, x), smooth(u, y)],
      n = Math.max(Math.ceil(long / FINE), 2);
    return {
      long,
      run: Array.from({ length: n + 1 }, (_, k) => {
        const f = k / n,
          at = f * (press.length - 1),
          i = Math.min(Math.floor(at), press.length - 2);
        return [X(f * long), Y(f * long), mix(press[i], press[i + 1], ease(at - i))];
      }),
    };
  };
  /** Where a stroke is at f, from 0 to 1: x, y and half its thickness. */
  const spot = (run, f) => {
    const at = clamp(f) * (run.length - 1),
      i = Math.min(Math.floor(at), run.length - 2);
    return run[i].map((v, j) => mix(v, run[i + 1][j], at - i));
  };
  /** n places spread evenly over all the ink there is: which stroke, and where on it. */
  const seats = (strokes, n) => {
    const all = strokes.reduce((sum, s) => sum + s.long, 0);
    return Array.from({ length: n }, (_, k) => {
      let left = ((k + 0.5) / n) * all;
      const i = Math.max(
        strokes.findIndex(s => (left -= s.long) <= 0),
        0,
      );
      return { k: i, f: 1 + left / strokes[i].long };
    });
  };
  const wideOf = word => [...word].reduce((sum, c) => sum + LETTERS[c][0] + ROOM, -ROOM) + STEM[0] * 2;
  /** Words, each on a line of its own, about their middle, in R: the strokes in the order they are written, each with the number of its letter, the letters (where they stand, in what order), how wide and how high it all is, how high it reaches: the mark over a Й stands above the rest. */
  const written = text => {
    const lines = text.split(' '),
      pitch = TALL + LINE,
      tall = lines.length * pitch - LINE,
      letters = lines.flatMap((word, row) => {
        let edge = STEM[0] - wideOf(word) / 2;
        return [...word].map((c, i) => {
          const w = LETTERS[c][0],
            x = (edge + w / 2) * TALL,
            aside = word.length > 2 ? Math.abs((2 * i) / (word.length - 1) - 1) : 0;
          edge += w + ROOM;
          return { c, row, x, y: row * pitch - tall / 2 + TALL / 2, w: w * TALL, hangs: row === lines.length - 1 ? 1 + ARCH * aside ** 2 : 1 };
        });
      }),
      strokes = letters.flatMap(({ c, x, y, w, hangs }, i) =>
        LETTERS[c][1].map(s => {
          const { long, run } = brushed(s);
          return {
            i,
            long: long * TALL,
            run: run.map(([u, v, r]) => [x - w / 2 + (u + (0.5 - v) * SLANT) * TALL, y + (Math.max(v, 0) * hangs + Math.min(v, 0) - 0.5) * TALL, r * TALL]),
          };
        }),
      );
    return {
      wide: Math.max(...lines.map(wideOf)) * TALL,
      tall,
      top: Math.min(...strokes.flatMap(s => s.run.map(([, v, r]) => v - r))),
      strokes,
      letters,
    };
  };
  /** One of the words for the occasion, not one of the last few unless there is no other. */
  const choose = (about, said) => {
    const all = WORDS[about] ?? WORDS.idle,
      fresh = all.filter(w => !said.includes(w));
    return pick(fresh.length ? fresh : all);
  };
  return { LETTERS, TALL, WORDS, MEMORY, cut, brushed, spot, seats, written, choose };
})();
