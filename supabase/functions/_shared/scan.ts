import { normalizeUrl, opportunityInput } from './opportunity.ts';
import type { ScannedItem } from './sources/types.ts';

export const BROKEN_AFTER_RUNS = 3;

/** Normalize urls, drop invalid items, keep the first item per url. */
export function prepareItems(items: ScannedItem[]): ScannedItem[] {
  const byUrl = new Map<string, ScannedItem>();
  for (const raw of items) {
    let url: string;
    try {
      url = normalizeUrl(raw.url);
    } catch {
      continue;
    }
    const candidate = { ...raw, url, title: raw.title.trim() };
    if (!opportunityInput.safeParse(candidate).success || byUrl.has(url)) continue;
    byUrl.set(url, candidate);
  }
  return [...byUrl.values()];
}

type Run = { source: string; found: number; error: string | null };

/** Sources whose last N runs (newest first) all found nothing or failed. */
export function brokenSources(runsNewestFirst: Run[]): string[] {
  const bySource = new Map<string, Run[]>();
  for (const run of runsNewestFirst) bySource.set(run.source, [...(bySource.get(run.source) ?? []), run]);
  return [...bySource.entries()]
    .filter(([, runs]) => runs.length >= BROKEN_AFTER_RUNS && runs.slice(0, BROKEN_AFTER_RUNS).every((r) => r.found === 0))
    .map(([source]) => source);
}

/** One Telegram message per scan, or null when there is nothing worth saying. */
export function scanMessage(inserted: number, broken: string[]): string | null {
  const lines = [
    inserted > 0 ? `Radar: ${inserted} new since the last scan.` : null,
    ...broken.map((s) => `${s} returned nothing for ${BROKEN_AFTER_RUNS} runs. The adapter may need a fix.`),
  ].filter((l): l is string => Boolean(l));
  return lines.length ? ['T-minus', ...lines].join('\n') : null;
}
