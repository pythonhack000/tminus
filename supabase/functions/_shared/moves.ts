import { weekPlan, WEEK_PLAN, type WeekPlan } from './plan.ts';
import { z } from 'zod';
import { categoryOf } from './bot.ts';
import { PARTS, PLACES, placeAt, placeOf, rhythmOf, type Part, type Place } from './rhythm.ts';
import { meantAt, owedAt, SPOTS } from './sets.ts';
import { dayAt, DUSHANBE_TZ } from './time.ts';

export { dayAt };

/**
 * The day as a list, and one move out of it at a time. The app and the bot read the same board (move_board in the database)
 * and ask the same functions, so he never hears one thing in the chat and sees another on the screen.
 */

const MIN = 6e4;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** The Monday his first episode started. */
export const STARTED = '2026-12-21';
/** What the season is for until he sets his own sum and date, and the dollar until he sets his own rate. The app shows the same numbers. */
export const SEASON = { tjs: 20000, by: '2027-03-01' };
export const USD_RATE = 9.29;

export const HABITS = ['body', 'film', 'biz', 'money'] as const;
export type Habit = (typeof HABITS)[number];
export { weekPlan, WEEK_PLAN, type WeekPlan };

export const SENDS = ['hack', 'intern', 'job', 'grant'] as const;
export type Send = (typeof SENDS)[number];
export type SceneKind = Habit | 'step' | 'work' | 'post' | 'own' | 'sent' | 'won' | 'idea' | 'pray';

const NO_HOUR = '24:00';
const LONGEST = 600;
/** Steps on what he has already taken. Not a setting: a week without them is a week without projects. */
const STEPS = 5;

const at = z.string().transform((s) => Date.parse(s));
export const sceneRow = z.object({
  kind: z.enum(['body', 'film', 'biz', 'money', 'step', 'work', 'post', 'own', 'sent', 'won', 'idea', 'pray']),
  at, title: z.string().nullable(), cat: z.string().nullable(), item: z.string().nullable().default(null),
}).transform((s) => (s.kind === 'own' ? { ...s, kind: habitIn(s.title ?? '') ?? s.kind } : s));
export type Scene = z.infer<typeof sceneRow>;
/** «Тренировка в шесть» that he put on the list himself is the workout of that day, not a second one. So are his own words for clients and filming. */
const OWN_WORDS: Partial<Record<Habit, RegExp>> = {
  body: /^(тренировка|зал|спортзал|качалка|пробежка|бег)(?![а-яё])/i,
  biz: /^((на)?писать|(по)?звонить|ответить)\s.*клиент/i,
  film: /^(снять|снимать|съ[её]мка)(?![а-яё])/i,
};
const habitIn = (title: string) => HABITS.find((id) => OWN_WORDS[id]?.test(title));
/** The weekly number a thing of the day counts for, in her words or in his. */
export const habitOf = (t: Pick<Task, 'kind' | 'of'>): Habit | undefined => (t.kind === 'own' ? habitIn(t.of ?? '') : HABITS.find((id) => id === t.kind));
/** His own thing: on these days of the week, or once from this day until it is done. `part`: where in the day it stands; `min`: how long it takes. */
export const itemRow = z.object({
  id: z.string(), title: z.string(), days: z.array(z.number().int()).nullable(), on: z.string().nullable(), time: z.string().nullable().default(null), goal: z.string().nullish(),
  part: z.enum(PARTS).nullish(), min: z.number().int().min(0).max(LONGEST).nullish(),
});
export type Item = z.infer<typeof itemRow>;
/** What he wants, by a day or just some day. `at`: he got there; `done`: how many times he did something for it. */
export const goalRow = z.object({ id: z.string(), title: z.string(), by: z.string().nullable(), at: at.nullable().default(null), done: z.number().int().default(0) });
export type Goal = z.infer<typeof goalRow>;
/** A step of an application. `on`: the day it is meant for; `min`: how long it takes him. */
const stepRow = z.object({ id: z.string(), title: z.string(), say: z.string().nullish(), on: z.string().nullish(), min: z.number().int().nullish() });
export const boardRow = z.object({
  tracks: z.array(z.object({
    id: z.string(), opp: z.string(), kind: z.string(), title: z.string(), deadline: at.nullable(), prize: z.boolean(),
    took: at.nullable().default(null),
    step: stepRow.nullable(),
    /** Steps whose day has come. */
    due: z.array(stepRow).default([]),
  })),
  scenes: z.array(sceneRow),
  items: z.array(itemRow).default([]),
  goals: z.array(goalRow).default([]),
  skips: z.array(z.string()),
  /** How many of the five prayers of the day are behind him. */
  prayed: z.number().int().default(0),
  /** The marks of the day as they are: 'asr' is read, 'asr+' is the set after it. */
  marks: z.array(z.string()).default([]),
  /** His training in his own words: this week's, and what he means to do. */
  drills: z.array(z.object({ id: z.string(), spot: z.enum(SPOTS), words: z.string(), done: z.boolean(), on: z.string().nullable() })).default([]),
  filmed: z.boolean(),
  cash: z.array(z.object({ sum: z.coerce.number(), currency: z.string(), day: z.string() })),
  goal: z.object({
    sum: z.coerce.number().nullable(), currency: z.string().nullable(), by: z.string().nullable(),
    usd: z.coerce.number().nullable(), rub: z.coerce.number().nullable(), eur: z.coerce.number().nullable(),
  }).nullable(),
  plan: weekPlan.nullable().catch(null),
  voice: z.enum(['loud', 'quiet', 'mute']),
});
export type Board = z.infer<typeof boardRow>;

/** Why this one: a deadline is close, he is back after a break, the week is short of it, or it is simply next. */
export type Why = 'deadline' | 'back' | 'behind' | 'next';
export type Move = {
  key: string;
  kind: 'step' | 'work' | 'track' | 'pick' | 'idea' | 'post' | 'own' | Habit;
  why: Why;
  /** The step, his own thing, or the last thing worth telling the camera about. */
  what: string | null;
  /** The step in Russian. `what` stays as the database has it: scenes are matched by it. */
  say?: string | null;
  /** The track it belongs to. */
  of: string | null;
  opp: string | null;
  cat: Send | null;
  /** The kinds to look for in the stack. */
  cats?: Send[];
  /** Hours to the deadline. */
  left: number | null;
  /** The first thing he films in a season: what he promises people by its end. */
  promise?: boolean;
  /** Minutes, when the step says how long it takes. */
  min?: number | null;
  /** Its day has come. */
  today?: boolean;
};

const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: DUSHANBE_TZ, hour: '2-digit', hourCycle: 'h23' });
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
/** 0 is Monday. */
const weekday = (day: string) => (new Date(utc(day)).getUTCDay() + 6) % 7;
export const mondayOf = (day: string) => new Date(utc(day) - weekday(day) * DAY).toISOString().slice(0, 10);
export const episodeOf = (day: string) => Math.round((utc(mondayOf(day)) - utc(STARTED)) / (7 * DAY)) + 1;

/** A sum that came in is not him counting his money: that one he ticks himself. */
export const closes = (s: Pick<Scene, 'kind' | 'cat'>, id: Habit): boolean => s.kind === id && s.cat !== 'income';

export const sendOf = (kind: string | null): Send => {
  const pile = categoryOf(kind ?? '');
  return pile === 'school' || pile === 'credit' ? 'grant' : pile;
};

/** Notes come in bunches and one entry can sit in the catalogue twice; a scene is one per day for notes and one per title for what was sent. */
export function distinct(scenes: Scene[]): Scene[] {
  const seen = new Map<string, Scene>();
  for (const s of scenes) {
    const key = s.kind === 'idea' ? `idea ${dayAt(s.at)}` : s.kind === 'sent' || s.kind === 'won' ? `${s.kind} ${s.title}` : `${s.kind} ${s.at} ${s.title}`;
    const was = seen.get(key);
    if (!was || (s.cat === 'hackathon' && was.cat !== 'hackathon')) seen.set(key, s);
  }
  return [...seen.values()].sort((a, b) => a.at - b.at);
}

const BREAK = 2 * DAY;
export type Episode = { n: number; monday: string; scenes: (Scene & { day: number; back: boolean })[]; before: number; left: { id: keyof WeekPlan; n: number }[] };

/** The week as an episode: what really happened, how many scenes the last one had, and what this one still lacks. */
export function episode(board: Board, now: number): Episode {
  const today = dayAt(now), monday = mondayOf(today), all = distinct(board.scenes);
  const mine = all.map((s, i) => ({ ...s, day: weekday(dayAt(s.at)), back: i > 0 && s.at - all[i - 1].at > BREAK })).filter((s) => dayAt(s.at) >= monday);
  const plan = board.plan ?? WEEK_PLAN;
  const done = (id: keyof WeekPlan) => mine.filter((s) => (HABITS.some((h) => h === id) ? closes(s, id as Habit) : s.kind === 'sent' && sendOf(s.cat) === id)).length;
  return {
    n: episodeOf(today), monday, scenes: mine, before: all.length - mine.length,
    left: ([...SENDS, ...HABITS] as const).map((id) => ({ id, n: Math.max(plan[id] - done(id), 0) })).filter((x) => x.n > 0),
  };
}

/** The goal to poke him with today: one whose day has passed, or one nothing leads to. They take turns, a day each. */
export function idleGoal(board: Board, now: number): { title: string; late: boolean } | null {
  const today = dayAt(now), open = board.goals.filter((g) => g.at === null);
  const idle = open.map((g) => ({ title: g.title, late: g.by !== null && g.by < today, led: board.items.some((i) => i.goal === g.id) })).filter((g) => g.late || !g.led);
  if (!idle.length) return null;
  const { title, late } = idle[Math.floor(utc(today) / DAY) % idle.length];
  return { title, late };
}

export type Season = { n: number; total: number; by: string; tjs: number; got: number; week: number; rest: number; over: boolean };

/** The season: one sum by one day, counted in episodes. Money in a currency without a rate is left out, as on the money screen. */
export function season(board: Board, now: number): Season {
  const today = dayAt(now), monday = mondayOf(today), g = board.goal, by = g?.by ?? SEASON.by;
  const rates: Record<string, number | null> = { TJS: 1, USD: g?.usd ?? USD_RATE, RUB: g?.rub ?? null, EUR: g?.eur ?? null };
  const tjs = g?.sum ? g.sum * (rates[g.currency ?? 'TJS'] ?? 1) : SEASON.tjs;
  const sum = (rows: Board['cash']) => Math.round(rows.reduce((a, c) => a + c.sum * (rates[c.currency] ?? 0), 0));
  const got = sum(board.cash);
  return {
    n: episodeOf(today), total: Math.max(Math.ceil((utc(by) - utc(STARTED)) / (7 * DAY)), 1), by, tjs, got,
    week: sum(board.cash.filter((c) => c.day >= monday)), rest: Math.max(tjs - got, 0), over: today >= by,
  };
}

const SOON = 48, WEEK = 7 * 24, MONTH = 21 * 24;
/** What goes well at which hour: thinking before lunch, people and money after it, body and camera in the evening. */
const FITS: [number, Move['kind'][]][] = [[13, ['step', 'work', 'track', 'pick']], [17, ['biz', 'money', 'step', 'work', 'track']], [21, ['body', 'film']], [24, ['film', 'idea', 'step', 'work']]];
const FIT = 0.6;
/** After so many refusals in a day only the smallest move is offered: choosing is not the problem then. */
const PICKY = 3;
const LATE_HOUR = 21;

/** Steps that are somebody else's turn. There is nothing for him to do there. */
const WAITING = /^(wait\b|results announced|winners announced|final rank)/i;
/** Steps nobody closes in one sitting: he is asked for a sitting, and the step stays open. */
const BIG = /^(working mvp|documents and)/i;
const BIG_LENGTH = 60;
const isBig = (title: string) => BIG.test(title) || title.length > BIG_LENGTH;

const press = (left: number | null) => (left === null ? 0.1 : left < SOON ? 4 : left < WEEK ? 0.8 : left < MONTH ? 0.4 : 0.2);
/** What a move that brings the season's money gets on top. */
const PAYS = 0.3;
/** Each sitting at the desk today makes the next one less likely: a week is not only projects. */
const TIRED = 0.7;
const PROMISE = 1;
/** A step he gave this very day goes before one that is only next. */
const TODAY = 0.6;
/** His own things: he put them on the list himself, so they stand with the middle of it. One he gave a place in the day comes up in its time and not before. */
const OWN = 0.8, IN_TIME = 2, TOO_EARLY = -3;
/** Until Wednesday the last episode still waits to be put out. */
const POST_DAYS = 3;
const POST = 1.6;

/** Whether the last finished episode is out: he may post it on Sunday evening or in the first days after. */
export function posted(board: Board, now: number): boolean {
  const sunday = utc(mondayOf(dayAt(now + DAY))) - DAY;
  return board.scenes.some((s) => s.kind === 'post' && utc(dayAt(s.at)) >= sunday);
}

const BASE = { what: null, of: null, opp: null, cat: null, left: null };
type Scored = { move: Move; score: number };
type Week = { ep: Episode; today: string; day: number; daysLeft: number; done: Episode['scenes']; plan: WeekPlan };

function weekOf(board: Board, now: number): Week {
  const today = dayAt(now), day = weekday(today), ep = episode(board, now);
  return { ep, today, day, daysLeft: 7 - day, done: ep.scenes.filter((s) => s.day === day), plan: board.plan ?? WEEK_PLAN };
}
const need = (w: Week, id: keyof WeekPlan) => w.ep.left.find((x) => x.id === id)?.n ?? 0;
/** How pressing a weekly number is: capped, so one thing he keeps putting off does not fill the whole Sunday. */
const lag = (w: Week, id: keyof WeekPlan) => Math.min(need(w, id) / w.daysLeft, 1) + 0.3;
const best = (a: Scored, b: Scored) => b.score - a.score;
const isWork = (s: Scene) => s.kind === 'step' || s.kind === 'work';

const openTracks = (board: Board, now: number) => board.tracks
  .map((t) => ({ ...t, cat: sendOf(t.kind), left: t.deadline === null ? null : (t.deadline - now) / HOUR }))
  .filter((t) => (t.left === null || t.left > 0) && (!t.step || !WAITING.test(t.step.title)));

/** Steps for him, the most pressing first: those whose day has come, else the next one of what he has not touched today. What Claude does and what waits for its day are left out, unless the deadline is here. */
function trackMoves(board: Board, now: number, w: Week): Scored[] {
  const pace = Math.min(Math.max(STEPS - w.ep.scenes.filter(isWork).length, 0) / w.daysLeft, 1) * 0.6;
  const sat = w.done.filter(isWork).length;
  const touched = (title: string) => w.done.some((s) => isWork(s) && s.title?.startsWith(`${title}: `));
  return openTracks(board, now)
    .flatMap((t) => (t.due.length ? t.due : touched(t.title) ? [] : [t.step]).map((step) => ({ ...t, step })))
    .filter(({ step, left, cat }) => !step || (left !== null && left < SOON) || !((step.on ?? w.today) > w.today || isClaudes({ kind: 'step', cat, what: step.title, say: step.say ?? null })))
    .map((t): Scored => {
      const kind = !t.step ? 'track' : isBig(t.step.title) ? 'work' : 'step', today = Boolean(t.step?.on && t.step.on <= w.today);
      return {
        score: (today ? TODAY : 0) + press(t.left) + (t.left !== null && t.left < SOON ? 0 : pace - sat * TIRED) + (t.prize || t.cat === 'job' ? PAYS : 0),
        move: {
          ...BASE, key: `${kind}:${t.step?.id ?? t.id}`, kind, why: t.left !== null && t.left < SOON ? 'deadline' : 'next',
          what: t.step?.title ?? null, say: t.step?.say ?? null, min: t.step?.min, today, of: t.title, opp: t.opp, cat: t.cat, left: t.left,
        },
      };
    }).sort(best);
}

/** One search in the stack for every kind the week is still short of, whatever he has already taken. */
function pickMoves(w: Week): Scored[] {
  const cats = SENDS.filter((cat) => need(w, cat));
  if (!cats.length) return [];
  const score = Math.max(...cats.map((cat) => lag(w, cat) + (cat === 'hack' || cat === 'job' ? PAYS : 0)));
  return [{ score, move: { ...BASE, key: 'pick', kind: 'pick', why: 'behind', cats } }];
}

/** The first thing he says on camera is the promise of the season, so it does not wait for its day. */
const owesPromise = (board: Board, id: Habit) => id === 'film' && !board.filmed;
const owesPost = (board: Board, now: number, w: Week) => w.ep.n > 1 && w.ep.before > 0 && w.day < POST_DAYS && !posted(board, now);

export type Task = {
  /** The key of its move; a finished one has a key nobody can press again. */
  key: string;
  kind: Move['kind'];
  /** The track, the thing he sent, or his own title. */
  of: string | null;
  what: string | null;
  say?: string | null;
  opp: string | null;
  cat: Send | null;
  cats?: Send[];
  item: string | null;
  /** The hour he set for it. */
  time: string | null;
  /** The part of the day it belongs to, and when that part begins. */
  place: Place;
  from: number;
  /** Minutes it takes, when that is known. */
  min: number | null;
  /** How many of the week's number are behind him. */
  week: { done: number; of: number } | null;
  /** When he did it. */
  at: number | null;
  /** A clip of it lies in the chat, so it cannot be unticked. */
  kept: boolean;
  skipped: boolean;
};

/** When in the week each number falls due: three workouts are Monday, Wednesday and Friday, the money is Sunday. What he missed stays on the list. */
const PHASE: Record<Habit | 'send', number> = { body: 0.99, send: 0.8, biz: 0.6, film: 0.2, money: 0 };
const dueBy = (perWeek: number, id: Habit | 'send', day: number) => Math.floor((perWeek * (day + 1)) / 7 + PHASE[id]);

/** Where the things she brings stand, and how long one of them takes. */
const STANDS: Partial<Record<Move['kind'], Part>> = { body: 'sport', film: 'eve', money: 'eve' };
const TAKES: Partial<Record<Move['kind'], number>> = { step: 45, work: 45, track: 15, pick: 10, post: 15, body: 60, film: 5, biz: 5, money: 10 };

/** Building for a hackathon is Claude's work. His is what nobody can do for him: a face, a voice, a choice, a yes to the rules, the last button. */
const HIS_HANDS = /видео|демо|запиш|сними|голос|вступ|прими|зарегистр|промокод|отправ|пода[йт]|выбер|video|join|accept|submit|promo|picked/i;
export const isClaudes = (t: Pick<Move, 'kind' | 'cat' | 'say' | 'what'>): boolean =>
  t.cat === 'hack' && (t.kind === 'step' || t.kind === 'work') && !HIS_HANDS.test(`${t.say ?? ''} ${t.what ?? ''}`);
const LOOKS_IN = 10;

/** Everything today asks of him, in the order of his day. Prayers are not here: they are his alone. */
export function dayPlan(board: Board, now: number): Task[] {
  const w = weekOf(board, now), skipped = new Set(board.skips), rhythm = rhythmOf(w.today);
  type Bare = Omit<Task, 'place' | 'from' | 'min'> & { min?: number | null };
  const blank = { of: null, what: null, opp: null, cat: null, item: null, time: null, week: null, at: null, kept: false, skipped: false };
  const open = (m: Move, more: Partial<Bare> = {}): Bare => ({ ...blank, key: m.key, kind: m.kind, of: m.of, what: m.what, say: m.say, opp: m.opp, cat: m.cat, cats: m.cats, min: m.min, skipped: skipped.has(m.key), ...more });

  const worked = w.done.filter(isWork).map((s): Bare => {
    const track = board.tracks.find((t) => s.title?.startsWith(`${t.title}: `)), cut = track ? track.title.length : (s.title ?? '').lastIndexOf(': ');
    return { ...blank, key: `was:${s.at}`, kind: 'step', of: s.title?.slice(0, cut) || s.title, what: cut > 0 ? s.title!.slice(cut + 2) : null, opp: track?.opp ?? null, at: s.at };
  });
  const tracks = trackMoves(board, now, w).map((c) => c.move).sort((a, b) => Number(b.today ?? false) - Number(a.today ?? false));
  const pressing = tracks.filter((m) => m.why === 'deadline' || m.today).length;
  const close = tracks.filter((m) => m.left !== null && m.left < WEEK).length;
  const desk = [...worked, ...tracks.slice(0, Math.max(pressing, (close > 1 ? 2 : 1) - worked.length)).map((m) => open(m))];

  const sent = w.done.filter((s) => s.kind === 'sent').map((s): Bare => ({ ...blank, key: `was:${s.at}`, kind: 'pick', of: s.title, cat: sendOf(s.cat), at: s.at }));
  const took = board.tracks.filter((t) => t.took !== null && dayAt(t.took) === w.today)
    .map((t): Bare => ({ ...blank, key: `was:${t.id}`, kind: 'pick', of: t.title, opp: t.opp, cat: sendOf(t.kind), at: t.took }));
  const sends = SENDS.reduce((n, cat) => n + w.plan[cat], 0), out = w.ep.scenes.filter((s) => s.kind === 'sent').length;
  const picks = pickMoves(w).map((c) => c.move);
  const people = sent.length + took.length ? [...sent, ...took] : out < dueBy(sends, 'send', w.day) ? picks.map((m) => open(m)) : [];

  const workout = meantAt(board.drills, 'body', w.today);
  const habit = (id: Habit): Bare[] => {
    const behind = w.ep.scenes.filter((s) => closes(s, id)).length, was = w.done.find((s) => closes(s, id)), week = { done: behind, of: w.plan[id] };
    if (was) return [{ ...blank, key: id, kind: id, week, at: was.at, kept: was.cat === 'file' }];
    const due = need(w, id) > 0 && (behind < dueBy(w.plan[id], id, w.day) || owesPromise(board, id));
    return due ? [{ ...blank, key: id, kind: id, week, say: id === 'body' ? workout : null, skipped: skipped.has(id) }] : [];
  };
  // A missed one-off waits for him, unless his week brings the same thing round by itself: then it would stand there twice.
  const weekly = new Set(board.items.filter((i) => i.days).map((i) => i.title.toLowerCase()));
  const mine = board.items.filter((i) => (i.days ? i.days.includes(w.day) : i.on === w.today || (i.on !== null && i.on < w.today && !weekly.has(i.title.toLowerCase()))))
    .sort((a, b) => (a.time ?? NO_HOUR).localeCompare(b.time ?? NO_HOUR));
  const own = mine.map((i): Bare => {
    // A clip or a photo in the chat closes his own workout too, though it knows nothing of the list.
    const key = `own:${i.id}`, id = habitIn(i.title), was = w.done.find((s) => s.item === i.id) ?? (id && w.done.find((s) => closes(s, id) && s.item === null));
    return { ...blank, key, kind: 'own', of: i.title, what: board.goals.find((g) => g.id === i.goal)?.title ?? null, say: id === 'body' ? workout : null, item: i.id, time: i.time, at: was?.at ?? null, kept: was?.cat === 'file', skipped: !was && skipped.has(key) };
  });
  const out7 = w.done.find((s) => s.kind === 'post');
  const post: Bare[] = out7 ? [{ ...blank, key: 'post', kind: 'post', at: out7.at }]
    : owesPost(board, now, w) ? [{ ...blank, key: 'post', kind: 'post', what: String(w.ep.n - 1), skipped: skipped.has('post') }] : [];
  const named = mine.map((i) => habitIn(i.title)), rest = (id: Habit) => (named.includes(id) ? [] : habit(id));
  const stands = (t: Bare): Pick<Task, 'place' | 'from' | 'min'> => {
    const item = t.item ? board.items.find((i) => i.id === t.item) : undefined, part = item?.part ?? STANDS[t.kind] ?? 'desk';
    const place = t.time && !item?.part ? placeAt(Date.parse(`${w.today}T${t.time}:00+05:00`), rhythm) ?? 'fajr' : placeOf(part, rhythm);
    return { place, from: rhythm[place], min: item?.min ?? t.min ?? (isClaudes(t) ? LOOKS_IN : TAKES[t.kind]) ?? null };
  };
  return [...desk, ...people, ...rest('biz'), ...own, ...rest('body'), ...rest('film'), ...post, ...rest('money')]
    .map((t): Task => ({ ...t, ...stands(t) })).sort((a, b) => a.from - b.from);
}

/** Minutes the day still asks for. */
export const minutesLeft = (tasks: Task[]): number => tasks.reduce((sum, t) => sum + (t.at === null && !t.skipped ? t.min ?? 0 : 0), 0);

/** The day's score: what he waved away does not count against him. */
export const PRAYERS_A_DAY = 5;
/** The prayers are part of the day: without them it is not closed. */
export function dayScore(tasks: Task[], prayed: number): { done: number; of: number } {
  const own = tasks.filter((t) => !t.skipped);
  return { done: own.filter((t) => t.at !== null).length + prayed, of: own.length + PRAYERS_A_DAY };
}

/** Every move he could make right now, the best first. */
function allMoves(board: Board, now: number): Move[] {
  const w = weekOf(board, now), hour = Number(hourFmt.format(now)), skipped = new Set(board.skips);
  const story = [...w.ep.scenes].reverse().find((s) => s.title && s.kind !== 'film' && s.kind !== 'idea')?.title ?? null;
  const press = (id: Habit) => lag(w, id) + (id === 'biz' ? PAYS : 0) + (owesPromise(board, id) ? PROMISE : 0);
  const habits = HABITS.filter((id) => need(w, id) && !w.done.some((s) => closes(s, id))).map((id): Scored => {
    const promise = owesPromise(board, id);
    return {
      score: press(id),
      move: { ...BASE, key: id, kind: id, why: need(w, id) >= w.daysLeft ? 'behind' : 'next', what: id === 'film' && !promise ? story : null, ...(promise ? { promise } : {}) },
    };
  });
  const plan = dayPlan(board, now), here = Math.max(0, ...plan.filter((t) => t.at === null && !t.skipped && t.from <= now).map((t) => t.from));
  const inTime = (t: Task) => (!board.items.find((i) => i.id === t.item)?.part ? 0 : t.from > now ? TOO_EARLY : t.from === here ? IN_TIME : 0);
  const own = plan.filter((t) => t.kind === 'own' && t.at === null)
    .map((t): Scored => ({ score: inTime(t) + Math.max(OWN, ...HABITS.filter((id) => id === habitIn(t.of ?? '') && need(w, id)).map(press)), move: { ...BASE, key: t.key, kind: 'own', why: 'next', what: t.of } }));
  const post: Scored[] = owesPost(board, now, w) ? [{ score: POST, move: { ...BASE, key: 'post', kind: 'post', why: 'next', what: String(w.ep.n - 1) } }] : [];
  const idea: Scored[] = w.done.some((s) => s.kind === 'idea') ? [] : [{ score: 0.1, move: { ...BASE, key: 'idea', kind: 'idea', why: 'next' } }];

  const fits = FITS.find(([until]) => hour < until)?.[1] ?? [];
  return [...trackMoves(board, now, w), ...pickMoves(w), ...habits, ...own, ...post, ...idea]
    .filter((c) => !skipped.has(c.move.key))
    .map((c) => ({ ...c, score: c.score + (fits.includes(c.move.kind) ? FIT : 0) })).sort(best).map((c) => c.move);
}

/** The moves behind the open lines of the day, the best first. */
export function openMoves(board: Board, now: number): Move[] {
  const open = new Set(dayPlan(board, now).filter((t) => t.at === null && !t.skipped).map((t) => t.key));
  return allMoves(board, now).filter((m) => open.has(m.key));
}

/** The one move for this minute, or null when the day is closed or he has waved everything away. */
export function nextMove(board: Board, now: number): Move | null {
  const first = openMoves(board, now)[0];
  if (!first || first.why === 'deadline') return first ?? null;
  const hour = Number(hourFmt.format(now)), all = allMoves(board, now), last = Math.max(0, ...board.scenes.map((s) => s.at));
  const small = all.find((m) => m.kind === (hour < LATE_HOUR ? 'body' : 'idea')) ?? all.find((m) => m.kind === 'idea' || m.kind === 'body');
  if (small && now - last > BREAK) return { ...small, why: 'back' };
  return small && board.skips.length >= PICKY ? small : first;
}

/** How much of the plan is behind him. A number done twice over does not make up for one that was not done. */
export function share(rows: Tally[]): { done: number; of: number } {
  // Five prayers weigh as much as one thing done, or they would outweigh the rest of the week.
  const weigh = (t: Tally) => (t.id === 'pray' ? 1 / PRAYERS_A_DAY : 1);
  return rows.reduce((a, t) => ({ done: a.done + Math.min(t.done, t.of) * weigh(t), of: a.of + t.of * weigh(t) }), { done: 0, of: 0 });
}

export const SPHERES = ['pray', 'work', 'send', 'biz', 'body', 'film', 'money', 'own'] as const;
export type Sphere = (typeof SPHERES)[number];
/** `of` is what his week asks for over the same days; his own things have no number of their own. */
export type Tally = { id: Sphere; done: number; of: number };

const nextDay = (day: string, n = 1) => new Date(utc(day) + n * DAY).toISOString().slice(0, 10);
export type Span = 'week' | 'month' | 'year';
/** The first day of the span that holds this one, and the first day after it. */
export function spanOf(span: Span, day: string): { from: string; until: string } {
  if (span === 'week') return { from: mondayOf(day), until: nextDay(mondayOf(day), 7) };
  const [year, month] = day.split('-').map(Number);
  return span === 'year' ? { from: `${year}-01-01`, until: `${year + 1}-01-01` }
    : { from: `${day.slice(0, 7)}-01`, until: new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10) };
}

/** What a week, a month or a year came to, against the weekly plan over as many days. Without a plan it only counts. */
const KINDS_IN: Record<Exclude<Sphere, 'pray' | 'money'>, SceneKind[]> = { work: ['step', 'work'], send: ['sent'], biz: ['biz'], body: ['body'], film: ['film'], own: ['own'] };
/** Whether a scene is one of those the tally counts for this part of his life. */
export const countsFor = (s: Pick<Scene, 'kind' | 'cat'>, id: Sphere): boolean => (id === 'money' ? closes(s, 'money') : id !== 'pray' && KINDS_IN[id].includes(s.kind));

export function tally(scenes: Scene[], plan: WeekPlan | null, from: string, until: string, prayed = 0): Tally[] {
  const own = distinct(scenes).filter((s) => dayAt(s.at) >= from && dayAt(s.at) < until);
  const weeks = plan ? (utc(until) - utc(from)) / (7 * DAY) : 0, p = plan ?? WEEK_PLAN;
  const row = (id: Sphere, perWeek: number): Tally => ({ id, done: own.filter((s) => countsFor(s, id)).length, of: perWeek && weeks ? Math.max(Math.round(perWeek * weeks), 1) : 0 });
  return [
    { id: 'pray' as const, done: prayed, of: Math.round(weeks * 7) * PRAYERS_A_DAY },
    row('work', STEPS), row('send', SENDS.reduce((n, cat) => n + p[cat], 0)),
    row('biz', p.biz), row('body', p.body), row('film', p.film), row('money', p.money), row('own', 0),
  ].filter((t) => t.done || t.of);
}

/** What she writes at: each part of the day that has something in it, and a second time when an hour later nothing of it is done. */
export type Slot = Place | `${Place}+`;
/** Dawn is called at once, or he sleeps through it. After the other prayers she waits: she never writes on top of one. */
const AFTER: Partial<Record<Place, number>> = { fajr: 0, desk: 0, bed: 0 };
const AFTER_PRAYER = 20 * MIN, AFTER_JUMA = 60 * MIN;
const SLOT_OPEN = HOUR, POKE = 75 * MIN;
const FRIDAY = 4;

/** The things of one part of the day that still wait. */
export const waitingAt = (tasks: Task[], place: Place): Task[] => tasks.filter((t) => t.place === place && t.at === null && !t.skipped);

/** The scene a finished move leaves behind, worded the way the database words a closed step. His own thing keeps its name: a line of the day has it in `of`, a move in `what`. */
export const sceneOf = (m: Move): string | null => (m.kind === 'step' || m.kind === 'work' ? `${m.of}: ${m.say ?? m.what}` : m.kind === 'own' ? m.of ?? m.what : null);

/** Which part of the day to write about now, or null: too early, too late, already written, nothing left in it, or he silenced her. */
export function dueSlot(board: Board, sent: ReadonlySet<string>, now: number): Slot | null {
  if (board.voice === 'mute') return null;
  const day = dayAt(now), rhythm = rhythmOf(day), tasks = dayPlan(board, now), juma = weekday(day) === FRIDAY;
  const own = PLACES.filter((p) => waitingAt(tasks, p).length || owedAt(p, board.marks)).sort((a, b) => rhythm[a] - rhythm[b]);
  const open = (from: number) => now >= from && now < from + SLOT_OPEN;
  for (const [i, place] of own.entries()) {
    if (board.voice === 'quiet' && place !== 'bed') continue;
    const from = rhythm[place] + (AFTER[place] ?? (juma && place === 'dhuhr' ? AFTER_JUMA : AFTER_PRAYER));
    if (open(from) && !sent.has(place)) return place;
    const next = own[i + 1], idle = waitingAt(tasks, place).length > 0 && !tasks.some((t) => t.place === place && t.at !== null);
    if (sent.has(place) && idle && open(from + POKE) && !sent.has(`${place}+`) && !(next && now >= rhythm[next])) return `${place}+`;
  }
  return null;
}

/** The first word to him after a break: only then is his own Sunday voice played back. */
export function firstAfterBreak(board: Board, calls: { at: number }[], now: number): boolean {
  const last = Math.max(0, ...board.scenes.map((s) => s.at));
  return now - last > BREAK && !calls.some((c) => c.at > last + BREAK);
}

const CLIP_ANSWERS = 6 * HOUR;
/** What a clip or a photo is a scene of: the camera move she asked for last, if it was not long ago. */
export function answers(calls: { key: string; at: number }[], board: Board, now: number): Habit | null {
  const call = calls.filter((c) => now - c.at < CLIP_ANSWERS).sort((a, b) => b.at - a.at)[0];
  const habit = HABITS.find((h) => h === call?.key);
  return habit && !board.scenes.some((s) => closes(s, habit) && s.at > call.at) ? habit : null;
}
