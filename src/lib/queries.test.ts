import { describe, expect, it } from 'vitest';
import { applyFilter, isClosed, radarCount, sortByDeadline } from './opportunities';
import type { MyOpportunity } from './types';

const now = new Date('2026-11-29T12:00:00Z');
const opp = (id: string, extra: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id, kind: 'hackathon', title: id, org: null, url: `https://x.dev/${id}`, summary: null, location_country: null, mode: null,
  apply_deadline: null, starts_at: null, ends_at: null, funding: null, cost_estimate_usd: null, prize_usd: null,
  requirements: {}, status: 'open', discovered_at: '2026-11-01T00:00:00Z', verdict: 'yes', reason: 'ok', track_id: null, track_status: 'new',
  ...extra,
});

describe('sortByDeadline', () => {
  it('puts dated items first, then rolling, then closed', () => {
    const items = [
      opp('closed', { apply_deadline: '2026-11-01T00:00:00Z' }),
      opp('rolling'),
      opp('late', { apply_deadline: '2027-01-13T00:00:00Z' }),
      opp('soon', { apply_deadline: '2026-12-05T00:00:00Z' }),
    ];
    expect(sortByDeadline(items, now).map((o) => o.id)).toEqual(['soon', 'late', 'rolling', 'closed']);
  });
});

describe('applyFilter', () => {
  const items = [opp('a'), opp('b', { verdict: 'no' }), opp('c', { kind: 'job', verdict: 'maybe' })];
  it('drops ineligible items unless asked', () => {
    expect(applyFilter(items, {}).map((o) => o.id)).toEqual(['a', 'c']);
    expect(applyFilter(items, { showIneligible: true }).map((o) => o.id)).toEqual(['a', 'b', 'c']);
  });
  it('filters by kind', () => {
    expect(applyFilter(items, { kinds: ['job'] }).map((o) => o.id)).toEqual(['c']);
  });
});

describe('isClosed', () => {
  it('treats a closed status without a date as closed', () => {
    expect(isClosed(opp('x', { status: 'closed', apply_deadline: null }), now)).toBe(true);
  });
  it('treats a past deadline as closed and an open future one as open', () => {
    expect(isClosed(opp('x', { apply_deadline: '2026-11-01T00:00:00Z' }), now)).toBe(true);
    expect(isClosed(opp('x', { apply_deadline: '2026-12-20T00:00:00Z' }), now)).toBe(false);
  });
  it('sorts a closed-status item with the closed ones', () => {
    const items = [opp('shut', { status: 'closed' }), opp('roll')];
    expect(sortByDeadline(items, now).map((o) => o.id)).toEqual(['roll', 'shut']);
  });
});

describe('radarCount', () => {
  it('counts untriaged, eligible, open finds only', () => {
    const items = [
      opp('new'),
      opp('maybe', { verdict: 'maybe' }),
      opp('no', { verdict: 'no' }),
      opp('taken', { track_status: 'want', track_id: 't' }),
      opp('skipped', { track_status: 'skip', track_id: 's' }),
      opp('old', { apply_deadline: '2026-11-01T00:00:00Z' }),
    ];
    expect(radarCount(items, now)).toBe(2);
  });
});
