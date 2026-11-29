import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, normalizeUrl, ok } from '../_shared/opportunity.ts';
import { ingestTrackBody, mergeTrack } from '../_shared/track.ts';

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;

  const parsed = ingestTrackBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), 400);

  const owner = env('OWNER_USER_ID');
  const db = serviceClient();
  const { verdict: _v, reason: _r, ...opp } = parsed.data.opportunity;
  const url = normalizeUrl(opp.url);

  const { data: saved, error: oppError } = await db
    .from('opportunities')
    .upsert({ ...opp, url, last_checked_at: new Date().toISOString() }, { onConflict: 'url' })
    .select('id')
    .single();
  if (oppError) return json(fail(`opportunity upsert failed: ${oppError.message}`), 500);

  const { data: track, error: trackError } = await db
    .from('tracks')
    .select('id, status, milestones(title, due_at)')
    .eq('user_id', owner)
    .eq('opportunity_id', saved.id)
    .maybeSingle();
  if (trackError) return json(fail(`track read failed: ${trackError.message}`), 500);

  const merged = mergeTrack(track ? { status: track.status, milestones: track.milestones } : null, parsed.data);
  const { data: upserted, error: upsertError } = await db
    .from('tracks')
    .upsert({ user_id: owner, opportunity_id: saved.id, status: merged.status, updated_at: new Date().toISOString() }, { onConflict: 'user_id,opportunity_id' })
    .select('id')
    .single();
  if (upsertError) return json(fail(`track write failed: ${upsertError.message}`), 500);

  if (merged.milestonesToAdd.length) {
    const rows = merged.milestonesToAdd.map((m, i) => ({ ...m, user_id: owner, track_id: upserted.id, sort: i }));
    const { error } = await db.from('milestones').insert(rows);
    if (error) return json(fail(`milestone write failed: ${error.message}`), 500);
  }

  return json(ok({ trackId: upserted.id, status: merged.status, milestonesAdded: merged.milestonesToAdd.length }));
});
