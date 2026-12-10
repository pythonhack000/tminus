import type { Dict } from '../i18n';
import type { MyOpportunity } from '../lib/types';

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

const FUNDING_KEY = { fully_funded: 'fundFull', partial: 'fundPartial', free: 'fundFree', paid: 'fundPaid' } as const;

/** One plain line about money: prize, funding, cost. */
export function moneyLine(o: MyOpportunity, t: Dict): string | null {
  const parts = [
    o.prize_usd ? t.prize(usd(o.prize_usd)) : null,
    o.funding ? t[FUNDING_KEY[o.funding]] : null,
    o.cost_estimate_usd ? t.costsAbout(usd(o.cost_estimate_usd)) : null,
  ].filter((p): p is string => Boolean(p));
  if (!parts.length) return null;
  const line = parts.join(', ');
  return line[0].toUpperCase() + line.slice(1);
}
