import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useIdeas } from '../lib/ideas';
import { KEYS, TRACK_WRITES, unwrap, useMilestones, useMyOpportunities } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { isSignedIn } from './session';
import type { MyOpportunity } from '../lib/types';
import { buildIdeas } from './atlas';
import { buildPortfolio, INVEST_KINDS, type Investment } from './invest';
import { CURRENCIES, INCOME_KINDS, todayInDushanbe, weekAgo, type Currency, type Income, type IncomeKind, type LifeEvent, type Note } from './model';
import { buildMoney, type LinkedIncome, type PlayTrack, type Settings } from './moneyModel';
import { buildPipeline, type Move, type PipeTrack } from './pipeline';
import { buildToday, proposePicks, type Snoozes, type StoredPick } from './today';
import type { Score } from './voice';

const LIFE = {
  score: ['life', 'score'] as const,
  notes: ['life', 'notes'] as const,
  incomes: ['life', 'incomes'] as const,
  week: ['life', 'week'] as const,
  today: ['life', 'today'] as const,
  money: ['life', 'money'] as const,
  pipeline: ['life', 'pipeline'] as const,
  investments: ['life', 'investments'] as const,
  snoozes: ['life', 'snoozes'] as const,
  weekEvents: ['life', 'week-events'] as const,
  posts: ['life', 'posts'] as const,
};
const NOTES_SHOWN = 200;

export type { Score };

export function useLifeScore() {
  return useQuery({
    queryKey: LIFE.score,
    queryFn: () => unwrap<Score>(supabase.from('life_score').select('submitted, replied, won').single()),
  });
}

export function useNotes() {
  return useQuery({
    queryKey: LIFE.notes,
    queryFn: () => unwrap<Note[]>(
      supabase.from('inbox_notes').select('id, kind, body, project, transcribed, duration_s, idea_id, routed_by, routed_word, created_at, photo_path, sorted_at, answer, note_deeds(id, title, undone_at)')
        .order('created_at', { ascending: false }).limit(NOTES_SHOWN),
    ),
  });
}

export function useIncomes() {
  return useQuery({
    queryKey: LIFE.incomes,
    queryFn: () => unwrap<Income[]>(
      supabase.from('incomes').select('id, kind, title, amount, currency, received_on, track_id, arrived, paid, due_on')
        .order('received_on', { ascending: false }).order('created_at', { ascending: false }),
    ),
  });
}

/** The last seven days of real events, and how many voice notes came in over the same days. */
export function useWeek(now: Date) {
  const since = weekAgo(now);
  return useQuery({
    queryKey: [...LIFE.week, since.slice(0, 13)],
    queryFn: async () => {
      const [events, voice] = await Promise.all([
        unwrap<LifeEvent[]>(supabase.from('life_events').select('id, kind, at, title, amount, currency').gte('at', since).order('at', { ascending: false })),
        supabase.from('inbox_notes').select('id', { count: 'exact', head: true }).eq('kind', 'voice').gte('created_at', since),
      ]);
      if (voice.error) throw new Error(voice.error.message);
      return { events, voiceNotes: voice.count ?? 0 };
    },
  });
}

export type NewIncome = { kind: IncomeKind; title: string; amount: number; currency: Currency; received_on: string };

export function useAddIncome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (income: NewIncome) => unwrap(supabase.from('incomes').insert(income)),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.incomes }), qc.invalidateQueries({ queryKey: LIFE.week }), qc.invalidateQueries({ queryKey: LIFE.money })]),
  });
}

export function useDeleteIncome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('incomes').delete().eq('id', id)),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.incomes }), qc.invalidateQueries({ queryKey: LIFE.week }), qc.invalidateQueries({ queryKey: LIFE.money })]),
  });
}

export type Decision = { opportunityId: string; previousTrackId: string | null };

/** Takes a swipe back: a track the swipe created is deleted, a track that was there goes back to new. */
export function useUndoDecision() {
  const qc = useQueryClient();
  return useMutation({
    retry: 3,
    scope: { id: TRACK_WRITES },
    mutationFn: ({ opportunityId, previousTrackId }: Decision) =>
      previousTrackId
        ? unwrap(supabase.from('tracks').update({ status: 'new', updated_at: new Date().toISOString() }).eq('id', previousTrackId))
        : unwrap(supabase.from('tracks').delete().eq('opportunity_id', opportunityId)),
    onMutate: async ({ opportunityId }) => {
      await qc.cancelQueries({ queryKey: KEYS.opps });
      qc.setQueryData<MyOpportunity[]>(KEYS.opps, (rows) =>
        rows?.map((o) => (o.id === opportunityId ? { ...o, track_status: 'new' } : o)));
    },
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: KEYS.opps }),
      qc.invalidateQueries({ queryKey: LIFE.money }),
      qc.invalidateQueries({ queryKey: LIFE.score }),
      qc.invalidateQueries({ queryKey: LIFE.week }),
    ]),
  });
}

/** After a swipe lands, the score and the week change on the server through triggers. */
export function useRefreshAfterDecision() {
  const qc = useQueryClient();
  return () => Promise.all([LIFE.score, LIFE.week, LIFE.money].map((queryKey) => qc.invalidateQueries({ queryKey })));
}

/**
 * Today's portion. The first open of the day (or the morning message) fixes it on the server; every later
 * open reads the same cards, so swiping three jobs does not pull three more in.
 */
export function useToday(now: Date) {
  const day = todayInDushanbe(now);
  const opps = useMyOpportunities({ showIneligible: true });
  const score = useLifeScore();
  const snoozes = useSnoozes();
  const proposal = useMemo(
    () => (opps.data && snoozes.data ? proposePicks(opps.data, now, snoozes.data) : undefined),
    [opps.data, snoozes.data, now],
  );
  // The key flips once the radar has something to propose, so an early empty answer is asked again.
  const picks = useQuery({
    queryKey: [...LIFE.today, day, Boolean(proposal?.length)],
    // Before signing in it would answer with nothing, and nothing would stay for the whole day.
    enabled: () => isSignedIn() && Boolean(proposal),
    staleTime: Infinity,
    queryFn: () => unwrap<StoredPick[]>(supabase.rpc('claim_today', { p_day: day, p_picks: proposal ?? [] })),
  });
  const data = useMemo(
    () => (opps.data && picks.data && score.data && snoozes.data
      ? buildToday(day, picks.data, opps.data, score.data, now, snoozes.data) : undefined),
    [day, opps.data, picks.data, score.data, snoozes.data, now],
  );
  return {
    data,
    isLoading: opps.isLoading || picks.isLoading || score.isLoading || snoozes.isLoading,
    error: opps.error ?? picks.error ?? score.error ?? snoozes.error,
  };
}

/** Cards he put off, each with the day it comes back. */
export function useSnoozes() {
  return useQuery({
    queryKey: LIFE.snoozes,
    queryFn: async (): Promise<Snoozes> => {
      const rows = await unwrap<{ opportunity_id: string; until: string }[]>(supabase.from('card_snoozes').select('opportunity_id, until'));
      return new Map(rows.map((r) => [r.opportunity_id, r.until]));
    },
  });
}

/** Puts a card off until a day, or brings it back now with until = null. */
export function useSnooze() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ opportunityId, until }: { opportunityId: string; until: string | null }) =>
      until
        ? unwrap(supabase.from('card_snoozes').upsert({ opportunity_id: opportunityId, until }, { onConflict: 'user_id,opportunity_id' }))
        : unwrap(supabase.from('card_snoozes').delete().eq('opportunity_id', opportunityId)),
    onSettled: () => qc.invalidateQueries({ queryKey: LIFE.snoozes }),
  });
}

const incomeRow = z.object({
  id: z.string(), kind: z.enum(INCOME_KINDS), title: z.string(), amount: z.number(), currency: z.enum(CURRENCIES),
  received_on: z.string(), track_id: z.string().nullable(), arrived: z.boolean(),
  paid: z.coerce.number(), due_on: z.string().nullable(),
  tracks: z.object({ opportunity_id: z.string(), opportunities: z.object({ title: z.string() }).nullable() }).nullable(),
});
const playRow = z.object({
  id: z.string(), response: z.string().nullable(), results_at: z.string().nullable(), opportunity_id: z.string(),
  opportunities: z.object({ title: z.string(), kind: z.string(), prize_usd: z.number().nullable() }).nullable(),
});

/** The money tab with its links: an income knows its opportunity and idea, a pending application knows its prize. */
export function useMoney(now: Date) {
  const q = useQuery({
    queryKey: LIFE.money,
    queryFn: async () => {
      const [incomes, settings, play, ideas] = await Promise.all([
        unwrap(supabase.from('incomes')
          .select('id, kind, title, amount, currency, received_on, track_id, arrived, paid, due_on, tracks(opportunity_id, opportunities(title))')
          .order('received_on', { ascending: false }).order('created_at', { ascending: false }))
          .then((rows) => z.array(incomeRow).parse(rows)),
        unwrap<Settings | null>(supabase.from('life_settings').select('usd_rate, goal_title, goal_amount, goal_currency').maybeSingle()),
        unwrap(supabase.from('tracks').select('id, response, results_at, opportunity_id, opportunities(title, kind, prize_usd)').eq('status', 'submitted'))
          .then((rows) => z.array(playRow).parse(rows)),
        unwrap<{ id: string; title: string; opportunity_id: string }[]>(
          supabase.from('ideas').select('id, title, opportunity_id').not('opportunity_id', 'is', null).not('user_id', 'is', null),
        ),
      ]);
      return { incomes, settings, play, ideas };
    },
  });
  const data = useMemo(() => {
    if (!q.data) return undefined;
    const { incomes, settings, play, ideas } = q.data;
    const ideaByOpp = new Map(ideas.map((i) => [i.opportunity_id, i]));
    const linked: LinkedIncome[] = incomes.map(({ tracks, ...income }) => ({
      ...income,
      trackTitle: tracks?.opportunities?.title ?? null,
      ideaTitle: (tracks && ideaByOpp.get(tracks.opportunity_id)?.title) ?? null,
    }));
    const playTracks: PlayTrack[] = play.flatMap(({ opportunities: o, ...t }) => (o ? [{ ...t, ...o }] : []));
    return buildMoney(linked, settings, playTracks, new Map(ideas.map((i) => [i.opportunity_id, i.id])), now);
  }, [q.data, now]);
  return { data, isLoading: q.isLoading, error: q.error };
}

export type SettingsChange = Partial<Settings>;

/** The rate and the goal: one row per user, written on first change. */
export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: SettingsChange) => unwrap(supabase.from('life_settings').upsert(change, { onConflict: 'user_id' })),
    // The rate converts investments too.
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.money }), qc.invalidateQueries({ queryKey: LIFE.investments })]),
  });
}

/** The ideas tab: the inbox of raw notes over his atlas. */
export function useIdeasScreen(now: Date) {
  const notes = useNotes();
  const ideas = useIdeas();
  const data = useMemo(
    () => (notes.data && ideas.data ? buildIdeas(notes.data, ideas.data, now) : undefined),
    [notes.data, ideas.data, now],
  );
  return { data, isLoading: notes.isLoading || ideas.isLoading, error: notes.error ?? ideas.error };
}

/** Moves a note into an idea of the atlas, or back to the inbox with null. */
export function useAttachNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ noteId, ideaId }: { noteId: string; ideaId: string | null }) =>
      unwrap(supabase.from('inbox_notes').update({ idea_id: ideaId }).eq('id', noteId)),
    onSettled: () => qc.invalidateQueries({ queryKey: LIFE.notes }),
  });
}

function usePrizeWrite<T>(write: (input: T) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => unwrap(write(input)),
    onSettled: () => Promise.all([LIFE.money, LIFE.incomes, LIFE.weekEvents].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

/** A won prize came in whole: it joins the totals on the day he says. */
export const useMarkArrived = () =>
  usePrizeWrite(({ id, on }: { id: string; on: string }) => supabase.from('incomes').update({ arrived: true, received_on: on }).eq('id', id));
/** Part of a prize came in. Returns what is still owed; the last part marks it arrived. */
export const usePrizePaid = () =>
  usePrizeWrite(({ id, sum, on }: { id: string; sum: number; on: string }) =>
    supabase.rpc('life_income_paid', { p_income: id, p_sum: sum, p_on: on }));
/** The day the organisers promised to pay, or null when they stopped promising. */
export const usePayoutDue = () =>
  usePrizeWrite(({ id, due }: { id: string; due: string | null }) => supabase.from('incomes').update({ due_on: due }).eq('id', id));

const pipeRow = z.object({
  id: z.string(), results_at: z.string().nullable(), prize_won_usd: z.coerce.number().nullable(), response: z.string().nullable(),
  applied_at: z.string().nullable(), closed_at: z.string().nullable(), draft: z.string().nullable(), loss_reason: z.string().nullable(),
});

/** The submission board: every taken opportunity on its stage, with steps, draft and outcome. */
export function usePipeline(now: Date) {
  const opps = useMyOpportunities({ showIneligible: true });
  const steps = useMilestones();
  const tracks = useQuery({
    queryKey: LIFE.pipeline,
    queryFn: async (): Promise<PipeTrack[]> =>
      z.array(pipeRow).parse(await unwrap(supabase.from('tracks').select('id, results_at, prize_won_usd, response, applied_at, closed_at, draft, loss_reason'))),
  });
  const data = useMemo(
    () => (opps.data && steps.data && tracks.data ? buildPipeline(opps.data, steps.data, tracks.data, now) : undefined),
    [opps.data, steps.data, tracks.data, now],
  );
  return { data, isLoading: opps.isLoading || steps.isLoading || tracks.isLoading, error: opps.error ?? steps.error ?? tracks.error };
}

/** Moves a submission to a stage, or closes a submitted one as won (with the prize in dollars) or lost (with why). */
export function useMoveTrack() {
  const qc = useQueryClient();
  return useMutation({
    retry: 3,
    scope: { id: TRACK_WRITES },
    mutationFn: ({ trackId, to, prizeUsd = null, why = null }: { trackId: string; to: Move; prizeUsd?: number | null; why?: string | null }) =>
      unwrap<string>(supabase.rpc('life_track_move', { p_track: trackId, p_to: to, p_prize_usd: prizeUsd, p_why: why })),
    onSettled: () => Promise.all([KEYS.opps, KEYS.milestones, LIFE.pipeline, LIFE.money, LIFE.incomes, LIFE.score, LIFE.week, LIFE.weekEvents]
      .map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

export function useSaveDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ trackId, draft }: { trackId: string; draft: string }) =>
      unwrap(supabase.from('tracks').update({ draft, updated_at: new Date().toISOString() }).eq('id', trackId)),
    onSettled: () => qc.invalidateQueries({ queryKey: LIFE.pipeline }),
  });
}

/** One more step on a track's plan, after the ones it has. */
export function useAddStep() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ trackId, title, sort, dueAt = null }: { trackId: string; title: string; sort: number; dueAt?: string | null }) => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('not signed in');
      return unwrap(supabase.from('milestones').insert({ user_id: auth.user.id, track_id: trackId, title, sort, due_at: dueAt }));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.milestones }),
  });
}

const investmentRow = z.object({
  id: z.string(), title: z.string(), kind: z.enum(INVEST_KINDS), amount: z.coerce.number(), currency: z.enum(['TJS', 'USD']),
  invested_on: z.string(), qty: z.coerce.number().nullable(), price: z.coerce.number().nullable(),
  marks: z.array(z.object({ at: z.string(), price: z.coerce.number() })), rate: z.coerce.number().nullable(),
  till: z.string().nullable(), note: z.string().nullable(),
});

/** His investments with the somoni rate from his settings. */
export function usePortfolio(now: Date) {
  const q = useQuery({
    queryKey: LIFE.investments,
    queryFn: async () => {
      const [rows, settings] = await Promise.all([
        unwrap(supabase.from('investments').select('id, title, kind, amount, currency, invested_on, qty, price, marks, rate, till, note')
          .order('invested_on', { ascending: false })).then((r) => z.array(investmentRow).parse(r)),
        unwrap<{ usd_rate: number | null } | null>(supabase.from('life_settings').select('usd_rate').maybeSingle()),
      ]);
      return { rows, rate: settings?.usd_rate ?? null };
    },
  });
  const data = useMemo(() => (q.data ? buildPortfolio(q.data.rows, q.data.rate, now) : undefined), [q.data, now]);
  return { data, isLoading: q.isLoading, error: q.error };
}

export type NewInvestment = Pick<Investment, 'title' | 'kind' | 'amount' | 'currency' | 'invested_on'>
  & Partial<Pick<Investment, 'qty' | 'price' | 'rate' | 'till' | 'note'>>;

function useInvestmentWrite<T>(write: (input: T) => PromiseLike<{ data: unknown; error: { message: string } | null }>, also: readonly (readonly string[])[] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => unwrap(write(input)),
    onSettled: () => Promise.all([LIFE.investments, LIFE.week, ...also].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

export const useAddInvestment = () => useInvestmentWrite((i: NewInvestment) => supabase.from('investments').insert(i));
/** Any field, a new price included: the server keeps one price mark per day from it. */
export const useEditInvestment = () =>
  useInvestmentWrite(({ id, change }: { id: string; change: Partial<NewInvestment> }) => supabase.from('investments').update(change).eq('id', id));
export const useDeleteInvestment = () => useInvestmentWrite((id: string) => supabase.from('investments').delete().eq('id', id));
/** "Cashed out": stuck money becomes an income of what really arrived, and leaves the investments. */
export const useCashOut = () =>
  useInvestmentWrite(
    ({ id, amount = null, on = null }: { id: string; amount?: number | null; on?: string | null }) =>
      supabase.rpc('invest_cash_out', { p_investment: id, p_amount: amount, p_on: on }),
    [LIFE.money, LIFE.incomes],
  );

export type WeekEvent = z.infer<typeof weekEventRow>;
const weekEventRow = z.object({
  kind: z.enum(['deadline', 'submitted', 'results', 'payout', 'idea_step']), at: z.string(), day: z.string(), title: z.string(),
  about: z.string().nullable(), amount: z.coerce.number().nullable(), currency: z.enum(CURRENCIES).nullable(), ref: z.string(),
});

/** Every dated thing between two days, both included: deadlines, submissions, results, promised payouts, idea steps. */
export function useWeekEvents(from: string, to: string) {
  return useQuery({
    queryKey: [...LIFE.weekEvents, from, to],
    queryFn: async () => z.array(weekEventRow).parse(await unwrap(
      supabase.from('week_events').select('kind, at, day, title, about, amount, currency, ref').gte('day', from).lte('day', to).order('at'),
    )),
  });
}

export type PostDraft = { id: string; body: string; idea_id: string | null; track_id: string | null; copied_at: string | null; updated_at: string };

/** Posts kept for the content tab, newest first. */
export function usePostDrafts() {
  return useQuery({
    queryKey: LIFE.posts,
    queryFn: () => unwrap<PostDraft[]>(supabase.from('post_drafts').select('id, body, idea_id, track_id, copied_at, updated_at').order('updated_at', { ascending: false })),
  });
}

type PostChange = Partial<Pick<PostDraft, 'body' | 'idea_id' | 'track_id' | 'copied_at'>>;

/** Saves a post: a new one without id, a change to one with it. Copying it is a change of copied_at. */
export function useSavePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, change }: { id?: string; change: PostChange }) =>
      unwrap(id ? supabase.from('post_drafts').update(change).eq('id', id) : supabase.from('post_drafts').insert(change)),
    onSettled: () => qc.invalidateQueries({ queryKey: LIFE.posts }),
  });
}

export function useDeletePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('post_drafts').delete().eq('id', id)),
    onSettled: () => qc.invalidateQueries({ queryKey: LIFE.posts }),
  });
}
