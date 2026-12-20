import { largestUsd } from './prize.ts';
import { BROWSER_UA, type ScannedItem, type Source } from './types.ts';

// Starfield Labs is lablab.ai renamed; lablab.ai/ai-hackathons redirects here.
const ORIGIN = 'https://starfieldlabs.ai';
const ONLINE_MODES = new Set(['https://schema.org/OnlineEventAttendanceMode', 'https://schema.org/MixedEventAttendanceMode']);

export type StarfieldCard = { url: string; title: string; summary: string | null; prize_usd: number | null };
export type StarfieldEvent = { starts_at: string | null; ends_at: string | null; online: boolean };

const decode = (s: string) =>
  s.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Cards on /ai-hackathons that still take sign-ups: they carry a Join button, ended ones do not. */
export function parseStarfieldList(html: string): StarfieldCard[] {
  return [...html.matchAll(/<article[\s\S]*?<\/article>/g)].flatMap(([card]) => {
    if (!/aria-label="Join /.test(card)) return [];
    const link = card.match(/<a href="(\/ai-hackathons\/[^"]+)">([\s\S]*?)<\/a>/);
    if (!link) return [];
    const summary = card.match(/data-slot="meta"[^>]*>([\s\S]*?)<\/p>/)?.[1];
    const prize = card.match(/>(?:Prize pool|Top prize)<\/span>([\s\S]*?)<\/p>/)?.[1];
    return [{
      url: `${ORIGIN}${link[1]}`,
      title: decode(link[2]),
      summary: summary ? decode(summary) || null : null,
      prize_usd: prize ? largestUsd(decode(prize)) : null,
    }];
  });
}

/** Exact dates and attendance mode from the schema.org Event block on a hackathon page. */
export function parseStarfieldEvent(html: string): StarfieldEvent | null {
  for (const [, raw] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let ld: { '@type'?: string; startDate?: string; endDate?: string; eventAttendanceMode?: string };
    try {
      ld = JSON.parse(raw);
    } catch {
      continue;
    }
    if (ld['@type'] !== 'Event') continue;
    return { starts_at: ld.startDate ?? null, ends_at: ld.endDate ?? null, online: ONLINE_MODES.has(ld.eventAttendanceMode ?? '') };
  }
  return null;
}

export function starfieldItem(card: StarfieldCard, event: StarfieldEvent, now: Date): ScannedItem | null {
  if (!event.online) return null;
  if (event.ends_at && Date.parse(event.ends_at) < now.getTime()) return null;
  return {
    kind: 'hackathon',
    title: card.title,
    url: card.url,
    org: null,
    summary: card.summary,
    location_country: null,
    mode: 'online',
    apply_deadline: event.ends_at,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    prize_usd: card.prize_usd,
    participants: null,
    themes: ['AI'],
    source: 'starfield',
  };
}

async function page(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'user-agent': BROWSER_UA, accept: 'text/html' } });
  if (!res.ok) throw new Error(`starfield ${url}: HTTP ${res.status}`);
  return res.text();
}

export const starfield: Source = {
  name: 'starfield',
  async fetch(now) {
    const items: ScannedItem[] = [];
    for (const card of parseStarfieldList(await page(`${ORIGIN}/ai-hackathons`))) {
      const event = parseStarfieldEvent(await page(card.url));
      const item = event && starfieldItem(card, event, now);
      if (item) items.push(item);
    }
    return items;
  },
};
