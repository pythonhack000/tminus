import { z } from 'zod';
import { checkKey, env, json, redactToken, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { fileNote, ownNote, settleNote, toBase64, understandNote, type Incoming } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { incomingOf, noteFile, WAITING, type WaitingRow } from '../_shared/noteFiles.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { jsonIn, parseTold, tellPrompt } from '../_shared/tell.ts';
import { askForMac, openAsk, openAsks, takeAnswer } from '../_shared/asks.ts';
import { VOICES } from '../_shared/study.ts';
import { huntDue, takeHunt } from '../_shared/hunt.ts';
import { dayAt } from '../_shared/moves.ts';
import { LINES } from '../_shared/voice.ts';
import { brief } from '../_shared/tellBot.ts';
import { chosen, decide, deck, pool, rule } from '../_shared/together.ts';
import { intoApp, sendTelegram } from '../_shared/telegram.ts';

const TAKEN_AT_ONCE = 10;
const ANSWER_MAX = 20_000, HUNT_MAX = 60_000;
// Gemini has had its chance by then, unless it said at once that it could not.
const LEFT_ALONE_MS = 10 * 60_000;
const LINKS_MAX = 400, LINK_MAX = 2000, SAID_MAX = 4000, WHY_MIN = 10, WHY_MAX = 300;

const body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('waiting') }),
  z.object({ action: z.literal('file'), id: z.guid() }),
  z.object({ action: z.literal('settle'), id: z.guid(), answer: z.string().max(ANSWER_MAX) }),
  z.object({ action: z.literal('study'), id: z.guid(), answer: z.string().max(ANSWER_MAX), links: z.array(z.string().max(LINK_MAX)).max(LINKS_MAX), by: z.array(z.enum(VOICES)).max(VOICES.length).default([]) }),
  z.object({ action: z.literal('take'), id: z.guid() }),
  z.object({ action: z.literal('hunt'), answer: z.string().max(HUNT_MAX), links: z.array(z.string().max(LINK_MAX)).max(LINKS_MAX) }),
  z.object({ action: z.literal('brief') }),
  z.object({ action: z.literal('say'), text: z.string().trim().min(1).max(SAID_MAX) }),
  z.object({ action: z.literal('chosen') }),
  z.object({ action: z.literal('cards') }),
  z.object({ action: z.literal('pool'), hackathons: z.boolean() }),
  z.object({ action: z.literal('decide'), id: z.guid(), how: z.enum(['want', 'skip']) }),
  z.object({ action: z.literal('rule'), id: z.guid(), why: z.string().trim().min(WHY_MIN).max(WHY_MAX) }),
]);

// For his Mac, with a key of its own that no cloud routine holds: Claude there sorts what Gemini could not, and a new session learns what he is at.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-home-key', 'HOME_KEY');
  if (denied) return denied;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail('action: waiting, file, settle, take, study, hunt, brief, say, chosen, cards, pool, decide or rule'), 400);

  const db = serviceClient(), owner = env('OWNER_USER_ID'), now = Date.now(), asked = parsed.data;
  const deps = inboxDb(db, owner, { reply: sendTelegram, fileBytes: noteFile(db), gemini: callGemini });
  const waiting = () => db.from('inbox_notes').select(WAITING).eq('user_id', owner).is('sorted_at', null);
  const one = async (id: string) => {
    const { data, error } = await waiting().eq('id', id).maybeSingle();
    if (error) throw error;
    return data && incomingOf(data as WaitingRow);
  };
  try {
    if (asked.action === 'brief') return json(ok({ text: await brief(db, owner, now) }));

    // They pick together in a terminal, too: she sees his choice there, and what they choose there goes to his board.
    if (asked.action === 'chosen') return json(ok({ chose: await chosen(db, owner, now) }));
    if (asked.action === 'cards') return json(ok({ cards: await deck(db, owner, now) }));
    if (asked.action === 'pool') return json(ok({ pool: await pool(db, owner, asked.hackathons, now) }));
    if (asked.action === 'decide' || asked.action === 'rule') {
      const already = asked.action === 'decide' ? await decide(db, owner, asked.id, asked.how, now) : await rule(db, owner, asked.id, asked.why, now);
      return already ? json(fail(`he has decided on it: ${already}`), 409) : json(ok({}));
    }

    // He talks to Claude in a terminal at home: his words go the way of a note in the bot, and the answer goes back to that terminal.
    if (asked.action === 'say') {
      const answers: string[] = [], here = { ...deps, reply: async (text: string) => { answers.push(text); } };
      const note: Incoming = { ...ownNote(new Date(now)), kind: 'text', text: asked.text };
      const saved = await fileNote(note, here);
      if (!saved) return json(fail('note not saved'), 502);
      const told = await understandNote(saved.id, note, here);
      return json(ok({ text: answers.join('\n'), deeds: told?.deeds.length ?? 0 }));
    }

    if (asked.action === 'waiting') {
      const { data, error } = await waiting().or(`tries.gt.0,created_at.lt.${new Date(now - LEFT_ALONE_MS).toISOString()}`)
        .order('created_at').limit(TAKEN_AT_ONCE);
      if (error) throw error;
      const rows = (data ?? []) as WaitingRow[], around = rows.length ? await deps.around() : null;
      return json(ok({
        notes: around ? rows.map((row) => {
          const inc = incomingOf(row);
          return { id: row.id, kind: inc.kind, said: inc.text, prompt: tellPrompt(inc.kind, inc.at, around) };
        }) : [],
        studies: await Promise.all((await openAsks(db, owner, TAKEN_AT_ONCE, 'claude', now)).map((a) => askForMac(db, owner, a))),
        hunt: await huntDue(db, owner, dayAt(now), now),
      }));
    }

    if (asked.action === 'take') {
      const { error } = await db.from('idea_studies').update({ taken_at: new Date(now).toISOString() }).eq('user_id', owner).eq('id', asked.id);
      if (error) throw error;
      return json(ok({ taken: true }));
    }

    if (asked.action === 'study') {
      const question = await openAsk(db, owner, asked.id);
      if (!question) return json(fail('no such question waiting'), 404);
      const { read, told } = await takeAnswer(db, owner, question, jsonIn(asked.answer), asked.links, asked.by);
      if (!read) return json(fail('the answer is not the JSON that was asked for'), 422);
      if (told) await sendTelegram(told.text, told.keyboard);
      return json(ok({ settled: told !== null }));
    }

    if (asked.action === 'hunt') {
      const taken = await takeHunt(db, owner, jsonIn(asked.answer), asked.links, dayAt(now), now);
      if (!taken) return json(fail('the answer is not the JSON that was asked for'), 422);
      if (taken.titles.length) await sendTelegram([LINES.bot.hunted(taken.titles.length), ...taken.titles.map((t) => `· ${t}`)].join('\n'), intoApp());
      return json(ok({ fresh: taken.titles.length, told: taken.told }));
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
