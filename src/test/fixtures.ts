import type { MyOpportunity } from '../lib/types';

export const NOW = new Date('2026-11-29T12:00:00Z');

export const makeOpp = (id: string, extra: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id, kind: 'hackathon', title: `Launch ${id}`, org: null, url: `https://x.dev/${id}`, summary: null, location_country: null, mode: null,
  apply_deadline: '2026-12-20T00:00:00Z', starts_at: null, ends_at: null, funding: null, cost_estimate_usd: null, prize_usd: null,
  requirements: {}, status: 'open', discovered_at: '2026-11-01T00:00:00Z', verdict: 'yes', reason: 'meets the listed requirements',
  track_id: null, track_status: 'new',
  ...extra,
});
