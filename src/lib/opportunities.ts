import { tMinus } from './countdown';
import type { MyOpportunity, OppFilter } from './types';

const bucket = (o: MyOpportunity, now: Date) => {
  const state = tMinus(o.apply_deadline, now).state;
  return state === 'open' ? 0 : state === 'rolling' ? 1 : 2;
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
