import type { MyOpportunity } from '../lib/types';

const DAY_MS = 864e5;
/** Less time than this and there is nothing to win with. */
const BUILD_DAYS = 4;
const WORTH_USD = 1000;
/** A page nobody has joined yet says nothing about the odds, so a tiny crowd counts as this many, and one the page does not show as a big one. */
const CROWD_MIN = 25;
const CROWD_UNKNOWN = 2000;

export const oddsOf = (o: Pick<MyOpportunity, 'prize_usd' | 'participants'>) => (o.prize_usd ?? 0) / Math.max(o.participants ?? CROWD_UNKNOWN, CROWD_MIN);

/**
 * Hackathons he has not decided on, by prize money per person already in. Only those whose rules were read and let him in:
 * an unread page often counts coupons as cash or takes school pupils only.
 */
export function bestShots(opps: MyOpportunity[], now: number, most = 3): MyOpportunity[] {
  return opps
    .filter((o) => o.kind === 'hackathon' && o.status !== 'closed' && o.verdict === 'yes' && (!o.track_status || o.track_status === 'new'))
    .filter((o) => (o.prize_usd ?? 0) >= WORTH_USD && o.apply_deadline && Date.parse(o.apply_deadline) - now > BUILD_DAYS * DAY_MS)
    .sort((a, b) => oddsOf(b) - oddsOf(a))
    .slice(0, most);
}
