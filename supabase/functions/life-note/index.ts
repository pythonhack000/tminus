import { z } from 'zod';
import { CORS, env, json, serviceClient, withCors } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { audioMime, fileNote, redactToken, understandNote, type Incoming } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { fail, ok } from '../_shared/opportunity.ts';

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };

const MAX_TEXT = 4000;
const MAX_VOICE_S = 600;
const BUCKET = 'voice';
// The phone names the file "<owner id>/<random uuid>.<ext>", the only folder the bucket lets it write to.
const VOICE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|ogg|m4a|aac|mp3)$/;

const body = z.union([
  z.object({ text: z.string().trim().min(1).max(MAX_TEXT) }),
  z.object({ voice: z.object({ path: z.string().regex(VOICE_PATH), duration: z.number().int().min(1).max(MAX_VOICE_S), mime: z.string().max(60) }) }),
]);

// A note made in the Mini App, typed or recorded. It goes through the same filing as one sent to the bot, so the
// folder it lands in is decided here, on the server, and the answer tells the app where it went. Only the owner.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return withCors(json(fail('method not allowed'), 405));

  const db = serviceClient();
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const owner = env('OWNER_USER_ID');
  if (who.user?.id !== owner) return withCors(json(fail('not the owner'), 403));

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return withCors(json(fail(`text of 1 to ${MAX_TEXT} characters, or a recorded voice note, is required`), 400));
  const sent = { messageId: null, size: null, at: new Date(), replyTo: null };
  let note: Incoming;
  if ('text' in parsed.data) {
    note = { kind: 'text', fileId: null, mime: null, text: parsed.data.text, duration: null, ...sent };
  } else {
    const { path, duration, mime } = parsed.data.voice;
    const heardAs = audioMime(mime);
    if (!path.startsWith(`${owner}/`) || !heardAs) return withCors(json(fail('not a voice note of yours'), 400));
    note = { kind: 'voice', fileId: path, mime: heardAs, text: '', duration, ...sent };
  }

  try {
    const deps = inboxDb(db, owner, {
      reply: async () => {},
      fileBytes: async (path) => {
        const { data, error } = await db.storage.from(BUCKET).download(path);
        if (error || !data) throw new Error(`voice download: ${error?.message ?? 'empty'}`);
        const bytes = new Uint8Array(await data.arrayBuffer());
        return { bytes, size: bytes.length };
      },
      gemini: callGemini,
    });
    const saved = await fileNote(note, deps);
    if (!saved) throw new Error('note not saved');
    // The note is stored; hearing and filing it carry on even if the app closes before the answer comes.
    const filing = understandNote(saved.id, note, deps).catch((e) => {
      console.error('life-note: filing failed', redactToken(e instanceof Error ? e.message : String(e)));
      return null;
    });
    EdgeRuntime.waitUntil(filing);
    return withCors(json(ok({ id: saved.id, filed: await filing })));
  } catch (e) {
    console.error('life-note failed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
    return withCors(json(fail('note not saved'), 502));
  }
});
