import { describe, expect, it } from 'vitest';
import { heardAs, LILITH, LINES, MAT, swear } from './voice';

const MOVE = { key: 'body', kind: 'body', why: 'next', what: 'Demo', of: 'Codegeist', opp: null, cat: 'hack', left: 5 };
const EPISODE = { n: 2, monday: '2026-12-28', before: 1, left: [], scenes: [{ kind: 'body', at: 0, title: null, cat: null, day: 0, back: false }] };

const TASK = { key: 'body', kind: 'body', of: null, what: null, opp: null, cat: null, item: null, time: null, place: 'maghrib', from: 0, min: 60, week: null, at: null, skipped: false };
const DEED = { id: 'd1', ref: 'r1', undone: false, kind: 'task', title: 'Codegeist', facts: { day: '2026-12-25', time: '18:00' } };
const SEASON = { n: 2, total: 10, by: '2027-03-01', tjs: 20000, got: 0, week: 0, rest: 20000, over: false };

// Arguments for the lines that need more than a name or a number.
const SAMPLE: Record<string, unknown[]> = {
  score: [{ submitted: 3, replied: 1, won: 0 }],
  'move.title': [MOVE], 'move.how': [MOVE, SEASON], 'move.goal': [SEASON], 'move.season': [SEASON], 'move.left': [5], 'move.closed': ['body', { done: 1, of: 2 }], 'move.row': [TASK], 'move.inside': [TASK], 'move.day': [[TASK], false], 'move.line': [TASK], 'move.place': ['maghrib', false], 'move.took': [65], 'move.begins': ['maghrib', [TASK], false, '07:50', '06:22'], 'move.poke': [[TASK]], 'move.rest': [[TASK]], 'move.late': [[TASK], 2], 'move.episode': [EPISODE, SEASON], 'move.shots': [EPISODE, SEASON],
  'tell.day': ['2027-01-09', '2026-12-24'], 'tell.days': [[0, 2]], 'tell.sum': [500, 'TJS'], 'tell.fixed': [{ amount: 700 }], 'tell.missed': [['Сайт']], 'tell.where': [DEED, '2026-12-24'], 'tell.done': [[DEED], 'Лилит', '2026-12-24'],
  'report.head': ['2026-12-25'], 'report.next': ['Codegeist', '2026-12-28', 3],
  'bot.morning': [[{ heap: 'hack', n: 2 }, { heap: 'job', n: 0 }], 'Codegeist'],
};

/** Every text LINES can produce, with its slots filled the way the bot sends it. */
function everyLine(node: unknown, path = ''): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node === 'function') {
    const args = SAMPLE[path] ?? Array.from({ length: node.length }, (_, i) => (i ? 7 : 'Codegeist'));
    return [node(...args)];
  }
  if (node && typeof node === 'object') {
    return Object.keys(node).flatMap((k) => everyLine((node as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  }
  return [];
}

describe('swear words', () => {
  it('fills forty {ты} in a row without saying one twice', () => {
    const heard = Array.from({ length: 40 }, () => swear('{ты}'));
    expect(new Set(heard).size).toBe(40);
    expect(heard.every((w) => MAT.ты.includes(w))).toBe(true);
  });

  it('starts a sentence with a capital and leaves no brace behind', () => {
    const line = swear('{Бля}, опять ты, {ты}. Иди работай, {бля}.');
    expect(line).not.toMatch(/[{}]/);
    expect(line).toMatch(/^[А-ЯЁ]/);
  });

  it('leaves a line without slots as it is', () => {
    expect(swear('Подал. Теперь молись.')).toBe('Подал. Теперь молись.');
  });

  it('sends no brace to Telegram from any line', () => {
    const lines = everyLine(LINES);
    expect(lines.length).toBeGreaterThan(200);
    expect(lines.filter((l) => /[{}]/.test(l))).toEqual([]);
  });

  it('keeps the slots in the raw lines and fills them anew on every read', () => {
    expect(LILITH.pipeline.tooEarly).toContain('{бля}');
    expect(LINES.pipeline.tooEarly).toMatch(heardAs(LILITH.pipeline.tooEarly));
    expect(new Set(Array.from({ length: 5 }, () => LINES.pipeline.tooEarly)).size).toBe(5);
  });
});

describe('the day in the morning', () => {
  it('says what to do for an application, and only names the rest', () => {
    const step = { ...TASK, kind: 'step', of: 'RC Trust', what: 'Demo video' };
    expect(LILITH.move.day([step, TASK] as unknown as Parameters<typeof LILITH.move.day>[0]).split('\n')[1]).toBe('• После магриба: Сними демо (RC Trust); Тренировка');
  });
});

describe('a line of an application', () => {
  const inside = (t: object) => LILITH.move.inside({ ...TASK, ...t } as unknown as Parameters<typeof LILITH.move.inside>[0]);
  it('starts with what to do, and a search is not taken for an application he has begun', () => {
    expect(inside({ kind: 'step', of: 'RC Trust (Trustworthy)', what: 'Demo video' })).toEqual({ name: 'Сними демо', sub: 'RC Trust' });
    expect(inside({ kind: 'pick', cats: ['intern', 'job'] })).toEqual({ name: 'Найди новую', sub: 'Стажировка или работа' });
    expect(inside({ kind: 'pick', of: 'Albert', at: 5 })).toEqual({ name: 'Albert', sub: '' });
    expect(LILITH.move.row({ ...TASK, kind: 'pick', cats: ['job'] } as unknown as Parameters<typeof LILITH.move.row>[0]).name).toBe('Новая подача');
  });
});
