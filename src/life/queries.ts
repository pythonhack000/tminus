import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KEYS, TRACK_WRITES, unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import type { MyOpportunity } from '../lib/types';
import { weekAgo, type Currency, type Income, type IncomeKind, type LifeEvent, type Note } from './model';

const LIFE = {
  score: ['life', 'score'] as const,
  notes: ['life', 'notes'] as const,
  incomes: ['life', 'incomes'] as const,
  week: ['life', 'week'] as const,
};
const NOTES_SHOWN = 200;

export type Score = { submitted: number; replied: number; won: number };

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
      supabase.from('inbox_notes').select('id, kind, body, project, transcribed, duration_s, created_at')
        .order('created_at', { ascending: false }).limit(NOTES_SHOWN),
    ),
  });
}

export function useIncomes() {
  return useQuery({
    queryKey: LIFE.incomes,
    queryFn: () => unwrap<Income[]>(
      supabase.from('incomes').select('id, kind, title, amount, currency, received_on, track_id')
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
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.incomes }), qc.invalidateQueries({ queryKey: LIFE.week })]),
  });
}

export function useDeleteIncome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('incomes').delete().eq('id', id)),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.incomes }), qc.invalidateQueries({ queryKey: LIFE.week })]),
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
      qc.invalidateQueries({ queryKey: LIFE.score }),
      qc.invalidateQueries({ queryKey: LIFE.week }),
    ]),
  });
}

/** After a swipe lands, the score and the week change on the server through triggers. */
export function useRefreshAfterDecision() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: LIFE.score }), qc.invalidateQueries({ queryKey: LIFE.week })]);
}
