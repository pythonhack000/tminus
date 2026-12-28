import { describe, expect, it } from 'vitest';
import { makeOpp, NOW } from '../test/fixtures';
import { buildToday, cardFace, proposePicks } from './today';
import { heardAs, LILITH, LINES } from './voice';

const score = { submitted: 8, replied: 0, won: 0 };

describe('cardFace', () => {
  it('leads a hackathon with its prize and a job with remote work', () => {
    expect(cardFace(makeOpp('h', { prize_usd: 50000, mode: 'online', themes: ['AI'] }), 'hack').headline?.replace(/\s/g, ' ')).toBe('$50 000');
    const job = cardFace(makeOpp('j', { kind: 'job', mode: 'online', org: 'Acme Labs', themes: ['Go'] }), 'job');
    expect(job.headline).toBe(LINES.card.remote);
    expect(job.facts).toContainEqual({ label: LINES.card.company, value: 'Acme Labs' });
  });

  it('leads a grant with its funding and leaves out empty lines', () => {
    const face = cardFace(makeOpp('g', { kind: 'fellowship', funding: 'fully_funded' }), 'grant');
    expect(face.headline).toBe(LINES.card.fullyFunded);
    expect(face.facts).toEqual([]);
  });
});

describe('buildToday', () => {
  const items = [
    makeOpp('h1', { prize_usd: 20000, apply_deadline: '2026-12-12T00:00:00Z' }),
    makeOpp('j1', { kind: 'job', apply_deadline: '2026-11-30T20:00:00Z' }),
    makeOpp('i1', { kind: 'internship', track_status: 'skip' }),
  ];
  const picks = [
    { opportunity_id: 'h1', pile: 'hack' as const, rank: 1 },
    { opportunity_id: 'j1', pile: 'job' as const, rank: 1 },
    { opportunity_id: 'i1', pile: 'intern' as const, rank: 1 },
  ];
  const today = buildToday('2026-11-29', picks, items, score, NOW);

  it('always has the six piles, an empty one with its own line', () => {
    expect(today.piles.map((p) => p.pile)).toEqual(['hack', 'job', 'intern', 'school', 'trip', 'grant', 'credit']);
    expect(today.piles[3]).toMatchObject({ cards: [], left: 0, line: LINES.piles.empty.school });
  });

  it('sends a hackathon to the plan and the rest to the application queue', () => {
    expect(today.piles[0].cards[0].route).toBe('plan');
    expect(today.piles[1].cards[0].route).toBe('queue');
  });

  it('calls out the burning deadline and counts what is still undecided', () => {
    expect(today.piles[1].cards[0].hot).toBe(true);
    expect(today.line).toMatch(heardAs(LILITH.today.burning('Launch j1', 32)));
    expect(today.piles[2]).toMatchObject({ left: 0 });
    expect(today.done).toBe(false);
  });

  it('closes the day when every card is decided', () => {
    const decided = items.map((o) => ({ ...o, track_status: 'skip' as const }));
    expect(buildToday('2026-11-29', picks, decided, score, NOW)).toMatchObject({ done: true, line: LINES.today.done });
  });

  it('hides a card he put off until its day comes', () => {
    const later = buildToday('2026-11-29', picks, items, score, NOW, new Map([['j1', '2026-12-05']]));
    expect(later.piles[1].cards).toEqual([]);
    const back = buildToday('2026-12-05', picks, items, score, NOW, new Map([['j1', '2026-12-05']]));
    expect(back.piles[1].cards.map((k) => k.id)).toEqual(['j1']);
  });
});

describe('proposePicks', () => {
  it('proposes only what he can still enter', () => {
    const items = [makeOpp('ok', { prize_usd: 20000 }), makeOpp('gone', { prize_usd: 20000, track_status: 'skip' })];
    expect(proposePicks(items, NOW)).toEqual([{ opportunity_id: 'ok', pile: 'hack', rank: 1 }]);
  });

  it('skips a card put off to a later day', () => {
    const items = [makeOpp('ok', { prize_usd: 20000 }), makeOpp('later', { prize_usd: 30000 })];
    expect(proposePicks(items, NOW, new Map([['later', '2026-12-10']])).map((p) => p.opportunity_id)).toEqual(['ok']);
  });
});
