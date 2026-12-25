import { BROWSER_UA, type ScannedItem, type Source } from './types.ts';

const WINDOW_DAYS = 60;
const LIMIT = 100;
// Restrictions where a solo student from Tajikistan can take part; Prequalified, High-school and invite-only are out.
const ALLOWED = new Set(['Open', 'Individual', 'Casual', 'Academic']);

type CtftimeEvent = {
  title: string;
  ctftime_url: string;
  url?: string;
  start: string;
  finish: string;
  onsite: boolean;
  format?: string;
  restrictions?: string;
  weight?: number;
  participants?: number;
  prizes?: string;
  logo?: string | null;
};

/** The largest US-dollar amount in free-form prize text ("$1,000", "USD 512"). */
export function parseCtfPrize(text: string | undefined): number | null {
  if (!text) return null;
  const amounts = [...text.matchAll(/(?:\$|USD)\s*([\d][\d,]*)/gi)].map((m) => Number(m[1].replace(/,/g, '')));
  const best = Math.max(0, ...amounts.filter(Number.isFinite));
  return best > 0 ? best : null;
}

export function parseCtftime(events: CtftimeEvent[], now: Date): ScannedItem[] {
  return events.flatMap((e) => {
    if (e.onsite || !ALLOWED.has(e.restrictions ?? '') || Date.parse(e.start) < now.getTime()) return [];
    const weight = e.weight && e.weight > 0 ? `, CTFtime weight ${Math.round(e.weight)}` : '';
    return [{
      kind: 'hackathon' as const,
      title: e.title.trim(),
      url: e.ctftime_url,
      org: null,
      summary: `${e.format ?? 'CTF'} capture-the-flag, ${e.restrictions}${weight}. Registration usually stays open until the start.`,
      location_country: null,
      mode: 'online' as const,
      apply_deadline: e.start,
      starts_at: e.start,
      ends_at: e.finish,
      prize_usd: parseCtfPrize(e.prizes),
      participants: e.participants && e.participants > 0 ? e.participants : null,
      themes: ['CTF', 'Security', ...(e.format ? [e.format] : [])],
      cover: e.logo?.startsWith('https://') ? e.logo : null,
      source: 'ctftime',
    }];
  });
}

export const ctftime: Source = {
  name: 'ctftime',
  async fetch(now) {
    const start = Math.floor(now.getTime() / 1000);
    const finish = start + WINDOW_DAYS * 86400;
    const res = await fetch(`https://ctftime.org/api/v1/events/?limit=${LIMIT}&start=${start}&finish=${finish}`, {
      headers: { 'user-agent': BROWSER_UA, accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`ctftime: HTTP ${res.status}`);
    return parseCtftime(await res.json(), now);
  },
};
