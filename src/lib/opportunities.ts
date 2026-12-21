import { tMinus } from './countdown';
import { tierOf } from './tier';
import type { MyOpportunity, OppFilter } from './types';

/** Closed by date or by the source saying so. */
export function isClosed(o: MyOpportunity, now: Date): boolean {
  return o.status === 'closed' || tMinus(o.apply_deadline, now).state === 'closed';
}

const bucket = (o: MyOpportunity, now: Date) => {
  if (isClosed(o, now)) return 2;
  return tMinus(o.apply_deadline, now).state === 'open' ? 0 : 1;
};

export function sortByDeadline(items: MyOpportunity[], now: Date): MyOpportunity[] {
  return [...items].sort((a, b) => {
    const diff = bucket(a, now) - bucket(b, now);
    if (diff !== 0) return diff;
    return Date.parse(a.apply_deadline ?? '0') - Date.parse(b.apply_deadline ?? '0') || 0;
  });
}

export function applyFilter(items: MyOpportunity[], filter: OppFilter): MyOpportunity[] {
  return items.filter(
    (o) => (filter.showIneligible || o.verdict !== 'no') && (!filter.kinds?.length || filter.kinds.includes(o.kind)),
  );
}

/** How many finds wait on Radar: untriaged, not ineligible, not closed. */
export function radarCount(items: MyOpportunity[], now: Date): number {
  return items.filter((o) => o.track_status === 'new' && o.verdict !== 'no' && !isClosed(o, now)).length;
}

const TIER_ORDER = { S: 0, A: 1, B: 2, C: 3 } as const;

/** The Radar queue: untriaged open items, best tier first, nearest deadline first inside a tier. */
export function radarQueue(
  items: MyOpportunity[],
  now: Date,
  { showIneligible = false, skip }: { showIneligible?: boolean; skip?: ReadonlySet<string> } = {},
): MyOpportunity[] {
  const fresh = items.filter((o) => o.track_status === 'new' && !skip?.has(o.id) && !isClosed(o, now));
  const rank = (o: MyOpportunity) => TIER_ORDER[tierOf({ ...o, participants: o.participants ?? null, themes: o.themes ?? null }, now).tier];
  // sortByDeadline first, then a stable sort by tier keeps the nearest deadline first inside each tier.
  return sortByDeadline(applyFilter(fresh, { showIneligible }), now).sort((a, b) => rank(a) - rank(b));
}
