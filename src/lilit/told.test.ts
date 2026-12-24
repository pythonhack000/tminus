import type { Told } from '../../supabase/functions/_shared/inbox';
import { closedPlay, rowsOf } from './told';

const deed = { id: 'd1', ref: 'r1', undone: false };
const told: Told = {
  text: 'всё сразу', waiting: false, answer: null, filed: { ideaId: 'i1', title: 'Лилит', by: 'sense', word: null },
  deeds: [
    { ...deed, kind: 'task', title: 'Тренировка', facts: { day: '2026-12-25', time: '18:00' } },
    { ...deed, id: 'd2', kind: 'step', title: 'Взять транскрипт', facts: { track: 't1', of: 'RC Trust', day: null } },
    { ...deed, id: 'd3', kind: 'invest', title: 'Биткоин', facts: { what: 'crypto', amount: 100, currency: 'USD', qty: 0.001 } },
  ],
};

describe('rowsOf', () => {
  it('leads each thing to its place and the note to its project', () => {
    const rows = rowsOf(told, '2026-12-24', (id) => (id === 't1' ? 'o1' : undefined));
    expect(rows.map((r) => r.to)).toEqual([
      { tab: 'now' }, { tab: 'opps', seg: 'pipe', id: 'o1', open: true }, { tab: 'money', seg: 'invest' }, { tab: 'ideas', seg: 'atlas', id: 'i1', open: true },
    ]);
    expect(rows[0].where).toBe('завтра в 18:00, напомню');
    expect(rows.map((r) => r.deed)).toEqual(['d1', 'd2', 'd3', undefined]);
  });

  it('knows what she does with each of them', () => {
    const plays = (over: object) => rowsOf({ ...told, filed: null, deeds: [{ ...deed, kind: 'task', title: 'Врач', facts: {}, ...over }] }, '2026-12-24', () => undefined)[0];
    expect(rowsOf(told, '2026-12-24', () => undefined).map((r) => r.plays)).toEqual(['workout', 'step', 'invest', undefined]);
    expect(plays({ facts: { time: '10:00' } })).toMatchObject({ plays: 'remind', about: '10:00' });
    expect(plays({ title: 'Зал в шесть' }).plays).toBe('workout');
    expect(plays({ title: 'Показать проект' }).plays).toBe('strike');
    expect(closedPlay({ kind: 'own', title: 'Зал' })).toBe('workout');
    expect(closedPlay({ kind: 'biz' })).toBe('strike');
    expect(plays({ kind: 'done', title: 'Тело', facts: { habit: 'body' } }).plays).toBe('workout');
  });
});
