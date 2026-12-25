import { fileFinds } from '../_shared/catalogue.ts';
import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ingestBody, ok } from '../_shared/opportunity.ts';

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;

  const parsed = ingestBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), 400);
  try {
    const { fresh, updated } = await fileFinds(serviceClient(), env('OWNER_USER_ID'), parsed.data.items, false);
    return json(ok({ inserted: fresh.length, updated }));
  } catch (e) {
    return json(fail(`ingest failed: ${(e as { message?: string }).message ?? 'unknown error'}`), 500);
  }
});
