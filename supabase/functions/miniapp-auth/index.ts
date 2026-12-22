import { z } from 'zod';
import { CORS, env, json, serviceClient, withCors } from '../_shared/http.ts';
import { checkInitData } from '../_shared/initdata.ts';
import { fail, ok } from '../_shared/opportunity.ts';

// Launch data older than this does not sign in: the app keeps its session, so only the first launch needs it.
const MAX_AGE_SECONDS = 300;
const body = z.object({ initData: z.string().min(1).max(4096) });

// The Mini App sends Telegram's signed launch data. When it is the owner's, the answer is a one-time token hash
// that the page exchanges for a session with verifyOtp, the same way the sign-in code works.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return withCors(json(fail('method not allowed'), 405));
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return withCors(json(fail('initData is required'), 400));

  const check = await checkInitData(parsed.data.initData, env('TELEGRAM_BOT_TOKEN'), new Date(), MAX_AGE_SECONDS);
  // In a private chat the chat id is the user id, so the owner is the one the bot already talks to.
  if (!check.ok || String(check.userId) !== env('TELEGRAM_CHAT_ID')) return withCors(json(fail('not the owner'), 403));

  let release: (() => PromiseLike<unknown>) | null = null;
  try {
    const db = serviceClient();
    const hash = new URLSearchParams(parsed.data.initData).get('hash');
    const { error: replay } = await db.from('miniapp_logins').insert({ hash });
    if (replay?.code === '23505') return withCors(json(fail('launch data already used'), 403));
    if (replay) throw new Error(`login record: ${replay.message}`);
    release = () => db.from('miniapp_logins').delete().eq('hash', hash);
    await db.from('miniapp_logins').delete().lt('at', new Date(Date.now() - 86_400_000).toISOString());
    const { data: found, error: userError } = await db.auth.admin.getUserById(env('OWNER_USER_ID'));
    if (userError || !found.user?.email) throw new Error(`owner lookup: ${userError?.message ?? 'no email'}`);
    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email: found.user.email });
    if (linkError || !link.properties?.hashed_token) throw new Error(`generate: ${linkError?.message ?? 'no token'}`);
    return withCors(json(ok({ tokenHash: link.properties.hashed_token })));
  } catch (e) {
    console.error('miniapp-auth failed', e instanceof Error ? e.message : String(e));
    // No session came out of this launch data, so it stays usable for a retry instead of forcing a reopen from the bot.
    await release?.();
    return withCors(json(fail('could not sign in'), 502));
  }
});
