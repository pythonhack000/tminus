import { z } from 'zod';

const httpUrl = z.url({ protocol: /^https?$/ });
const project = z.object({ name: z.string(), url: httpUrl.nullish().catch(null), summary: z.string().nullish() });
export type Project = z.infer<typeof project>;

/** Who the record belongs to; only shown when the owner set it. */
export const owner = z.object({
  name: z.string().min(1),
  links: z.array(z.object({ label: z.string(), url: httpUrl })).catch([]),
});
export type Owner = z.infer<typeof owner>;

/** One row of public_record(); parsed because this page is public and renders links from the database. */
export const recordEntry = z.object({
  title: z.string(),
  url: httpUrl,
  kind: z.string(),
  year: z.number().int(),
  outcome: z.enum(['won', 'submitted']),
  award: z.string().nullable(),
  prize_usd: z.coerce.number().nullable(),
  projects: z.array(project).catch([]),
});
export type RecordEntry = z.infer<typeof recordEntry>;

export const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

export function headline(entries: RecordEntry[]): { entered: number; won: number; prize: string } {
  const wins = entries.filter((e) => e.outcome === 'won');
  return { entered: entries.length, won: wins.length, prize: usd(wins.reduce((sum, e) => sum + (e.prize_usd ?? 0), 0)) };
}

/** Entries grouped by year, newest year first; order inside a year is kept as the database sent it. */
export function byYear(entries: RecordEntry[]): [number, RecordEntry[]][] {
  const years = [...new Set(entries.map((e) => e.year))].sort((a, b) => b - a);
  return years.map((y) => [y, entries.filter((e) => e.year === y)]);
}

export function outcomeLabel(e: RecordEntry): string {
  if (e.outcome !== 'won') return 'Submitted';
  const details = [e.award, e.prize_usd ? usd(e.prize_usd) : null].filter(Boolean).join(', ');
  return details ? `Won ${details}` : 'Won';
}
