import { tMinus } from './countdown';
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
