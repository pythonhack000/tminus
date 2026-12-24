import { z } from 'zod';
import { checkKey, env, json, redactToken, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { settleNote, toBase64 } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { incomingOf, noteFile, WAITING, type WaitingRow } from '../_shared/noteFiles.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { jsonIn, parseTold, tellPrompt } from '../_shared/tell.ts';
import { parseStudy, studyMatter, studyPrompt } from '../_shared/study.ts';
import { missStudy, settleStudy, STUDY, studiedIdeas, type StudyRow } from '../_shared/studyDb.ts';
import { brief } from '../_shared/tellBot.ts';
import { sendTelegram } from '../_shared/telegram.ts';
import { LINES } from '../_shared/voice.ts';

const TAKEN_AT_ONCE = 10;
const ANSWER_MAX = 20_000;
// Gemini has had its chance by then, unless it said at once that it could not.
const LEFT_ALONE_MS = 10 * 60_000;
const STUDY_TRIES = 6;
const LINKS_MAX = 200, LINK_MAX = 2000;

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('waiting') }),
  z.object({ action: z.literal('file'), id: z.guid() }),
  z.object({ action: z.literal('settle'), id: z.guid(), answer: z.string().max(ANSWER_MAX) }),
  z.object({ action: z.literal('study'), id: z.guid(), answer: z.string().max(ANSWER_MAX), links: z.array(z.string().max(LINK_MAX)).max(LINKS_MAX) }),
  z.object({ action: z.literal('brief') }),
]);

// For his Mac, with a key of its own that no cloud routine holds: Claude there sorts what Gemini could not, and a new session learns what he is at.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-home-key', 'HOME_KEY');
  if (denied) return denied;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail('action: waiting, file, settle, study or brief'), 400);

  const db = serviceClient(), owner = env('OWNER_USER_ID'), now = Date.now(), asked = parsed.data;
  const deps = inboxDb(db, owner, { reply: sendTelegram, fileBytes: noteFile(db), gemini: callGemini });
  const waiting = () => db.from('inbox_notes').select(WAITING).eq('user_id', owner).is('sorted_at', null);
  const one = async (id: string) => {
    const { data, error } = await waiting().eq('id', id).maybeSingle();
    if (error) throw error;
    return data && incomingOf(data as WaitingRow);
  };
  const studies = () => db.from('idea_studies').select(STUDY).eq('user_id', owner).is('answer', null);
  try {
    if (asked.action === 'brief') return json(ok({ text: await brief(db, owner, now) }));

    if (asked.action === 'waiting') {
      const { data, error } = await waiting().or(`tries.gt.0,created_at.lt.${new Date(now - LEFT_ALONE_MS).toISOString()}`)
        .order('created_at').limit(TAKEN_AT_ONCE);
      if (error) throw error;
      const open = await studies().lt('tries', STUDY_TRIES).order('created_at').limit(TAKEN_AT_ONCE);
      if (open.error) throw open.error;
      const rows = (data ?? []) as WaitingRow[], around = rows.length ? await deps.around() : null;
      return json(ok({
        notes: around ? rows.map((row) => {
          const inc = incomingOf(row);
          return { id: row.id, kind: inc.kind, said: inc.text, prompt: tellPrompt(inc.kind, inc.at, around) };
        }) : [],
        studies: await Promise.all((open.data as StudyRow[]).map(async (s) => {
          const ideas = await studiedIdeas(db, owner, s.idea_ids);
          return { id: s.id, prompt: studyPrompt(ideas.length, true), matter: studyMatter(ideas, s.wish) };
        })),
      }));
    }

    if (asked.action === 'study') {
      const { data, error } = await studies().eq('id', asked.id).maybeSingle();
      if (error) throw error;
      if (!data) return json(fail('no such study waiting'), 404);
      const study = data as StudyRow, answer = parseStudy(jsonIn(asked.answer), await studiedIdeas(db, owner, study.idea_ids), asked.links);
      if (!answer) {
        await missStudy(db, study);
        return json(fail('the answer is not the JSON that was asked for'), 422);
      }
      const settled = await settleStudy(db, owner, study.id, answer, 'claude');
      if (settled) await sendTelegram(LINES.ideas.studied(answer.say, 'Клод'));
      return json(ok({ settled }));
    }

    const inc = await one(asked.id);
    if (!inc) return json(fail('no such note waiting'), 404);
    if (asked.action === 'file') {
      if (!inc.fileId) return json(fail('the note has no file'), 404);
      return json(ok({ mime: inc.mime, data: toBase64((await noteFile(db)(inc.fileId)).bytes) }));
    }
    const said = parseTold(jsonIn(asked.answer), await deps.around(), now, inc.at.getTime());
    if (!said) return json(fail('the answer is not the JSON that was asked for'), 422);
    const told = await settleNote(asked.id, inc, said, 'claude', deps);
    return json(ok({ settled: told !== null, deeds: told?.deeds.length ?? 0 }));
  } catch (e) {
    const { code, message } = (e ?? {}) as { code?: string; message?: string };
    const text = redactToken([code, message].filter(Boolean).join(' ') || 'unknown error');
    console.error('life-home failed', text);
    return json(fail(text.slice(0, 500)), 502);
  }
});
