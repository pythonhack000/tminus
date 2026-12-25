import { BROWSER_UA, type ScannedItem, type Source } from './types.ts';

const MONTHS: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
// Devpost lists only the date. 05:00 UTC is the start of that day in US Eastern time, earlier than
// any US-time deadline on that date, so reminders err on the early side.
const DAY_START_UTC_HOUR = 5;
const MAX_PAGES = 25;

type DevpostHackathon = {
  title: string;
  url: string;
  organization_name?: string | null;
  displayed_location?: { location?: string };
  submission_period_dates?: string;
  open_state?: string;
  invite_only?: boolean;
  prize_amount?: string;
  themes?: { name: string }[];
  registrations_count?: number;
  thumbnail_url?: string | null;
};

/** "Oct 30 - Dec 04, 2026" | "Nov 11 - 30, 2026" | "Nov 11, 2026 - Jan 11, 2027" -> ISO of the end date. */
export function devpostEndDate(range: string): string | null {
  const end = range.split(' - ')[1]?.trim();
  if (!end) return null;
  const full = end.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  const sameMonth = end.match(/^(\d{1,2}), (\d{4})$/);
  let month: number | undefined;
  let day: number;
  let year: number;
  if (full) {
    month = MONTHS[full[1]];
    day = Number(full[2]);
    year = Number(full[3]);
  } else if (sameMonth) {
    month = MONTHS[range.trim().slice(0, 3)];
    day = Number(sameMonth[1]);
    year = Number(sameMonth[2]);
  } else {
    return null;
  }
  if (month === undefined) return null;
  return new Date(Date.UTC(year, month, day, DAY_START_UTC_HOUR)).toISOString();
}

/** "$<span ...>100,000</span>" -> 100000; other currencies and zero -> null. */
export function parsePrize(html: string | undefined): number | null {
  if (!html) return null;
  const text = html.replace(/<[^>]*>/g, '').trim();
  if (!text.startsWith('$')) return null;
  const value = Number(text.slice(1).replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** The list carries a 200 px square, the full picture lies next to it. The stock placeholder is not a cover. */
export const devpostCover = (thumb: string | null | undefined): string | null =>
  thumb?.includes('/challenge_thumbnails/') ? `https:${thumb.replace(/^https:/, '').replace('/medium_square.', '/original.')}` : null;

export function parseDevpost(body: { hackathons?: DevpostHackathon[] }, now: Date): ScannedItem[] {
  return (body.hackathons ?? []).flatMap((h) => {
    if (h.invite_only || h.displayed_location?.location !== 'Online') return [];
    if (h.open_state && !['open', 'upcoming'].includes(h.open_state)) return [];
    const deadline = h.submission_period_dates ? devpostEndDate(h.submission_period_dates) : null;
    if (deadline && Date.parse(deadline) + 24 * 3600 * 1000 < now.getTime()) return [];
    const themes = (h.themes ?? []).map((t) => t.name);
    return [{
      kind: 'hackathon' as const,
      title: h.title.trim(),
      url: h.url,
      org: h.organization_name ?? null,
      summary: `Devpost lists the deadline date only (${h.submission_period_dates}); check the exact time on the page.`,
      location_country: null,
      mode: 'online' as const,
      apply_deadline: deadline,
      starts_at: null,
      ends_at: null,
      prize_usd: parsePrize(h.prize_amount),
      participants: typeof h.registrations_count === 'number' ? h.registrations_count : null,
      themes,
      cover: devpostCover(h.thumbnail_url),
      source: 'devpost',
    }];
  });
}

export const devpost: Source = {
  name: 'devpost',
  async fetch(now) {
    const items: ScannedItem[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(`https://devpost.com/api/hackathons?status[]=upcoming&status[]=open&page=${page}`, {
        headers: { 'user-agent': BROWSER_UA, accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`devpost page ${page}: HTTP ${res.status}`);
      const body = await res.json();
      if (!body.hackathons?.length) break;
      items.push(...parseDevpost(body, now));
    }
    return items;
  },
};
