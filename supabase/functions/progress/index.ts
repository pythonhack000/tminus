import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { progressBody, progressNote } from '../_shared/progress.ts';
import { sendTelegram } from '../_shared/telegram.ts';

// The local project check reads active tracks here and reports which steps are done.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-ingest-key', 'INGEST_KEY');
  if (denied) return denied;

  const parsed = progressBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), 400);

  const db = serviceClient();
  const owner = env('OWNER_USER_ID');

  if (parsed.data.action === 'list') {
    const { data, error } = await db.rpc('bot_tracks', { p_user: owner });
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    return json(ok({ tracks: data }));
  }

  const { track_id, project_path, steps } = parsed.data;
  const { data: track, error: trackError } = await db.from('tracks').select('id, opportunities(title)').eq('id', track_id).eq('user_id', owner).maybeSingle();
  if (trackError) return json(fail(`read failed: ${trackError.message}`), 500);
  if (!track) return json(fail('track not found'), 404);

  const { data: results, error } = await db.rpc('apply_progress', { p_track: track_id, p_project_path: project_path, steps });
  if (error) return json(fail(`apply failed: ${error.message}`), 500);

  // The full step list, not only the reported ones, decides "done x/y".
  const { data: all } = await db.from('milestones').select('title, done_at').eq('track_id', track_id);
  const changedTitles = new Set((results as { title: string; changed: boolean }[]).filter((r) => r.changed).map((r) => r.title.toLowerCase()));
  const note = progressNote(
    (track.opportunities as unknown as { title: string }).title,
    (all ?? []).map((m) => ({ title: m.title, done: Boolean(m.done_at), changed: changedTitles.has(m.title.toLowerCase()) })),
  );
  if (note) {
    try {
      await sendTelegram(`T-minus\n${note}`);
    } catch (e) {
      console.error('progress: telegram failed', e instanceof Error ? e.message : e);
    }
  }
  return json(ok({ results, notified: Boolean(note) }));
});
