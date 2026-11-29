import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ingestBody, normalizeUrl, ok, type OpportunityInput } from '../_shared/opportunity.ts';

type Upserted = { id: string; url: string; existed: boolean };

function toRow({ verdict: _v, reason: _r, ...item }: OpportunityInput) {
  return { ...item, url: normalizeUrl(item.url) };
}

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;

  const parsed = ingestBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), 400);

  const db = serviceClient();
  // The RPC merges one item at a time, so two spellings of one url in a batch never collide,
  // and a field missing from a later source keeps the stored value.
  const { data, error } = await db.rpc('upsert_opportunities', { items: parsed.data.items.map(toRow), fill_only: false });
  if (error) return json(fail(`upsert failed: ${error.message}`), 500);
  const saved = data as Upserted[];

  const idByUrl = new Map(saved.map((s) => [s.url, s.id]));
  const llmVerdicts = [
    ...new Map(
      parsed.data.items
        .filter((i) => i.verdict && i.reason)
        .map((i) => {
          const opportunityId = idByUrl.get(normalizeUrl(i.url))!;
          return [opportunityId, {
            user_id: env('OWNER_USER_ID'),
            opportunity_id: opportunityId,
            verdict: i.verdict,
            reason: i.reason,
            source: 'llm',
            stale: false,
            checked_at: new Date().toISOString(),
          }] as const;
        }),
    ).values(),
  ];
  if (llmVerdicts.length) {
    const { error: verdictError } = await db.from('eligibility').upsert(llmVerdicts, { onConflict: 'user_id,opportunity_id' });
    if (verdictError) return json(fail(`verdict write failed: ${verdictError.message}`), 500);
  }

  // Count each url once, by whether it existed before this batch.
  const firstSeen = new Map<string, boolean>();
  for (const s of saved) if (!firstSeen.has(s.url)) firstSeen.set(s.url, s.existed);
  const updated = [...firstSeen.values()].filter(Boolean).length;
  return json(ok({ inserted: firstSeen.size - updated, updated }));
});
