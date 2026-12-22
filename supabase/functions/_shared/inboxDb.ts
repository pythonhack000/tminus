import type { SupabaseClient } from '@supabase/supabase-js';
import { projectName, type InboxDeps } from './inbox.ts';
import type { IdeaWords } from './route.ts';

// Ideas offered as folders a note can go to, newest first.
const IDEAS_MAX = 40;

/** What the bot and the app do differently: where replies go, how a file is fetched, who transcribes. */
export type InboxOutside = Pick<InboxDeps, 'reply' | 'fileBytes' | 'gemini'>;

/**
 * The inbox's side of the database for one owner. Notes from the bot and from the app share one order,
 * the time they were saved, so a text typed in the app follows a voice note sent to the bot a minute before.
 */
export function inboxDb(db: SupabaseClient, owner: string, outside: InboxOutside): InboxDeps {
  const notes = () => db.from('inbox_notes');
  return {
    ideas: async () => {
      const { data, error } = await db.from('ideas').select('id, title, words').eq('user_id', owner).neq('status', 'shelved')
        .order('updated_at', { ascending: false }).limit(IDEAS_MAX);
      if (error) throw error;
      return (data ?? []) as IdeaWords[];
    },
    save: async (row) => {
      const { data, error } = await notes()
        .upsert({ user_id: owner, ...row }, { onConflict: 'user_id,tg_message_id', ignoreDuplicates: true })
        .select('id').maybeSingle();
      if (error) throw error;
      return data;
    },
    update: async (id, patch) => {
      const { data, error } = await notes().update(patch).eq('id', id).eq('user_id', owner).select('routed_by').maybeSingle();
      if (error) throw error;
      return data !== null && data.routed_by === null;
    },
    route: async (id, route) => {
      const { data, error } = await notes().update(route).eq('id', id).eq('user_id', owner).is('routed_by', null).select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    prior: async (id) => {
      const mine = await notes().select('created_at').eq('id', id).eq('user_id', owner).single();
      if (mine.error) throw mine.error;
      const { data, error } = await notes().select('idea_id, created_at, transcribed').eq('user_id', owner)
        .lt('created_at', mine.data.created_at).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { ideaId: data.idea_id, at: new Date(data.created_at), transcribed: data.transcribed } : null;
    },
    lastFiled: async () => {
      const { data, error } = await notes().select('idea_id, created_at').eq('user_id', owner).not('idea_id', 'is', null)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { ideaId: data.idea_id, at: new Date(data.created_at) } : null;
    },
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    fileByMessage: async (messageId, idea) => {
      const { data, error } = await notes()
        .update({ idea_id: idea.id, routed_by: 'manual', routed_word: null, project: projectName(idea.title) })
        .eq('user_id', owner).eq('tg_message_id', messageId).select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    ...outside,
  };
}
