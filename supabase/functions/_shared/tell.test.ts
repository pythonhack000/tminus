import { jsonIn, parseTold, tellPrompt, type Around, type Made } from './tell';
import { LINES } from './voice';

const NOW = Date.parse('2026-12-24T21:00:00+05:00');
const IDEA = 'aaaaaaaa-0000-4000-8000-000000000001', ITEM = 'bbbbbbbb-0000-4000-8000-000000000001';
const TRACK = 'cccccccc-0000-4000-8000-000000000001', STEP = 'dddddddd-0000-4000-8000-000000000001';
const around: Around = {
  ideas: [{ id: IDEA, title: 'Лилит' }],
  today: [{ key: 'body', title: 'Тренировка' }, { key: `item:${ITEM}`, title: 'Врач' }],
  tracks: [{ id: TRACK, title: 'RC Trust', steps: [{ id: STEP, title: 'Найти рефери' }] }],
  known: ['Намазов отмечено сегодня: 2 из 5.'],
};
const told = (deeds: unknown[], project: string | null = null) => parseTold({ text: 'слова', project, deeds }, around, NOW);
const facts = (deed: unknown) => told([deed])?.deeds[0]?.facts;

describe('tellPrompt', () => {
  it('gives the model the moment he spoke and short names for what he has', () => {
    const prompt = tellPrompt('voice', new Date(NOW), around);
    expect(prompt).toContain('четверг, 24 декабря 2026');
    expect(prompt).toContain('21:00');
    for (const line of ['p:aaaaaaaa Лилит', 'd:body Тренировка', 'd:bbbbbbbb Врач', 't:cccccccc RC Trust', 's:dddddddd Найти рефери', 'Намазов отмечено сегодня: 2 из 5.']) expect(prompt).toContain(line);
  });
});

describe('parseTold', () => {
  it('keeps her answer to a question, even when there is nothing to do', () => {
    expect(parseTold({ text: null, deeds: [], answer: ' Два. Лентяй. ' }, around, NOW)).toEqual({ text: null, ideaId: null, deeds: [], answer: 'Два. Лентяй.' });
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

  it('counts the days in his words', () => {
    expect(LINES.tell.day('2026-12-26', '2026-12-24')).toBe('послезавтра');
    expect(LINES.tell.days([0, 1, 2, 3, 4])).toBe('по будням');
    expect(LINES.tell.days([0, 2])).toBe('пн, ср');
  });
});
