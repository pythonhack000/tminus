import { describe, expect, it } from 'vitest';
import type { Milestone } from '../lib/types';
import { makeOpp, NOW } from '../test/fixtures';
import { buildPipeline, type PipeTrack } from './pipeline';
import { heardAs, LILITH, LINES } from './voice';

const track = (id: string, over: Partial<PipeTrack> = {}): PipeTrack => ({
  id, results_at: null, prize_won_usd: null, response: null, applied_at: null, closed_at: null, draft: null, loss_reason: null, ...over,
});
const step = (id: string, trackId: string, over: Partial<Milestone> = {}): Milestone => ({
  id, track_id: trackId, title: id, due_at: null, done_at: null, sort: 0, ...over,
});
const stageOf = (p: ReturnType<typeof buildPipeline>, stage: string) => p.stages.find((s) => s.stage === stage)!;

describe('buildPipeline', () => {
  it('puts every live track on its stage and leaves undecided and dropped ones out', () => {
    const opps = [
      makeOpp('w', { track_id: 'tw', track_status: 'want' }),
      makeOpp('p', { track_id: 'tp', track_status: 'in_progress' }),
      makeOpp('d', { track_id: 'td', track_status: 'ready' }),
      makeOpp('s', { track_id: 'ts', track_status: 'submitted' }),
      makeOpp('n'),
      makeOpp('x', { track_id: 'tx', track_status: 'dropped' }),
    ];
    const p = buildPipeline(opps, [], ['tw', 'tp', 'td', 'ts', 'tx'].map((id) => track(id)), NOW);
    expect(p.stages.map((s) => [s.stage, s.cards.map((c) => c.opportunityId)])).toEqual([
      ['want', ['w']], ['steps', ['p']], ['draft', ['d']], ['submitted', ['s']], ['result', []],
    ]);
    expect(p.stages.map((s) => s.cards[0]?.next ?? null)).toEqual(['steps', 'draft', 'submitted', null, null]);
    expect(p.line).toBeNull();
  });

  it('orders the work by deadline with rolling ones last', () => {
    const opps = [
      makeOpp('late', { track_id: 't1', track_status: 'want', apply_deadline: '2026-12-20T00:00:00Z' }),
      makeOpp('rolling', { track_id: 't2', track_status: 'want', apply_deadline: null }),
      makeOpp('soon', { track_id: 't3', track_status: 'want', apply_deadline: '2026-12-01T00:00:00Z', prize_usd: 5000 }),
    ];
    const want = stageOf(buildPipeline(opps, [], [track('t1'), track('t2'), track('t3')], NOW), 'want');
    expect(want.cards.map((c) => c.opportunityId)).toEqual(['soon', 'late', 'rolling']);
    expect(want.cards[0]).toMatchObject({ prizeUsd: 5000, deadline: { urgent: true } });
    expect(want.line).toBe(LINES.pipeline.header.want(3));
  });

  it('counts steps and names the next one with how late it is', () => {
    const opps = [makeOpp('a', { track_id: 'ta', track_status: 'in_progress' })];
    const steps = [
      step('Write pitch', 'ta', { sort: 1, due_at: '2026-11-26T12:00:00Z' }),
      step('Form team', 'ta', { sort: 0, done_at: '2026-11-20T00:00:00Z' }),
      step('Record demo', 'ta', { sort: 2 }),
      step('Other track', 'zz'),
    ];
    const card = stageOf(buildPipeline(opps, steps, [track('ta', { draft: 'We built it' })], NOW), 'steps').cards[0];
    expect(card.steps).toEqual({ done: 1, total: 3, next: { id: 'Write pitch', title: 'Write pitch', overdueDays: 3 } });
    expect(card.draft).toBe('We built it');
  });

  it('waits on submitted ones by results date and shows the last month of outcomes', () => {
    const opps = [
      makeOpp('s1', { track_id: 's1', track_status: 'submitted' }),
      makeOpp('s2', { track_id: 's2', track_status: 'submitted' }),
      makeOpp('won', { track_id: 'w', track_status: 'accepted', prize_usd: 3000 }),
      makeOpp('lost', { track_id: 'l', track_status: 'rejected' }),
      makeOpp('old', { track_id: 'o', track_status: 'rejected' }),
    ];
    const tracks = [
      track('s1', { results_at: '2026-12-15T00:00:00Z' }),
      track('s2', { results_at: '2026-12-02T00:00:00Z' }),
      track('w', { prize_won_usd: 750, closed_at: '2026-11-28T00:00:00Z' }),
      track('l', { closed_at: '2026-11-25T00:00:00Z', loss_reason: 'demo crashed on stage' }),
      track('o', { closed_at: '2026-09-01T00:00:00Z' }),
    ];
    const p = buildPipeline(opps, [], tracks, NOW);
    expect(stageOf(p, 'submitted').cards.map((c) => c.opportunityId)).toEqual(['s2', 's1']);
    const result = stageOf(p, 'result');
    expect(result.cards.map((c) => [c.opportunityId, c.outcome])).toEqual([
      ['won', { won: true, prizeUsd: 750, why: null }], ['lost', { won: false, prizeUsd: null, why: 'demo crashed on stage' }],
    ]);
    expect(result.line).toBe(LINES.pipeline.header.result(1, 1));
  });

  it('says so when nothing was taken', () => {
    const p = buildPipeline([makeOpp('n')], [], [], NOW);
    expect(p.stages.every((s) => s.cards.length === 0)).toBe(true);
    expect(p.line).toMatch(heardAs(LILITH.screens.pipeline.empty));
  });
});
