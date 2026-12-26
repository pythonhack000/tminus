import { z } from 'zod';
import { CORS, env, json, redactToken, serviceClient, withCors } from '../_shared/http.ts';
import { answerText, callGemini } from '../_shared/gemini.ts';
import { audioMime, fileNote, ownNote, toBase64, understandNote, type Incoming } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { incomingOf, noteFile, WAITING, type WaitingRow } from '../_shared/noteFiles.ts';
import { fromMac } from '../_shared/mac.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { sendTelegram } from '../_shared/telegram.ts';
import { askGemini, openAsk } from '../_shared/asks.ts';
import { toldOf } from '../_shared/tellBot.ts';

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };

const MAX_TEXT = 4000;
const MAX_VOICE_S = 600;
const MAX_ASKED = 3000;
const MAX_SAID = 8000;
const OLDEST_MS = 30 * 864e5;
// The phone names a file "<owner id>/<random uuid>.<ext>", the only folder the buckets let it write to.
const VOICE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|ogg|m4a|aac|mp3)$/;
const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

// The phone names the note itself: one that waited for the network and is sent twice stays one note.
const named = { id: z.guid().default(() => crypto.randomUUID()), at: z.iso.datetime().optional() };
const text = z.string().trim().min(1).max(MAX_TEXT);
const body = z.union([
  z.object({ hear: z.guid() }),
  z.object({ again: z.guid() }),
  z.object({ study: z.guid() }),
  z.object({ say: z.object({ text: z.string().trim().min(1).max(MAX_SAID), wish: z.string().regex(/^[\w-]{1,50}$/).optional() }) }),
  z.object({ ask: z.string().trim().min(1).max(MAX_ASKED) }),
  z.object({ ...named, voice: z.object({ path: z.string().regex(VOICE_PATH), duration: z.number().int().min(1).max(MAX_VOICE_S), mime: z.string().max(60) }) }),
  z.object({ ...named, photo: z.object({ path: z.string().regex(PHOTO_PATH) }), text: text.optional() }),
  z.object({ ...named, text }),
]);

/** When he said it: a note can come days later than that, but never from the future. */
const saidAt = (at: string | undefined, now: number) => new Date(Math.min(Math.max(at ? Date.parse(at) : now, now - OLDEST_MS), now));

// A note made in the Mini App, typed, recorded or photographed. It goes the same way as one sent to the bot, so what
// becomes of it is decided here, on the server, and the answer tells the app what was made and where. Only the owner.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return withCors(json(fail('method not allowed'), 405));

  const db = serviceClient();
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const owner = env('OWNER_USER_ID');
  if (who.user?.id !== owner) return withCors(json(fail('not the owner'), 403));

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return withCors(json(fail(`text of 1 to ${MAX_TEXT} characters, a recorded voice note or a photo is required`), 400));
  if ('hear' in parsed.data) {
    const { data: heard, error } = await db.from('inbox_notes').select(WAITING).eq('user_id', owner).eq('kind', 'voice').eq('id', parsed.data.hear).maybeSingle();
    if (error || !heard) return withCors(json(fail('no such voice note'), 404));
    const { fileId, mime } = incomingOf(heard as WaitingRow);
    if (!fileId) return withCors(json(fail('the note has no sound'), 404));
    try {
      const { bytes } = await noteFile(db)(fileId);
      return withCors(json(ok({ mime, data: toBase64(bytes) })));
    } catch (e) {
      console.error('life-note: no sound', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return withCors(json(fail('the sound did not open'), 502));
    }
  }
  // She sits on his Mac and answers what he wrote to the bot.
  if ('say' in parsed.data) {
    try {
      for (const { text: part, keyboard } of fromMac(parsed.data.say.text, parsed.data.say.wish)) await sendTelegram(part, keyboard);
      return withCors(json(ok({ said: true })));
    } catch (e) {
      console.error('life-note: not said', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return withCors(json(fail('not said'), 502));
    }
  }
  // His Mac sleeps, so Gemini answers what he asked, and the app reads the answer from the table.
  if ('study' in parsed.data) {
    try {
      const question = await openAsk(db, owner, parsed.data.study);
      if (!question) return withCors(json(fail('no such question waiting'), 404));
      const work = askGemini(db, owner, question, callGemini);
      EdgeRuntime.waitUntil(work.catch(() => null));
      return withCors(json(ok({ studied: Boolean(await work) })));
    } catch (e) {
      console.error('life-note: not studied', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return withCors(json(fail('not studied'), 502));
    }
  }
  // A question from a card, while the minds on his Mac sleep. The card's facts and the rules are in the text already.
  if ('ask' in parsed.data) {
    try {
      return withCors(json(ok({ text: answerText(await callGemini({ contents: [{ role: 'user', parts: [{ text: parsed.data.ask }] }] })) })));
    } catch (e) {
      console.error('life-note: no answer', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return withCors(json(fail('no answer'), 502));
    }
  }
  const deps = inboxDb(db, owner, { reply: async () => {}, fileBytes: noteFile(db), gemini: callGemini });
  const understand = async (id: string, note: Incoming) => {
    // The note is stored; understanding it carries on even if the app closes before the answer comes.
    const telling = understandNote(id, note, deps).catch((e) => {
      console.error('life-note: not understood', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return null;
    });
    EdgeRuntime.waitUntil(telling);
    return withCors(json(ok({ id, told: await telling })));
  };
  // He knows there were words in it. Only a voice note closed without any is opened again.
  if ('again' in parsed.data) {
    const { data: opened, error } = await db.from('inbox_notes').update({ sorted_at: null, tries: 0 }).eq('user_id', owner).eq('id', parsed.data.again)
      .eq('kind', 'voice').eq('transcribed', false).not('sorted_at', 'is', null).select(WAITING).maybeSingle();
    if (error) console.error('life-note: not opened again', redactToken(error.message));
    if (error || !opened) return withCors(json(fail('no such note without words'), error ? 502 : 404));
    return understand(parsed.data.again, incomingOf(opened as WaitingRow));
  }
  const { id } = parsed.data;
  const blank = ownNote(saidAt(parsed.data.at, Date.now()));
  let note: Incoming;
  if ('voice' in parsed.data) {
    const { path, duration, mime } = parsed.data.voice, heardAs = audioMime(mime);
    if (!path.startsWith(`${owner}/`) || !heardAs) return withCors(json(fail('not a voice note of yours'), 400));
    note = { ...blank, kind: 'voice', fileId: path, mime: heardAs, duration };
  } else if ('photo' in parsed.data) {
    const { path } = parsed.data.photo;
    if (!path.startsWith(`${owner}/`)) return withCors(json(fail('not a photo of yours'), 400));
    note = { ...blank, kind: 'photo', fileId: path, mime: 'image/jpeg', text: parsed.data.text ?? '' };
  } else {
    note = { ...blank, kind: 'text', text: parsed.data.text };
  }

  try {
    const saved = await fileNote(note, deps, id);
    if (!saved) return withCors(json(ok({ id, told: await toldOf(db, owner, id) })));
    return await understand(id, note);
  } catch (e) {
    console.error('life-note failed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
    return withCors(json(fail('note not saved'), 502));
  }
});
