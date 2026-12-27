import type { SupabaseClient } from '@supabase/supabase-js';
import { projectName, type InboxDeps } from './inbox.ts';
import { dayAt, dayPlan, isClaudes, sceneRow, sendOf } from './moves.ts';
import { readBoard } from './moveBot.ts';
import { LOOK_MS, knownLines } from './portrait.ts';
import { sentOut, writtenDown } from './reachDb.ts';
import type { Made } from './tell.ts';
import { LINES } from './voice.ts';
import type { IdeaWords } from './route.ts';

// Ideas offered as folders a note can go to, newest first.
const IDEAS_MAX = 40;
const HABIT_KINDS = ['body', 'film', 'biz', 'money', 'post'];

/** What the bot and the app do differently: where replies go, how a file is fetched, who transcribes, whether the Mac is called. */
export type InboxOutside = Pick<InboxDeps, 'reply' | 'fileBytes' | 'gemini' | 'mac'>;

type OpenStep = { id: string; title: string; ru: { t?: string } | null; track_id: string; due_at: string | null; minutes: number | null };
/** Whose step it is and when: what Claude builds has no place in his day. */
export function stepWhen(s: Pick<OpenStep, 'title' | 'ru' | 'due_at' | 'minutes'>, kind: string): string {
  if (isClaudes({ kind: 'step', cat: sendOf(kind), what: s.title, say: s.ru?.t ?? null })) return LINES.tell.claudes;
  const day = s.due_at && dayAt(Date.parse(s.due_at));
  return [day && (s.minutes === null ? `до ${day}` : day), s.minutes && LINES.move.took(s.minutes)].filter(Boolean).join(', ');
}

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
    around: async () => {
      const now = Date.now(), board = await readBoard(db, owner, now);
      const [ideas, steps, past, rows, sent] = await Promise.all([
        db.from('ideas').select('id, title').eq('user_id', owner).in('status', ['spark', 'research', 'building', 'launched'])
          .order('updated_at', { ascending: false }).limit(IDEAS_MAX),
        db.from('milestones').select('id, title, ru, track_id, due_at, minutes').eq('user_id', owner).is('done_at', null)
          .in('track_id', board.tracks.map((t) => t.id)).order('due_at', { nullsFirst: false }).order('sort'),
        db.rpc('life_scenes', { p_since: new Date(now - LOOK_MS).toISOString(), p_user: owner }),
        writtenDown(db, owner, board, now),
        sentOut(db, owner),
      ]);
      const failed = ideas.error ?? steps.error ?? past.error;
      if (failed) throw failed;
      const open = (steps.data ?? []) as OpenStep[];
      return {
        ideas: ideas.data ?? [],
        goals: board.goals.filter((g) => g.at === null).map(({ id, title, by }) => ({ id, title, by })),
        items: board.items.map((i) => ({ ...i, when: `${i.days ? LINES.tell.days(i.days) : i.on}${i.time ? ` в ${i.time}` : ''}${i.part ? `, ${LINES.move.part[i.part]}` : ''}` })),
        plan: board.plan,
        today: dayPlan(board, now).filter((t) => t.at === null && (t.kind === 'own' || HABIT_KINDS.includes(t.kind)))
          .map((t) => ({ key: t.item ? `item:${t.item}` : t.kind, title: LINES.move.row(t).name })),
        tracks: [...board.tracks.map((t) => ({
          id: t.id, title: t.title, steps: open.filter((s) => s.track_id === t.id).map((s) => ({ id: s.id, title: s.ru?.t ?? s.title, when: stepWhen(s, t.kind) })),
        })), ...sent],
        rows,
        known: knownLines(board, sceneRow.array().parse(past.data), now),
      };
    },
    sort: async (id, by, deeds) => {
      const { data, error } = await db.rpc('tell_note', { p_user: owner, p_note: id, p_by: by, p_deeds: deeds });
      if (error) throw error;
      return data as Made[] | null;
    },
    wait: async (id) => {
      const { data, error } = await notes().select('tries').eq('id', id).single();
      const kept = error ? { error } : await notes().update({ tries: data.tries + 1 }).eq('id', id);
      if (kept.error) throw kept.error;
    },
    save: async (row) => {
      const { data, error } = await notes()
        .upsert({ user_id: owner, ...row }, { onConflict: row.id ? 'id' : 'user_id,tg_message_id', ignoreDuplicates: true })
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
