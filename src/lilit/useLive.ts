import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { z } from 'zod';
import { boardRow, weekPlan } from '../../supabase/functions/_shared/moves';
import { categoryOf } from '../lib/category';
import { KEYS, unwrap, useMilestones, useMyOpportunities } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { useNotes, useSnoozes, useToday } from '../life/queries';
import { bestShots } from '../life/shots';
import { toCard } from '../life/today';
import { useNow } from '../life/useNow';
import {
  dayOf, isKept, LATE_KEYS, mergeSettings, msOfDay, rowOfPatch, SERVER_KEYS, settingsPatch, toDraft, toFind, toHolding, toIdea, toIncomes, toNote,
  portraitRow, studyRow, toOpp, toPlay, toPortrait, toSettings, toStats, toStudy, toTrack, toWeek, weekStart,
  type Cat, type IdeaRow, type IncomeRow, type InvestmentRow, type LifeEvent, type PipeRow, type PostRow, type Rates, type ServerKey,
  type Settings,
} from './live';
import { rememberedAt } from './remember';
import { LIVE, makeActs, type Acts, type Writer } from './acts';

const STUDIES_SHOWN = 30, PORTRAITS_SHOWN = 2;
// Claude takes a minute or a few; after that the slow refresh of everything else is enough.
const ASK_LOOK_MS = 6_000, ASK_WATCH_MS = 20 * 60_000;
/** While something he asked a model for has no answer yet, the table is looked at again and again. */
const whileAsked = (rows: { done_at: string | null; created_at: string }[] | undefined, now: number) =>
  (rows?.some((s) => !s.done_at && now - Date.parse(s.created_at) < ASK_WATCH_MS) ? ASK_LOOK_MS : false);

export type Config = { steps: Record<Cat, string[]>; rate: number; goal: { n: string; tjs: number; by: string } };

const settingsRow = z.object({
  theme: z.enum(['auto', 'light', 'dark']), accent: z.enum(['none', 'nude']), voice: z.enum(['loud', 'quiet', 'mute']),
  usd_rate: z.coerce.number().nullable(), rub_rate: z.coerce.number().nullable(), eur_rate: z.coerce.number().nullable(),
  goal_amount: z.coerce.number().nullable(), goal_currency: z.enum(['TJS', 'USD']).nullable(), goal_by: z.string().nullable(),
  week_plan: weekPlan.nullable().catch(null),
});
const incomeRow = z.object({
  id: z.string(), kind: z.enum(['swarm', 'prize', 'job', 'investment', 'other']), title: z.string(), amount: z.coerce.number(),
  currency: z.string(), received_on: z.string(), arrived: z.boolean(), paid: z.coerce.number(), due_on: z.string().nullable(),
  tracks: z.object({ opportunity_id: z.string(), opportunities: z.object({ title: z.string() }).nullable() }).nullable(),
});
const investmentRow = z.object({
  id: z.string(), title: z.string(), kind: z.enum(['crypto', 'gold', 'stock', 'deposit', 'business', 'stuck']),
  amount: z.coerce.number(), currency: z.enum(['TJS', 'USD']), invested_on: z.string(), qty: z.coerce.number().nullable(),
  price: z.coerce.number().nullable(), marks: z.array(z.object({ at: z.string(), price: z.coerce.number() })),
  rate: z.coerce.number().nullable(), till: z.string().nullable(),
  source: z.enum(['income', 'own']),
});
const pipeRow = z.object({
  id: z.string(), status: z.enum(['new', 'want', 'skip', 'drafting', 'ready', 'submitted', 'in_progress', 'accepted', 'rejected', 'done', 'dropped']),
  draft: z.string().nullable(), loss_reason: z.string().nullable(), stalled_step: z.string().nullable(),
  prize_won_usd: z.coerce.number().nullable(), applied_at: z.string().nullable(), results_at: z.string().nullable(),
  applied_via: z.string().nullable(), project_path: z.string().nullable(), award: z.string().nullable(), award_ru: z.string().nullable(),
  projects: z.array(z.object({ name: z.string(), url: z.url({ protocol: /^https?$/ }).optional().catch(undefined), summary: z.string().optional() })).catch([]),
});

function useServer(now: Date) {
  const opps = useMyOpportunities({ showIneligible: true });
  const milestones = useMilestones();
  const today = useToday(now);
  const snoozes = useSnoozes();
  const notes = useNotes();
  const pipe = useQuery({
    queryKey: LIVE.pipe,
    queryFn: async (): Promise<PipeRow[]> =>
      z.array(pipeRow).parse(await unwrap(supabase.from('tracks')
        .select('id, status, draft, loss_reason, stalled_step, prize_won_usd, applied_at, results_at, applied_via, project_path, award, award_ru, projects'))),
  });
  const ideas = useQuery({
    queryKey: LIVE.ideas,
    queryFn: () => unwrap<IdeaRow[]>(supabase.from('ideas')
      .select('id, title, status, words, next_step, next_due, opportunity_id, owners_asked, owners_yes, pitch, fit, adaptation, source_url, project, state, blocker, live_url, touched_at, ru')
      .not('user_id', 'is', null).neq('status', 'dismissed')
      .order('score', { ascending: false, nullsFirst: true }).order('updated_at', { ascending: false })),
  });
  const money = useQuery({
    queryKey: LIVE.money,
    queryFn: async () => {
      const [incomes, settings] = await Promise.all([
        unwrap(supabase.from('incomes')
          .select('id, kind, title, amount, currency, received_on, arrived, paid, due_on, tracks(opportunity_id, opportunities(title))')
          .order('received_on', { ascending: false }).order('created_at', { ascending: false }))
          .then((rows): IncomeRow[] => z.array(incomeRow).parse(rows)),
        unwrap(supabase.from('life_settings')
          .select('theme, accent, voice, usd_rate, rub_rate, eur_rate, goal_amount, goal_currency, goal_by, week_plan').maybeSingle())
          .then((row) => (row ? settingsRow.parse(row) : null)),
      ]);
      return { incomes, settings };
    },
  });
  const investments = useQuery({
    queryKey: LIVE.investments,
    queryFn: async (): Promise<InvestmentRow[]> => z.array(investmentRow).parse(await unwrap(
      supabase.from('investments').select('id, title, kind, amount, currency, invested_on, qty, price, marks, rate, till, source')
        .order('invested_on', { ascending: false }),
    )),
  });
  const posts = useQuery({
    queryKey: LIVE.posts,
    queryFn: () => unwrap<PostRow[]>(supabase.from('post_drafts').select('id, body, kind, status, idea_id, track_id, on_day')
      .order('updated_at', { ascending: false })),
  });
  const monday = weekStart(now.getTime());
  const events = useQuery({
    queryKey: [...LIVE.events, monday],
    queryFn: () => unwrap<LifeEvent[]>(supabase.from('life_events').select('kind, at, title, amount, currency, ref')
      .gte('at', new Date(msOfDay(monday)).toISOString()).lt('at', new Date(msOfDay(monday) + 7 * 864e5).toISOString()).order('at')),
  });
  const day = dayOf(now.getTime());
  const marks = useQuery({
    queryKey: [...LIVE.marks, day],
    queryFn: () => unwrap<{ what: string }[]>(supabase.from('day_marks').select('what').eq('day', day)),
  });
  const board = useQuery({
    queryKey: [...LIVE.board, day],
    queryFn: async () => boardRow.parse(await unwrap(supabase.rpc('move_board', { p_day: day }))),
  });
  const studies = useQuery({
    queryKey: LIVE.studies,
    queryFn: async () => z.array(studyRow).parse(await unwrap(supabase.from('idea_studies')
      .select('id, idea_ids, wish, tries, created_at, answer, solver, done_at, idea_id').order('created_at', { ascending: false }).limit(STUDIES_SHOWN))),
    refetchInterval: (q) => whileAsked(q.state.data, now.getTime()),
  });
  const portraits = useQuery({
    queryKey: LIVE.portraits,
    queryFn: async () => z.array(portraitRow).parse(await unwrap(supabase.from('portraits')
      .select('id, tries, created_at, used, answer, solver, done_at').order('created_at', { ascending: false }).limit(PORTRAITS_SHOWN))),
    refetchInterval: (q) => whileAsked(q.state.data, now.getTime()),
  });
  // What the queries fill, by the name of the tab. The board is not here: without it there is nothing to show.
  const parts = { 'Подачи': [opps, milestones, today, snoozes, pipe], 'Идеи': [notes, ideas], 'Деньги': [money, investments], 'Контент': [posts, events], 'Сегодня': [marks] };
  const lost = Object.entries(parts).filter(([, qs]) => qs.some((q) => q.error && q.data === undefined)).map(([name]) => name);
  return {
    opps: opps.data, milestones: milestones.data, today: today.data, snoozes: snoozes.data, notes: notes.data,
    pipe: pipe.data, ideas: ideas.data, money: money.data, investments: investments.data, posts: posts.data, events: events.data, marks: marks.data, board: board.data, studies: studies.data, portraits: portraits.data,
    // Settled: each of them has answered or given up.
    lost, settled: Object.values(parts).flat().every((q) => q.data !== undefined || q.error),
    dead: board.isError && board.data === undefined, stale: (board.isError || board.isPaused) && board.data !== undefined, boardAt: board.dataUpdatedAt,
  };
}

/** What the screens show in place of a table that did not come. */
const nothing = (cfg: Config, now: number): Partial<Record<ServerKey, unknown>> => ({
  opps: [], decided: [], later: {}, tracks: [], stats: toStats([], [], { USD: cfg.rate }), notes: [], ideas: [], finds: [], incomes: [], play: [],
  holdings: [], drafts: [], week: toWeek([], now), settings: toSettings(null, cfg), marks: [], shots: [],
});

type Store = Record<ServerKey | 'greeted' | 'history', unknown>;

function useMapped(cfg: Config, now: Date) {
  const s = useServer(now);
  const saved = s.money?.settings;
  const rate = saved?.usd_rate ?? cfg.rate;
  const rates = useMemo(
    (): Rates => ({ USD: rate, RUB: saved?.rub_rate ?? undefined, EUR: saved?.eur_rate ?? undefined }),
    [saved, rate],
  );
  const day = dayOf(now.getTime());

  const opps = useMemo(() => {
    if (!s.opps || !s.today || !s.snoozes) return undefined;
    const byId = new Map(s.opps.map((o) => [o.id, o]));
    const cards = s.today.piles.flatMap((p) => p.cards);
    const picked = new Set(cards.map((c) => c.id));
    // Cards he put off are out of today's portion; they still belong to the stack under "later".
    const asleep = s.opps.filter((o) => (s.snoozes!.get(o.id) ?? '') > day && !picked.has(o.id) && (!o.track_status || o.track_status === 'new'));
    const live = cards.flatMap((c) => (byId.has(c.id) ? [toOpp(c, byId.get(c.id)!, rate)] : []));
    return [...live, ...asleep.map((o) => toOpp(toCard(o, categoryOf(o.kind), now), o, rate))];
  }, [s.opps, s.today, s.snoozes, day, rate, now]);

  const decided = useMemo(() => s.today?.piles.flatMap((p) => p.cards.filter((c) => c.decision !== 'new').map((c) => c.id)), [s.today]);
  const later = useMemo(() => (s.snoozes
    ? Object.fromEntries([...s.snoozes].filter(([, until]) => until > day).map(([id, until]) => [id, msOfDay(until)]))
    : undefined), [s.snoozes, day]);
  const tracks = useMemo(() => {
    if (!s.opps || !s.pipe || !s.milestones) return undefined;
    const rows = new Map(s.pipe.map((r) => [r.id, r]));
    return s.opps.flatMap((o) => {
      const row = o.track_id ? rows.get(o.track_id) : undefined;
      const t = row ? toTrack(o, row, s.milestones!, cfg.steps) : null;
      return t ? [t] : [];
    });
  }, [s.opps, s.pipe, s.milestones, cfg.steps]);
  const stats = useMemo(() => (s.pipe && s.money ? toStats(s.pipe, s.money.incomes, rates, s.milestones) : undefined), [s.pipe, s.money, rates, s.milestones]);
  const notes = useMemo(() => s.notes?.map(toNote), [s.notes]);
  const ideas = useMemo(() => s.ideas?.filter(isKept).map(toIdea), [s.ideas]);
  const finds = useMemo(() => s.ideas?.filter((i) => !isKept(i)).map(toFind), [s.ideas]);
  const incomes = useMemo(() => (s.money ? toIncomes(s.money.incomes, rates) : undefined), [s.money, rates]);
  const play = useMemo(() => (s.money ? toPlay(s.money.incomes, rate) : undefined), [s.money, rate]);
  const holdings = useMemo(() => s.investments?.map(toHolding), [s.investments]);
  const drafts = useMemo(() => {
    if (!s.posts || !s.opps) return undefined;
    const oppOfTrack = new Map(s.opps.flatMap((o) => (o.track_id ? [[o.track_id, o.id] as const] : [])));
    return s.posts.map((p) => toDraft(p, oppOfTrack));
  }, [s.posts, s.opps]);
  const week = useMemo(() => (s.events ? toWeek(s.events, now.getTime()) : undefined), [s.events, now]);
  const marks = useMemo(() => s.marks?.map((m) => m.what), [s.marks]);
  const shots = useMemo(() => s.opps && bestShots(s.opps, now.getTime())
    .map((o) => ({ ...toOpp(toCard(o, 'hack', now), o, rate), people: o.participants })), [s.opps, rate, now]);
  const studies = useMemo(() => s.studies?.map(toStudy), [s.studies]);
  const portraits = useMemo(() => s.portraits?.map(toPortrait), [s.portraits]);
  const settings = useMemo(() => (s.money ? toSettings(saved ?? null, cfg) : undefined), [s.money, saved, cfg]);

  const server = useMemo(
    () => ({ opps, decided, later, tracks, stats, notes, ideas, finds, incomes, play, holdings, drafts, week, settings, marks, board: s.board, shots, studies, portraits }),
    [opps, decided, later, tracks, stats, notes, ideas, finds, incomes, play, holdings, drafts, week, settings, marks, s.board, shots, studies, portraits],
  );
  return { server, lost: s.lost, settled: s.settled, dead: s.dead, stale: s.stale, boardAt: s.boardAt };
}

// What a Claude session reports while the app stays open: read again every minute.
const MOVING: QueryKey[] = [KEYS.milestones, LIVE.pipe, LIVE.ideas, LIVE.board, ['life', 'notes']];
const UNDO_MS = 5300;
const TYPE_MS = 700;

/**
 * The screens' store (st.x reads, set.x writes) filled from the database. A screen writes locally first for
 * the instant answer and calls act.x for the server; while a write is in flight its keys are held, and when it
 * lands the keys are filled again from what the server says. A failed write is undone that way too.
 */
export function useLive(cfg: Config, onError: (e: unknown) => void) {
  const now = useNow();
  const qc = useQueryClient();
  const mapped = useMapped(cfg, now);
  const opened = useRef(now);
  useEffect(() => {
    if (now === opened.current) return;
    MOVING.forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
    void qc.refetchQueries({ predicate: (q) => q.state.status === 'error' });
  }, [now, qc]);
  const [st, setSt] = useState<Store>({ greeted: {}, history: [], ...Object.fromEntries(SERVER_KEYS.map((k) => [k, LATE_KEYS.includes(k) ? [] : undefined])) } as Store);
  const holds = useRef(new Map<ServerKey, number>());
  const [released, setReleased] = useState(0);
  const errorRef = useRef(onError);
  errorRef.current = onError;

  const set = useMemo(() => Object.fromEntries((['greeted', 'history', ...SERVER_KEYS] as const).map((k) => [
    k, (v: unknown) => setSt((s) => ({ ...s, [k]: typeof v === 'function' ? (v as (x: unknown) => unknown)(s[k]) : v })),
  ])), []);

  useEffect(() => {
    setSt((s) => {
      let next = s;
      for (const k of SERVER_KEYS) {
        const v = mapped.server[k];
        if (v !== undefined && !holds.current.get(k) && s[k] !== v) next = { ...next, [k]: v };
      }
      return next;
    });
  }, [mapped.server, released]);

  const onRelease = useCallback(() => setReleased((n) => n + 1), []);
  const onWriteError = useCallback((e: unknown) => errorRef.current(e), []);
  const writer = useWriter(qc, holds, onRelease, onWriteError);
  const stRef = useRef(st);
  stRef.current = st;
  // Rate and goal follow the settings on the phone, so a change shows before the server has it.
  const mine = st.settings as Settings | undefined;
  const rate = mine?.rates.usd ?? cfg.rate;
  const goal = useMemo(
    () => (mine ? { ...cfg.goal, tjs: mine.goalTjs, by: new Date(msOfDay(mine.goalBy)).toISOString() } : cfg.goal),
    [mine?.goalTjs, mine?.goalBy, cfg.goal],
  );
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const before = useRef(new Map<string, string | null>());
  const acts: Acts = useMemo(
    () => makeActs(writer, () => stRef.current as never, () => rateRef.current, before.current),
    [writer],
  );

  // set.settings(patch) is the one setter that also writes: the settings screen has no act of its own.
  const setAll = useMemo(() => ({
    ...set,
    settings: (patch: unknown) => {
      const change = settingsPatch.safeParse(patch);
      if (!change.success) {
        errorRef.current(change.error);
        return;
      }
      const row = rowOfPatch(change.data);
      if (!Object.keys(row).length) return;
      setSt((s) => ({ ...s, settings: mergeSettings((s.settings as Settings | undefined) ?? toSettings(null, cfg), change.data) }));
      acts.settings(row);
    },
  }), [set, acts, cfg]);

  const needed = SERVER_KEYS.filter((k) => !LATE_KEYS.includes(k)), loaded = needed.filter((k) => st[k] !== undefined).length / needed.length;
  // One dead table must not keep the whole app shut: its screens open empty, and the header says which.
  const open = loaded < 1 && mapped.settled && !!mapped.server.board && mapped.lost.length > 0;
  const shown = useMemo(() => (open ? { ...nothing(cfg, now.getTime()), ...Object.fromEntries(Object.entries(st).filter(([, v]) => v !== undefined)) } : st), [open, st, cfg, now]);
  const trouble = mapped.stale ? { since: mapped.boardAt || rememberedAt() } : mapped.lost.length ? { lost: mapped.lost } : null;
  const again = useCallback(() => void qc.refetchQueries({ predicate: (q) => q.state.status === 'error' || q.state.fetchStatus === 'paused' }), [qc]);
  return { st: shown, set: setAll, acts, loaded, ready: loaded === 1 || open, dead: mapped.dead, trouble, again, rate, goal };
}

type Timer = { timer: ReturnType<typeof setTimeout>; release: () => void; job: () => Promise<unknown>; keys: ServerKey[]; refresh: QueryKey[] };

function useWriter(qc: QueryClient, holds: { current: Map<ServerKey, number> }, onRelease: () => void, onError: (e: unknown) => void): Writer {
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const timers = useRef(new Map<string, Timer>());

  const hold = useCallback((keys: ServerKey[]) => {
    keys.forEach((k) => holds.current.set(k, (holds.current.get(k) ?? 0) + 1));
    let done = false;
    return () => {
      if (done) return;
      done = true;
      keys.forEach((k) => holds.current.set(k, (holds.current.get(k) ?? 1) - 1));
      onRelease();
    };
  }, [holds, onRelease]);

  // Writes go one after another, so a step ticked right after "take" finds its track on the server.
  const run = useCallback((keys: ServerKey[], refresh: QueryKey[], job: () => Promise<unknown>) => {
    const release = hold(keys);
    const next = chain.current
      .then(job)
      .catch(onError)
      .then(() => Promise.all(refresh.map((queryKey) => qc.invalidateQueries({ queryKey }))))
      .finally(release);
    chain.current = next;
    return next;
  }, [hold, onError, qc]);

  const fire = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (!t) return;
    clearTimeout(t.timer);
    timers.current.delete(id);
    void run(t.keys, t.refresh, t.job).finally(t.release);
  }, [run]);

  // Typing is saved once it pauses; a delete waits out its undo. Either can be called off before it runs.
  const soon = useCallback((id: string, keys: ServerKey[], refresh: QueryKey[], job: () => Promise<unknown>, ms = TYPE_MS) => {
    const prev = timers.current.get(id);
    if (prev) clearTimeout(prev.timer);
    const release = prev?.release ?? hold(keys);
    timers.current.set(id, { timer: setTimeout(() => fire(id), ms), release, job, keys, refresh });
  }, [fire, hold]);

  // Closing the Mini App hides the page: whatever is waiting goes out now instead of being lost.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') [...timers.current.keys()].forEach(fire);
    };
    document.addEventListener('visibilitychange', flush);
    return () => document.removeEventListener('visibilitychange', flush);
  }, [fire]);

  const cancel = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (!t) return;
    clearTimeout(t.timer);
    timers.current.delete(id);
    t.release();
  }, []);

  const refresh = useCallback((keys: QueryKey[]) => keys.forEach((queryKey) => void qc.invalidateQueries({ queryKey })), [qc]);
  return useMemo(() => ({ run, soon, cancel, refresh, undoMs: UNDO_MS }), [run, soon, cancel, refresh]);
}
