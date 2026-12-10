import { describe, expect, it } from 'vitest';
import type { Milestone, MyOpportunity } from '../lib/types';
import { boardSections, nextStep, urgencyAt } from './boardModel';

const now = new Date('2026-12-10T12:00:00Z');
const opp = (id: string, extra: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id, kind: 'hackathon', title: id, org: null, url: `https://x.dev/${id}`, summary: null, location_country: null, mode: null,
  apply_deadline: '2026-12-20T00:00:00Z', starts_at: null, ends_at: null, funding: null, cost_estimate_usd: null, prize_usd: null,
  requirements: {}, status: 'open', discovered_at: '2026-11-01T00:00:00Z', verdict: 'yes', reason: null, track_id: `t-${id}`,
  track_status: 'want', ...extra,
});
const step = (track: string, sort: number, extra: Partial<Milestone> = {}): Milestone => ({
  id: `${track}-${sort}`, track_id: track, title: `Step ${sort}`, due_at: null, done_at: null, sort, ...extra,
});
const ids = (list: MyOpportunity[]) => list.map((o) => o.id);

describe('boardSections', () => {
  it('moves a track whose steps are all done out of the to-do list', () => {
    const steps = [step('t-a', 0, { done_at: now.toISOString() }), step('t-a', 1, { done_at: now.toISOString() }), step('t-b', 0)];
    const s = boardSections([opp('a'), opp('b')], steps, now);
    expect(ids(s.todo)).toEqual(['b']);
    expect(ids(s.stepsDone)).toEqual(['a']);
  });

  it('keeps a track with no steps yet in the to-do list', () => {
    expect(ids(boardSections([opp('a')], [], now).todo)).toEqual(['a']);
  });

  it('puts every submitted track in waiting, even after its deadline', () => {
    const s = boardSections([opp('a', { track_status: 'submitted', apply_deadline: '2026-12-01T00:00:00Z' }), opp('b', { track_status: 'submitted', apply_deadline: null })], [], now);
    expect(ids(s.waiting)).toEqual(['a', 'b']);
    expect(s.past).toEqual([]);
  });

  it('puts closed unsent tracks in past and drops inactive ones', () => {
    const s = boardSections([opp('old', { apply_deadline: '2026-12-01T00:00:00Z' }), opp('gone', { track_status: 'skip' }), opp('fresh', { track_id: null, track_status: 'new' })], [], now);
    expect(ids(s.past)).toEqual(['old']);
    expect(s.todo).toEqual([]);
  });

  it('orders the to-do list by the nearest date: the next step due or the deadline', () => {
    const items = [opp('late', { apply_deadline: '2027-03-01T00:00:00Z' }), opp('none', { apply_deadline: null }), opp('soon'), opp('stepdue', { apply_deadline: '2027-03-01T00:00:00Z' })];
    const steps = [step('t-stepdue', 0, { due_at: '2026-12-12T00:00:00Z' })];
    expect(ids(boardSections(items, steps, now).todo)).toEqual(['stepdue', 'soon', 'late', 'none']);
  });
});

describe('nextStep and urgencyAt', () => {
  it('gives the first open step in order', () => {
    const steps = [step('t', 1), step('t', 0, { done_at: now.toISOString() }), step('t', 2)];
    expect(nextStep([...steps].sort((a, b) => a.sort - b.sort))?.title).toBe('Step 1');
  });

  it('is Infinity when nothing has a date', () => {
    expect(urgencyAt(opp('a', { apply_deadline: null }), [])).toBe(Infinity);
  });
});
