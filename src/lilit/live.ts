import { categoryOf } from '../lib/category';
import { safeHref } from '../lib/ideaModel';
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

/** The store keys that come from the server; greeted and history stay on the phone. */
export const SERVER_KEYS = ['opps', 'decided', 'later', 'tracks', 'stats', 'notes', 'ideas', 'incomes', 'play', 'holdings', 'drafts', 'week'] as const;
export type ServerKey = (typeof SERVER_KEYS)[number];

export type Cat = 'hack' | 'job' | 'intern' | 'grant';
const CAT_OF_PILE: Record<TodayCard['pile'], Cat> = { hack: 'hack', job: 'job', intern: 'intern', school: 'grant', grant: 'grant' };
const KIND: Record<OppKind, string> = {
  hackathon: 'Хакатон', job: 'Работа', internship: 'Стажировка', summer_school: 'Школа', fellowship: 'Фелловшип',
  conference: 'Конференция', course: 'Курс', other: 'Возможность', product: 'Продукт',
};

export type Opp = {
  id: string; trackId: string | null; cat: Cat; kind: string; t: string; o: string; usd: number | null;
  lead: string; sub: string; f: string[]; dl: string | null; u: string; s: string;
};

/** A card of the stack: the prize in dollars leads on hackathons, the main fact of the kind leads elsewhere. */
export function toOpp(card: TodayCard, o: MyOpportunity, rate: number): Opp {
  const usd = card.pile === 'hack' && o.prize_usd ? o.prize_usd : null;
  const facts = card.facts.map((f) => f.value).filter((v) => v !== o.org);
  return {
    id: card.id, trackId: o.track_id, cat: CAT_OF_PILE[card.pile], kind: KIND[card.kind], t: card.title, o: card.org ?? '',
    usd, lead: usd ? `$${num(usd)}` : card.headline ?? KIND[card.kind],
    sub: usd ? `≈ ${num(usd * rate)} сомони` : facts[0] ?? '',
    f: (usd ? facts : facts.slice(1)).slice(0, 2),
    dl: card.deadline, u: card.url ?? '', s: card.why.length ? `${upper1(card.why.join(', '))}.` : '',
  };
}

export type Step = [string, boolean];
export type Result = { won: true; usd: number } | { won: false; why?: string };
export type Track = {
  id: string; trackId: string; t: string; o: string; u: string; dl: string | null; cat?: Cat; stage: number;
  steps: Step[]; stepIds: string[]; draft: string; next?: string; result?: Result; submittedAt?: number;
};
export type PipeRow = {
  id: string; draft: string | null; loss_reason: string | null; prize_won_usd: number | null; applied_at: string | null;
};

const STAGE: Partial<Record<TrackStatus, number>> = { want: 0, in_progress: 1, drafting: 2, ready: 2, submitted: 3, accepted: 4, rejected: 4 };

const resultOf = (status: TrackStatus, row: PipeRow): Result | undefined =>
  status === 'accepted' ? { won: true, usd: row.prize_won_usd ?? 0 }
  : status === 'rejected' ? { won: false, ...(row.loss_reason ? { why: row.loss_reason } : {}) }
  : undefined;

const nextOf = (stage: number, result: Result | undefined) =>
  result?.won ? (result.usd ? `Приз $${num(result.usd)}` : undefined)
  : result ? (result.why ? `Мимо: ${result.why.toLowerCase()}` : undefined)
  : stage === 3 ? 'Ждём итог' : undefined;

/**
 * A taken opportunity on its stage. Its kind's hour estimates apply only when its steps are the app's own
 * template for that kind; steps seeded elsewhere show without hours.
 */
export function toTrack(o: MyOpportunity, row: PipeRow, milestones: Milestone[], templates: Record<Cat, string[]>): Track | null {
  const stage = STAGE[o.track_status];
  if (stage === undefined || !o.track_id) return null;
  const own = milestones.filter((m) => m.track_id === o.track_id).sort((a, b) => a.sort - b.sort);
  const cat = CAT_OF_PILE[categoryOf(o.kind)];
  const template = templates[cat];
  const ours = own.length === template.length && own.every((m, i) => m.title === template[i]);
  const result = resultOf(o.track_status, row);
  return {
    id: o.id, trackId: o.track_id, t: o.title, o: o.org ?? '', u: safeHref(o.url) ?? '', dl: o.apply_deadline,
    ...(ours ? { cat } : {}),
    stage, steps: own.map((m): Step => [m.title, Boolean(m.done_at)]), stepIds: own.map((m) => m.id),
    draft: row.draft ?? '', next: nextOf(stage, result), result,
    ...(row.applied_at && stage >= 3 ? { submittedAt: Date.parse(row.applied_at) } : {}),
  };
}

export type Note = { id: string; type: NoteRow['kind']; dur: number; at: number; t: string; idea?: string; by?: string; word?: string; pending: boolean };

const HEARING = 'Расшифрую…';

export function toNote(n: NoteRow): Note {
  const pending = n.kind === 'voice' && !n.transcribed;
  return {
    id: n.id, type: n.kind, dur: n.duration_s ?? 0, at: Date.parse(n.created_at), t: pending ? HEARING : n.body, pending,
    ...(n.idea_id ? { idea: n.idea_id } : {}),
    ...(n.routed_by ? { by: n.routed_by } : {}),
    ...(n.routed_word ? { word: n.routed_word } : {}),
  };
}

export const IDEA_STATUS = { spark: 'искра', research: 'проверка', building: 'строю', launched: 'запущено', shelved: 'на полке' } as const;
export type IdeaStatus = keyof typeof IDEA_STATUS;
export const statusOfWord = (word: string): IdeaStatus | undefined =>
  (Object.keys(IDEA_STATUS) as IdeaStatus[]).find((k) => IDEA_STATUS[k] === word);

export type IdeaRow = { id: string; title: string; status: IdeaStatus; words: string[]; next_step: string | null; next_due: string | null };
export type Idea = { id: string; t: string; st: string; words: string[]; next?: string; due?: number };

export const toIdea = (i: IdeaRow): Idea => ({
  id: i.id, t: i.title, st: IDEA_STATUS[i.status], words: i.words,
  ...(i.next_step ? { next: i.next_step } : {}),
  // An idea step is due at the end of its day, as the app sets it.
  ...(i.next_due ? { due: msOfDay(i.next_due) + DAY_MS - 60e3 } : {}),
});

export const STREAM = { swarm: 'Swarm', prize: 'Призы', job: 'Работа', investment: 'Вложения', other: 'Прочее' } as const;
export type IncomeKind = keyof typeof STREAM;
export const kindOfStream = (stream: string): IncomeKind =>
  (Object.keys(STREAM) as IncomeKind[]).find((k) => STREAM[k] === stream) ?? 'other';

export type IncomeRow = {
  id: string; kind: IncomeKind; title: string; amount: number; currency: string; received_on: string; arrived: boolean;
  paid: number; due_on: string | null; tracks: { opportunities: { title: string } | null } | null;
};
/** Somoni for one unit of a currency. A currency with no rate gives `tjs: null` and its own sum in `raw`. */
export type Rates = Partial<Record<string, number>>;
export type Income = { id: string; stream: string; tjs: number | null; date: string; note: string; raw?: string };
/** `left` is what is still owed in the prize's own currency, unrounded, so the last payment can close it exactly. */
export type Play = { id: string; n: string; what: string; usd: number; left: number; due?: number; currency: string };

const SIGN: Record<string, string> = { RUB: '₽', EUR: '€', USD: '$' };
const inUsd = (amount: number, currency: string, rate: number) => (currency === 'USD' ? amount : amount / rate);

/** What came in: arrived incomes whole, a prize that is coming in parts by what was paid so far. */
export function toIncomes(rows: IncomeRow[], rates: Rates): Income[] {
  return rows.flatMap((r) => {
    const got = r.arrived ? r.amount : r.paid;
    if (got <= 0) return [];
    const rate = r.currency === 'TJS' ? 1 : rates[r.currency];
    const base = { id: r.id, stream: STREAM[r.kind], date: r.received_on, note: r.title };
    return [rate ? { ...base, tjs: got * rate } : { ...base, tjs: null, raw: `${num(got)} ${SIGN[r.currency] ?? r.currency}` }];
  });
}

/** This month by the Dushanbe calendar, split into what adds up in somoni and what has no rate yet. */
export function thisMonth(incomes: Income[], now: number): { rated: (Income & { tjs: number })[]; unrated: Income[] } {
  const month = dayOf(now).slice(0, 7);
  const mine = incomes.filter((i) => i.date.startsWith(month));
  return { rated: mine.filter((i): i is Income & { tjs: number } => i.tjs !== null), unrated: mine.filter((i) => i.tjs === null) };
}

/** Prizes won and not paid yet, each with what is still owed in dollars. */
export function toPlay(rows: IncomeRow[], rate: number): Play[] {
  return rows.filter((r) => r.kind === 'prize' && !r.arrived).map((r) => {
    const owed = inUsd(r.amount - r.paid, r.currency, rate);
    return {
      id: r.id, n: r.tracks?.opportunities?.title ?? r.title, currency: r.currency, usd: Math.round(owed), left: r.amount - r.paid,
      what: r.paid > 0 ? `Пришло $${num(inUsd(r.paid, r.currency, rate))}, ждём ещё $${num(owed)}` : `Выиграл $${num(inUsd(r.amount, r.currency, rate))}`,
      ...(r.due_on ? { due: msOfDay(r.due_on) } : {}),
    };
  });
}

export const HOLDING_KIND = { crypto: 'Крипта', gold: 'Золото', stock: 'Акции', deposit: 'Депозит', business: 'Бизнес', stuck: 'Зависло' } as const;
export type HoldingKind = keyof typeof HOLDING_KIND;
export const kindOfHolding = (word: string): HoldingKind | undefined =>
  (Object.keys(HOLDING_KIND) as HoldingKind[]).find((k) => HOLDING_KIND[k] === word);

export type InvestmentRow = {
  id: string; title: string; kind: HoldingKind; amount: number; currency: 'TJS' | 'USD'; invested_on: string;
  qty: number | null; price: number | null; marks: { at: string; price: number }[]; rate: number | null; till: string | null;
};
export type Holding = {
  id: string; kind: string; name: string; cur: 'usd' | 'tjs'; cost: number; checked: string; opened: number;
  qty?: number; price?: number; rate?: number; till?: number; marks: { at: string; price: number }[];
};

export const toHolding = (r: InvestmentRow): Holding => ({
  id: r.id, kind: HOLDING_KIND[r.kind], name: r.title, cur: r.currency === 'USD' ? 'usd' : 'tjs', cost: r.amount,
  checked: r.marks.at(-1)?.at ?? r.invested_on, opened: msOfDay(r.invested_on), marks: r.marks,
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

export type PostRow = { id: string; body: string; kind: PostKind; status: PostStatus; idea_id: string | null; track_id: string | null };
export type Draft = { id: string; kind: string; st: string; t: string; idea?: string; track?: string };

/** A post; its track is named by the opportunity, the way the screens name tracks. */
export const toDraft = (p: PostRow, oppOfTrack: ReadonlyMap<string, string>): Draft => ({
  id: p.id, kind: POST_KIND[p.kind], st: POST_STATUS[p.status], t: p.body,
  ...(p.idea_id ? { idea: p.idea_id } : {}),
  ...(p.track_id && oppOfTrack.has(p.track_id) ? { track: oppOfTrack.get(p.track_id) } : {}),
});

export type LifeEvent = { kind: string; at: string; title: string; amount: number | null; currency: string | null };
export type Day = { d: string; e: [string, string][] };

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

/** The seven days of this week with what really happened on each; plans are added by the content tab. */
export function toWeek(events: LifeEvent[], now: number): Day[] {
  const first = msOfDay(weekStart(now)) + 12 * 36e5;
  return Array.from({ length: 7 }, (_, i) => {
    const d = dayOf(first + i * DAY_MS);
    const e = events.filter((x) => dayOf(Date.parse(x.at)) === d && EVENT[x.kind])
      .map((x): [string, string] => [x.title, EVENT[x.kind](x)]);
    return { d, e };
  });
}
