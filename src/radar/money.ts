import type { MyOpportunity } from '../lib/types';

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const FUNDING: Record<NonNullable<MyOpportunity['funding']>, string> = {
  fully_funded: 'fully funded', partial: 'partly funded', free: 'free', paid: 'paid',
};

/** One plain line about money: prize, funding, cost. */
export function moneyLine(o: MyOpportunity): string | null {
  const parts = [
    o.prize_usd ? `Prize ${usd(o.prize_usd)}` : null,
    o.funding ? FUNDING[o.funding] : null,
    o.cost_estimate_usd ? `costs about ${usd(o.cost_estimate_usd)}` : null,
  ].filter((p): p is string => Boolean(p));
  if (!parts.length) return null;
  const line = parts.join(', ');
  return line[0].toUpperCase() + line.slice(1);
}
