import { z } from 'zod';

const TRACKING_PARAMS = /^(utm_.*|ref|fbclid|gclid|mc_cid|mc_eid)$/i;

export function normalizeUrl(raw: string): string {
  const u = new URL(raw.trim());
  u.protocol = 'https:';
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) u.searchParams.delete(key);
  }
  const path = u.pathname.replace(/\/+$/, '');
  const query = u.searchParams.toString();
  return `https://${u.host}${path}${query ? `?${query}` : ''}`;
}

const isoDate = z.iso.datetime({ offset: true });
const citizenships = z.array(z.string().length(2).toUpperCase());

/** Null means "the page does not say": the key is dropped, exactly as if it were left out. */
const withoutNulls = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null))
    : value;

export const requirementsInput = z.preprocess(withoutNulls, z
  .object({
    citizenships_allowed: citizenships,
    citizenships_excluded: citizenships,
    students_only: z.boolean(),
    min_year: z.number().int(),
    max_year: z.number().int(),
    english_cert_required: z.boolean(),
    age_min: z.number().int(),
    age_max: z.number().int(),
    team_size: z.string(),
  })
  .partial());

/** `requirements: null` means none given; dropping the key keeps stored requirements on the update path. */
const withoutNullRequirements = (value: unknown) => {
  if (!value || typeof value !== 'object' || (value as { requirements?: unknown }).requirements !== null) return value;
  const { requirements: _none, ...rest } = value as Record<string, unknown>;
  return rest;
};

/** What a card tells him, in Russian. win_usd is the money of the prize he can really take, null when it is not money. */
export const briefInput = z.object({
  about: z.string().trim().min(1).max(320),
  prizes: z.array(z.string().trim().min(1).max(90)).max(6).default([]),
  aim: z.string().trim().min(1).max(160).nullish().transform((v) => v ?? null),
  win_usd: z.number().nonnegative().nullish().transform((v) => v ?? null),
});
export type Brief = z.infer<typeof briefInput>;

export const opportunityInput = z.preprocess(withoutNullRequirements, z
  .object({
    kind: z.enum(['hackathon', 'job', 'internship', 'summer_school', 'fellowship', 'conference', 'course', 'credits', 'other']),
    title: z.string().trim().min(1).max(300),
    org: z.string().max(200).nullish(),
    url: z.url({ protocol: /^https?$/ }),
    summary: z.string().max(2000).nullish(),
    location_country: z.string().max(100).nullish(),
    mode: z.enum(['online', 'onsite', 'hybrid']).nullish(),
    apply_deadline: isoDate.nullish(),
    starts_at: isoDate.nullish(),
    ends_at: isoDate.nullish(),
    funding: z.enum(['fully_funded', 'partial', 'free', 'paid']).nullish(),
    cost_estimate_usd: z.number().nonnegative().nullish(),
    prize_usd: z.number().nonnegative().nullish(),
    participants: z.number().int().nonnegative().nullish(),
    themes: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    requirements: requirementsInput.optional(),
    cover: z.url({ protocol: /^https$/ }).max(500).nullish(),
    brief: briefInput.optional(),
    source: z.string().max(100).nullish(),
    status: z.enum(['open', 'closed', 'unknown']).optional(),
    verdict: z.enum(['yes', 'maybe', 'no']).optional(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .refine((o) => !o.verdict || !!o.reason, { message: 'verdict needs a reason', path: ['reason'] }));

export type OpportunityInput = z.infer<typeof opportunityInput>;

export const ingestBody = z.object({ items: z.array(opportunityInput).min(1).max(200) });

export type Envelope<T> = { success: true; data: T; error: null } | { success: false; data: null; error: string };

export const ok = <T>(data: T): Envelope<T> => ({ success: true, data, error: null });
export const fail = (error: string): Envelope<never> => ({ success: false, data: null, error });

/** Constant-time string compare for shared-secret headers. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Deadline after the owner's override: a present key wins even when it is null (cleared by hand). */
export function effectiveDeadline(fields: Record<string, unknown>, catalogue: string | null): string | null {
  return 'apply_deadline' in fields ? ((fields.apply_deadline as string | null) ?? null) : catalogue;
}

/** A routine's end-of-run summary, relayed to the owner's Telegram. */
export const notifyBody = z.object({ text: z.string().trim().min(1).max(3000) });
