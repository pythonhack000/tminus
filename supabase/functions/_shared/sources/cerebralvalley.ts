import { largestUsd } from './prize.ts';
import { BROWSER_UA, type ScannedItem, type Source } from './types.ts';

// The public API behind cerebralvalley.ai/events. Meta ran its Global AI Developer Hackathon here (October 2026).
const API = 'https://api.cerebralvalley.ai/v1/public/event/pull';
const PAGE_SIZE = 100;
const MAX_PAGES = 8;
// Online hackathons often run for weeks, so look back far enough to catch ones already under way.
const LOOKBACK_DAYS = 45;
// Shorter "hackathons" are talks and Q&A streams mislabelled by their hosts.
const MIN_HOURS = 6;
const REMOTE = new Set(['remote', 'online', 'virtual']);
const HACKATHON_NAME = /hack|buildathon|build challenge/i;
const NOT_A_HACKATHON = /demo day|after ?party|meetup/i;

type CvEvent = {
  name: string;
  url: string;
  startDateTime: string;
  endDateTime: string;
  location?: string | null;
  type?: string | null;
  descriptionSummary?: string | null;
  status?: string | null;
};

/** The API sends "2026-12-21 07:59:00" with no zone; the site reads it as UTC. */
export function cvUtc(raw: string): string | null {
  const ms = Date.parse(/(?:[zZ]|[+-]\d\d:?\d\d)$/.test(raw) ? raw : `${raw.trim().replace(' ', 'T')}Z`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

export function parseCerebralValley(body: { events?: CvEvent[] }, now: Date): ScannedItem[] {
  return (body.events ?? []).flatMap((e) => {
    if (!REMOTE.has((e.location ?? '').trim().toLowerCase())) return [];
    if (e.type !== 'HACKATHON' && !HACKATHON_NAME.test(e.name)) return [];
    if (NOT_A_HACKATHON.test(e.name)) return [];
    const startsAt = cvUtc(e.startDateTime);
    const endsAt = cvUtc(e.endDateTime);
    if (!startsAt || !endsAt) return [];
    const end = Date.parse(endsAt);
    if (end < now.getTime() || end - Date.parse(startsAt) < MIN_HOURS * 3600 * 1000) return [];
    return [{
      kind: 'hackathon' as const,
      title: e.name.trim(),
      url: e.url,
      org: null,
      summary: e.descriptionSummary?.trim() || null,
      location_country: null,
      mode: 'online' as const,
      apply_deadline: endsAt,
      starts_at: startsAt,
      ends_at: endsAt,
      prize_usd: largestUsd(`${e.name} ${e.descriptionSummary ?? ''}`),
      participants: null,
      themes: ['AI'],
      source: 'cerebralvalley',
    }];
  });
}

export const cerebralvalley: Source = {
  name: 'cerebralvalley',
  async fetch(now) {
    const since = new Date(now.getTime() - LOOKBACK_DAYS * 86400 * 1000).toISOString();
    const items: ScannedItem[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const query = new URLSearchParams({
        approved: 'true',
        locations: 'Remote',
        startDateTime: since,
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
      });
      const res = await fetch(`${API}?${query}`, { headers: { 'user-agent': BROWSER_UA, accept: 'application/json' } });
      if (!res.ok) throw new Error(`cerebralvalley page ${page}: HTTP ${res.status}`);
      const body = await res.json();
      items.push(...parseCerebralValley(body, now));
      if ((body.events?.length ?? 0) < PAGE_SIZE) break;
    }
    return items;
  },
};
