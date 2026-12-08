import { env, json, serviceClient } from '../_shared/http.ts';
import { loginBody, loginKey, loginMessage, sameEmail } from '../_shared/login.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { sendTelegram } from '../_shared/telegram.ts';

const UNIQUE_VIOLATION = '23505';

// Sign-in code sent to the owner's Telegram instead of an email link: a link opens in
// Safari, not in the app on the home screen, while a code can be typed anywhere.
// The answer is the same for every address, so the endpoint does not reveal the owner's.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return withCors(json(fail('method not allowed'), 405));
  const parsed = loginBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return withCors(json(fail('email is required'), 400));
  try {
    await sendCode(parsed.data.email, new Date());
    return withCors(json(ok({ sent: true })));
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('login-code failed', message);
    return withCors(json(fail('could not send the code'), 502));
  }
});

async function sendCode(email: string, now: Date): Promise<void> {
  const db = serviceClient();
  const owner = env('OWNER_USER_ID');
  const { data: found, error: userError } = await db.auth.admin.getUserById(owner);
  if (userError || !found.user?.email) throw new Error(`owner lookup: ${userError?.message ?? 'no email'}`);
  if (!sameEmail(email, found.user.email)) return;

  const { error: ledgerError } = await db.from('reminders_sent').insert({ user_id: owner, reminder_key: loginKey(now) });
  if (ledgerError?.code === UNIQUE_VIOLATION) return;
  if (ledgerError) throw new Error(`ledger: ${ledgerError.message}`);

  // Generated for the stored address only: generateLink would create a user for any other.
  const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email: found.user.email });
  if (linkError || !link.properties?.email_otp) throw new Error(`generate: ${linkError?.message ?? 'no code'}`);
  await sendTelegram(loginMessage(link.properties.email_otp), [], true);
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
