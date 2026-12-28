// Every line the life app and its bot say to him. Lilith's voice: his secretary, rude, uncensored, and
// every jab built from his own numbers. A cleaner voice for other people is another object of the same
// type passed in place of LILITH; nothing else in the code holds user-facing text.
import type { Heap, Pile } from './today.ts';
import { isClaudes, minutesLeft, type Episode, type Move, type SceneKind, type Season, type Send, type Sphere, type Task } from './moves.ts';
import type { Part, Place } from './rhythm.ts';
import type { Cols, RowKind } from './reach.ts';
import type { Deed, Made, Stage } from './tell.ts';

const ru = new Intl.PluralRules('ru');
/** Russian plural: one, few, many (1 заметка, 2 заметки, 5 заметок). */
export function plural(n: number, one: string, few: string, many: string): string {
  const form = ru.select(n);
  return form === 'one' ? one : form === 'few' ? few : many;
}

/** Deeds that touch what he already had. */
const CHANGES = ['change', 'drop', 'plan', 'pray', 'stage', 'set'];

/** Same line all day, a different one tomorrow: picked by the day. Swear words inside it still change every time. */
export function pickBy(seed: string, variants: readonly string[]): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return variants[Math.abs(h) % variants.length];
}

// Swear words rotate apart from the lines: the jab stays tied to his numbers, the word is new on every message.
// {бля} goes where she exhales, {ты} where she calls him something; {Бля} and {Ты} open a sentence.
// The same pools as MAT in src/lilit/lines.js, copied because Deno cannot import from src.
export const MAT = {
  бля: [
    'блядь', 'сука', 'ёпта', 'нахуй', 'ёб твою мать', 'ёбаный в рот', 'ёкарный бабай', 'мать твою', 'хуле',
    'ёшкин кот', 'ёперный театр', 'ебать-колотить', 'мля', 'ёпрст', 'пиздец', 'ёбушки-воробушки', 'ебучий случай',
    'сука-бля', 'твою ж мать', 'ебать-копать', 'ёбаный насос', 'ёб твою дивизию', 'мать-перемать', 'ёб твою налево',
    'едрить твою налево', 'ебать мои старые костыли', 'ну нахуй', 'ёбаный стыд', 'японский городовой', 'ёб же ж',
    'чтоб тебя', 'бляха-муха', 'пиздец нахуй', 'ёклмн', 'ебать его в сраку', 'хуй тебе в ухо', 'ёбаный ты ж ёж',
    'бля', 'сука, бля', 'ёбаный шашлык',
  ],
  ты: [
    'засранец', 'долбоёб', 'мудак', 'пиздабол', 'распиздяй', 'хуеплёт', 'мудозвон', 'долбоящер', 'ебанат', 'пиздюк',
    'говнюк', 'мудила', 'ушлёпок', 'раздолбай', 'хер моржовый', 'чмо болотное', 'олень ебучий', 'гений хуев',
    'стартапер ёбаный', 'золотце моё ебучее', 'солнышко ебанутое', 'ленивая жопа', 'жопа с ручкой', 'сучонок',
    'пиздёныш', 'мудачок', 'хитрожопый', 'ебанько', 'шеф ебучий', 'начальник хуев', 'босс мой ебанутый', 'долбоклюй',
    'ебалай', 'щегол ебучий', 'котик мой драный', 'миллионер хуев', 'кожаный мешок', 'хуйлан', 'пельмень ебучий',
    'гондон штопаный', 'ёжик мой хуёвый', 'красавчик недоёбанный',
  ],
};
type Pool = keyof typeof MAT;
const SLOT = /\{(бля|Бля|ты|Ты)\}/g;
/** How many words of a pool stay out of the recent list, so each pick still has a choice. */
const LEFT_OPEN = 2;

// The bot has one owner, so the memory of this isolate is his. A cold isolate starts with none: a word can come
// back across a cold start, never within one warm run.
let recent: Record<Pool, number[]> = { бля: [], ты: [] };

function nextWord(pool: Pool): string {
  const words = MAT[pool];
  const open = words.map((_, i) => i).filter((i) => !recent[pool].includes(i));
  const i = open[Math.floor(Math.random() * open.length)];
  recent = { ...recent, [pool]: [...recent[pool], i].slice(-(words.length - LEFT_OPEN)) };
  return words[i];
}

/** Fills every slot with a word he has not heard lately. */
export function swear(text: string): string {
  return text.replace(SLOT, (_, slot: string) => {
    const pool = slot.toLowerCase() as Pool;
    const word = nextWord(pool);
    return slot === pool ? word : word[0].toUpperCase() + word.slice(1);
  });
}

/** What a raw line looks like once filled, whatever words went into its slots. */
export function heardAs(raw: string): RegExp {
  const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\\\{(?:бля|Бля|ты|Ты)\\\}/g, '.+')}$`);
}

export type Score = { submitted: number; replied: number; won: number };

const dayName = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const sayDay = (day: string) => dayName.format(new Date(`${day}T00:00:00Z`));
export const sayTjs = (n: number) => `${Math.round(n).toLocaleString('ru-RU')} сомони`;

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** A step in his language: as the server worded it, or by heart when it is one of the usual ones. */
export const sayStep = (m: Pick<Move, 'say' | 'what'>): string => m.say ?? LILITH.move.steps[m.what ?? ''] ?? m.what ?? '';

export const LILITH = {
  piles: {
    heaps: { hack: 'Хакатоны', chance: 'Возможности', job: 'Работа', free: 'Халява' } as Record<Heap, string>,
    names: { hack: 'Хакатоны', job: 'Работа', intern: 'Стажировки', school: 'Школы и курсы', trip: 'Поездки', grant: 'Гранты', credit: 'Халява' } as Record<Pile, string>,
    empty: {
      hack: 'Хакатонов, куда тебя реально пустят, сегодня нет. Не реви, завтра подвезут.',
      job: 'Годной работы нет. Фронтенд-хуйню я выкинула сама, не благодари.',
      intern: 'Стажировок нет. Все хотят опыт, никто не хочет его давать, классика, {бля}.',
      school: 'Школ и курсов нет. Учись пока на своих ошибках, их у тебя дохуя.',
      trip: 'Поездок за чужой счёт сегодня нет. Сиди дома, {ты}, копи на билет.',
      grant: 'Грантов нет. Деньги сегодня раздают кому-то другому, пидорасы.',
      credit: 'Халявы сегодня нет. Плати за серверы и токены сам, {бля}.',
    } as Record<Pile, string>,
    done: ['Эту добил. Дальше.', 'Стопка пустая. Не верю, но ладно.', 'Разобрал. Можешь гордиться секунды три.'],
    route: { plan: 'в план', queue: 'в очередь заявок' },
  },

  today: {
    nothing: 'Сегодня свайпать нечего. Редкий день, когда мир от тебя нихуя не хочет. Иди код пиши.',
    count: (n: number) =>
      `${n} ${plural(n, 'штука', 'штуки', 'штук')} на сегодня. Разгреби утром, а не как обычно, в полночь с красными глазами.`,
    burning: (title: string, hours: number) =>
      `«${title}» сгорает через ${hours} ч. Ты, конечно, опять всё сделаешь в последний момент, но хоть глянь, {бля}.`,
    done: 'Всё разобрал. Охуеть. Запишу в календарь как чудо.',
  },

  move: {
    kinds: { hack: 'хакатон', intern: 'стажировка', job: 'работа', grant: 'школа, поездка, грант, халява' } as Record<Send, string>,
    /** What to look for in the stack: «Стажировка, работа, школа, поездка, грант или халява». */
    anyOf: (cats: Send[] = []): string => {
      const said = cats.map((c) => LILITH.move.kinds[c]).join(', ').replace(/, ([^,]+)$/, ' или $1');
      return said.charAt(0).toUpperCase() + said.slice(1);
    },
    // T-minus seeds its steps in English and as results; a move is an order.
    steps: {
      'Application sent': 'Отправь заявку', 'CV tailored': 'Подгони CV', 'Requirements checked': 'Проверь требования', 'Cover letter': 'Напиши письмо',
      Submitted: 'Нажми Submit', 'Working MVP': 'Сядь за проект', 'Documents and motivation letter': 'Сядь за документы',
      'Description, repo and README': 'Опиши проект', 'Demo video': 'Сними демо',
    } as Record<string, string>,
    goal: (s: Season) => `${sayTjs(s.tjs)} к ${sayDay(s.by)}`,
    title: (m: Move): string => ({
      step: sayStep(m), work: sayStep(m), track: 'Отправь, что собрал', pick: 'Выбери, куда податься', body: 'Разомни тушу',
      film: m.promise ? 'Пообещай на камеру' : 'Сними кусок', post: `Выложи серию ${m.what}`, biz: 'Напиши клиенту', money: 'Посчитай бабки', idea: 'Наговори мысль', own: m.what ?? '',
    })[m.kind],
    mine: (of: string): string => `${of}. Это на мне. Набери в терминале hack и пиздуй к клиентам, вечером глянешь, что вышло.`,
    how: (m: Move, s: Season): string => ({
      step: isClaudes(m) ? LILITH.move.mine(m.of ?? '') : `${m.of}. Один шаг, остальное не трогай.`,
      work: isClaudes(m) ? LILITH.move.mine(m.of ?? '') : `${m.of}. Двадцать пять минут, а не всё сразу. Скажи Клоду «продолжай» и сиди рядом.`,
      track: `${m.of}. Шаги закрыты, а кнопку «отправить» так и не нажал, {ты}.`,
      pick: `${m.cats?.length ? `${LILITH.move.anyOf(m.cats)}. ` : ''}Открой стопку, возьми одну, остальное выкинь. Пять минут, не диссертация.`,
      body: m.why === 'back' ? 'Сколько сможешь. Вернулся, и хорошо.' : 'Чем, решай сам. Фото кинь мне в чат, сама закрою.',
      post: 'Склей три куска и кинь туда, где тебя видят живые люди. Монтировать до утра не надо, {ты}.',
      film: m.promise ? `Двадцать секунд: кто ты и что у тебя будет ${LILITH.move.goal(s)}. Это первая серия. Кружок кидай мне в чат.` : `${m.what ? `Двадцать секунд на камеру: «${m.what}», как было и что бесило.` : 'Двадцать секунд на камеру: что сегодня делаешь и на хуя.'} Кружок кидай мне в чат.`,
      biz: 'Одно сообщение живому человеку, которому нужен сайт. Перекрашивать логотип не считается, {ты}.',
      money: 'Что пришло, что ушло и сколько лежит во вложениях. Впиши в «Деньги», пока сам себе не наврал.',
      own: 'Сам вписал, я за язык не тянула. Делай.',
      idea: m.why === 'back' ? 'Двадцать секунд голосом: где пропадал. Ругать не буду. Ну, почти.' : 'Двадцать секунд голосом. Что в башке, то и неси.',
    })[m.kind],
    left: (hours: number) => (hours < 48 ? `Осталось ${Math.max(Math.floor(hours), 1)} ч, {бля}.` : ''),
    scene: { step: 'шаг', work: 'подход', post: 'серия вышла', sent: 'подача', won: 'победа', idea: 'мысль', body: 'тело', film: 'съёмка', biz: 'клиент', money: 'деньги', own: 'своё', pray: 'все пять намазов' } as Record<SceneKind, string>,
    /** A line of the day: what part of his life it is, and what to do about it. */
    row: (t: Task): { name: string; sub: string } => {
      const step = sayStep(t) || 'Шаги закрыты, отправляй';
      if (t.of && t.kind === 'own') return { name: t.of, sub: t.say ?? (t.what ? `к цели «${t.what}»` : '') };
      // What stands in brackets after an official name says nothing he does not know.
      if (t.of && t.kind !== 'pick') return { name: t.of.replace(/\s+\([^()]*\)$/, ''), sub: isClaudes(t) ? `${step}, это на мне` : step };
      const names: Partial<Record<Task['kind'], [string, string]>> = {
        pick: t.of ? ['Подача', t.of] : ['Новая подача', LILITH.move.anyOf(t.cats)], biz: ['Бизнес', 'Одно сообщение живому клиенту'], body: ['Тренировка', t.say ?? ''],
        film: ['Съёмка', 'Двадцать секунд на камеру'], money: ['Деньги', 'Что пришло и что ушло'], post: ['Блог', t.what ? `Выложи серию ${t.what}` : 'Серия вышла'],
      };
      const [name, sub] = names[t.kind] ?? ['', ''];
      return { name, sub };
    },
    /** The same line among the applications: what to do comes first, whose it is second. */
    inside: (t: Task): { name: string; sub: string } => {
      const { name, sub } = LILITH.move.row(t);
      if (t.kind !== 'pick') return { name: sub, sub: name };
      return t.of ? { name: t.of, sub: '' } : { name: 'Найди новую', sub };
    },
    spheres: { pray: 'Намаз', work: 'Проекты', send: 'Подачи', biz: 'Бизнес', body: 'Тренировки', film: 'Съёмки', money: 'Подсчёт денег', own: 'Свои дела' } as Record<Sphere, string>,
    /** One line of a message: what it is, its hour if he set one, and how long it takes. */
    line: (t: Task): string => {
      const { name, sub } = LILITH.move.row(t);
      return `• ${name}${t.time ? ` в ${t.time}` : ''}${sub && (t.kind !== 'own' || t.say) ? `: ${sub}` : ''}${t.min ? `, ${t.min} мин` : ''}`;
    },
    /** The part of the day by its name. */
    place: (place: Place): string => ({
      fajr: 'После фаджра', dhuhr: 'После зухра', desk: 'После учёбы', asr: 'После асра', maghrib: 'После магриба', isha: 'После иши', bed: 'Перед сном',
    })[place],
    part: { fajr: 'после фаджра', dhuhr: 'после зухра', desk: 'после учёбы', asr: 'после асра', sport: 'под вечер', maghrib: 'после магриба', eve: 'вечером', isha: 'после иши', bed: 'перед сном' } as Record<Part, string>,
    took: (min: number): string => [Math.floor(min / 60) && `${Math.floor(min / 60)} ч`, min % 60 && `${min % 60} мин`].filter(Boolean).join(' '),
    /** The day in the morning: a line for every part of it. */
    day: (tasks: Task[]): string => {
      const open = tasks.filter((t) => t.at === null && !t.skipped), places = [...new Set(open.map((t) => t.place))];
      const named = (t: Task) => (t.kind === 'step' || t.kind === 'work' || t.kind === 'track' ? `${LILITH.move.row(t).sub} (${LILITH.move.row(t).name})` : LILITH.move.row(t).name);
      return [`На сегодня, всего ${LILITH.move.took(minutesLeft(open)) || 'ничего'}:`, ...places.map((p) => `• ${LILITH.move.place(p)}: ${open.filter((t) => t.place === p).map(named).join('; ')}`)].join('\n');
    },
    /** What she writes when a part of the day begins. Around the dawn prayer she keeps her mouth clean. */
    begins: (place: Place, tasks: Task[], sunrise: string, dawn: string, set?: string | null): string => {
      const all = LILITH.move.took(minutesLeft(tasks)), rest = [...(set ? [`• Подход: ${set}`] : []), ...tasks.map(LILITH.move.line)];
      if (place === 'fajr') return [`Фаджр до ${sunrise}. Помолился, и обратно не ложись:`, ...rest].join('\n');
      if (!tasks.length) return `${LILITH.move.place(place)}: ${set ?? 'подход.'}`;
      const head = `${LILITH.move.place(place)}${all ? `, на ${all}` : ''}. ${pickBy(`${place}${tasks.length}`, LILITH.move.starts)}`;
      return [head, ...rest, ...(place === 'bed' ? ['', `Фаджр завтра в ${dawn}. Телефон положи так, чтобы до него надо было встать.`] : [])].join('\n');
    },
    starts: ['Поехали, {ты}.', 'Жопу поднял и пошёл.', 'Время пришло, {бля}.', 'Начни с первого, остальное само пойдёт.'],
    poke: (tasks: Task[]): string => [pickBy(tasks[0].key, LILITH.move.pokes), ...tasks.map(LILITH.move.line)].join('\n'),
    pokes: ['Час прошёл, а ты и не шевельнулся, {ты}. Возьми одно и сделай пять минут, дальше втянешься.', 'Я всё ещё тут, {бля}. Одно любое, прямо сейчас.', 'Лежишь? Так и знала. Самое короткое сделай, и отстану.'],
    prayed: 'Прочитал',
    set: 'Подход сделал',
    marked: 'Отметила.',
    moved: 'Засчитала. Скажи голосом, что делал, и я запишу.',
    /** What is left of this part of the day after he closed one thing. */
    rest: (tasks: Task[]): string => ['Ещё тут же:', ...tasks.map(LILITH.move.line)].join('\n'),
    /** What earlier parts of the day left behind. */
    late: (tasks: Task[], more: number): string => `Висит с дня: ${tasks.map((t) => LILITH.move.row(t).name).join(', ')}${more ? ` и ещё ${more}` : ''}.`,
    idleGoal: (title: string, late: boolean): string => (late
      ? `Срок цели «${title}» вышел. Возьми её, передвинь или вычеркни, {ты}, но не делай вид, что её нет.`
      : `Под цель «${title}» у тебя ни одного дела. Скажи, какое поставить, или признай, что пиздел.`),
    lead: ['Первый ход.', 'Начинаем с этого.', 'Утренний ход, {ты}.'],
    toSelf: 'И наговори мне сейчас голосовое себе самому: на хуя тебе всё это. Пропадёшь на два дня, включу.',
    pastSelf: 'Это ты в воскресенье. Слушай сам себя, {ты}, раз меня не слушаешь.',
    did: 'Сделал', put: 'Выложил', sat: 'Отсидел', nah: 'Не сейчас', more: 'Ещё ход',
    closed: (kind: SceneKind, day: { done: number; of: number }) => `Записала: ${LILITH.move.scene[kind]}. ${day.done >= day.of ? 'День закрыт, {бля}, даже придраться не к чему.' : `За день ${day.done} из ${day.of}.`}`,
    back: 'Вернулся, {бля}. Это засчитываю жирнее всего остального.',
    stale: 'Этот ход уже закрыт.',
    none: 'Ходов больше нет. День закрыт, иди живи, {ты}.',
    nothing: 'Всё отмёл, {ты}. Ладно, сегодня без меня. Завтра принесу новое.',
    season: (s: Season): string => {
      if (s.n >= s.total) {
        return s.rest ? `Это финал. Набрал ${sayTjs(s.got)} из ${sayTjs(s.tjs)}. Не дотянул, {бля}. Сними честно почему и поставь в настройках новую цель.`
          : `Это финал. Обещал ${sayTjs(s.tjs)}, набрал ${sayTjs(s.got)}. Охуеть, {бля}, ты сдержал слово. Снимай и хвастайся.`;
      }
      const ahead = s.total - s.n, money = s.week ? `За неделю пришло ${sayTjs(s.week)}` : 'За неделю денег ноль';
      return `${money}, ${s.rest ? `до цели ${sayTjs(s.rest)}` : 'а цель уже взята'}. До финала ${ahead} ${plural(ahead, 'серия', 'серии', 'серий')}.`;
    },
    /** Three clips the week's episode is made of. */
    shots: (e: Episode, s: Season): string[] => {
      const weight = (x: Episode['scenes'][number]) => ['won', 'sent', 'step', 'work', 'biz', 'film', 'body', 'money', 'idea', 'post'].indexOf(x.kind);
      const best = [...e.scenes].sort((a, b) => weight(a) - weight(b))[0];
      return [
        best ? `Главное: ${best.title ?? LILITH.move.scene[best.kind]}.` : 'Главное, что сделаешь за эту неделю.',
        'Что пошло через жопу и что ты с этим сделал.',
        s.n >= s.total ? 'Сдержал ты слово или нет.' : `Сколько осталось до ${sayTjs(s.tjs)} и что будет в серии ${e.n + 1}.`,
      ];
    },
    episode: (e: Episode, s: Season): string => {
      const size = `${e.scenes.length} ${plural(e.scenes.length, 'сцена', 'сцены', 'сцен')}`;
      if (!e.scenes.length) return `Серия ${e.n} пустая. Долгов нет, завтра снимаем ${e.n + 1}-ю с чистого листа.\n${LILITH.move.season(s)}\n\n${LILITH.move.toSelf}`;
      const than = e.before && e.scenes.length !== e.before ? `, ${e.scenes.length > e.before ? 'больше' : 'меньше'}, чем в прошлой: там ${e.before}` : '';
      const days = DAYS.flatMap((name, day) => {
        const own = e.scenes.filter((x) => x.day === day);
        return own.length ? [`${name}: ${own.map((x) => x.title?.slice(0, 80) ?? LILITH.move.scene[x.kind]).join('; ')}`] : [];
      });
      return [
        `Серия ${e.n}. ${size}${than}.`, LILITH.move.season(s), '', ...days, '',
        'Сними сегодня три куска по двадцать секунд:',
        ...LILITH.move.shots(e, s).map((shot, i) => `${i + 1}. ${shot}`), '',
        'Склей и выложи людям, потом жми кнопку.',
        LILITH.move.toSelf,
      ].join('\n');
    },
  },

  score: (s: Score) => {
    if (s.submitted === 0) return 'Подач ноль. Радар не для того, чтобы на него дрочить.';
    if (s.won === 0) {
      return `${s.submitted} ${plural(s.submitted, 'подача', 'подачи', 'подач')}, побед ноль. `
        + (s.replied ? `Ответили ${s.replied}, уже не совсем в пустоту орёшь.` : 'Статистика как у лотереи, только билеты ты клепаешь ночами.');
    }
    return `${s.won} ${plural(s.won, 'победа', 'победы', 'побед')} из ${s.submitted}. Не расслабляйся, это ещё не тенденция.`;
  },

  swipe: {
    took: { plan: (t: string) => `«${t}» в план. Шаги распишу, а ты не забудь, что они существуют.`,
            queue: (t: string) => `«${t}» в очередь заявок. В воскресенье спрошу, отправил или опять «завтра».` },
    skipped: ['Нахуй.', 'Мимо, и правильно.', 'Выкинула. Не вернётся, даже не проси.', 'В пизду, следующая.',
              'Слила. Туда ей и дорога.', 'Хуйня на постном масле, мимо.'],
    undone: (t: string) => `Ладно, «${t}» вернула. Определись уже, {бля}.`,
    later: (t: string, until: string) =>
      `«${t}» отложила до ${new Date(until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })}. Вернётся, никуда ты от неё не денешься.`,
    undo: 'Вернуть',
    take: 'Беру',
    skip: 'Мимо',
    laterButton: 'Потом',
    lost: 'Решение не сохранилось, карточку вернула. То ли интернет говно, то ли база прилегла.',
  },

  // Loading and failure for every tab. Arrays rotate by day through pickBy.
  screens: {
    today: {
      loading: ['Тащу сегодняшнюю порцию. Не дёргайся.', 'Радар шуршит. Секунду, нетерпеливый ты мой.'],
      error: ['Порция не загрузилась. Интернет сдох или база легла, тяни вниз и молись.', 'Радар отвалился нахуй. Обнови, я тут ни при чём.'],
    },
    pipeline: {
      empty: 'Подавать нечего. Ты ничего не взял, а теперь удивляешься, что побед ноль. Иди свайпай, {бля}.',
      loading: ['Достаю твои заявки. Их немного, справлюсь быстро.', 'Секунду, считаю, сколько ты опять отложил на потом.'],
      error: ['Заявки не загрузились. База тупит, обнови.', 'Подача не открылась, какая-то хуйня со связью. Ещё раз.'],
    },
    money: {
      loading: ['Пересчитываю твои миллионы. Шучу, это быстро.', 'Секунду, сверяю бабки.'],
      error: ['Деньги не загрузились. Сами они от этого не пропали, обнови.', 'Таблица с баблом не открылась, {бля}. Ещё раз.'],
    },
    invest: {
      empty: 'Вложений ноль. Всё, что заработал, проёбано или лежит под матрасом. Запиши хоть что-то.',
      loading: ['Смотрю, во что ты там вложился.', 'Секунду, достаю твой «портфель», если это можно так назвать.'],
      error: ['Вложения не загрузились. Деньги на месте, сломался только экран. Обнови.'],
    },
    ideas: {
      loading: ['Достаю твой ночной бред.', 'Секунду, разгребаю голосовые.'],
      error: ['Идеи не загрузились. Не ссы, бот всё записал, это экран тупит.', 'Атлас не открылся, ёбаный интернет. Обнови.'],
    },
    week: {
      loading: ['Собираю неделю. Посмотрим, чем хвастаться будешь.', 'Секунду, считаю, что ты реально сделал, а не обещал.'],
      error: ['Неделя не загрузилась. Обнови, пост подождёт.', 'Лента сломалась нахуй. Ещё раз.'],
    },
  },

  // The whole submission: want, steps, draft, submitted, result.
  pipeline: {
    stages: { want: 'Хочу', steps: 'Шаги', draft: 'Черновик', submitted: 'Подано', result: 'Итог' },
    header: {
      want: (n: number) => `${n} в «хочу». Хотеть не вредно, вредно нихуя не делать.`,
      steps: (n: number) => `${n} в работе. Шаги сами себя не сделают, я проверяла.`,
      draft: (n: number) => `${n} ${plural(n, 'черновик', 'черновика', 'черновиков')}. Допиши и отправь, пока дедлайн не трахнул.`,
      submitted: (n: number) => `${n} ${plural(n, 'заявка ждёт', 'заявки ждут', 'заявок ждут')} ответа. Грызи ногти тихо.`,
      result: (won: number, lost: number) =>
        won ? `${won} ${plural(won, 'победа', 'победы', 'побед')}, ${lost} мимо. Можешь пару минут не считать себя лохом.`
          : `${lost} мимо, побед ноль. Отряхнулся и пошёл дальше, нытьё не засчитывается.`,
    },
    next: {
      want: 'Распиши шаги',
      steps: 'Садись за черновик',
      draft: 'Отправил',
      submitted: 'Чем кончилось?',
    },
    toSteps: (t: string) => `«${t}» в работе. Шаги расписала, первый уже горит.`,
    toDraft: (t: string) => `«${t}»: уже черновик. Ещё немного, и ты в кои-то веки что-то отправишь.`,
    back: (t: string) => `«${t}» откатила назад. Передумал, бывает, хуй с ним.`,
    submitted: [
      (t: string) => `«${t}»: отправлено. Охуеть, ты реально это сделал. Записала.`,
      (t: string) => `Подал «${t}». Теперь ждём и не дрочим на почту каждые пять минут.`,
      (t: string) => `«${t}»: ушло. Одной отмазкой меньше, одним шансом больше.`,
    ],
    won: (t: string, usd: number | null) =>
      usd ? `«${t}»: победа, $${usd.toLocaleString('ru-RU')}. Охуеть! Деньги запишу, когда реально дойдут, знаю я эти призы.`
        : `«${t}»: победа. Без денег, зато в резюме. Тоже, {бля}, неплохо.`,
    lost: [
      (t: string) => `«${t}» мимо. Да и хуй с ними. Следующая.`,
      (t: string) => `«${t}» не взяли. Их проёб, не твой. Ну, может, немного твой.`,
      (t: string) => `«${t}»: отказ. Записала. Поплачь минуту и иди подавай дальше.`,
    ],
    prizeAsk: 'Сколько поднял? В долларах, без округлений в свою пользу.',
    noPrize: 'Без денег',
    buttons: { won: 'Выиграл', lost: 'Не прошёл' },
    tooEarly: 'Сначала отправь, потом побеждай. Порядок такой, {бля}.',
    whyAsk: 'Почему не взяли? Одной фразой, честно. Из этого потом выйдет пост, а не нытьё.',
    moveFailed: 'Не сдвинулось. Связь говно, жми ещё раз.',
    prizeLocked: 'Приз уже пришёл, итог не трогаю. Сумму правь в деньгах, если я где-то наврала.',
    draft: {
      placeholder: 'Пиши как есть. Причешешь перед отправкой.',
      saved: 'Черновик сохранила.',
      copied: 'Скопировала. Вставляй в форму и не забудь нажать «отправить», гений.',
      empty: 'Черновик пустой. Форма сама себя не заполнит.',
      notSaved: 'Черновик не сохранился. Скопируй текст куда-нибудь, пока не проебал.',
      prompts: ['Что строишь, одной фразой?', 'Почему именно ты, а не очередной ноунейм?', 'Чем докажешь: ссылка, демо, цифра?'],
    },
    steps: {
      add: 'Добавить шаг',
      done: (left: number) => (left ? `Осталось ${left}. Не тормози.` : 'Все шаги сделаны. Пиши черновик, хватит прятаться.'),
      overdue: (t: string, days: number) => `Шаг «${t}» просрочен на ${days} ${plural(days, 'день', 'дня', 'дней')}. Классика.`,
    },
  },

  card: {
    prize: 'Приз', format: 'Формат', themes: 'Темы', crowd: 'Участников', company: 'Компания', stack: 'Стек',
    where: 'Где', when: 'Когда', needs: 'Нужно', funding: 'Оплата', who: 'Кто может', type: 'Тип', host: 'Проводит', upTo: 'до',
    online: 'онлайн', onsite: 'офлайн', hybrid: 'гибрид', remote: 'удалёнка',
    fullyFunded: 'всё оплачено', partFunded: 'частично оплачено', free: 'бесплатно', noPrize: 'без приза',
    noDeadline: 'без даты', closed: 'закрыто',
  },

  money: {
    empty: 'Тут пусто. Денег ноль, зато идей полная голова, ага.',
    noRate: 'Курс сомони к доллару не задан, в одну кучу не сложу. Впиши курс, я тебе не Нацбанк.',
    noGoal: 'Цели нет. Без цели деньги просто проёбываются. Поставь цифру.',
    goal: (pct: number) =>
      pct >= 100 ? 'Цель взята. Ставь новую, пока не расслабился и не просрал.'
        : pct >= 50 ? `${pct}% до цели. Финишная прямая, не обосрись.`
        : pct >= 10 ? `${pct}% до цели. Уже не стыдно, но хвастаться рано.`
        : `${pct}% до цели. Это не прогресс, это погрешность.`,
    inPlayNone: 'В игре ни копейки. Подай уже куда-нибудь, деньги сами не прилетят.',
    inPlay: (n: number, usd: number) =>
      `${n} ${plural(n, 'заявка', 'заявки', 'заявок')} в игре${usd ? `, до $${usd.toLocaleString('ru-RU')} на кону` : ''}. Ждём, грызём ногти.`,
    resultsSoon: (t: string, days: number) => `Через ${days} ${plural(days, 'день', 'дня', 'дней')} итоги «${t}». Готовь лицо.`,
    streams: { swarm: 'Swarm', prize: 'Призы', job: 'Работа', investment: 'Вложения', other: 'Прочее' },
    add: 'Записать доход',
    save: 'Записать',
    cancel: 'Отмена',
    badAmount: 'Это не сумма. Цифрами, без поэзии.',
    noTitle: 'За что деньги? Напиши, а то через неделю сам не вспомнишь.',
    notSaved: 'Не сохранилось. Жми ещё раз, деньги-то настоящие.',
    remove: (t: string, sum: string) => `Убрать «${t}», ${sum}? Обратно не верну.`,
    added: [
      (t: string, sum: string) => `${sum} за «${t}» записала. Видишь, можешь, когда хочешь.`,
      (t: string, sum: string) => `+${sum}. «${t}» кормит, не проеби всё за неделю.`,
      (t: string, sum: string) => `Записала: «${t}», ${sum}. Маленькими шажками к нормальной жизни, {бля}.`,
    ],
    waiting: (t: string, days: number) =>
      days < 14 ? `Приз за «${t}» ещё не дошёл, ${days} ${plural(days, 'день', 'дня', 'дней')}. Нормально, они все тянут.`
        : `Приз за «${t}» не дошёл уже ${days} ${plural(days, 'день', 'дня', 'дней')}. Пиши организаторам, хуле ты ждёшь.`,
    late: (t: string, days: number) =>
      `Выплату за «${t}» обещали ${days} ${plural(days, 'день', 'дня', 'дней')} назад и проебали. Пиши им сегодня, вежливо, но с ножом.`,
    promised: (t: string, due: string) =>
      `Приз за «${t}» обещали к ${new Date(due).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })}. Ждём, но я запомнила.`,
    arrived: (t: string, sum: string) => `${sum} за «${t}» дошли. Теперь это настоящие деньги, а не обещания.`,
    partArrived: (t: string, sum: string, left: string) => `${sum} за «${t}» пришли, ещё ${left} должны. Остаток я им не прощу.`,
    paidAsk: 'Сколько пришло? Если не всё, впиши часть, остаток подожду.',
    dueAsk: 'Когда обещали заплатить? Впиши дату, буду пинать.',
    markArrived: 'Деньги пришли',
  },

  invest: {
    kinds: { crypto: 'Крипта', gold: 'Золото', stock: 'Акции', deposit: 'Депозит', business: 'Бизнес', stuck: 'Зависло' },
    add: 'Записать вложение',
    added: (t: string, sum: string) => `${sum} в «${t}» записала. Теперь не трогай их каждый день, нервный.`,
    qtyAsk: 'Сколько штук: монет, грамм, акций. Без этого цену не на что умножать.',
    valueAsk: 'Почём сейчас за штуку? Глянь и впиши, курс я сама не знаю.',
    businessAsk: 'Сколько твой бизнес стоит сейчас, если продать? Честно, а не как в питче.',
    rateAsk: 'Под сколько процентов годовых и до какого числа. Банк скажет, я нет.',
    valued: (t: string) => `«${t}»: цену обновила.`,
    stuck: (t: string, days: number) => days < 1
      ? `«${t}» зависло. Как выведешь, жми «Вывел», запишу в доход.`
      : `«${t}» висит ${days} ${plural(days, 'день', 'дня', 'дней')}. Деньги вроде твои, а потратить хуй. Выводи.`,
    cashOut: 'Вывел',
    cashOutAsk: 'Сколько реально дошло? Payoneer и банк своё откусят, впиши после комиссий.',
    cashedOut: (t: string, sum: string) => `${sum} из «${t}» наконец у тебя. Записала в доход.`,
    up: (pct: number) => `В плюсе на ${pct}%. Только не возомни себя Баффетом.`,
    down: (pct: number) => `В минусе на ${pct}%. Не продавай на панике, {ты}, это так не работает.`,
    flat: 'Ноль в ноль. Деньги просто полежали, тоже результат.',
    stale: (t: string, days: number) =>
      `«${t}»: цену не проверял ${days} ${plural(days, 'день', 'дня', 'дней')}. Там уже что угодно может быть.`,
    noValue: 'Сколько стоит сейчас, не вписано. Без этого прибыль не посчитать.',
    badDate: 'Дата из будущего. Машину времени ещё не изобрели, впиши нормальную.',
    removed: (t: string) => `«${t}» убрала из вложений.`,
    remove: (t: string, sum: string) => `Убрать «${t}», ${sum}? Обратно не верну.`,
  },

  report: {
    head: (day: string) => `Отчёт за ${sayDay(day)}.`,
    won: 'Выиграно, {бля}:',
    sent: (n: number) => `Подано, ${n} ${plural(n, 'штука', 'штуки', 'штук')}:`,
    steps: 'Сделано по заявкам:',
    projects: 'Что двинулось в проектах:',
    own: 'Сам',
    cash: 'Пришло',
    habits: { body: 'тренировка', film: 'съёмка', biz: 'клиенты', money: 'посчитал деньги' },
    prayed: (n: number) => (n === 5 ? 'Намаз: все пять.' : `Намаз: ${n} из 5.`),
    next: (title: string, day: string, left: number) => `Ближе всех горит «${title}», ${sayDay(day)}, ${left > 0 ? `${left} ${plural(left, 'день', 'дня', 'дней')}` : 'сегодня'}.`,
    more: (n: number) => `и ещё ${n}`,
    idle: 'Никуда не подал, ничего не закрыл. День просран, {ты}, бывает. Завтра отыграешься.',
  },

  portrait: {
    head: (who: string) => `${who} неделю смотрел, как ты живёшь.`,
    set: 'Поставить',
    taken: 'Стоит:',
    done: 'Поставила. Теперь не отвертишься, {ты}.',
    stale: 'Уже стоит, {ты}.',
  },

  ideas: {
    inboxEmpty: 'Инбокс пустой. Наговори в бота, что опять придумал в три часа ночи.',
    atlasEmpty: 'В атласе пусто. Идей нет или ты их просто не записываешь?',
    studied: (say: string, who: string, title: string | null, dead: number, about?: string) =>
      `${about ? `Кузня, «${about}». ` : ''}${title ? `Выковали: «${title}».` : `${who} посмотрел твои идеи.`} ${say}${dead ? ` По дороге сдохло ${dead} ${plural(dead, 'идея', 'идеи', 'идей')}, туда им и дорога.` : ''}`,
    night: (n: number) =>
      `${n} ${plural(n, 'голосовое', 'голосовых', 'голосовых')} после полуночи за неделю. Сон у тебя, видимо, опция.`,
    repeat: (t: string, n: number) => `${n}-й раз про «${t}». Либо делай, либо отпусти, заебал.`,
    found: (n: number) => `Разведчик нарыл ${n} ${plural(n, 'идею', 'идеи', 'идей')}. Глянь, пока не протухли.`,
    status: { new: 'новое', spark: 'искра', research: 'проверка', building: 'строю', launched: 'запущено', shelved: 'на полке' },
    voicePending: (sec: number) => `Голосовое ${sec} с, ещё не расшифровано`,
    voiceEmpty: (sec: number) => `Голосовое ${sec} с, слов не разобрала`,
    photoPending: 'Фото без подписи, ещё не разобрано',
    assembled: (t: string, n: number) =>
      `Идея «${t}» собрана из ${n} ${plural(n, 'заметки', 'заметок', 'заметок')}. Ты бубнил про это ${n} ${plural(n, 'раз', 'раза', 'раз')}, значит, не отпускает.`,
    attached: (t: string) => `Заметка ушла в «${t}».`,
    detached: 'Вернула заметку в инбокс. Определишься потом.',
    deleted: ['Удалила. Не каждая мысль в три ночи гениальна.', 'Нахуй эту заметку. Правильно.'],
    voiceSaved: (sec: number) =>
      sec > 120 ? `Голосовое на ${Math.round(sec / 60)} мин записала. Подкаст, {бля}, запустил?`
        : 'Голосовое записала. Сейчас расшифрую и скажу, в какую идею легло.',
    statusChanged: {
      spark: 'Искра. Посмотрим, не потухнет ли через неделю.',
      research: 'На проверке. Сходи к людям и спроси, а не гугли до утра.',
      building: 'Строишь. Ну наконец-то, {бля}.',
      launched: 'Запущено! Ебать, ты реально что-то довёл до конца.',
      shelved: 'На полку. Не всё должно жить, отпусти.',
    },
  },

  week: {
    empty: 'За неделю нихуя. Ни подачи, ни денег, ни идей. Отпуск, что ли?',
    copy: 'Скопировать для поста',
    copied: ['Скопировала. Иди хвастайся.', 'Скопировала. Вставляй в канал, пусть завидуют.',
             'В буфере. Только не добавляй «рад сообщить», убью.'],
    copyFailed: 'Не скопировалось. Выдели руками, не развалишься.',
    lossPost: (t: string) => `«${t}» не взяли. Про это тоже можно написать, людям нравится, когда ты не робот.`,
  },

  gate: {
    loading: 'Секунду, вхожу через Telegram.',
    outside: 'Это открывается из бота в Telegram. В браузере я тебе нихуя не покажу.',
    failed: 'Войти не вышло. Закрой и открой заново, Telegram иногда тупит.',
  },

  /** What she made of a note he spoke, typed or photographed. */
  tell: {
    day: (iso: string, today: string): string => {
      const off = Math.round((Date.parse(iso) - Date.parse(today)) / 864e5);
      return ['сегодня', 'завтра', 'послезавтра'][off] ?? sayDay(iso);
    },
    days: (days: number[]): string => (days.length === 7 ? 'каждый день' : days.join() === '0,1,2,3,4' ? 'по будням' : days.join() === '5,6' ? 'по выходным'
      : days.map((d) => ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][d]).join(', ')),
    sum: (n: number, currency: string): string => `${n.toLocaleString('ru-RU')} ${{ TJS: 'сомони', USD: '$', RUB: '₽', EUR: '€' }[currency] ?? currency}`,
    /** Where one of them went, after its name. */
    where: ({ kind, facts: f }: Deed, today: string): string => {
      const T = LILITH.tell;
      if (kind === 'drill') {
        const spot = f.spot === 'body' ? 'тренировка' : f.spot === 'all' ? 'после каждого намаза' : LILITH.move.part[f.spot as Part];
        return `${spot}${f.day ? ` ${T.day(f.day, today)}` : ', так и дальше'}${f.done ? ', сделано' : ''}`;
      }
      if (kind === 'task' && f.late) return `было на ${f.time}, напомню прямо сейчас`;
      if (kind === 'task') return `${f.days ? T.days(f.days) : T.day(f.day ?? today, today)}${f.time ? ` в ${f.time}, напомню` : ''}${f.part ? ` ${LILITH.move.part[f.part]}` : ''}${f.min ? `, ${f.min} мин` : ''}${f.toward ? `, к цели «${f.toward}»` : ''}`;
      if (kind === 'goal') return f.amount ? `цель по деньгам: ${T.sum(f.amount, f.currency ?? 'TJS')}${f.day ? ` к ${sayDay(f.day)}` : ''}` : `в цели${f.day ? ` к ${sayDay(f.day)}` : ', без срока'}`;
      if (kind === 'pray') return `${f.on ? 'отметила' : 'сняла отметку'}${f.day && f.day !== today ? `, ${sayDay(f.day)}` : ''}`;
      if (kind === 'stage') return `${T.stage[f.to as Stage]}${f.usd ? `, жду ${T.sum(f.usd, 'USD')}` : ''}`;
      if (kind === 'set') return `теперь ${T.setting[String(f.to)] ?? T.sum(Number(f.to), 'TJS')}`;
      if (f.row && kind === 'drop') return T.cut[f.what as RowKind];
      if (f.row) return T.fixed(f.cols ?? {});
      if (kind === 'drop') return f.goal ? 'вычеркнута из целей' : 'вычеркнуто из дел';
      if (kind === 'change' && f.goal) return f.set?.day ? `теперь к ${sayDay(f.set.day)}` : 'теперь зовётся так';
      if (kind === 'change') {
        const on = f.set?.days ? T.days(f.set.days) : f.set?.day ? T.day(f.set.day, today) : '', at = f.set?.time ? `в ${f.set.time}` : f.set?.time === null ? 'без напоминания' : '', where = f.set?.part ? LILITH.move.part[f.set.part] : '', long = f.set?.min ? `${f.set.min} мин` : '';
        return on || at || where || long ? `теперь ${[on, at, where, long].filter(Boolean).join(' ')}` : 'теперь зовётся так';
      }
      if (kind === 'plan') return `${f.n} в неделю, было ${f.was}`;
      if (kind === 'done' && f.goal) return 'цель взята';
      if (kind === 'done') return f.of ? `вычеркнула в «${f.of}»` : 'вычеркнула';
      if (kind === 'step') return `шаг в «${f.of}»${f.day ? ` до ${sayDay(f.day)}` : ''}`;
      if (kind === 'income') return `${T.sum(f.amount ?? 0, f.currency ?? 'TJS')} в доход`;
      if (kind === 'invest') return `${T.sum(f.amount ?? 0, f.currency ?? 'USD')} в портфель, ${f.source === 'income' ? 'из доходов' : 'свои'}`;
      return kind === 'idea' ? 'новая идея в атласе' : 'черновик в Контенте';
    },
    stage: { submitted: 'отправлено, ждём ответа', won: 'победа, записала', lost: 'отказ, записала', skip: 'выкинула', steps: 'снова в работе' } as Record<Stage, string>,
    setting: { auto: 'как на телефоне', light: 'светлая', dark: 'тёмная', loud: 'громкий', quiet: 'тихий', mute: 'молчит' } as Record<string, string>,
    cut: { income: 'вычеркнула из денег', invest: 'вычеркнула из вложений', post: 'черновик выкинула', step: 'шаг выкинула', idea: 'на полке', drill: 'вычеркнула из спорта', scene: 'сняла галочку' } as Record<RowKind, string>,
    /** What one of the other rows became, column by column. */
    fixed: (c: Cols): string => {
      const T = LILITH.tell, sum = typeof c.amount === 'number' ? T.sum(c.amount, '').trim() : '';
      if (c.arrived) return 'пришли, записала';
      if (c.done_at === null) return 'снова не сделано';
      if (c.status) return c.status === 'posted' ? 'опубликовано' : LILITH.ideas.status[c.status as keyof typeof LILITH.ideas.status];
      const became = [
        [sum, c.currency].filter(Boolean).join(' '), c.qty ? `${c.qty} шт` : '', c.price ? `по ${c.price}` : '',
        ...[c.received_on, c.on_day, c.due_at].map((d) => (typeof d === 'string' ? sayDay(d.slice(0, 10)) : '')),
      ].filter(Boolean).join(', ');
      return became ? `теперь ${became}` : 'поправила';
    },
    missed: (titles: string[]): string => `Не вышло: ${titles.join(', ')}. Либо это уже так, либо так нельзя, {ты}.`,
    heads: ['Разложила, {ты}.', 'Всё по местам, {бля}.', 'Разгребла твой словесный понос.', 'Готово, барин хуев.', 'Записала, а ты попробуй теперь сделай, {ты}.'],
    done: (deeds: Made[], idea: string | null, today: string): string => [
      pickBy(deeds[0].id, LILITH.tell.heads), '',
      ...deeds.map((d) => (d.undone ? `× ${d.title}: ${LILITH.tell.back(d.kind)}` : `• ${d.title}: ${LILITH.tell.where(d, today)}`)),
      ...(idea ? ['', `Сама запись в «${idea}».`] : []),
    ].join('\n'),
    /** What taking it back is called: a new thing goes away, an old one becomes what it was. */
    undo: (kind: string, title: string): string => `${CHANGES.includes(kind) ? 'Вернуть' : 'Убрать'}: ${title}`,
    back: (kind: string): string => (CHANGES.includes(kind) ? 'вернула как было' : 'убрала'),
    undone: 'Убрала, как не было.',
    stuck: 'Уже не уберу: либо убрано, либо к этому успело прирасти что-то ещё.',
    waiting: 'Записала, но мозги на сервере сейчас лежат, {бля}. Разложу, как встанут, а если нет, то сама, с мака.',
    gaveUp: (n: number, why: 'broke' | 'down' | 'odd'): string => [
      `${n} ${plural(n, 'запись висит', 'записи висят', 'записей висят')} неразобранной уже час, {бля}.`,
      {
        broke: 'Gemini меня не пускает: кончились деньги или лимит. Глянь баланс в AI Studio.',
        down: 'Gemini лежит и не отвечает.',
        odd: 'Gemini на месте, но это прочитать не может.',
      }[why],
      'Разберу с мака, как только он проснётся, а нет, так вечером попробую ещё. Если просил напомнить, поставь пока будильник, {ты}.',
    ].join('\n'),
    claudes: 'делает Claude',
    notHis: 'Там просят поменять твои цели или дела, но слова-то чужие. Хочешь так же, скажи мне сам, {ты}.',
    ring: ['Время, {ты}.', 'Ты просил напомнить, {бля}. Напоминаю.', 'Подъём. Сам назначил.', 'Пора. И не делай вид, что не видел.'],
    hour: 'Через час',
    again: (title: string): string => `Через час вернусь с «${title}». Не думай, что забуду.`,
  },

  mac: {
    away: 'Мак спит или без сети, {бля}. Открой крышку и напиши ещё раз.',
    yes: 'Да',
    no: 'Нет',
    does: 'Делаю.',
    leaves: 'Не трогаю.',
  },
  bot: {
    byWord: (idea: string, word: string, text: string) => `В «${idea}», по слову «${word}»: ${text}`,
    bySense: (idea: string, text: string) => `Это про «${idea}», туда и легло: ${text}`,
    byThread: (idea: string, text: string) => `Туда же, в «${idea}»: ${text}`,
    unfiled: (text: string) => `Хуй пойми, к какой это идее: ${text}. Лежит без папки. Ответь на свою запись названием идеи, переложу.`,
    notUnderstoodFiled: (idea: string) => `Разобрать не вышло, но ты только что бубнил про «${idea}», туда и кинула. Файл цел.`,
    moved: (idea: string) => `Переложила в «${idea}». Мог бы и сразу нормально сказать.`,
    reacted: (idea: string) => `Закинула в «${idea}».`,
    noActive: 'Ни одной записи по идеям ещё нет, кидать некуда. Сначала наговори хоть что-то по делу.',
    tooBig: 'Файл жирный для расшифровки, сохранила как есть. Лежит в «Идеях».',
    notUnderstood: 'Послушала и ничего не разобрала, {бля}. Файл цел, лежит в «Идеях». Скажи ещё раз, только ртом, а не жопой.',
    morning: (counts: { heap: Heap; n: number }[], burning: string | null) => {
      const parts = counts.filter((c) => c.n > 0).map((c) => `${LILITH.piles.heaps[c.heap].toLowerCase()} ${c.n}`);
      if (!parts.length) return 'Сегодня свайпать нечего. Отдыхай, пока можно.';
      return `Утро. Сегодня: ${parts.join(', ')}.` + (burning ? ` И «${burning}» горит, не проспи, как в прошлый раз.` : '');
    },
    open: 'Разгрести',
    look: 'Открыть',
    lilit: 'Открывай. Стопка, идеи и деньги там, разгребай, пока не обросло.',
    hello: 'Это «Ебатория», тут вся твоя жизнь, а я в ней секретарша. Голосовые, фото и текст кидай прямо сюда: планы, цели, дела, деньги, идеи, хоть всё одной кашей. Скажешь «поправь», «перенеси» или «убери», тоже сделаю. Остальное внутри, жми, {ты}.',
    outdated: 'Этот список я выкинула, {бля}. Всё живое теперь внутри, там оно хоть шевелится.',
    burns: 'Горит, {бля}. Хватит яйца чесать.',
    results: (title: string, at: string) => `${title}: итоги ${at}. Делать там уже нечего, {бля}, просто жди.`,
    noStats: 'Счёт пустой: ты ещё ничего не сдал и даже ничего не бросил. Стерильно, {бля}.',
    noAnswers: 'Откликов ноль. Чтобы тебя позвали, надо сначала куда-то написать, {ты}.',
    awaiting: (t: string, sent: string, last: string | null) =>
      `«${t}» молчит больше недели${sent ? `, отправлено ${sent}` : ''}.${last ? ` Последнее от них: ${last.toLowerCase()}.` : ''} Пни их коротким письмом. Что ответили?`,
    answered: 'Записала. Счёт по откликам: /funnel.',
    badAnswer: 'Такого ответа я не знаю.',
    ticked: (step: string) => `Готово: ${step}. Вычеркнула.`,
    tickedBefore: 'Это уже вычеркнуто, не примазывайся.',
    failed: 'Не вышло, {бля}. Жми ещё раз.',
    sourceDead: (source: string, runs: number) => `Источник ${source} ${runs} ${plural(runs, 'раз', 'раза', 'раз')} подряд ничего не принёс. Сдох, похоже, {бля}. Скажи Claude, пусть чинит.`,
    scoutSlept: (hour: number) => `Разведчик сегодня проспал: к ${hour}:00 от него ни слова, {бля}. Скажи Claude, пусть глянет его лог.`,
    hunted: (n: number) => `Прочесала больших дядь. ${n} ${plural(n, 'новая штука', 'новые штуки', 'новых штук')} в стопке, {бля}:`,
    scoutWeek: 'Разведчик за неделю нарыл вот это. Свежак, не нюхай, а читай.',
    loginCode: 'Код входа. Ткни в него, сам скопируется, живёт час. Если входишь не ты, шли всех нахуй и ничего не жми.',
    weekIdeas: (fresh: number, attached: number) => {
      const born = fresh ? `из твоих голосовых вылупилось ${fresh} ${plural(fresh, 'новая идея', 'новые идеи', 'новых идей')}` : '';
      const stuck = attached ? `${attached} ${plural(attached, 'заметка прилипла', 'заметки прилипли', 'заметок прилипло')} к старым идеям` : '';
      return `За неделю ${[born, stuck].filter(Boolean).join(', а ещё ')}. Глянь атлас, пока не забыл, о чём бубнил.`;
    },
  },
};

export type Voice = typeof LILITH;

/** A line read through it comes out with its slots filled at that moment, so no brace ever reaches Telegram. */
function swore<T extends object>(node: T): T {
  return new Proxy(node, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key);
      if (!Object.prototype.hasOwnProperty.call(target, key)) return value;
      if (typeof value === 'string') return swear(value);
      if (typeof value === 'function') {
        return (...args: unknown[]) => {
          const out: unknown = (value as (...a: unknown[]) => unknown)(...args);
          return typeof out === 'string' ? swear(out) : out;
        };
      }
      return value !== null && typeof value === 'object' ? swore(value) : value;
    },
  });
}

export const LINES: Voice = swore(LILITH);
