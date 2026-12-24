import type { SupabaseClient } from '@supabase/supabase-js';
import { answerJson } from './gemini.ts';
import { parseStudy, studyMatter, studyPrompt, type Answer, type Solver, type Studied } from './study.ts';

export type StudyRow = { id: string; idea_ids: string[]; wish: string; tries: number };
export const STUDY = 'id, idea_ids, wish, tries';

export async function studiedIdeas(db: SupabaseClient, owner: string, ids: string[]): Promise<Studied[]> {
  const { data, error } = await db.from('ideas').select('id, title, pitch, state, next_step, fit').eq('user_id', owner).in('id', ids);
  if (error) throw error;
  return data as Studied[];
}

/** Writes the answer down unless somebody was faster. */
export async function settleStudy(db: SupabaseClient, owner: string, id: string, answer: Answer, solver: Solver): Promise<boolean> {
  const { data, error } = await db.from('idea_studies').update({ answer, solver, done_at: new Date().toISOString() })
    .eq('user_id', owner).eq('id', id).is('answer', null).select('id');
  if (error) throw error;
  return data.length > 0;
}

export async function missStudy(db: SupabaseClient, study: Pick<StudyRow, 'id' | 'tries'>): Promise<void> {
  const { error } = await db.from('idea_studies').update({ tries: study.tries + 1 }).eq('id', study.id).is('answer', null);
  if (error) throw error;
}

/** Gemini in place of Claude: the Mac sleeps, or was given its time. */
export async function askGemini(db: SupabaseClient, owner: string, study: StudyRow, gemini: (body: unknown) => Promise<unknown>): Promise<Answer | null> {
  const ideas = await studiedIdeas(db, owner, study.idea_ids);
  let answer: Answer | null = null;
  try {
    const raw = await gemini({
      systemInstruction: { parts: [{ text: studyPrompt(ideas.length, false) }] },
      contents: [{ role: 'user', parts: [{ text: studyMatter(ideas, study.wish) }] }],
      generationConfig: { responseMimeType: 'application/json' },
    });
    answer = parseStudy(answerJson(raw), ideas, []);
  } finally {
    if (!answer) await missStudy(db, study);
  }
  return answer && (await settleStudy(db, owner, study.id, answer, 'gemini')) ? answer : null;
}
