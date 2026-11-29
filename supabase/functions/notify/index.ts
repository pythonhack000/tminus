import { checkKey, json } from '../_shared/http.ts';
import { fail, notifyBody, ok } from '../_shared/opportunity.ts';
import { sendTelegram } from '../_shared/telegram.ts';

// Routines report here instead of email; the bot token never leaves Supabase.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;
  const parsed = notifyBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail('text must be 1 to 3000 characters'), 400);
  try {
    await sendTelegram(`T-minus\n${parsed.data.text}`);
    return json(ok({ sent: true }));
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('notify: telegram failed', message);
    return json(fail(`telegram send failed: ${message}`), 502);
  }
});
