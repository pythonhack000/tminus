import type { Button } from './bot.ts';
import { PILES, type Pile } from './today.ts';
import { LINES } from './voice.ts';

export type MorningRow = { id: string; title: string; apply_deadline: string | null };
export type StoredPick = { opportunity_id: string; pile: Pile };

const HOT_MS = 72 * 3600 * 1000;

/** The morning message: how many per pile today, the one that burns, and a button into the Mini App. */
export function morningMessage(picks: StoredPick[], rows: MorningRow[], appUrl: string, now: Date): { text: string; keyboard: Button[][] } {
  const counts = PILES.map((pile) => ({ pile, n: picks.filter((p) => p.pile === pile).length }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const burning = picks
    .map((p) => byId.get(p.opportunity_id))
    .filter((r): r is MorningRow => Boolean(r?.apply_deadline))
    .map((r) => ({ r, left: Date.parse(r.apply_deadline ?? '') - now.getTime() }))
    .filter(({ left }) => left > 0 && left < HOT_MS)
    .sort((a, b) => a.left - b.left)[0];
  const text = LINES.bot.morning(counts, burning?.r.title ?? null);
  return { text, keyboard: picks.length ? [[{ text: LINES.bot.open, web_app: { url: appUrl } }]] : [] };
}
