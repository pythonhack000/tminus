import type { Told } from '../../supabase/functions/_shared/inbox';
import { rowsOf } from './told';

const deed = { id: 'd1', ref: 'r1', undone: false };
const told: Told = {
  text: 'всё сразу', waiting: false, filed: { ideaId: 'i1', title: 'Лилит', by: 'sense', word: null },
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
});
