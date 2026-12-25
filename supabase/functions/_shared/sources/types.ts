/** What a source adapter returns; validated with `opportunityInput` before it is saved. */
export type ScannedItem = {
  kind: 'hackathon';
  title: string;
  url: string;
  org: string | null;
  summary: string | null;
  location_country: string | null;
  mode: 'online';
  apply_deadline: string | null;
  starts_at: string | null;
  ends_at: string | null;
  prize_usd: number | null;
  participants: number | null;
  themes: string[];
  /** The event's own picture. */
  cover?: string | null;
  source: string;
};

export type Source = {
  name: string;
  fetch: (now: Date) => Promise<ScannedItem[]>;
};

export const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
