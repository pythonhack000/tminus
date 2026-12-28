import type { SupabaseClient } from '@supabase/supabase-js';
import { chosen, decide, deck, pool, rule } from './together';

const NOW = Date.parse('2026-12-26T09:00:00+05:00');

/** Answers every read of a table with its rows and writes down what was asked to change. */
function base(tables: Record<string, unknown[]>) {
  const wrote: unknown[] = [];
  const from = (table: string) => {
    const read: Record<string, unknown> = { error: null, data: tables[table] ?? [] };
    for (const step of ['select', 'eq', 'neq', 'gt', 'gte', 'in', 'not', 'or', 'order']) read[step] = () => read;
    read.range = async (from: number, to: number) => ({ error: null, data: (tables[table] ?? []).slice(from, to + 1) });
    return { ...read, select: () => read, upsert: async (row: { status?: string; verdict?: string }) => { wrote.push(row.status ?? row.verdict); return { error: null }; } };
  };
  const one = (table: string) => {
    const t = from(table) as Record<string, unknown>, read = (t.select as () => Record<string, unknown>)();
    read.maybeSingle = async () => ({ error: null, data: (tables[table] ?? [])[0] ?? null });
    return t;
  };
  return { db: { from: one, rpc: async (name: string) => { wrote.push(name); return { error: null }; } } as unknown as SupabaseClient, wrote };
}

const card = (id: string, pile: string, brief: object | null = null) =>
  ({ pile, opportunities: { id, title: `T ${id}`, url: `https://x.org/${id}`, apply_deadline: '2027-01-06T20:00:00Z', prize_usd: 100, summary: 'in English', brief } });

describe('deck', () => {
  it('shows the cards of the day he has not touched, in the order of the app, in Russian where there is any', async () => {
    const { db } = base({ daily_picks: [card('a', 'job'), card('b', 'hack', { about: 'по-русски' }), card('c', 'hack'), card('d', 'hack')], tracks: [{ opportunity_id: 'c' }], card_snoozes: [{ opportunity_id: 'd' }] });
    expect((await deck(db, 'me', NOW)).map((c) => [c.id, c.about, c.till])).toEqual([['b', 'по-русски', '2027-01-07'], ['a', 'in English', '2027-01-07']]);
  });
});

describe('decide', () => {
  it('takes a card with the steps of its kind, and throws one out without any', async () => {
    const taken = base({}), thrown = base({});
    expect(await decide(taken.db, 'me', 'a', 'want', NOW)).toBeNull();
    await decide(thrown.db, 'me', 'a', 'skip', NOW);
    expect([taken.wrote, thrown.wrote]).toEqual([['want', 'seed_steps'], ['skip']]);
  });

  it('leaves alone what he has sent already', async () => {
    const { db, wrote } = base({ tracks: [{ status: 'submitted' }] });
    expect(await decide(db, 'me', 'a', 'skip', NOW)).toBe('submitted');
    expect(wrote).toEqual([]);
  });
});

describe('chosen', () => {
  it('names a thing anew when he changes his mind, and gives no key to what the forge only offers', async () => {
    const track = (status: string) => ({ id: 't', status, opportunities: { title: 'NFL', url: 'https://x.org', apply_deadline: null } });
    const keys = async (tables: Record<string, unknown[]>) => (await chosen(base(tables).db, 'me', NOW)).map((c) => c.key);
    expect(await keys({ tracks: [track('want')] })).toEqual(['Взял t']);
    expect(await keys({ tracks: [track('skip')] })).toEqual(['Выкинул t']);
    expect(await keys({ idea_studies: [{ id: 's', idea_id: null, answer: { say: 'x', mix: null } }] })).toEqual([null]);
  });
});

describe('pool', () => {
  const thing = (id: string, kind: string, till: string | null = null) => ({ id, title: `T ${id}`, kind, url: `https://x.org/${id}`, apply_deadline: till });
  const tables = {
    opportunities: [thing('later', 'fellowship', '2027-02-01T10:00:00Z'), thing('open', 'course'), thing('soon', 'internship', '2026-12-31T10:00:00Z'), thing('hack', 'hackathon'), thing('taken', 'course'), thing('no', 'course')],
    tracks: [{ opportunity_id: 'taken' }],
    eligibility: [{ opportunity_id: 'no', verdict: 'no', reason: 'EU only' }, { opportunity_id: 'soon', verdict: 'yes', reason: 'fits' }],
  };

  it('holds everything nobody has decided on, the nearest deadline first and the ones without a date last', async () => {
    expect((await pool(base(tables).db, 'me', false, NOW)).map((o) => [o.id, o.verdict, o.till])).toEqual([['soon', 'yes', '2026-12-31'], ['later', null, '2027-02-01'], ['open', null, null]]);
  });

  it('keeps hackathons apart, they are the work of the other session', async () => {
    expect((await pool(base(tables).db, 'me', true, NOW)).map((o) => o.id)).toEqual(['hack']);
  });

  it('reads past the first page of a long table', async () => {
    const many = Array.from({ length: 1203 }, (_, i) => thing(`n${i}`, 'job'));
    expect(await pool(base({ opportunities: many }).db, 'me', false, NOW)).toHaveLength(1203);
  });
});

describe('rule', () => {
  it('writes down why a thing is not for him, and leaves what he has taken alone', async () => {
    const free = base({}), taken = base({ tracks: [{ status: 'want' }] });
    expect(await rule(free.db, 'me', 'a', 'EU only', NOW)).toBeNull();
    expect(await rule(taken.db, 'me', 'a', 'EU only', NOW)).toBe('want');
    expect([free.wrote, taken.wrote]).toEqual([['no'], []]);
  });
});
