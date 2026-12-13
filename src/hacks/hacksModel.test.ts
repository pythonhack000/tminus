import { describe, expect, it } from 'vitest';
import type { MyOpportunity } from '../lib/types';
import { hackSections, nextResults, type TrackResult } from './hacksModel';

const now = new Date('2026-12-13T12:00:00Z');
const hack = (id: string, extra: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id, kind: 'hackathon', title: id, org: null, url: `https://${id}.devpost.com`, summary: null, location_country: null, mode: null,
  apply_deadline: '2026-12-22T20:00:00Z', starts_at: null, ends_at: null, funding: null, cost_estimate_usd: null, prize_usd: null,
  requirements: {}, status: 'open', discovered_at: '2026-11-01T00:00:00Z', verdict: 'yes', reason: null, track_id: `t-${id}`,
  track_status: 'want', ...extra,
});
const result = (id: string, extra: Partial<TrackResult> = {}): TrackResult => ({
  id: `t-${id}`, outcome: null, results_at: null, prize_won_usd: null, award: null, projects: [], ...extra,
});
const titles = (list: { title: string }[]) => list.map((h) => h.title);

describe('hackSections', () => {
  it('splits sent entries by whether the deadline has passed', () => {
    const s = hackSections(
      [hack('codegeist', { track_status: 'submitted' }), hack('kiroween', { track_status: 'submitted', apply_deadline: '2026-12-04T22:00:00Z' })],
      [],
      now,
    );
    expect(titles(s.editable)).toEqual(['codegeist']);
    expect(titles(s.waiting)).toEqual(['kiroween']);
  });

  it('keeps unsent work with a future deadline in building, nearest first, and the rest in off', () => {
    const s = hackSections(
      [
        hack('later', { apply_deadline: '2027-03-31T05:00:00Z' }),
        hack('soon', { track_status: 'drafting', apply_deadline: '2026-12-17T09:00:00Z' }),
        hack('missed', { apply_deadline: '2026-12-11T12:00:00Z' }),
        hack('dropped', { track_status: 'dropped' }),
      ],
      [],
      now,
    );
    expect(titles(s.building)).toEqual(['soon', 'later']);
    expect(titles(s.off)).toEqual(['dropped', 'missed']);
  });

  it('moves won and lost tracks to results whatever their status', () => {
    const s = hackSections(
      [hack('a', { track_status: 'submitted', apply_deadline: '2026-11-01T00:00:00Z' }), hack('b', { track_status: 'done' })],
      [result('a', { outcome: 'won', results_at: '2026-12-01T00:00:00Z' }), result('b', { outcome: 'lost' })],
      now,
    );
    expect(titles(s.results)).toEqual(['a', 'b']);
    expect(s.waiting).toEqual([]);
  });

  it('ignores other kinds, skipped tracks and untracked finds', () => {
    const s = hackSections(
      [hack('job', { kind: 'job' }), hack('skip', { track_status: 'skip' }), hack('new', { track_status: 'new', track_id: null })],
      [],
      now,
    );
    expect(Object.values(s).flat()).toEqual([]);
  });
});

describe('nextResults', () => {
  it('picks the sent entry whose results come first and skips past dates', () => {
    const items = [
      hack('reddit', { track_status: 'submitted', apply_deadline: '2026-12-09T08:00:00Z' }),
      hack('kiroween', { track_status: 'submitted', apply_deadline: '2026-12-04T22:00:00Z' }),
      hack('old', { track_status: 'submitted', apply_deadline: '2026-11-01T00:00:00Z' }),
    ];
    const s = hackSections(items, [
      result('reddit', { results_at: '2026-12-16T19:00:00Z' }),
      result('kiroween', { results_at: '2027-02-02T19:00:00Z' }),
      result('old', { results_at: '2026-12-01T00:00:00Z' }),
    ], now);
    expect(nextResults(s, now)?.title).toBe('reddit');
  });
});
