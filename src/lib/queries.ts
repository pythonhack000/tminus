import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { applyFilter, sortByDeadline } from './opportunities';
import { supabase } from './supabase';
import type { Milestone, MyOpportunity, OppFilter, TrackStatus } from './types';

const KEYS = { opps: ['opportunities'] as const, milestones: ['milestones'] as const };

async function unwrap<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as T;
}

export function useMyOpportunities(filter: OppFilter = {}) {
  return useQuery({
    queryKey: KEYS.opps,
    queryFn: () => unwrap<MyOpportunity[]>(supabase.from('my_opportunities').select('*')),
    select: (rows) => sortByDeadline(applyFilter(rows, filter), new Date()),
  });
}

export function useMilestones() {
  return useQuery({
    queryKey: KEYS.milestones,
    queryFn: () => unwrap<Milestone[]>(supabase.from('milestones').select('id, track_id, title, due_at, done_at, sort, evidence, source').order('sort')),
  });
}

const SEEDS_STEPS: ReadonlySet<TrackStatus> = new Set(['want', 'in_progress', 'drafting']);

export function useSetTrackStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ opportunityId, status }: { opportunityId: string; status: TrackStatus }) => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('not signed in');
      await unwrap(
        supabase.from('tracks').upsert(
          { user_id: auth.user.id, opportunity_id: opportunityId, status, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,opportunity_id' },
        ),
      );
      // Joining gives an empty track a template plan with due dates; tracks with steps are left alone.
      if (SEEDS_STEPS.has(status)) await unwrap(supabase.rpc('seed_steps', { p_opportunity: opportunityId }));
      return null;
    },
    onMutate: async ({ opportunityId, status }) => {
      await qc.cancelQueries({ queryKey: KEYS.opps });
      const previous = qc.getQueryData<MyOpportunity[]>(KEYS.opps);
      qc.setQueryData<MyOpportunity[]>(KEYS.opps, (rows) =>
        rows?.map((o) => (o.id === opportunityId ? { ...o, track_status: status } : o)),
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(KEYS.opps, ctx.previous),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: KEYS.opps }), qc.invalidateQueries({ queryKey: KEYS.milestones })]),
  });
}

export function useToggleMilestone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      unwrap(supabase.from('milestones').update({ done_at: done ? new Date().toISOString() : null }).eq('id', id)),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.milestones }),
  });
}

export function useSaveOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ opportunityId, fields }: { opportunityId: string; fields: Record<string, string | null> }) => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('not signed in');
      const { data: current } = await supabase
        .from('opportunity_overrides')
        .select('fields')
        .eq('opportunity_id', opportunityId)
        .maybeSingle();
      return unwrap(
        supabase.from('opportunity_overrides').upsert(
          { user_id: auth.user.id, opportunity_id: opportunityId, fields: { ...(current?.fields ?? {}), ...fields }, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,opportunity_id' },
        ),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.opps }),
  });
}
