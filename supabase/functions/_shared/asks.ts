import type { SupabaseClient } from '@supabase/supabase-js';
import { answerJson } from './gemini.ts';
import { readBoard } from './moveBot.ts';
import { sceneRow } from './moves.ts';
import { LOOK_MS, parsePortrait, portraitMatter, portraitPrompt } from './portrait.ts';
import { parseStudy, studyMatter, studyPrompt, type Solver, type Studied } from './study.ts';
import { LINES } from './voice.ts';

/**
 * Questions that need a model and some time. Each waits as a row without an answer: Claude on his Mac takes it first,
 * Gemini on the server when the Mac sleeps.
 */

type Question = { prompt: (canSearch: boolean) => string; matter: string; parse: (raw: unknown, links: string[]) => { say: string } | null };
type Kind = {
  columns: string;
  /** Whether Claude may look on the web for it. */
  search: boolean;
  question: (db: SupabaseClient, owner: string, row: Ask) => Promise<Question>;
  told: (say: string, who: string) => string;
};
export type Ask = { id: string; tries: number; idea_ids?: string[]; wish?: string };
export const TRIES = 6;

async function studyOf(db: SupabaseClient, owner: string, { idea_ids = [], wish = '' }: Ask): Promise<Question> {
  const { data, error } = await db.from('ideas').select('id, title, pitch, state, next_step, fit').eq('user_id', owner).in('id', idea_ids);
  if (error) throw error;
  const ideas = data as Studied[];
  return { prompt: (canSearch) => studyPrompt(ideas.length, canSearch), matter: studyMatter(ideas, wish), parse: (raw, links) => parseStudy(raw, ideas, links) };
}

async function portraitOf(db: SupabaseClient, owner: string): Promise<Question> {
  const now = Date.now(), since = new Date(now - LOOK_MS).toISOString();
  const [board, past, put] = await Promise.all([
    readBoard(db, owner, now),
    db.rpc('life_scenes', { p_since: since, p_user: owner }),
    db.from('move_skips').select('key').eq('user_id', owner).gte('at', since),
  ]);
  if (past.error) throw past.error;
  if (put.error) throw put.error;
  return {
    prompt: () => portraitPrompt,
    matter: portraitMatter({ board, scenes: sceneRow.array().parse(past.data).sort((a, b) => a.at - b.at), skips: put.data.map((s) => s.key), now }),
    parse: (raw) => parsePortrait(raw, board),
  };
}

const KINDS = {
  idea_studies: { columns: 'id, tries, idea_ids, wish', search: true, question: studyOf, told: LINES.ideas.studied },
  portraits: { columns: 'id, tries', search: false, question: portraitOf, told: LINES.ideas.portrait },
} satisfies Record<string, Kind>;
export type AskTable = keyof typeof KINDS;
const TABLES = Object.keys(KINDS) as AskTable[];
export type Waiting = { table: AskTable; row: Ask };

/** What nobody has answered yet, the least tried first. before: only what was asked before this moment. */
export async function openAsks(db: SupabaseClient, owner: string, limit: number, before?: Date): Promise<Waiting[]> {
  const found = await Promise.all(TABLES.map(async (table) => {
    let rows = db.from(table).select(KINDS[table].columns).eq('user_id', owner).is('answer', null).lt('tries', TRIES);
    if (before) rows = rows.lt('created_at', before.toISOString());
    const { data, error } = await rows.order('tries').order('created_at').limit(limit);
    if (error) throw error;
    return (data as unknown as Ask[]).map((row) => ({ table, row }));
  }));
  return found.flat().sort((a, b) => a.row.tries - b.row.tries).slice(0, limit);
}

export async function openAsk(db: SupabaseClient, owner: string, id: string): Promise<Waiting | null> {
  for (const table of TABLES) {
    const { data, error } = await db.from(table).select(KINDS[table].columns).eq('user_id', owner).eq('id', id).is('answer', null).maybeSingle();
    if (error) throw error;
    if (data) return { table, row: data as unknown as Ask };
  }
  return null;
}

/** The question as Claude on the Mac gets it. */
export async function askForMac(db: SupabaseClient, owner: string, { table, row }: Waiting): Promise<{ id: string; prompt: string; matter: string; search: boolean }> {
  const { search, question } = KINDS[table], q = await question(db, owner, row);
  return { id: row.id, prompt: q.prompt(search), matter: q.matter, search };
}

const NAME: Record<Solver, string> = { claude: 'Клод', gemini: 'Gemini' };

/**
 * Reads the answer and writes it down unless somebody was faster. An answer that is not what was asked for counts as a try.
 * Gives what to tell him, null when there is nothing new to tell.
 */
async function settle(db: SupabaseClient, owner: string, { table, row }: Waiting, q: Question, raw: unknown, links: string[], solver: Solver): Promise<{ read: boolean; told: string | null }> {
  const answer = q.parse(raw, links);
  if (!answer) return { read: false, told: null };
  const { data, error } = await db.from(table).update({ answer, solver, done_at: new Date().toISOString() })
    .eq('user_id', owner).eq('id', row.id).is('answer', null).select('id');
  if (error) throw error;
  return { read: true, told: data.length ? KINDS[table].told(answer.say, NAME[solver]) : null };
}

async function miss(db: SupabaseClient, { table, row }: Waiting): Promise<void> {
  const { error } = await db.from(table).update({ tries: row.tries + 1 }).eq('id', row.id).is('answer', null);
  if (error) throw error;
}

/** What Claude on the Mac answered. */
export async function takeAnswer(db: SupabaseClient, owner: string, asked: Waiting, raw: unknown, links: string[]) {
  const done = await settle(db, owner, asked, await KINDS[asked.table].question(db, owner, asked.row), raw, links, 'claude');
  if (!done.read) await miss(db, asked);
  return done;
}

/** Gemini in place of Claude: the Mac sleeps, or was given its time. */
export async function askGemini(db: SupabaseClient, owner: string, asked: Waiting, gemini: (body: unknown) => Promise<unknown>): Promise<string | null> {
  const q = await KINDS[asked.table].question(db, owner, asked.row);
  let done: { read: boolean; told: string | null } | null = null;
  try {
    const raw = await gemini({
      systemInstruction: { parts: [{ text: q.prompt(false) }] },
      contents: [{ role: 'user', parts: [{ text: q.matter }] }],
      generationConfig: { responseMimeType: 'application/json' },
    });
    done = await settle(db, owner, asked, q, answerJson(raw), [], 'gemini');
  } finally {
    if (!done?.read) await miss(db, asked);
  }
  return done.told;
}
