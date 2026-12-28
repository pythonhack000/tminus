import { WEEK_PLAN, weekPlan, type WeekPlan } from '../../supabase/functions/_shared/moves';
import { studied, type Answer, type Solver } from '../../supabase/functions/_shared/study';
import { LINES, sayStep } from '../../supabase/functions/_shared/voice';
import { z } from 'zod';
import { heapOf, pileOf, type Heap } from '../../supabase/functions/_shared/today';
import { safeHref } from '../lib/ideaModel';
import type { Brief } from '../../supabase/functions/_shared/opportunity';
import type { Milestone, MyOpportunity, OppKind, TrackStatus } from '../lib/types';
import type { Note as NoteRow } from '../life/model';
import type { TodayCard } from '../life/today';

// Server rows turned into the shapes the screens were drawn with (st.x in main.jsx). Every value here
// comes from the database; nothing is invented when a row is missing.

const TZ = 'Asia/Dushanbe';
const DAY_MS = 864e5;
const num = (n: number) => Math.round(n).toLocaleString('ru-RU');
const upper1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A calendar day in Dushanbe, YYYY-MM-DD. */
export const dayOf = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms));
/** Midnight of a calendar day in Dushanbe. */
export const msOfDay = (day: string) => Date.parse(`${day}T00:00:00+05:00`);

/** Keys the screens can open without: they start empty and fill when the server answers. */
export const LATE_KEYS: readonly ServerKey[] = ['studies'];
/** The store keys that come from the server; greeted and history stay on the phone. */
export const SERVER_KEYS = [
  'opps', 'decided', 'later', 'tracks', 'stats', 'notes', 'ideas', 'finds', 'incomes', 'play', 'holdings', 'drafts', 'week', 'settings', 'marks', 'board', 'shots', 'studies',
] as const;
export type ServerKey = (typeof SERVER_KEYS)[number];

export type Cat = TodayCard['pile'];
const KIND: Record<OppKind, string> = {
  hackathon: 'Хакатон', job: 'Работа', internship: 'Стажировка', summer_school: 'Школа', fellowship: 'Фелловшип',
  conference: 'Конференция', course: 'Курс', credits: 'Халява', other: 'Возможность', product: 'Продукт',
};

export type Opp = {
  id: string; trackId: string | null; cat: Cat; heap: Heap; kind: string; t: string; o: string; usd: number | null;
  lead: string; sub: string; facts: TodayCard['facts']; dl: string | null; u: string; s: string; odds: [value: string, of: string][]; cover: string | null; brief: Brief | null;
};

const PRIZE = /^приз /;
const SHARE = 'на участника', EACH = 'на брата';
const ODDS = /^(?:всего )?(\$?[\d.,]+k?) (на участника|участник\S*)/;
/** The chances in numbers, out of her reasons: the share of the prize and how many are in. */
export const oddsOf = (why: string[]): Opp['odds'] => why.flatMap((w): Opp['odds'] => { const m = w.match(ODDS); return m ? [[m[1], m[2] === SHARE ? EACH : m[2]]] : []; });

/** A card of the stack: the prize in dollars leads on hackathons, the main fact of the kind leads elsewhere. */
export function toOpp(card: TodayCard, o: MyOpportunity, rate: number): Opp {
  const usd = card.pile === 'hack' && o.prize_usd ? o.prize_usd : null;
  // The crowd is already among the odds, and the format stands beside the prize.
  const format = usd ? card.facts.find((f) => f.label === LINES.card.format)?.value : undefined;
  const facts = card.facts.filter((f) => f.label !== LINES.card.crowd && f.value !== format && (usd !== null || f.value !== o.org));
  const words = card.why.filter((w) => !ODDS.test(w) && !PRIZE.test(w));
  // Once it is known which prize he is after, that sum counts, and the pot divided by the crowd says nothing.
  const win = o.brief?.win_usd ?? 0, odds = oddsOf(card.why);
  return {
    id: card.id, trackId: o.track_id, cat: card.pile, heap: heapOf(o), kind: KIND[card.kind], t: card.title, o: card.org ?? '',
    usd, lead: usd ? `$${num(usd)}` : card.headline ?? KIND[card.kind],
    sub: usd ? [win ? card.org : `≈ ${num(usd * rate)} сомони`, format].filter(Boolean).join(', ') : card.org ?? '',
    facts,
    dl: card.deadline, u: card.url ?? '', s: words.length ? `${upper1(words.join(', '))}.` : '',
    odds: win ? [[num(win * rate), 'сомони нам'], ...odds.filter(([, of]) => of !== EACH)] : odds, cover: o.cover ?? null, brief: o.brief ?? null,
  };
}

/**
 * A closed step says when and by whom: `ai` is a report from a Claude session or the nightly check, `hand` a tick
 * in the app. `note` is the step's evidence: what proves it for a closed step, what to do or what is missing for an open one.
 */
export type StepMark = { at?: number; by?: 'ai' | 'hand'; note?: string; due?: number };
export type Step = [string, boolean, StepMark?];
export type LogLine = { at: number; t: string; note?: string };
export type Result = { won: true; usd: number; award?: string } | { won: false; why?: string };
/** What he sent: its name, its page and a line about it. */
export type Work = { name: string; url?: string; summary?: string };
/** `cat` is there only when the steps are the app's own, `kind` always. `folder` is where the project lives on the Mac. */
/** `now`, `nowAt` and `log` are the AI's own progress reports, newest first; hand ticks are not in them. */
export type Track = {
  id: string; trackId: string; t: string; o: string; u: string; dl: string | null; cat?: Cat; kind: Cat; heap: Heap; stage: number;
  steps: Step[]; stepIds: string[]; draft: string; next?: string; result?: Result; submittedAt?: number; resultsAt?: number;
  now?: string; nowAt?: number; log: LogLine[]; works: Work[]; via?: string; folder?: string; cover?: string;
};
export type PipeRow = {
  id: string; status: TrackStatus; draft: string | null; loss_reason: string | null; stalled_step: string | null;
  prize_won_usd: number | null; applied_at: string | null; results_at: string | null;
  applied_via: string | null; project_path: string | null; award: string | null; award_ru: string | null; projects: Work[];
};
const LOG_LINES = 5;

const STAGE: Partial<Record<TrackStatus, number>> = { want: 0, in_progress: 1, drafting: 2, ready: 2, submitted: 3, accepted: 4, rejected: 4 };

const resultOf = (status: TrackStatus, row: PipeRow): Result | undefined =>
  status === 'accepted' ? { won: true, usd: row.prize_won_usd ?? 0, ...(row.award ? { award: row.award_ru ?? row.award } : {}) }
  : status === 'rejected' ? { won: false, ...(row.loss_reason ? { why: row.loss_reason } : {}) }
  : undefined;

const nextOf = (stage: number, result: Result | undefined) =>
  result?.won ? (result.usd ? `Приз $${num(result.usd)}` : result.award)
  : result ? (result.why ? `Мимо: ${result.why.toLowerCase()}` : undefined)
  : stage === 3 ? 'Ждём итог' : undefined;

const sayOf = (m: Milestone) => sayStep({ say: m.ru?.t, what: m.title });
function noteOf(m: Milestone) {
  const note = m.ru ? m.ru.n : m.evidence?.trim();
  return note ? { note } : {};
}

function stepOf(m: Milestone): Step {
  if (m.done_at) return [sayOf(m), true, { at: Date.parse(m.done_at), by: m.source === 'manual' ? 'hand' : 'ai', ...noteOf(m) }];
  const mark = { ...noteOf(m), ...(m.due_at ? { due: Date.parse(m.due_at) } : {}) };
  return Object.keys(mark).length ? [sayOf(m), false, mark] : [sayOf(m), false];
}

const dueOf = (m: Milestone) => (m.due_at ? Date.parse(m.due_at) : Infinity);
/** Steps with no day go last; two with the same day keep the order they were written in. */
const byDue = (a: Milestone, b: Milestone) => (dueOf(a) === dueOf(b) ? a.sort - b.sort : dueOf(a) - dueOf(b));
const folderOf = (path: string | null) => path?.split('/').filter(Boolean).pop();

/**
 * A taken opportunity on its stage. Its kind's hour estimates apply only when its steps are the app's own
 * template for that kind; steps seeded elsewhere show without hours.
 */
export function toTrack(o: MyOpportunity, row: PipeRow, milestones: Milestone[], templates: Record<Cat, string[]>): Track | null {
  const stage = STAGE[o.track_status];
  if (stage === undefined || !o.track_id) return null;
  const written = milestones.filter((m) => m.track_id === o.track_id).sort((a, b) => a.sort - b.sort);
  const cat = pileOf(o);
  const template = templates[cat];
  const ours = written.length === template.length && written.every((m, i) => m.title === template[i]);
  const own = ours ? written : [...written].sort(byDue);
  const folder = folderOf(row.project_path);
  const result = resultOf(o.track_status, row);
  const log = own.filter((m) => m.done_at && m.source !== 'manual')
    .map((m): LogLine => ({ at: Date.parse(m.done_at!), t: sayOf(m), ...noteOf(m) }))
    .sort((a, b) => b.at - a.at).slice(0, LOG_LINES);
  return {
    id: o.id, trackId: o.track_id, t: o.title, o: o.org ?? '', u: safeHref(o.url) ?? '', dl: o.apply_deadline,
    ...(ours ? { cat } : {}), kind: cat, heap: heapOf(o), works: row.projects, ...(o.cover ? { cover: o.cover } : {}),
    ...(row.applied_via ? { via: row.applied_via } : {}), ...(folder ? { folder } : {}),
    stage, steps: own.map(stepOf), stepIds: own.map((m) => m.id),
    draft: row.draft ?? '', next: nextOf(stage, result), result,
    ...(row.applied_at && stage >= 3 ? { submittedAt: Date.parse(row.applied_at) } : {}),
    ...(row.results_at && stage === 3 ? { resultsAt: Date.parse(row.results_at) } : {}),
    ...(log[0] ? { now: log[0].t, nowAt: log[0].at } : {}), log,
  };
}

export type Stats = {
  taken: number; submitted: number; waiting: number; won: number; lost: number; dropped: number;
  prizesUsd: number; paidUsd: number; misses: [string, number][]; stalls: [string, number][];
};

const tally = (words: (string | null)[]): [string, number][] => {
  const counts = new Map<string, number>();
  for (const w of words.map((x) => x?.trim()).filter(Boolean) as string[]) counts.set(w, (counts.get(w) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'));
};

/** Dollars of an amount. A currency with no rate adds zero: there is nothing to convert it with. */
const usdOf = (amount: number, currency: string, rates: Rates) => {
  if (currency === 'USD') return amount;
  const tjs = currency === 'TJS' ? 1 : rates[currency];
  return tjs && rates.USD ? (amount * tjs) / rates.USD : 0;
};

/**
 * The record from the tracks themselves, counted as the bot's track_stats counts it: submitted is everything
 * that reached the jury, won is accepted (a job offer included). Misses are the reasons he gave, stalls the step
 * a dropped track stopped at. Paid is what has come in of the prizes so far.
 */
export function toStats(rows: PipeRow[], incomes: IncomeRow[], rates: Rates, steps: Milestone[] = []): Stats {
  const sayAs = new Map(steps.flatMap((m) => (m.ru ? [[m.title, m.ru.t] as const] : [])));
  const with_ = (...status: TrackStatus[]) => rows.filter((r) => status.includes(r.status));
  return {
    taken: rows.filter((r) => r.status !== 'new' && r.status !== 'skip').length,
    submitted: with_('submitted', 'accepted', 'rejected').length,
    waiting: with_('submitted').length,
    won: with_('accepted').length,
    lost: with_('rejected').length,
    dropped: with_('dropped').length,
    prizesUsd: with_('accepted').reduce((a, r) => a + (r.prize_won_usd ?? 0), 0),
    paidUsd: incomes.filter((r) => r.kind === 'prize').reduce((a, r) => a + usdOf(r.arrived ? r.amount : r.paid, r.currency, rates), 0),
    misses: tally(rows.map((r) => r.loss_reason)),
    stalls: tally(with_('dropped').map((r) => r.stalled_step && sayStep({ say: sayAs.get(r.stalled_step), what: r.stalled_step }))),
  };
}

export type Theme = 'auto' | 'light' | 'dark';
export type Accent = 'none' | 'nude';
export type Voice = 'loud' | 'quiet' | 'mute';
/**
 * Rates are somoni for one unit. `usd` always has a value (the app's own estimate until he sets one); `rub` and
 * `eur` stay null until he sets them, and money in those currencies is shown apart as having no rate.
 */
export type Settings = {
  theme: Theme; accent: Accent; voice: Voice; goalTjs: number; goalBy: string;
  rates: { usd: number; rub: number | null; eur: number | null };
  weekPlan: WeekPlan;
};
export type SettingsRow = {
  theme: Theme; accent: Accent; voice: Voice; usd_rate: number | null; rub_rate: number | null; eur_rate: number | null;
  goal_amount: number | null; goal_currency: 'TJS' | 'USD' | null; goal_by: string | null;
  week_plan: WeekPlan | null;
};
/** What the app shows before he sets anything: its rate estimate and the cushion the screens were drawn with. */
export type SettingsDefaults = { rate: number; goal: { tjs: number; by: string } };

export function toSettings(row: SettingsRow | null, base: SettingsDefaults): Settings {
  const usd = row?.usd_rate ?? base.rate;
  const amount = row?.goal_amount ?? null;
  return {
    theme: row?.theme ?? 'auto', accent: row?.accent ?? 'none', voice: row?.voice ?? 'loud',
    // A goal kept in dollars (the old screens allowed it) shows in somoni.
    goalTjs: amount === null ? base.goal.tjs : row?.goal_currency === 'USD' ? amount * usd : amount,
    goalBy: row?.goal_by ?? dayOf(Date.parse(base.goal.by)),
    rates: { usd, rub: row?.rub_rate ?? null, eur: row?.eur_rate ?? null },
    weekPlan: row?.week_plan ?? WEEK_PLAN,
  };
}

// Inside the life_settings checks even after numeric(10, 4) rounding, so the database never refuses what the phone let through.
const rateIn = z.number().min(0.0001).max(999);
const isDay = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
};

/** A change from the settings screen. Keys left out stay as they are; `rub` or `eur` set to null forgets that rate. */
export const settingsPatch = z.object({
  theme: z.enum(['auto', 'light', 'dark']),
  accent: z.enum(['none', 'nude']),
  voice: z.enum(['loud', 'quiet', 'mute']),
  goalTjs: z.number().positive().lt(1e12),
  goalBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isDay, 'no such day'),
  rates: z.object({ usd: rateIn, rub: rateIn.nullable(), eur: rateIn.nullable() }).partial().strict(),
  weekPlan,
}).partial().strict();
export type SettingsPatch = z.infer<typeof settingsPatch>;

export function rowOfPatch(p: SettingsPatch): Partial<SettingsRow> {
  return {
    ...(p.theme ? { theme: p.theme } : {}),
    ...(p.accent ? { accent: p.accent } : {}),
    ...(p.voice ? { voice: p.voice } : {}),
    ...(p.goalTjs === undefined ? {} : { goal_amount: p.goalTjs, goal_currency: 'TJS' as const }),
    ...(p.goalBy ? { goal_by: p.goalBy } : {}),
    ...(p.rates?.usd === undefined ? {} : { usd_rate: p.rates.usd }),
    ...(p.rates?.rub === undefined ? {} : { rub_rate: p.rates.rub }),
    ...(p.rates?.eur === undefined ? {} : { eur_rate: p.rates.eur }),
    ...(p.weekPlan ? { week_plan: p.weekPlan } : {}),
  };
}

/** What the screen shows at once, before the server confirms it: a shallow merge, rates merged on their own. */
export const mergeSettings = (s: Settings, p: SettingsPatch): Settings => ({
  theme: p.theme ?? s.theme,
  accent: p.accent ?? s.accent,
  voice: p.voice ?? s.voice,
  goalTjs: p.goalTjs ?? s.goalTjs,
  goalBy: p.goalBy ?? s.goalBy,
  rates: {
    usd: p.rates?.usd ?? s.rates.usd,
    rub: p.rates?.rub === undefined ? s.rates.rub : p.rates.rub,
    eur: p.rates?.eur === undefined ? s.rates.eur : p.rates.eur,
  },
  weekPlan: p.weekPlan ?? s.weekPlan,
});

export type Note = { id: string; type: NoteRow['kind']; dur: number; at: number; t: string; idea?: string; by?: string; word?: string; pending: boolean; photo?: string; made?: string[]; deaf?: boolean };

const HEARING = 'Расшифрую…', DEAF = 'Слов не разобрала.';

export function toNote(n: NoteRow): Note {
  // Without words either way; the second one nobody is working on.
  const pending = n.kind === 'voice' && !n.transcribed, deaf = pending && n.sorted_at !== null;
  const made = n.note_deeds.filter((d) => !d.undone_at).map((d) => d.title);
  return {
    id: n.id, type: n.kind, dur: n.duration_s ?? 0, at: Date.parse(n.created_at), t: deaf ? DEAF : pending ? HEARING : n.body, pending,
    ...(deaf ? { deaf } : {}),
    ...(n.idea_id ? { idea: n.idea_id } : {}),
    ...(n.routed_by ? { by: n.routed_by } : {}),
    ...(n.routed_word ? { word: n.routed_word } : {}),
    ...(n.photo_path ? { photo: n.photo_path } : {}),
    ...(made.length ? { made } : {}),
    ...(n.answer ? { answer: n.answer } : {}),
  };
}

export const IDEA_STATUS = { spark: 'искра', research: 'проверка', building: 'строю', launched: 'запущено', shelved: 'на полке' } as const;
export type IdeaStatus = keyof typeof IDEA_STATUS;
export const statusOfWord = (word: string): IdeaStatus | undefined =>
  (Object.keys(IDEA_STATUS) as IdeaStatus[]).find((k) => IDEA_STATUS[k] === word);

/** `new` is what the scout found and he has not looked at; the query leaves out what he dismissed. */
export type IdeaRow = {
  id: string; title: string; status: IdeaStatus | 'new'; words: string[]; next_step: string | null; next_due: string | null;
  opportunity_id: string | null; owners_asked: number; owners_yes: number; pitch: string; fit: string | null; adaptation: string | null;
  source_url: string | null; project: string | null; state: string | null; blocker: string | null; live_url: string | null; touched_at: string | null;
  ru: Partial<Record<'title' | 'pitch' | 'fit' | 'adaptation', string>> | null;
};
/**
 * `track` is the opportunity the idea became; `asked` and `yes` are people he asked and those ready to pay.
 * A `project` is a folder on his Mac: `state` and `at` say how the last session there left it.
 */
export type Idea = {
  id: string; t: string; st: string; words: string[]; asked: number; yes: number; next?: string; due?: number; track?: string;
  pitch?: string; project?: string; state?: string; blocker?: string; live?: string; at?: number;
};
export type Find = { id: string; t: string; pitch: string; fit: string; plan: string[]; pay?: string; u?: string };

export const toIdea = (i: IdeaRow & { status: IdeaStatus }): Idea => ({
  id: i.id, t: i.ru?.title ?? i.title, st: IDEA_STATUS[i.status], words: i.words, asked: i.owners_asked, yes: i.owners_yes,
  ...(i.next_step ? { next: i.next_step } : {}),
  // An idea step is due at the end of its day, as the app sets it.
  ...(i.next_due ? { due: msOfDay(i.next_due) + DAY_MS - 60e3 } : {}),
  ...(i.opportunity_id ? { track: i.opportunity_id } : {}),
  ...(i.pitch ? { pitch: i.ru?.pitch ?? i.pitch } : {}),
  ...(i.project ? { project: i.project } : {}),
  ...(i.state ? { state: i.state } : {}),
  ...(i.blocker ? { blocker: i.blocker } : {}),
  ...(safeHref(i.live_url) ? { live: safeHref(i.live_url)! } : {}),
  ...(i.touched_at ? { at: Date.parse(i.touched_at) } : {}),
});
export const isKept = (i: IdeaRow): i is IdeaRow & { status: IdeaStatus } => i.status !== 'new';

const PLAN_LINES = 5;
const PAY_LINE = 3;
const PAY = /\d[\d\s]*(?:[–-]\s?\d[\d\s]*)?\s?сомони(?: в месяц)?/;

/** The money out of a sentence about who pays: «200–400 сомони в месяц». */
export const payOf = (text: string): string | undefined => text.match(PAY)?.[0];

const inRussian = (t: string) => /[а-яё]/i.test(t);

/** The scout writes its plan as five numbered lines: what, for whom, the pain, who pays, the first version.
    Some finds were never translated: such a find goes by the first line of its plan. */
export function toFind(i: IdeaRow): Find {
  const plan = (i.ru?.adaptation ?? i.adaptation ?? '').split('\n').map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean);
  const pay = plan.length === PLAN_LINES ? payOf(plan[PAY_LINE]) : undefined;
  const u = safeHref(i.source_url);
  const title = i.ru?.title ?? i.title, pitch = i.ru?.pitch ?? i.pitch;
  return { id: i.id, t: inRussian(title) || !plan.length ? title : plan[0].replace(/\.$/, ''), pitch: inRussian(pitch) || !plan.length ? pitch : '', fit: i.ru?.fit ?? i.fit ?? '', plan, ...(pay ? { pay } : {}), ...(u ? { u } : {}) };
}

export const studyRow = z.object({
  id: z.string(), idea_ids: z.array(z.string()), wish: z.string(), tries: z.number(), created_at: z.string(),
  answer: studied.nullable().catch(null), solver: z.enum(['claude', 'gemini']).nullable(), done_at: z.string().nullable(), idea_id: z.string().nullable(), taken_at: z.string().nullable(),
  track_id: z.string().nullable(), post_id: z.string().nullable(),
});
/** What he gave to the forge, no ideas for a new one. taken: the Mac is on it. lost: nobody could answer, and nobody tries any more. made: the idea he took out of it. */
export type Study = { id: string; ideas: string[]; wish: string; at: number; taken: boolean; lost: boolean; doneAt?: number; by?: Solver; answer?: Answer; made?: string; about?: About };
/** What lies on the anvil when it is not an idea: a track of his or a post, by its id on the server. */
export type About = { track: string } | { post: string };
const ASK_TRIES = 6;
export const toStudy = (s: z.infer<typeof studyRow>): Study => ({
  id: s.id, ideas: s.idea_ids, wish: s.wish, at: Date.parse(s.created_at), taken: s.taken_at !== null, lost: !s.done_at && s.tries >= ASK_TRIES,
  ...(s.answer && s.done_at ? { answer: s.answer, doneAt: Date.parse(s.done_at), by: s.solver ?? 'claude' } : {}),
  ...(s.idea_id ? { made: s.idea_id } : {}),
  ...(s.track_id ? { about: { track: s.track_id } } : s.post_id ? { about: { post: s.post_id } } : {}),
});

export const STREAM = { swarm: 'Swarm', prize: 'Призы', job: 'Работа', investment: 'Вложения', other: 'Прочее' } as const;
export type IncomeKind = keyof typeof STREAM;
export const kindOfStream = (stream: string): IncomeKind =>
  (Object.keys(STREAM) as IncomeKind[]).find((k) => STREAM[k] === stream) ?? 'other';

export type IncomeRow = {
  id: string; kind: IncomeKind; title: string; amount: number; currency: string; received_on: string; arrived: boolean;
  paid: number; due_on: string | null; tracks: { opportunity_id: string; opportunities: { title: string } | null } | null;
};
/** Somoni for one unit of a currency. A currency with no rate gives `tjs: null` and its own sum in `raw`. */
export type Rates = Partial<Record<string, number>>;
export type Income = { id: string; stream: string; tjs: number | null; date: string; note: string; raw?: string; track?: string };
/** `left` is what is still owed in the prize's own currency, unrounded, so the last payment can close it exactly. */
export type Play = { id: string; n: string; what: string; usd: number; left: number; due?: number; currency: string; track?: string };

const SIGN: Record<string, string> = { RUB: '₽', EUR: '€', USD: '$' };
const inUsd = (amount: number, currency: string, rate: number) => (currency === 'USD' ? amount : amount / rate);

/** What came in: arrived incomes whole, a prize that is coming in parts by what was paid so far. */
export function toIncomes(rows: IncomeRow[], rates: Rates): Income[] {
  return rows.flatMap((r) => {
    const got = r.arrived ? r.amount : r.paid;
    if (got <= 0) return [];
    const rate = r.currency === 'TJS' ? 1 : rates[r.currency];
    const base = { id: r.id, stream: STREAM[r.kind], date: r.received_on, note: r.title, ...(r.tracks ? { track: r.tracks.opportunity_id } : {}) };
    return [rate ? { ...base, tjs: got * rate } : { ...base, tjs: null, raw: `${num(got)} ${SIGN[r.currency] ?? r.currency}` }];
  });
}

/** Prizes won and not paid yet, each with what is still owed in dollars. */
export function toPlay(rows: IncomeRow[], rate: number): Play[] {
  return rows.filter((r) => r.kind === 'prize' && !r.arrived).map((r) => {
    const owed = inUsd(r.amount - r.paid, r.currency, rate);
    return {
      id: r.id, n: r.tracks?.opportunities?.title ?? r.title, currency: r.currency, usd: Math.round(owed), left: r.amount - r.paid,
      what: r.paid > 0 ? `Пришло $${num(inUsd(r.paid, r.currency, rate))}, ждём ещё $${num(owed)}` : `Выиграл $${num(inUsd(r.amount, r.currency, rate))}`,
      ...(r.due_on ? { due: msOfDay(r.due_on) } : {}),
      ...(r.tracks ? { track: r.tracks.opportunity_id } : {}),
    };
  });
}

export const HOLDING_KIND = { crypto: 'Крипта', gold: 'Золото', stock: 'Акции', deposit: 'Депозит', business: 'Бизнес', stuck: 'Зависло' } as const;
export type HoldingKind = keyof typeof HOLDING_KIND;
export const kindOfHolding = (word: string): HoldingKind | undefined =>
  (Object.keys(HOLDING_KIND) as HoldingKind[]).find((k) => HOLDING_KIND[k] === word);

export type InvestmentRow = {
  id: string; title: string; kind: HoldingKind; amount: number; currency: 'TJS' | 'USD'; invested_on: string;
  qty: number | null; price: number | null; marks: { at: string; price: number }[]; rate: number | null; till: string | null; source: 'income' | 'own';
};
export type Holding = {
  id: string; kind: string; name: string; cur: 'usd' | 'tjs'; cost: number; checked: string; opened: number;
  qty?: number; price?: number; rate?: number; till?: number; marks: { at: string; price: number }[];
  /** Whose money went in: out of what came in here, or his own. */
  source: 'income' | 'own';
};

export const toHolding = (r: InvestmentRow): Holding => ({
  id: r.id, kind: HOLDING_KIND[r.kind], name: r.title, cur: r.currency === 'USD' ? 'usd' : 'tjs', cost: r.amount,
  checked: r.marks.at(-1)?.at ?? r.invested_on, opened: msOfDay(r.invested_on), marks: r.marks, source: r.source,
  ...(r.qty !== null ? { qty: r.qty } : {}),
  ...(r.price !== null ? { price: r.price } : {}),
  ...(r.rate !== null ? { rate: r.rate } : {}),
  ...(r.till ? { till: msOfDay(r.till) } : {}),
});

export const POST_KIND = { post: 'Пост', video: 'Видео', review: 'Разбор', announce: 'Анонс' } as const;
export const POST_STATUS = { idea: 'Идея', draft: 'Черновик', ready: 'Готово', posted: 'Опубликовано' } as const;
export type PostKind = keyof typeof POST_KIND;
export type PostStatus = keyof typeof POST_STATUS;
const keyOf = <K extends string>(map: Record<K, string>, word: string) => (Object.keys(map) as K[]).find((k) => map[k] === word);
export const postKindOf = (word: string): PostKind => keyOf(POST_KIND, word) ?? 'post';
export const postStatusOf = (word: string): PostStatus => keyOf(POST_STATUS, word) ?? 'draft';

export type PostRow = { id: string; body: string; kind: PostKind; status: PostStatus; idea_id: string | null; track_id: string | null; on_day: string | null };
/** `day` is the day it is meant for, or went out on. */
export type Draft = { id: string; kind: string; st: string; t: string; idea?: string; track?: string; day?: string };

/** A post; its track is named by the opportunity, the way the screens name tracks. */
export const toDraft = (p: PostRow, oppOfTrack: ReadonlyMap<string, string>): Draft => ({
  id: p.id, kind: POST_KIND[p.kind], st: POST_STATUS[p.status], t: p.body,
  ...(p.idea_id ? { idea: p.idea_id } : {}),
  ...(p.on_day ? { day: p.on_day } : {}),
  ...(p.track_id && oppOfTrack.has(p.track_id) ? { track: oppOfTrack.get(p.track_id) } : {}),
});

export type LifeEvent = { kind: string; at: string; title: string; amount: number | null; currency: string | null; ref?: string };
/** The third of an event is the row it came from: a track or an idea. */
export type Day = { d: string; e: [who: string, what: string, row?: string][] };

const money = (amount: number, currency: string | null) =>
  currency === 'USD' ? `$${num(amount)}` : `${num(amount)} ${currency === 'TJS' || !currency ? 'сомони' : currency}`;

const EVENT: Record<string, (e: LifeEvent) => string> = {
  took: () => 'Взял в работу',
  submitted: () => 'Подал заявку',
  replied: () => 'Ответили на заявку',
  interview: () => 'Позвали на собеседование',
  offer: () => 'Пришёл оффер',
  won: (e) => (e.amount ? `Выиграл ${money(e.amount, e.currency)}` : 'Выиграл'),
  lost: () => 'Не прошёл',
  money: (e) => `Пришло ${money(e.amount ?? 0, e.currency)}`,
  idea: () => 'Новая идея',
};

/** Monday of the week that holds this moment, in Dushanbe. */
export function weekStart(now: number): string {
  const day = dayOf(now);
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return dayOf(msOfDay(day) + 12 * 36e5 - weekday * DAY_MS);
}

/** The days from this one on with what really happened on each; plans are added by the content tab. */
export function toDays(events: LifeEvent[], from: string, count: number): Day[] {
  const first = msOfDay(from) + 12 * 36e5;
  return Array.from({ length: count }, (_, i) => {
    const d = dayOf(first + i * DAY_MS);
    const e = events.filter((x) => dayOf(Date.parse(x.at)) === d && EVENT[x.kind])
      .map((x): Day['e'][number] => (x.ref ? [x.title, EVENT[x.kind](x), x.ref] : [x.title, EVENT[x.kind](x)]));
    return { d, e };
  });
}

export const toWeek = (events: LifeEvent[], now: number): Day[] => toDays(events, weekStart(now), 7);
