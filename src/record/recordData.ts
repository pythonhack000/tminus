import { z } from 'zod';

const project = z.object({ name: z.string(), url: z.url({ protocol: /^https?$/ }) });

/** One row of public_record(); parsed because this page is public and renders links from the database. */
export const recordEntry = z.object({
  title: z.string(),
  url: z.url({ protocol: /^https?$/ }),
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
