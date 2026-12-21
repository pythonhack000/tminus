import type { Button } from './bot.ts';
import { PILES, type Pile } from './today.ts';
import { LINES } from './voice.ts';

/** A radar row: bot_radar returns only opportunities he has not decided on yet. */
export type MorningRow = { id: string; title: string; apply_deadline: string | null };
export type StoredPick = { opportunity_id: string; pile: Pile };

const HOT_MS = 72 * 3600 * 1000;

/** The morning message: how many per pile today, the one that burns, and a button into the Mini App. */
export function morningMessage(stored: StoredPick[], rows: MorningRow[], appUrl: string, now: Date): { text: string; keyboard: Button[][] } {
  const byId = new Map(rows.map((r) => [r.id, r]));
  // A portion claimed by the app after midnight may already be swiped; those cards are off the radar.
  const picks = stored.filter((p) => byId.has(p.opportunity_id));
  const counts = PILES.map((pile) => ({ pile, n: picks.filter((p) => p.pile === pile).length }));
  const burning = picks
    .map((p) => byId.get(p.opportunity_id))
    .filter((r): r is MorningRow => Boolean(r?.apply_deadline))
    .map((r) => ({ r, left: Date.parse(r.apply_deadline ?? '') - now.getTime() }))
    .filter(({ left }) => left > 0 && left < HOT_MS)
    .sort((a, b) => a.left - b.left)[0];
  const text = LINES.bot.morning(counts, burning?.r.title ?? null);
  return { text, keyboard: picks.length ? [[{ text: LINES.bot.open, web_app: { url: appUrl } }]] : [] };
}
