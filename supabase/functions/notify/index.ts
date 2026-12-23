import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, notifyBody, ok } from '../_shared/opportunity.ts';
import { intoApp, sendTelegram } from '../_shared/telegram.ts';
import { scoutMark } from '../_shared/watchdog.ts';

const UNIQUE_VIOLATION = '23505';

// Routines report here instead of email; the bot token never leaves Supabase.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;
  const parsed = notifyBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail('text must be 1 to 3000 characters'), 400);
  try {
    await sendTelegram(parsed.data.text, intoApp());
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('notify: telegram failed', message);
    return json(fail(`telegram send failed: ${message}`), 502);
  }
  // The scout's summary is its proof of life: the watchdog in remind looks for this mark.
  const { error } = await serviceClient()
    .from('reminders_sent')
    .insert({ user_id: env('OWNER_USER_ID'), reminder_key: scoutMark(new Date()) });
  if (error && error.code !== UNIQUE_VIOLATION) console.error('notify: scout mark not recorded', error.message);
  return json(ok({ sent: true }));
});
