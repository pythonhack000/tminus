import { z } from 'zod';
import { answerJson } from './gemini.ts';
import { stripEmoji } from './ideas/text.ts';

/** Notes about one new thing that turn it into an idea in the atlas. */
export const NEW_IDEA_AT = 2;
const TITLE_MAX = 120;
const PITCH_MAX = 600;

export type WeekNote = { id: string; body: string };
export type AtlasRef = { id: string; title: string; pitch: string };
export type WeekPlan = { attach: { note_id: string; idea_id: string }[]; create: { title: string; pitch: string; note_ids: string[] }[] };

/** Asks the model to sort a week of inbox notes into existing atlas ideas or new ones. */
export function weekRequest(notes: WeekNote[], ideas: AtlasRef[]): unknown {
  const prompt = 'Ниже заметки основателя за неделю и его атлас идей. Если заметка про идею из атласа, привяжи её к этой идее. '
    + `Если ${NEW_IDEA_AT} или больше заметок про одно и то же, чего нет в атласе, предложи новую идею: короткое название и одна-две фразы сути. `
    + 'Остальные заметки не трогай. Ответ строго JSON: {"attach": [{"note_id": "...", "idea_id": "..."}], '
    + '"create": [{"title": "...", "pitch": "...", "note_ids": ["..."]}]}\n\n'
    + `Атлас:\n${ideas.map((i) => `${i.id}: ${i.title}. ${i.pitch}`).join('\n') || 'пусто'}\n\n`
    + `Заметки:\n${notes.map((n) => `${n.id}: ${n.body}`).join('\n')}`;
  return { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } };
}

const plan = z.object({
  attach: z.array(z.object({ note_id: z.string(), idea_id: z.string() })).default([]),
  create: z.array(z.object({ title: z.string(), pitch: z.string().default(''), note_ids: z.array(z.string()) })).default([]),
});

/** The model's plan with everything it made up removed: unknown ids, notes used twice, ideas with too few notes. */
export function parseWeekPlan(raw: unknown, notes: WeekNote[], ideas: AtlasRef[]): WeekPlan {
  const parsed = plan.safeParse(answerJson(raw));
  if (!parsed.success) return { attach: [], create: [] };
  const noteIds = new Set(notes.map((n) => n.id));
  const ideaIds = new Set(ideas.map((i) => i.id));
  const used = new Set<string>();
  const take = (id: string) => (noteIds.has(id) && !used.has(id) ? (used.add(id), true) : false);

  const attach = parsed.data.attach.filter((a) => ideaIds.has(a.idea_id) && take(a.note_id));
  const create = parsed.data.create.flatMap((c) => {
    const title = stripEmoji(c.title).slice(0, TITLE_MAX).trim();
    const own = [...new Set(c.note_ids)].filter((id) => noteIds.has(id) && !used.has(id));
    if (!title || own.length < NEW_IDEA_AT) return [];
    own.forEach((id) => used.add(id));
    return [{ title, pitch: stripEmoji(c.pitch).slice(0, PITCH_MAX), note_ids: own }];
  });
  return { attach, create };
}
