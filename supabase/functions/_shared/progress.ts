import { sayDushanbe } from './time.ts';
import { z } from 'zod';

export const STARTER_LEVELS = ['simple', 'medium', 'hard'] as const;
export type StarterLevel = (typeof STARTER_LEVELS)[number];
const STARTER_LEVEL_LABEL: Record<StarterLevel, string> = {
  simple: 'Simple: one person, 2 to 4 weeks',
  medium: 'Medium: one person, 2 to 3 months',
  hard: 'Hard: a team or a year',
};

/** The Russian copy of an idea's text; a key left out shows the English one. */
// Russian runs about a third longer than English, so the limits are looser than the English fields'.
export const ideaRu = z.object({
  title: z.string().trim().min(1).max(200),
  pitch: z.string().trim().max(3000),
  niche: z.string().trim().max(160),
  edge: z.string().trim().max(1500),
  next_step: z.string().trim().max(1000),
  signal: z.string().trim().max(200),
  adaptation: z.string().trim().max(2000),
  fit: z.string().trim().max(1000),
}).partial().strict();
export type IdeaRu = z.infer<typeof ideaRu>;

const step = z.object({
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
  evidence: z.string().trim().max(300).optional(),
  due_at: z.iso.datetime({ offset: true }).nullish(),
});

export const progressBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('radar'), limit: z.number().int().min(1).max(100).default(10) }),
  z.object({
    action: z.literal('apply'),
    track_id: z.guid(),
    project_path: z.string().startsWith('/').max(500).nullable(),
    steps: z.array(step).min(1).max(40),
    // The nightly check sets this: it may tick steps but never untick what an agent reported.
    keep_done: z.boolean().default(false),
    // An agent's real plan replaces the bot's template steps it did not keep (only untouched ones).
    replace_template: z.boolean().default(false),
  }),
  z.object({
    action: z.literal('close'),
    track_id: z.guid(),
    outcome: z.enum(['submitted', 'dropped', 'won', 'lost']),
    results_at: z.iso.datetime({ offset: true }).nullish(),
    note: z.string().trim().max(300).optional(),
    prize_usd: z.number().nonnegative().nullish(),
    award: z.string().trim().max(120).nullish(),
  }),
  z.object({
    action: z.literal('applied'),
    track_id: z.guid(),
    // Where it was sent (site or channel) and which CV went, so the funnel can compare them.
    via: z.string().trim().min(1).max(60),
    cv: z.string().trim().min(1).max(60).nullish(),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('reply'),
    track_id: z.guid(),
    response: z.enum(['silence', 'replied', 'interview', 'offer', 'rejected']),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({ action: z.literal('funnel') }),
  // He picked it himself in chat: put it on his board like the bot's «Участвую» does.
  z.object({ action: z.literal('pick'), opportunity_id: z.guid() }),
  z.object({
    action: z.literal('projects'),
    track_id: z.guid(),
    // Shown on the public track record; only http(s) links, so the page never renders a script URL.
    projects: z.array(z.object({
      name: z.string().trim().min(1).max(80),
      url: z.url({ protocol: /^https?$/ }).optional(),
      // One plain sentence on what it does, for recruiters reading the public record.
      summary: z.string().trim().min(1).max(160).optional(),
    })).max(10).optional(),
    public: z.boolean().optional(),
  }),
  // A quick product idea from a Claude session; it lands in the idea atlas as a spark.
  z.object({
    action: z.literal('idea'),
    title: z.string().trim().min(1).max(120),
    pitch: z.string().trim().max(2000).optional(),
    niche: z.string().trim().max(80).optional(),
  }),
  // The projects on his Mac, as each session left them. A field that is not sent stays as it is in the atlas.
  z.object({
    action: z.literal('atlas'),
    items: z.array(z.object({
      project: z.string().trim().regex(/^[\w.-]+$/).max(80),
      title: z.string().trim().min(1).max(120).optional(),
      pitch: z.string().trim().min(1).max(600).optional(),
      status: z.enum(['spark', 'research', 'building', 'launched', 'shelved']).optional(),
      state: z.string().trim().max(400).optional(),
      next: z.string().trim().max(300).optional(),
      // An empty one says the blocker is gone.
      blocker: z.string().trim().max(300).optional(),
      live: z.url({ protocol: /^https?$/ }).max(500).optional(),
      words: z.array(z.string().trim().min(3).max(40)).max(12).optional(),
      at: z.iso.datetime({ offset: true }).optional(),
    })).min(1).max(60),
  }),
  // Demand check from a session: owners asked and owners who said yes, for the idea whose title contains query.
  z.object({
    action: z.literal('idea_demand'),
    query: z.string().trim().min(2).max(120),
    asked: z.number().int().min(0).max(10000),
    yes: z.number().int().min(0).max(10000),
    // Monthly price in somoni each owner who said yes would pay; replaces the list when sent.
    prices: z.array(z.number().min(0).max(1_000_000)).max(10000).optional(),
  })
    .refine((r) => r.yes <= r.asked, { message: 'yes cannot be more than asked', path: ['yes'] })
    .refine((r) => !r.prices || r.prices.length <= r.yes, { message: 'one price per owner who said yes at most', path: ['prices'] }),
  // Start building: the idea becomes a track with dated steps. Refused below three yes.
  z.object({ action: z.literal('idea_start'), query: z.string().trim().min(2).max(120), launch: z.iso.datetime({ offset: true }).optional() }),
  // The scout's finds Claude has not adapted yet.
  z.object({ action: z.literal('ideas_pending'), limit: z.number().int().min(1).max(50).default(15) }),
  // Claude's review of one find: how to make it for Dushanbe, or dismiss it for good.
  z.object({
    action: z.literal('idea_review'),
    id: z.guid(),
    dismiss: z.boolean().default(false),
    score: z.number().int().min(0).max(100).optional(),
    niche: z.string().trim().max(80).optional(),
    fit: z.string().trim().max(600).optional(),
    adaptation: z.string().trim().min(1).max(1200).optional(),
    donor_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
    design_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
    ru: ideaRu.optional(),
  }).refine((r) => r.dismiss || r.adaptation, { message: 'send an adaptation or dismiss: true', path: ['adaptation'] }),
  // What Part E remixes from: the catalogue, donors the scout found, his niches, and titles already in the atlas.
  z.object({ action: z.literal('ideas_atlas') }),
  // New ideas Claude made by crossing a Dushanbe niche with a donor, or found on the open web; few and fully spelled out.
  z.object({
    action: z.literal('idea_remix'),
    items: z.array(z.object({
      title: z.string().trim().min(1).max(120),
      pitch: z.string().trim().min(1).max(2000),
      niche: z.string().trim().min(1).max(80),
      adaptation: z.string().trim().min(1).max(1200),
      score: z.number().int().min(0).max(100),
      fit: z.string().trim().max(600).optional(),
      signal: z.string().trim().max(120).optional(),
      donor_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
      design_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
      // Set when the idea came from a page on the web (Part F); a remix of the atlas has none.
      source_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
      ru: ideaRu.optional(),
    })).min(1).max(3),
  }),
  // Starters: the best ideas Claude notices anywhere in the world, simple or hard, that nobody has built
  // or everyone built badly. Shared and read-only on the screen; the owner takes one into his ideas.
  z.object({
    action: z.literal('idea_starter'),
    items: z.array(z.object({
      title: z.string().trim().min(1).max(120),
      pitch: z.string().trim().min(1).max(2000),
      niche: z.string().trim().min(1).max(80),
      gap: z.string().trim().min(1).max(600),
      first_step: z.string().trim().min(1).max(300),
      level: z.enum(STARTER_LEVELS),
      source_url: z.url({ protocol: /^https?$/ }).max(500).optional(),
      ru: ideaRu.optional(),
    })).min(1).max(2),
  }),
  // Atlas cards still without Russian text: starters and his live ideas, dismissed ones left out.
  z.object({ action: z.literal('ideas_ru_pending'), limit: z.number().int().min(1).max(50).default(20) }),
  // Russian text for atlas cards, written by Claude.
  z.object({
    action: z.literal('idea_ru'),
    items: z.array(z.object({ id: z.guid(), ru: ideaRu.refine((r) => Object.keys(r).length > 0, 'send at least one field') })).min(1).max(20),
  }),
]);

/** How big a starter is, shown on the card so simple and hard ideas sit side by side. */
export function starterSignal(level: StarterLevel): string {
  return STARTER_LEVEL_LABEL[level];
}

/** The Telegram line after Claude closes a track past its deadline. */
export function closeNote(
  title: string, outcome: 'submitted' | 'dropped' | 'won' | 'lost', resultsAt: string | null, stalled: string | null,
  prizeUsd: number | null = null, award: string | null = null,
): string {
  if (outcome === 'won') {
    const parts = [award, prizeUsd ? `$${prizeUsd.toLocaleString('en-US')}` : null].filter(Boolean);
    return `${title}: ВЫИГРАЛ${parts.length ? `. ${parts.join(', ')}` : ''}`;
  }
  if (outcome === 'lost') return `${title}: не прошёл. Записано в счёт`;
  if (outcome === 'submitted') {
    return `${title}: сдано, ждём результатов. ${resultsAt ? `Объявят ${sayDushanbe(resultsAt)}` : 'Дата объявления не найдена'}`;
  }
  return `${title}: брошено. ${stalled ? `Слился на шаге «${stalled}»` : 'Шагов не было'}`;
}

type Result = { title: string; done: boolean; changed: boolean; due?: string | null };

/** One Telegram message when a report moved something (steps done, or a new plan), otherwise null. */
export function progressNote(title: string, results: Result[]): string | null {
  const newlyDone = results.filter((r) => r.changed && r.done).map((r) => r.title);
  const planned = results.filter((r) => r.changed && !r.done);
  if (!newlyDone.length && !planned.length) return null;
  const done = results.filter((r) => r.done).length;
  const total = `Сделано ${done}/${results.length}`;
  if (planned.length) {
    const lines = planned.map((r) => `- ${r.title}${r.due ? `, до ${sayDushanbe(r.due)}` : ''}`);
    const head = newlyDone.length ? `${title}: готово ${newlyDone.join(', ')}; новый план` : `${title}: новый план`;
    return [head, ...lines, total].join('\n');
  }
  const open = results.filter((r) => !r.done).map((r) => r.title);
  return `${title}: готово ${newlyDone.join(', ')}. ${total}${open.length ? `, осталось: ${open.join(', ')}` : ', всё готово'}`;
}

const RESPONSE_NOTE: Record<string, string> = {
  silence: 'тишина после follow-up', replied: 'ответили', interview: 'позвали на интервью', offer: 'ОФФЕР', rejected: 'отказ',
};

/** The Telegram line after an application is sent or an answer comes back. */
export function applicationNote(title: string, change: { via: string } | { response: string }): string {
  if ('via' in change) return `${title}: отклик ушёл через ${change.via}. Через 7 дней напомню про follow-up`;
  return `${title}: ${RESPONSE_NOTE[change.response] ?? change.response}. Записано в отклики`;
}
