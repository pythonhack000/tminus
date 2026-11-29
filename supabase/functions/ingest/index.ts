import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ingestBody, normalizeUrl, ok, type OpportunityInput } from '../_shared/opportunity.ts';

function toRow({ verdict: _v, reason: _r, ...item }: OpportunityInput) {
  return { ...item, url: normalizeUrl(item.url), last_checked_at: new Date().toISOString() };
}

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;

  const parsed = ingestBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), 400);

  const db = serviceClient();
  const rows = parsed.data.items.map(toRow);
  const { data: existing, error: readError } = await db.from('opportunities').select('url').in('url', rows.map((r) => r.url));
  if (readError) return json(fail(`read failed: ${readError.message}`), 500);

  const { data: saved, error } = await db.from('opportunities').upsert(rows, { onConflict: 'url' }).select('id, url');
  if (error) return json(fail(`upsert failed: ${error.message}`), 500);

  const llmVerdicts = parsed.data.items
    .filter((i) => i.verdict && i.reason)
    .map((i) => ({
      user_id: env('OWNER_USER_ID'),
      opportunity_id: saved.find((s) => s.url === normalizeUrl(i.url))!.id,
      verdict: i.verdict,
      reason: i.reason,
      source: 'llm',
      stale: false,
      checked_at: new Date().toISOString(),
    }));
  if (llmVerdicts.length) {
    const { error: verdictError } = await db.from('eligibility').upsert(llmVerdicts, { onConflict: 'user_id,opportunity_id' });
    if (verdictError) return json(fail(`verdict write failed: ${verdictError.message}`), 500);
  }

  const updated = existing?.length ?? 0;
  return json(ok({ inserted: rows.length - updated, updated }));
});
