import { stepWhen } from './inboxDb';
import { jsonIn, parseTold, tellPrompt, type Around, type Made } from './tell';
import { WEEK_PLAN } from './moves';
import { LINES } from './voice';

const NOW = Date.parse('2026-12-24T21:00:00+05:00');
const IDEA = 'aaaaaaaa-0000-4000-8000-000000000001', ITEM = 'bbbbbbbb-0000-4000-8000-000000000001';
const TRACK = 'cccccccc-0000-4000-8000-000000000001', STEP = 'dddddddd-0000-4000-8000-000000000001', GOAL = 'eeeeeeee-0000-4000-8000-000000000001', WEEKLY = 'ffffffff-0000-4000-8000-000000000001';
const SENT = 'cccccccd-0000-4000-8000-000000000001', INCOME = '11111111-0000-4000-8000-000000000001', PRIZE = '22222222-0000-4000-8000-000000000001', COIN = '33333333-0000-4000-8000-000000000001';
const DRAFT = '44444444-0000-4000-8000-000000000001', SCENE = '55555555-0000-4000-8000-000000000001', TICKED = '66666666-0000-4000-8000-000000000001';
const around: Around = {
  ideas: [{ id: IDEA, title: 'Лилит' }],
  today: [{ key: 'body', title: 'Тренировка' }, { key: `item:${ITEM}`, title: 'Врач' }],
  tracks: [{ id: TRACK, title: 'RC Trust', steps: [{ id: STEP, title: 'Найти рефери' }] }, { id: SENT, title: 'Codegeist', sent: true, steps: [] }],
  rows: [
    { id: INCOME, what: 'income', title: 'Сайт', note: '500 TJS, 2026-12-20', sum: 500, paid: 0, done: true },
    { id: PRIZE, what: 'income', title: 'Приз', note: '200 USD, ещё не пришли', sum: 200, paid: 50, done: false },
    { id: COIN, what: 'invest', title: 'Биткоин', counted: true },
    { id: DRAFT, what: 'post', title: 'Второе место' },
    { id: SCENE, what: 'scene', title: 'Книга' },
    { id: TICKED, what: 'step', title: 'Подписать форму', done: true },
  ],
  goals: [{ id: GOAL, title: 'IELTS 7.5', by: '2027-05-31' }], plan: null,
  items: [
    { id: ITEM, title: 'Врач', days: null, on: '2026-12-24', time: '15:00', when: '2026-12-24 в 15:00' },
    { id: WEEKLY, title: 'Английский', days: [0, 2], on: null, time: '07:00', when: 'пн, ср в 07:00' },
  ],
  known: ['Намазов отмечено сегодня: 2 из 5.'],
};
const told = (deeds: unknown[], project: string | null = null) => parseTold({ text: 'слова', project, deeds }, around, NOW);
const facts = (deed: unknown) => told([deed])?.deeds[0]?.facts;

describe('training in his own words', () => {
  const drill = (over: object, said = NOW) => parseTold({ text: 'слова', deeds: [{ do: 'drill', spot: null, words: 'Отжимания 20', done: true, day: null, ...over }] }, around, said)?.deeds[0]?.facts;
  const at = (clock: string) => Date.parse(`2026-12-24T${clock}:00+05:00`);
  it('goes to the last prayer when he names none', () => {
    expect(drill({}, at('16:00'))).toEqual({ spot: 'asr', done: true, day: '2026-12-24' });
    expect(drill({}, at('02:00'))).toEqual({ spot: 'isha', done: true, day: '2026-12-23' });
  });
  it('belongs to yesterday when that prayer has not come yet today', () => {
    expect(drill({ spot: 'isha' }, at('09:00'))).toEqual({ spot: 'isha', done: true, day: '2026-12-23' });
  });
  it('takes sport without an hour, and leaves the one with an hour among the things to be rung for', () => {
    expect(told([{ do: 'task', title: 'Футбол', day: '2026-12-25', part: 'eve' }])?.deeds).toEqual([{ kind: 'drill', title: 'Футбол', facts: { spot: 'body', done: false, day: '2026-12-25' } }]);
    expect(told([{ do: 'task', title: 'Футбол', day: '2026-12-25', time: '18:00' }])?.deeds[0].kind).toBe('task');
  });
  it('can be meant for a day, or for every day', () => {
    expect(drill({ done: false, day: '2026-12-25', spot: 'all' })).toEqual({ spot: 'all', done: false, day: '2026-12-25' });
    expect(drill({ done: false })).toEqual({ spot: 'body', done: false, day: '2026-12-24' });
    expect(drill({ done: false, day: 'всегда', spot: 'asr' })).toEqual({ spot: 'asr', done: false, day: null });
  });
});

describe('tellPrompt', () => {
  it('gives the model the moment he spoke and short names for what he has', () => {
    const prompt = tellPrompt('voice', new Date(NOW), around);
    expect(prompt).toContain('четверг, 24 декабря 2026');
    expect(prompt).toContain('21:00');
    for (const line of ['p:aaaaaaaa Лилит', 'd:body Тренировка', 'd:bbbbbbbb Врач', 't:cccccccc RC Trust', 's:dddddddd Найти рефери', 'g:eeeeeeee IELTS 7.5 (к 2027-05-31)', 'i:ffffffff Английский (пн, ср в 07:00)', 'Намазов отмечено сегодня: 2 из 5.']) expect(prompt).toContain(line);
  });
});

describe('parseTold', () => {
  it('keeps her answer to a question, even when there is nothing to do', () => {
    expect(parseTold({ text: null, deeds: [], answer: ' Два. Лентяй. ' }, around, NOW)).toEqual({ text: null, ideaId: null, deeds: [], answer: 'Два. Лентяй.', mac: null });
    expect(parseTold({ text: 'слова', deeds: [], answer: '' }, around, NOW)?.answer).toBeNull();
  });

  it('sorts one breath into many things, in his order', () => {
    const said = told([
      { do: 'task', title: 'Тренировка', day: '2026-12-25', time: '18:00', days: null },
      { do: 'income', title: 'Сайт', amount: '500', currency: 'TJS', from: 'swarm' },
      { do: 'done', ref: 's:dddddddd' },
      { do: 'idea', title: 'Касса для пекарни', pitch: 'Считает хлеб' },
    ], 'p:aaaaaaaa');
    expect(said?.ideaId).toBe(IDEA);
    expect(said?.deeds).toEqual([
      { kind: 'task', title: 'Тренировка', facts: { day: '2026-12-25', time: '18:00' } },
      { kind: 'income', title: 'Сайт', facts: { amount: 500, currency: 'TJS', from: 'swarm', day: null } },
      { kind: 'done', title: 'Найти рефери', facts: { step: STEP, of: 'RC Trust' } },
      { kind: 'idea', title: 'Касса для пекарни', facts: { pitch: 'Считает хлеб' } },
    ]);
  });

  it('closes a habit and his own thing by their references', () => {
    expect(facts({ do: 'done', ref: 'd:body' })).toEqual({ habit: 'body' });
    expect(facts({ do: 'done', ref: 'd:bbbbbbbb' })).toEqual({ item: ITEM });
  });

  it('moves an hour that is already over to tomorrow and never sets a day in the past', () => {
    expect(facts({ do: 'task', title: 'Хлеб', day: '2026-12-24', time: '10:00' })).toEqual({ day: '2026-12-25', time: '10:00' });
    expect(facts({ do: 'task', title: 'Арабский', day: null, days: [0, 1], part: 'eve', min: 20 })).toEqual({ days: [0, 1], part: 'eve', min: 20 });
    expect(facts({ do: 'task', title: 'Хлеб', day: '2020-01-01' })).toEqual({ day: '2026-12-24' });
    expect(facts({ do: 'task', title: 'Хлеб', day: 'завтра', time: '25:99' })).toEqual({ day: '2026-12-24' });
  });

  it('knows an hour that passed while the note was on its way from one he meant for tomorrow', () => {
    const call = (time: string, day?: string) => parseTold({ text: 'слова', deeds: [{ do: 'task', title: 'Звонок', time, day }] }, around, NOW, Date.parse('2026-12-24T19:30:00+05:00'))?.deeds[0].facts;
    expect(call('20:30')).toEqual({ day: '2026-12-24', time: '20:30', late: true });
    expect(call('20:30', '2026-12-24')).toEqual({ day: '2026-12-24', time: '20:30', late: true });
    expect(call('19:00')).toEqual({ day: '2026-12-25', time: '19:00' });
    expect(call('22:00')).toEqual({ day: '2026-12-24', time: '22:00' });
    expect(call('20:30', '2026-12-26')).toEqual({ day: '2026-12-26', time: '20:30' });
  });

  it('takes the days of the week over a date', () => {
    expect(facts({ do: 'task', title: 'Английский', day: '2026-12-25', days: [2, 0, 2], time: '07:00' })).toEqual({ days: [0, 2], time: '07:00' });
  });

  it('puts a new step on an application he has, and on no other', () => {
    expect(facts({ do: 'step', ref: 't:cccccccc', title: 'Взять транскрипт', day: '2026-12-28' })).toEqual({ track: TRACK, of: 'RC Trust', day: '2026-12-28' });
    expect(told([{ do: 'step', ref: 't:99999999', title: 'Чужой шаг' }])?.deeds).toEqual([]);
  });

  it('puts goals first and ties to them what leads there, old and new', () => {
    const said = told([
      { do: 'task', title: 'Английский', days: [0, 1, 2, 3, 4], time: '07:00', goal: 'g:eeeeeeee' },
      { do: 'task', title: 'Написать профессору', day: '2026-12-28', goal: 'стажировка в Токио' },
      { do: 'goal', title: 'Стажировка в Токио', day: '2027-06-01' },
      { do: 'task', title: 'Хлеб', goal: 'g:99999999' },
    ]);
    expect(said?.deeds).toEqual([
      { kind: 'goal', title: 'Стажировка в Токио', facts: { day: '2027-06-01' } },
      { kind: 'task', title: 'Английский', facts: { days: [0, 1, 2, 3, 4], time: '07:00', goal: GOAL, toward: 'IELTS 7.5' } },
      { kind: 'task', title: 'Написать профессору', facts: { day: '2026-12-28', toward: 'Стажировка в Токио' } },
      { kind: 'task', title: 'Хлеб', facts: { day: '2026-12-24' } },
    ]);
  });

  it('keeps one money goal apart from wishes, and does not set the same goal twice', () => {
    expect(facts({ do: 'goal', title: 'Заработать 50000', amount: 50000, currency: null, day: '2027-03-01' })).toEqual({ day: '2027-03-01', amount: 50000, currency: 'TJS' });
    expect(facts({ do: 'goal', title: 'Накопить 100000 рублей', amount: 100000, currency: 'RUB', day: '2020-01-01' })).toEqual({ day: null });
    expect(told([{ do: 'goal', title: 'ielts 7.5 ' }])?.deeds).toEqual([]);
    expect(told([{ do: 'done', ref: 'g:eeeeeeee' }])?.deeds).toEqual([{ kind: 'done', title: 'IELTS 7.5', facts: { goal: GOAL } }]);
  });

  it('moves what he has, and touches only what he named', () => {
    const set = (over: object) => told([{ do: 'change', title: null, day: null, time: null, days: null, ...over }])?.deeds[0];
    expect(set({ ref: 'i:bbbbbbbb', day: '2026-12-28', time: '16:00' })).toEqual({ kind: 'change', title: 'Врач', facts: { item: ITEM, set: { day: '2026-12-28', time: '16:00' } } });
    expect(set({ ref: 'd:bbbbbbbb', day: '2026-12-26' })?.facts.set).toEqual({ day: '2026-12-26' });
    expect(set({ ref: 'i:ffffffff', time: '08:00', day: '2026-12-25' })?.facts.set).toEqual({ time: '08:00' });
    expect(set({ ref: 'i:ffffffff', days: [4, 0, 4] })?.facts.set).toEqual({ days: [0, 4] });
    expect(set({ ref: 'i:ffffffff', time: 'нет' })?.facts.set).toEqual({ time: null });
    expect(set({ ref: 'i:ffffffff', title: 'Английский с репетитором' })).toMatchObject({ title: 'Английский с репетитором', facts: { set: { title: 'Английский с репетитором' } } });
    expect(set({ ref: 'i:bbbbbbbb', part: 'maghrib', min: 40 })?.facts.set).toEqual({ part: 'maghrib', min: 40 });
    expect(set({ ref: 'i:bbbbbbbb', part: 'полдень', min: 0, title: 'Зубной' })?.facts.set).toEqual({ title: 'Зубной' });
    expect(set({ ref: 'g:eeeeeeee', day: '2027-08-31' })).toEqual({ kind: 'change', title: 'IELTS 7.5', facts: { goal: GOAL, set: { day: '2027-08-31' } } });
  });

  it('does not take a change that changes nothing, or of what is not there', () => {
    expect(told([{ do: 'change', ref: 'i:ffffffff' }, { do: 'change', ref: 'g:eeeeeeee', day: '2020-01-01' }, { do: 'change', ref: 'i:99999999', time: '08:00' }, { do: 'drop', ref: 'i:99999999' }])?.deeds).toEqual([]);
  });

  it('drops a thing or a goal by its name in the list', () => {
    expect(told([{ do: 'drop', ref: 'i:ffffffff' }, { do: 'drop', ref: 'g:eeeeeeee' }])?.deeds).toEqual([
      { kind: 'drop', title: 'Английский', facts: { item: WEEKLY } }, { kind: 'drop', title: 'IELTS 7.5', facts: { goal: GOAL } },
    ]);
  });

  it('changes how many a week, and remembers how many it was', () => {
    expect(told([{ do: 'plan', area: 'body', n: 5 }])?.deeds).toEqual([{ kind: 'plan', title: 'Тренировки', facts: { area: 'body', n: 5, was: WEEK_PLAN.body, base: WEEK_PLAN } }]);
    expect(told([{ do: 'plan', area: 'sleep', n: 5 }, { do: 'plan', area: 'job', n: 200 }])?.deeds).toEqual([]);
  });

  it('has room for a page of plans', () => {
    expect(told(Array.from({ length: 25 }, (_, i) => ({ do: 'task', title: `Дело ${i}` })))?.deeds).toHaveLength(25);
  });

  it('asks for the number of coins as a thing to do when he did not name it', () => {
    expect(told([{ do: 'invest', title: 'Биткоин', what: 'crypto', amount: 100, currency: 'USD', qty: null }])?.deeds[0]).toMatchObject({ kind: 'task', facts: { day: '2026-12-24' } });
    expect(facts({ do: 'invest', title: 'Биткоин', what: 'crypto', amount: 100, currency: 'USD', qty: 0.001 })).toEqual({ what: 'crypto', amount: 100, currency: 'USD', qty: 0.001, source: 'own' });
    expect(facts({ do: 'invest', title: 'Депозит', what: 'deposit', amount: 500, currency: 'TJS', source: 'income' })).toMatchObject({ source: 'income' });
  });

  it('drops only what is wrong', () => {
    const said = told([{ do: 'delete_everything' }, { do: 'income', title: 'Минус', amount: -5 }, { do: 'done', ref: 'd:nothing' }, { do: 'post', title: 'Пост', text: 'Второе место' }], 'p:nobody');
    expect(said?.deeds.map((d) => d.kind)).toEqual(['post']);
    expect(said?.ideaId).toBeNull();
  });

  it('says null to what is no answer', () => {
    expect(parseTold(null, around, NOW)).toBeNull();
    expect(parseTold({ text: ' ', deeds: [] }, around, NOW)).toBeNull();
  });
});

describe('any word changes anything', () => {
  const deed = (d: object, said = NOW) => parseTold({ text: 'слова', deeds: [d] }, around, NOW, said)?.deeds[0];
  const cols = (d: object) => deed({ do: 'change', title: null, day: null, time: null, days: null, ...d })?.facts.cols;

  it('shows the model what is written down and what waits for an answer', () => {
    const prompt = tellPrompt('voice', new Date(NOW), around);
    for (const line of ['r:11111111 [доход] Сайт, 500 TJS, 2026-12-20', 'r:44444444 [пост] Второе место', 't:cccccccd Codegeist (отправлено, ждёт ответа)']) expect(prompt).toContain(line);
  });

  it('corrects a row in the columns of its own table', () => {
    expect(deed({ do: 'change', ref: 'r:11111111', amount: '700', day: '2026-12-21' })).toEqual({ kind: 'change', title: 'Сайт', facts: { row: INCOME, what: 'income', cols: { amount: 700, received_on: '2026-12-21' } } });
    expect(cols({ ref: 'r:22222222', amount: 40 })).toEqual({ amount: 40, paid: 40 });
    expect(cols({ ref: 'r:33333333', price: 90000, currency: 'RUB' })).toEqual({ price: 90000 });
    expect(cols({ ref: 'r:44444444', text: 'Первое место' })).toEqual({ body: 'Первое место' });
    expect(cols({ ref: 's:dddddddd', title: 'Найти двух рефери', day: '2026-12-28' })).toEqual({ ru: { t: 'Найти двух рефери' }, due_at: '2026-12-28T23:59:00+05:00' });
    expect(cols({ ref: 'p:aaaaaaaa', text: 'Секретарь' })).toEqual({ pitch: 'Секретарь' });
    expect(deed({ do: 'change', ref: 'r:11111111', qty: 3 })).toBeUndefined();
  });

  it('puts aside what is not thrown away, and drops the rest', () => {
    expect(deed({ do: 'drop', ref: 'r:55555555' })).toEqual({ kind: 'drop', title: 'Книга', facts: { row: SCENE, what: 'scene' } });
    expect(deed({ do: 'drop', ref: 'r:66666666' })?.facts.cols).toEqual({ done_at: null });
    expect(deed({ do: 'drop', ref: 's:dddddddd' })).toMatchObject({ kind: 'drop', facts: { row: STEP, what: 'step' } });
    expect(deed({ do: 'drop', ref: 'p:aaaaaaaa' })?.facts.cols).toEqual({ status: 'shelved' });
    expect(deed({ do: 'drop', ref: 't:cccccccc' })).toEqual({ kind: 'stage', title: 'RC Trust', facts: { track: TRACK, to: 'skip' } });
  });

  it('closes promised money and a published post', () => {
    expect(deed({ do: 'done', ref: 'r:22222222' })?.facts.cols).toEqual({ arrived: true, paid: 200, received_on: '2026-12-24' });
    expect(deed({ do: 'done', ref: 'r:44444444' })?.facts.cols).toEqual({ status: 'posted' });
    expect(deed({ do: 'done', ref: 'r:11111111' })).toBeUndefined();
  });

  it('moves an application and a project by his word', () => {
    expect(deed({ do: 'stage', ref: 't:cccccccd', to: 'won', usd: 200 })).toMatchObject({ kind: 'stage', title: 'Codegeist', facts: { to: 'won', usd: 200 } });
    expect(deed({ do: 'stage', ref: 't:cccccccc', to: 'lost', usd: 200 })?.facts).toEqual({ track: TRACK, to: 'lost' });
    expect(deed({ do: 'stage', ref: 'p:aaaaaaaa', to: 'launched' })?.facts).toEqual({ row: IDEA, what: 'idea', cols: { status: 'launched' } });
    expect(deed({ do: 'stage', ref: 't:cccccccc', to: 'launched' })).toBeUndefined();
  });

  it('does not count the prize of a win twice', () => {
    expect(told([{ do: 'stage', ref: 't:cccccccd', to: 'won', usd: 200 }, { do: 'income', title: 'Codegeist', amount: 200, currency: 'USD', from: 'prize' }, { do: 'income', title: 'Сайт', amount: 200, currency: 'TJS', from: 'swarm' }])?.deeds.map((d) => d.title)).toEqual(['Codegeist', 'Сайт']);
  });

  it('marks the prayers that have come, and takes the rest for yesterday', () => {
    const at = (clock: string) => Date.parse(`2026-12-24T${clock}:00+05:00`);
    const pray = (which: string[], said: number, over = {}) => deed({ do: 'pray', which, on: true, day: null, ...over }, said);
    expect(pray(['fajr', 'dhuhr', 'asr'], at('14:00'))).toEqual({ kind: 'pray', title: 'Бомдод, Пешин', facts: { which: ['fajr', 'dhuhr'], on: true, day: '2026-12-24' } });
    expect(pray(['isha'], at('02:00'))?.facts).toEqual({ which: ['isha'], on: true, day: '2026-12-23' });
    expect(pray(['asr+'], at('17:00'), { on: false })).toEqual({ kind: 'pray', title: 'Аср, подход', facts: { which: ['asr+'], on: false, day: '2026-12-24' } });
    expect(pray(['juma'], at('14:00'))).toBeUndefined();
  });

  it('turns a setting only to what it can be', () => {
    expect(deed({ do: 'set', what: 'theme', to: 'dark' })).toEqual({ kind: 'set', title: 'Тема', facts: { what: 'theme', to: 'dark' } });
    expect(deed({ do: 'set', what: 'usd_rate', to: '10.9' })?.facts.to).toBe(10.9);
    expect(deed({ do: 'set', what: 'theme', to: 'pink' })).toBeUndefined();
    expect(deed({ do: 'set', what: 'usd_rate', to: 0 })).toBeUndefined();
  });

  it('says what became of it', () => {
    const where = (d: object) => { const made = deed(d); return made && LINES.tell.where(made, '2026-12-24'); };
    expect(where({ do: 'change', ref: 'r:11111111', amount: 700, currency: 'USD' })).toBe('теперь 700 USD');
    expect(where({ do: 'done', ref: 'r:22222222' })).toBe('пришли, записала');
    expect(where({ do: 'drop', ref: 'r:55555555' })).toBe('сняла галочку');
    expect(where({ do: 'stage', ref: 'p:aaaaaaaa', to: 'shelved' })).toBe('на полке');
    expect(where({ do: 'stage', ref: 't:cccccccd', to: 'won', usd: 200 })).toBe('победа, записала, жду 200 $');
    expect(where({ do: 'set', what: 'usd_rate', to: 10.9 })).toBe('теперь 10,9 сомони');
    expect(where({ do: 'set', what: 'theme', to: 'dark' })).toBe('теперь тёмная');
    expect(where({ do: 'pray', which: ['asr'], on: true })).toBe('отметила');
    expect(where({ do: 'change', ref: 's:dddddddd', day: '2026-12-28' })).toBe('теперь 28 декабря');
  });
});

describe('jsonIn', () => {
  it('finds the JSON a talkative model wrapped in words', () => {
    expect(jsonIn('Вот:\n```json\n{"text":"а","deeds":[]}\n```')).toEqual({ text: 'а', deeds: [] });
    expect(jsonIn('не знаю')).toBeNull();
  });
});

describe('what she says about it', () => {
  const made = (over: Partial<Made>): Made => ({ id: 'd1', ref: 'r1', undone: false, kind: 'task', title: 'Тренировка', facts: { day: '2026-12-25', time: '18:00' }, ...over });

  it('names the place of each and marks what was taken back', () => {
    const text = LINES.tell.done([made({}), made({ id: 'd2', kind: 'income', title: 'Сайт', facts: { amount: 500, currency: 'TJS' }, undone: true })], 'Лилит', '2026-12-24');
    expect(text).toContain('• Тренировка: завтра в 18:00, напомню');
    expect(text).toContain('× Сайт: убрала');
    expect(text).toContain('в «Лилит»');
  });

  it('does not promise an hour that is over', () => {
    expect(LINES.tell.where(made({ facts: { day: '2026-12-24', time: '20:30', late: true } }), '2026-12-24')).toBe('было на 20:30, напомню прямо сейчас');
  });

  it('says what a goal and a weekly number became', () => {
    const where = (over: Partial<Made>) => LINES.tell.where(made(over), '2026-12-24');
    expect(where({ kind: 'goal', facts: { day: '2027-06-01' } })).toBe('в цели к 1 июня');
    expect(where({ kind: 'goal', facts: { day: null } })).toBe('в цели, без срока');
    expect(where({ kind: 'plan', facts: { area: 'body', n: 5, was: 3 } })).toBe('5 в неделю, было 3');
    expect(where({ facts: { days: [0, 2], toward: 'IELTS 7.5' } })).toBe('пн, ср, к цели «IELTS 7.5»');
  });

  it('says what has moved, and that it can become what it was', () => {
    const where = (over: Partial<Made>) => LINES.tell.where(made(over), '2026-12-24');
    expect(where({ kind: 'change', facts: { item: ITEM, set: { day: '2026-12-25', time: '16:00' } } })).toBe('теперь завтра в 16:00');
    expect(where({ kind: 'change', facts: { item: ITEM, set: { part: 'eve', min: 40 } } })).toBe('теперь вечером 40 мин');
    expect(where({ kind: 'change', facts: { item: ITEM, set: { time: null } } })).toBe('теперь без напоминания');
    expect(where({ kind: 'change', facts: { goal: GOAL, set: { day: '2027-08-31' } } })).toBe('теперь к 31 августа');
    expect(where({ kind: 'drop', facts: { goal: GOAL } })).toBe('вычеркнута из целей');
    expect(LINES.tell.undo('drop', 'Врач')).toBe('Вернуть: Врач');
    expect(LINES.tell.done([made({ kind: 'drop', undone: true })], null, '2026-12-24')).toContain('вернула как было');
  });

  it('counts the days in his words', () => {
    expect(LINES.tell.day('2026-12-26', '2026-12-24')).toBe('послезавтра');
    expect(LINES.tell.days([0, 1, 2, 3, 4])).toBe('по будням');
    expect(LINES.tell.days([0, 2])).toBe('пн, ср');
  });
});

describe('stepWhen', () => {
  const step = { title: 'Demo video', ru: { t: 'Запиши видео' }, due_at: '2026-12-26T18:59:00Z', minutes: 45 };

  it('gives a planned step its day and length, and another one its deadline', () => {
    expect(stepWhen(step, 'hackathon')).toBe('2026-12-26, 45 мин');
    expect(stepWhen({ ...step, minutes: null }, 'hackathon')).toBe('до 2026-12-26');
    expect(stepWhen({ ...step, due_at: null, minutes: null }, 'internship')).toBe('');
  });
  it('says which ones Claude does', () => {
    expect(stepWhen({ ...step, title: 'Working MVP', ru: null }, 'hackathon')).toBe('делает Claude');
  });
});
