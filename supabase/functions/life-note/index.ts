import { z } from 'zod';
import { CORS, env, json, serviceClient, withCors } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { fileNote, redactToken, understandNote, type Incoming } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { fail, ok } from '../_shared/opportunity.ts';

const MAX_TEXT = 4000;
const body = z.object({ text: z.string().trim().min(1).max(MAX_TEXT) });

// A note typed in the Mini App. It goes through the same filing as one sent to the bot, so the folder it lands
// in is decided here, on the server, and the answer tells the app where it went. Only the owner may write.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return withCors(json(fail('method not allowed'), 405));

  const db = serviceClient();
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const owner = env('OWNER_USER_ID');
  if (who.user?.id !== owner) return withCors(json(fail('not the owner'), 403));

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return withCors(json(fail(`text of 1 to ${MAX_TEXT} characters is required`), 400));

  const typed: Incoming = {
    kind: 'text', messageId: null, fileId: null, mime: null, text: parsed.data.text,
    duration: null, size: null, at: new Date(), replyTo: null,
  };
  try {
    const deps = inboxDb(db, owner, {
      reply: async () => {},
      fileBytes: () => Promise.reject(new Error('the app sends no files')),
      gemini: callGemini,
    });
    const saved = await fileNote(typed, deps);
    if (!saved) throw new Error('note not saved');
    const filed = await understandNote(saved.id, typed, deps);
    return withCors(json(ok({ id: saved.id, filed })));
  } catch (e) {
    console.error('life-note failed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
    return withCors(json(fail('note not saved'), 502));
  }
});
