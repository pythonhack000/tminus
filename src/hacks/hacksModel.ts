import { isClosed } from '../lib/opportunities';
import type { MyOpportunity } from '../lib/types';

export type HackProject = { name: string; url: string | null; summary: string | null };

/** Track fields the my_opportunities view leaves out: what was sent and how it ended. */
export type TrackResult = {
  id: string;
  outcome: string | null;
  results_at: string | null;
  prize_won_usd: number | null;
  award: string | null;
  projects: HackProject[];
};

export type Hack = MyOpportunity & { result: TrackResult | undefined };

export type HackSections = {
  /** Picked, not sent, deadline still ahead. */
  building: Hack[];
  /** Sent, and the deadline has not passed, so the entry can still change. */
  editable: Hack[];
  /** Sent, deadline passed, results not in. */
  waiting: Hack[];
  /** Won or lost. */
  results: Hack[];
  /** Dropped, or the deadline passed without sending. */
  off: Hack[];
};

const BUILDING = new Set(['want', 'drafting', 'ready', 'in_progress']);
const FINAL_OUTCOMES = new Set(['won', 'lost']);

const time = (iso: string | null | undefined, fallback = Infinity) => (iso ? Date.parse(iso) : fallback);
const by = (key: (h: Hack) => number) => (list: Hack[]) => [...list].sort((a, b) => key(a) - key(b));

export function hackSections(items: MyOpportunity[], results: TrackResult[], now: Date): HackSections {
  const resultOf = new Map(results.map((r) => [r.id, r]));
  const hacks: Hack[] = items
    .filter((o) => o.kind === 'hackathon' && o.track_id && o.track_status !== 'skip' && o.track_status !== 'new')
    .map((o) => ({ ...o, result: resultOf.get(o.track_id!) }));

  const finished = hacks.filter((h) => FINAL_OUTCOMES.has(h.result?.outcome ?? ''));
  const open = hacks.filter((h) => !finished.includes(h));
  const sent = open.filter((h) => h.track_status === 'submitted');
  const building = open.filter((h) => BUILDING.has(h.track_status) && !isClosed(h, now));
  const byDeadline = by((h) => time(h.apply_deadline));

  return {
    building: byDeadline(building),
    editable: byDeadline(sent.filter((h) => !isClosed(h, now))),
    waiting: by((h) => time(h.result?.results_at))(sent.filter((h) => isClosed(h, now))),
    results: by((h) => -time(h.result?.results_at, 0))(finished),
    off: by((h) => -time(h.apply_deadline, 0))(open.filter((h) => !sent.includes(h) && !building.includes(h))),
  };
}

/** The sent hackathon whose results come out first, if any has a date. */
export function nextResults(s: HackSections, now: Date): Hack | undefined {
  return [...s.editable, ...s.waiting]
    .filter((h) => time(h.result?.results_at) >= now.getTime())
    .sort((a, b) => time(a.result?.results_at) - time(b.result?.results_at))[0];
}
