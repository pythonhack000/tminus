import type { SupabaseClient } from '@supabase/supabase-js';
import { answerJson } from './gemini.ts';
import { readBoard, type Msg } from './moveBot.ts';
import { sceneRow } from './moves.ts';
import { LOOK_MS, parsePortrait, portraitMatter, portraitPrompt, type Portrait } from './portrait.ts';
import { portraitMessage } from './portraitBot.ts';
import { forgeBrief, NAME, parseStudy, postTarget, studyMatter, studyPrompt, type Answer, type Solver, type Studied, type Target, type Voiced } from './study.ts';
import { intoApp } from './telegram.ts';
import { LINES } from './voice.ts';

/**
 * Questions that need a model and some time. Each waits as a row without an answer: Claude on his Mac takes it first,
 * Gemini on the server when the Mac sleeps.
 */

type Question = { prompt: (canSearch: boolean) => string; matter: string; parse: (raw: unknown, links: string[], heard: Voiced[]) => unknown; brief?: string; about?: string };
type Kind = {
  columns: string;
  /** Whether Claude may look on the web for it. */
  search: boolean;
  question: (db: SupabaseClient, owner: string, row: Ask) => Promise<Question>;
  /** What he hears in the chat when it is ready. */
  told: (id: string, who: string, answer: unknown, about?: string) => Msg;
};
export type Ask = { id: string; tries: number; idea_ids?: string[]; wish?: string; track_id?: string | null; post_id?: string | null };
export const TRIES = 6;
const KNOWN = 60;
const BUILT = ['building', 'launched'];
// The Mac hammers again what the server answered alone, while it is still fresh and he has not taken it.
const REFORGE_MS = 7 * 86400_000;

type Taken = { kind: string; title: string; org: string | null; summary: string | null; funding: string | null; prize_usd: number | null; apply_deadline: string | null; themes: string[] | null; brief: { about?: string; prizes?: string[] } | null; url: string | null };

/** The application or the post on the anvil. The other models get only what is public in it. */
async function targetOf(db: SupabaseClient, owner: string, { track_id, post_id }: Ask, made: { title: string; pitch: string }[]): Promise<Target | undefined> {
  if (!track_id && !post_id) return undefined;
  const won = await db.from('tracks').select('award, opportunities(title)').eq('user_id', owner).eq('status', 'accepted');
  if (won.error) throw won.error;
  const own = { won: (won.data as unknown as { award: string | null; opportunities: { title: string } }[]).map((t) => ({ what: t.opportunities.title, award: t.award })), made };
  if (post_id) {
    const { data, error } = await db.from('post_drafts').select('kind, body, ideas(title)').eq('user_id', owner).eq('id', post_id).single();
    if (error) throw error;
    const { ideas: idea, ...post } = data as unknown as { kind: string; body: string; ideas: { title: string } | null };
    return postTarget(post, idea?.title ?? null, own);
  }
  const { data, error } = await db.from('tracks').select('opportunities(kind, title, org, summary, funding, prize_usd, apply_deadline, themes, brief, url)').eq('user_id', owner).eq('id', track_id).single();
  if (error) throw error;
  const { brief, ...page } = (data as unknown as { opportunities: Taken }).opportunities, open = { ...page, about: brief?.about, prizes: brief?.prizes };
  return { goal: page.kind === 'hackathon' ? 'hack' : 'apply', name: page.title, what: open, open, own };
}

async function studyOf(db: SupabaseClient, owner: string, row: Ask): Promise<Question> {
  const { idea_ids = [], wish = '' } = row;
  const { data, error } = await db.from('ideas').select('id, title, pitch, state, next_step, fit, origin, status').eq('user_id', owner).order('created_at', { ascending: false });
  if (error) throw error;
  const all = data as (Studied & { origin: string; status: string })[], ideas = all.filter((i) => idea_ids.includes(i.id));
  const known = all.filter((i) => !ideas.includes(i)).slice(0, KNOWN);
  const target = await targetOf(db, owner, row, all.filter((i) => BUILT.includes(i.status)).map(({ title, pitch }) => ({ title, pitch })));
  return {
    prompt: (canSearch) => studyPrompt(ideas.length, canSearch, target?.goal), matter: studyMatter(ideas, wish, known.map((i) => i.title), target),
    parse: (raw, links, heard) => parseStudy(raw, ideas, links, heard),
    // What the scout found is public anyway; the names of his own things are not.
    brief: forgeBrief(ideas, known.filter((i) => i.origin !== 'owner').map((i) => i.title), target),
    about: target?.name,
  };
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

const studyTold: Kind['told'] = (_, who, answer, about) => {
  const { say, mix, dead } = answer as Answer;
  return { text: LINES.ideas.studied(say, who, mix?.title ?? null, dead.length, about), keyboard: intoApp() };
};

const KINDS = {
  idea_studies: { columns: 'id, tries, idea_ids, wish, track_id, post_id', search: true, question: studyOf, told: studyTold },
  portraits: { columns: 'id, tries', search: false, question: portraitOf, told: (id, who, answer) => portraitMessage(id, who, answer as Portrait) },
} satisfies Record<string, Kind>;
export type AskTable = keyof typeof KINDS;
const TABLES = Object.keys(KINDS) as AskTable[];
// Claude on the Mac has the first go at a question.
const MAC_MS = 10 * 60_000;
export type Waiting = { table: AskTable; row: Ask };

/** Not answered, or answered by Gemini alone and not taken yet: Claude with the others does it better. */
const FOR_CLAUDE = 'answer.is.null,and(solver.eq.gemini,idea_id.is.null)';

/** What waits for this one, the least tried first. Gemini gets only what the Mac has let go. */
export async function openAsks(db: SupabaseClient, owner: string, limit: number, solver: Solver, now: number): Promise<Waiting[]> {
  const found = await Promise.all(TABLES.map(async (table) => {
    const { columns } = KINDS[table], forge = table === 'idea_studies';
    const rows = solver === 'claude'
      ? forge
        ? db.from(table).select(columns).eq('user_id', owner).lt('tries', TRIES).or(FOR_CLAUDE).gte('created_at', new Date(now - REFORGE_MS).toISOString())
        : db.from(table).select(columns).eq('user_id', owner).lt('tries', TRIES).is('answer', null)
      : forge
        ? db.rpc('studies_to_do').eq('user_id', owner).select(columns)
        : db.from(table).select(columns).eq('user_id', owner).lt('tries', TRIES).is('answer', null).lt('created_at', new Date(now - MAC_MS).toISOString());
    const { data, error } = await rows.order('tries').order('created_at').limit(limit);
    if (error) throw error;
    return (data as unknown as Ask[]).map((row) => ({ table, row }));
  }));
  return found.flat().sort((a, b) => a.row.tries - b.row.tries).slice(0, limit);
}

/** One of them, for Claude. */
export async function openAsk(db: SupabaseClient, owner: string, id: string): Promise<Waiting | null> {
  for (const table of TABLES) {
    const mine = db.from(table).select(KINDS[table].columns).eq('user_id', owner).eq('id', id);
    const { data, error } = await (table === 'idea_studies' ? mine.or(FOR_CLAUDE) : mine.is('answer', null)).maybeSingle();
    if (error) throw error;
    if (data) return { table, row: data as unknown as Ask };
  }
  return null;
}

/** The question as Claude on the Mac gets it. */
export async function askForMac(db: SupabaseClient, owner: string, { table, row }: Waiting): Promise<{ id: string; prompt: string; matter: string; search: boolean; brief?: string }> {
  const { search, question } = KINDS[table], q = await question(db, owner, row);
  return { id: row.id, prompt: q.prompt(search), matter: q.matter, search, brief: q.brief };
}

/**
 * Reads the answer and writes it down unless somebody was faster. An answer that is not what was asked for counts as a try.
 * Gives what to tell him, null when there is nothing new to tell.
 */
async function settle(db: SupabaseClient, owner: string, { table, row }: Waiting, q: Question, raw: unknown, links: string[], solver: Solver, heard: Voiced[] = []): Promise<{ read: boolean; told: Msg | null }> {
  const answer = q.parse(raw, links, heard);
  if (!answer) return { read: false, told: null };
  const mine = db.from(table).update({ answer, solver, done_at: new Date().toISOString() }).eq('user_id', owner).eq('id', row.id);
  const { data, error } = await (solver === 'claude' && table === 'idea_studies' ? mine.or(FOR_CLAUDE) : mine.is('answer', null)).select('id');
  if (error) throw error;
  return { read: true, told: data.length ? KINDS[table].told(row.id, NAME[solver], answer, q.about) : null };
}

async function miss(db: SupabaseClient, { table, row }: Waiting): Promise<void> {
  const { error } = await db.from(table).update({ tries: row.tries + 1 }).eq('id', row.id);
  if (error) throw error;
}

/** What Claude on the Mac answered. */
export async function takeAnswer(db: SupabaseClient, owner: string, asked: Waiting, raw: unknown, links: string[], heard: Voiced[]) {
  const done = await settle(db, owner, asked, await KINDS[asked.table].question(db, owner, asked.row), raw, links, 'claude', heard);
  if (!done.read) await miss(db, asked);
  return done;
}

/** Gemini in place of Claude: the Mac sleeps, or was given its time. */
export async function askGemini(db: SupabaseClient, owner: string, asked: Waiting, gemini: (body: unknown) => Promise<unknown>): Promise<Msg | null> {
  const q = await KINDS[asked.table].question(db, owner, asked.row);
  let done: { read: boolean; told: Msg | null } | null = null;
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
