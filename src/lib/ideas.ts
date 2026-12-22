import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cleanDraft, type Idea, type IdeaDraft, type IdeaStatus } from './ideaModel';
import { supabase } from './supabase';

const KEYS = { ideas: ['ideas'] as const };
const IDEA_COLUMNS =
  'id, user_id, title, pitch, niche, edge, next_step, status, from_starter, sort, updated_at, origin, source_name, source_url, signal, score, fit, adaptation, donor_url, design_url, reviewed_at, owners_asked, owners_yes, yes_prices, opportunity_id, ru, next_due, words';

async function unwrap<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as T;
}

async function ownerId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('not signed in');
  return data.user.id;
}

export function useIdeas() {
  return useQuery({
    queryKey: KEYS.ideas,
    queryFn: () => unwrap<Idea[]>(supabase.from('ideas').select(IDEA_COLUMNS).order('sort').order('updated_at', { ascending: false })),
  });
}

export function useSaveIdea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: IdeaDraft }) => {
      const fields = cleanDraft(draft);
      // His own words replace the text, so an old translation would show stale words: drop it.
      if (id) return unwrap(supabase.from('ideas').update({ ...fields, ru: {} }).eq('id', id));
      return unwrap(supabase.from('ideas').insert({ ...fields, user_id: await ownerId() }));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.ideas }),
  });
}

export function useSetIdeaStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: IdeaStatus }) => unwrap(supabase.from('ideas').update({ status }).eq('id', id)),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: KEYS.ideas });
      const previous = qc.getQueryData<Idea[]>(KEYS.ideas);
      qc.setQueryData<Idea[]>(KEYS.ideas, (rows) => rows?.map((i) => (i.id === id ? { ...i, status } : i)));
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(KEYS.ideas, ctx.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.ideas }),
  });
}

export function useDeleteIdea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('ideas').delete().eq('id', id)),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.ideas }),
  });
}

export type DemandChange = { id: string; asked: number; yes: number; prices: number[] };

export function useSetDemand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, asked, yes, prices }: DemandChange) =>
      unwrap(supabase.from('ideas').update({ owners_asked: asked, owners_yes: yes, yes_prices: prices }).eq('id', id)),
    onMutate: async ({ id, asked, yes, prices }) => {
      await qc.cancelQueries({ queryKey: KEYS.ideas });
      const previous = qc.getQueryData<Idea[]>(KEYS.ideas);
      qc.setQueryData<Idea[]>(KEYS.ideas, (rows) =>
        rows?.map((i) => (i.id === id ? { ...i, owners_asked: asked, owners_yes: yes, yes_prices: prices } : i)));
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(KEYS.ideas, ctx.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.ideas }),
  });
}

/** The idea becomes a track with dated steps; the board and the bot pick it up like any plan. */
export function useStartBuilding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, launch }: { id: string; launch: string }) =>
      unwrap<string>(supabase.rpc('start_idea_track', { p_idea: id, p_launch: launch })),
    onSettled: () => Promise.all(['ideas', 'opportunities', 'milestones'].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  });
}

/** Copies a starter into his ideas with a product track whose first step is due in a week. */
export function useTakeStarter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (starterId: string) => unwrap<string>(supabase.rpc('take_starter', { p_starter: starterId })),
    onSettled: () => Promise.all(['ideas', 'opportunities', 'milestones'].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  });
}
