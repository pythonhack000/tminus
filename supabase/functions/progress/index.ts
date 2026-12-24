import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { rankRadar } from '../_shared/bot.ts';
import { applicationNote, closeNote, progressBody, progressNote, starterSignal, type IdeaRu } from '../_shared/progress.ts';
import { intoApp, sendTelegram } from '../_shared/telegram.ts';
import { pickOpportunity } from '../_shared/pick.ts';
import { stripEmoji, stripEmojiOrNull } from '../_shared/ideas/text.ts';
import { redactToken } from '../_shared/inbox.ts';
import { rewordSteps } from '../_shared/stepsRu.ts';
import { normalizeUrl, titleKey } from '../_shared/ideas/scout.ts';

const UNIQUE_VIOLATION = '23505';
const IDEA_TEXT = 'id, origin, title, pitch, niche, edge, next_step, signal, adaptation, fit';

/** Russian text with emoji stripped and empty values dropped, so they fall back to English. */
const cleanRu = (ru: IdeaRu | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(ru ?? {}).map(([k, v]) => [k, stripEmoji(v ?? '')]).filter(([, v]) => v));
const ATLAS_DONORS = 40;
const ATLAS_TITLES = 400;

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

  if (parsed.data.action === 'radar') {
    const { data, error } = await db.rpc('bot_radar', { p_user: owner, p_limit: 200 });
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    const top = rankRadar(data ?? [], new Date()).slice(0, parsed.data.limit).map(({ item, tier }) => ({
      id: item.id, kind: item.kind, title: item.title, url: item.url, apply_deadline: item.apply_deadline, prize_usd: item.prize_usd,
      participants: item.participants, verdict: item.verdict, requirements: item.requirements, tier: tier.tier,
    }));
    return json(ok({ radar: top }));
  }

  if (parsed.data.action === 'pick') {
    const { opportunity_id } = parsed.data;
    const { data: opp, error: readError } = await db.from('opportunities').select('title').eq('id', opportunity_id).maybeSingle();
    if (readError) return json(fail(`read failed: ${readError.message}`), 500);
    if (!opp) return json(fail('opportunity not found'), 404);
    try {
      const added = await pickOpportunity(db, owner, opportunity_id, new Date());
      return json(ok({ picked: opp.title, added }));
    } catch (e) {
      return json(fail(`pick failed: ${e instanceof Error ? e.message : String(e)}`), 500);
    }
  }

  if (parsed.data.action === 'idea') {
    const title = stripEmoji(parsed.data.title);
    if (!title) return json(fail('title: nothing left without emoji'), 400);
    const { data, error } = await db.rpc('add_idea', {
      p_user: owner, p_title: title, p_pitch: stripEmojiOrNull(parsed.data.pitch), p_niche: stripEmojiOrNull(parsed.data.niche),
    });
    if (error) return json(fail(`idea failed: ${error.message}`), 500);
    return json(ok({ idea_id: data, title }));
  }

  if (parsed.data.action === 'atlas') {
    const items = parsed.data.items.map((item) => Object.fromEntries(
      Object.entries(item).map(([k, v]) => [k, typeof v === 'string' && k !== 'live' ? stripEmoji(v) : v]),
    ));
    const { data, error } = await db.rpc('sync_projects', { p_user: owner, p_items: items });
    if (error) return json(fail(`atlas failed: ${error.message}`), 500);
    return json(ok({ projects: data }));
  }

  if (parsed.data.action === 'idea_demand' || parsed.data.action === 'idea_start') {
    const body = parsed.data;
    const { data: hits, error: findError } = await db.from('ideas').select('id, title')
      .eq('user_id', owner).not('status', 'in', '(new,dismissed)').ilike('title', `%${body.query.replace(/[%_\\]/g, '\\$&')}%`).limit(6);
    if (findError) return json(fail(`read failed: ${findError.message}`), 500);
    if (!hits?.length) return json(fail(`no idea matches '${body.query}'`), 404);
    if (hits.length > 1) return json(fail(`${hits.length} ideas match '${body.query}': ${hits.map((h) => h.title).join('; ')}`), 409);
    const idea = hits[0];
    if (body.action === 'idea_demand') {
      const patch = { owners_asked: body.asked, owners_yes: body.yes, ...(body.prices ? { yes_prices: body.prices } : {}) };
      const { data: saved, error } = await db.from('ideas').update(patch).eq('id', idea.id).select('yes_prices').single();
      // A lower yes than the prices already named is refused by the database; its message says so.
      if (error) return json(fail(error.message), 400);
      return json(ok({ idea: idea.title, asked: body.asked, yes: body.yes, prices: saved.yes_prices }));
    }
    const { data: opportunityId, error } = await db.rpc('start_idea_track', { p_idea: idea.id, p_launch: body.launch ?? null, p_user: owner });
    // The demand gate speaks for itself: pass its message on as it is.
    if (error) return json(fail(error.message), 400);
    return json(ok({ idea: idea.title, opportunity_id: opportunityId }));
  }

  if (parsed.data.action === 'ideas_pending') {
    const { data, error } = await db.from('ideas')
      .select('id, title, pitch, niche, source_name, source_url, signal, score, fit, donor_url')
      .eq('user_id', owner).eq('origin', 'auto').eq('status', 'new').is('reviewed_at', null)
      .order('score', { ascending: false }).limit(parsed.data.limit);
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    return json(ok({ ideas: data }));
  }

  if (parsed.data.action === 'idea_review') {
    const { id, dismiss, action: _action, ...fields } = parsed.data;
    const patch = dismiss
      ? { status: 'dismissed', reviewed_at: new Date().toISOString() }
      : {
        ...fields,
        niche: stripEmojiOrNull(fields.niche) ?? undefined,
        fit: stripEmojiOrNull(fields.fit) ?? undefined,
        adaptation: stripEmojiOrNull(fields.adaptation) ?? undefined,
        ru: cleanRu(fields.ru),
        reviewed_at: new Date().toISOString(),
      };
    const { data, error } = await db.from('ideas').update(patch).eq('id', id).eq('user_id', owner).eq('origin', 'auto')
      .select('id, title').maybeSingle();
    if (error) return json(fail(`review failed: ${error.message}`), 500);
    if (!data) return json(fail('found idea not found'), 404);
    return json(ok({ reviewed: data.title, dismissed: dismiss }));
  }

  if (parsed.data.action === 'ideas_atlas') {
    const [sources, donors, own, starters] = await Promise.all([
      db.from('idea_sources').select('kind, name, url, note').order('sort'),
      db.from('ideas').select('title, niche, signal, donor_url').eq('user_id', owner).eq('origin', 'auto').neq('status', 'dismissed')
        .not('donor_url', 'is', null).order('score', { ascending: false }).limit(ATLAS_DONORS),
      db.from('ideas').select('title, niche, status').eq('user_id', owner).order('updated_at', { ascending: false }).limit(ATLAS_TITLES),
      db.from('ideas').select('title').is('user_id', null).limit(ATLAS_TITLES),
    ]);
    const failed = sources.error ?? donors.error ?? own.error ?? starters.error;
    if (failed) return json(fail(`read failed: ${failed.message}`), 500);
    const kept = (own.data ?? []).filter((i) => i.status !== 'new' && i.status !== 'dismissed');
    const niches = [...new Set(kept.map((i) => i.niche).filter(Boolean))];
    return json(ok({ sources: sources.data, donors: donors.data, niches, titles: (own.data ?? []).map((i) => i.title), starters: (starters.data ?? []).map((i) => i.title) }));
  }

  if (parsed.data.action === 'idea_remix') {
    const now = new Date().toISOString();
    const added: string[] = [];
    const duplicates: string[] = [];
    for (const item of parsed.data.items) {
      const title = stripEmoji(item.title);
      const { error } = await db.from('ideas').insert({
        user_id: owner, origin: 'auto', status: 'new', source_name: item.source_url ? 'web' : 'remix',
        source_url: item.source_url ? normalizeUrl(item.source_url) : null, title, pitch: stripEmoji(item.pitch),
        niche: stripEmojiOrNull(item.niche), adaptation: stripEmojiOrNull(item.adaptation), fit: stripEmojiOrNull(item.fit ?? null),
        signal: stripEmojiOrNull(item.signal ?? null), score: item.score, donor_url: item.donor_url ?? null,
        design_url: item.design_url ?? null, title_key: titleKey(title), reviewed_at: now, found_at: now, ru: cleanRu(item.ru),
      });
      // The same name or source page as an idea already in the atlas, dismissed ones included: never twice.
      if (error?.code === UNIQUE_VIOLATION) duplicates.push(title);
      else if (error) return json(fail(`remix failed: ${error.message}`), 500);
      else added.push(title);
    }
    return json(ok({ added, duplicates }));
  }

  if (parsed.data.action === 'idea_starter') {
    const added: string[] = [];
    const duplicates: string[] = [];
    for (const item of parsed.data.items) {
      const title = stripEmoji(item.title);
      const key = titleKey(title);
      // The unique index treats every null user as different, so starters are checked by hand,
      // against other starters and against his own ideas.
      const { data: seen, error: seenError } = await db.from('ideas').select('id')
        .or(`user_id.is.null,user_id.eq.${owner}`).eq('title_key', key).limit(1);
      if (seenError) return json(fail(`read failed: ${seenError.message}`), 500);
      if (seen?.length) { duplicates.push(title); continue; }
      const { error } = await db.from('ideas').insert({
        user_id: null, origin: 'starter', status: 'spark', sort: 0, title, title_key: key,
        pitch: stripEmoji(item.pitch), niche: stripEmojiOrNull(item.niche), edge: stripEmojiOrNull(item.gap),
        next_step: stripEmojiOrNull(item.first_step), signal: starterSignal(item.level),
        source_name: item.source_url ? 'web' : null, source_url: item.source_url ? normalizeUrl(item.source_url) : null,
        ru: cleanRu(item.ru),
      });
      if (error) return json(fail(`starter failed: ${error.message}`), 500);
      added.push(title);
    }
    return json(ok({ added, duplicates }));
  }

  if (parsed.data.action === 'ideas_ru_pending') {
    const { data, error } = await db.from('ideas').select(IDEA_TEXT)
      .or(`user_id.is.null,user_id.eq.${owner}`).neq('status', 'dismissed').eq('ru', '{}')
      .order('updated_at', { ascending: false }).limit(parsed.data.limit);
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    return json(ok({ ideas: data }));
  }

  if (parsed.data.action === 'idea_ru') {
    const saved: string[] = [];
    const missing: string[] = [];
    for (const item of parsed.data.items) {
      const { data, error } = await db.from('ideas').update({ ru: cleanRu(item.ru) })
        .eq('id', item.id).or(`user_id.is.null,user_id.eq.${owner}`).select('title').maybeSingle();
      if (error) return json(fail(`translation failed: ${error.message}`), 500);
      if (data) saved.push(data.title); else missing.push(item.id);
    }
    return json(ok({ saved, missing }));
  }

  if (parsed.data.action === 'funnel') {
    const { data, error } = await db.rpc('apply_funnel', { p_user: owner });
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    return json(ok({ funnel: data }));
  }

  if (parsed.data.action === 'applied' || parsed.data.action === 'reply') {
    const body = parsed.data;
    const { data: track, error: readError } = await db.from('tracks').select('id, opportunities(title)').eq('id', body.track_id).eq('user_id', owner).maybeSingle();
    if (readError) return json(fail(`read failed: ${readError.message}`), 500);
    if (!track) return json(fail('track not found'), 404);
    const { error } = body.action === 'applied'
      ? await db.rpc('record_application', { p_track: body.track_id, p_via: body.via, p_cv: body.cv ?? null, p_note: body.note ?? null })
      : await db.rpc('record_response', { p_track: body.track_id, p_response: body.response, p_note: body.note ?? null });
    if (error) return json(fail(`${body.action} failed: ${error.message}`), 500);
    const title = (track.opportunities as unknown as { title: string }).title;
    try {
      await sendTelegram(applicationNote(title, body.action === 'applied' ? { via: body.via } : { response: body.response }), intoApp());
    } catch (e) {
      console.error('progress: telegram failed', e instanceof Error ? e.message : e);
    }
    return json(ok({ recorded: body.action }));
  }

  if (parsed.data.action === 'projects') {
    const { track_id, projects, public: isPublic } = parsed.data;
    const patch = { ...(projects ? { projects } : {}), ...(isPublic === undefined ? {} : { public: isPublic }) };
    if (!Object.keys(patch).length) return json(fail('nothing to change: send projects or public'), 400);
    const { data, error } = await db.from('tracks').update(patch).eq('id', track_id).eq('user_id', owner).select('id').maybeSingle();
    if (error) return json(fail(`write failed: ${error.message}`), 500);
    if (!data) return json(fail('track not found'), 404);
    return json(ok({ updated: Object.keys(patch) }));
  }

  if (parsed.data.action === 'close') {
    const { track_id, outcome, results_at, note, prize_usd, award } = parsed.data;
    const { data: track, error: readError } = await db.from('tracks').select('id, opportunities(title)').eq('id', track_id).eq('user_id', owner).maybeSingle();
    if (readError) return json(fail(`read failed: ${readError.message}`), 500);
    if (!track) return json(fail('track not found'), 404);
    const { data: stalled, error } = await db.rpc('close_track', { p_track: track_id, p_outcome: outcome, p_results_at: results_at ?? null, p_note: note ?? null, p_prize_usd: prize_usd ?? null, p_award: award ?? null });
    if (error) return json(fail(`close failed: ${error.message}`), 500);
    const title = (track.opportunities as unknown as { title: string }).title;
    try {
      await sendTelegram(closeNote(title, outcome, results_at ?? null, stalled as string | null, prize_usd ?? null, award ?? null), intoApp());
    } catch (e) {
      console.error('progress: telegram failed', e instanceof Error ? e.message : e);
    }
    return json(ok({ outcome, stalled_step: stalled }));
  }

  const { track_id, project_path, steps, keep_done, replace_template } = parsed.data;
  const { data: track, error: trackError } = await db.from('tracks').select('id, opportunities(title)').eq('id', track_id).eq('user_id', owner).maybeSingle();
  if (trackError) return json(fail(`read failed: ${trackError.message}`), 500);
  if (!track) return json(fail('track not found'), 404);

  if (replace_template) {
    const keep = new Set(steps.map((s) => s.title.trim().toLowerCase()));
    const { data: template, error: readError } = await db.from('milestones').select('id, title').eq('track_id', track_id).eq('source', 'rules').is('done_at', null);
    if (readError) return json(fail(`read failed: ${readError.message}`), 500);
    const drop = (template ?? []).filter((m) => !keep.has(m.title.trim().toLowerCase())).map((m) => m.id);
    if (drop.length) {
      const { error: dropError } = await db.from('milestones').delete().in('id', drop);
      if (dropError) return json(fail(`template cleanup failed: ${dropError.message}`), 500);
    }
  }

  const { data: results, error } = await db.rpc('apply_progress', { p_track: track_id, p_project_path: project_path, steps, p_keep_done: keep_done });
  if (error) return json(fail(`apply failed: ${error.message}`), 500);

  // The steps are saved already; without Russian they wait in English for the morning run.
  await rewordSteps(db, owner).catch((e) => console.error('progress: steps not reworded', redactToken(e instanceof Error ? e.message : String(e))));

  // The full step list, not only the reported ones, decides "done x/y".
  const { data: all } = await db.from('milestones').select('title, done_at, due_at').order('sort').eq('track_id', track_id);
  const changedTitles = new Set((results as { title: string; changed: boolean }[]).filter((r) => r.changed).map((r) => r.title.toLowerCase()));
  const note = progressNote(
    (track.opportunities as unknown as { title: string }).title,
    (all ?? []).map((m) => ({ title: m.title, done: Boolean(m.done_at), changed: changedTitles.has(m.title.toLowerCase()), due: m.due_at })),
  );
  if (note) {
    try {
      await sendTelegram(note, intoApp());
    } catch (e) {
      console.error('progress: telegram failed', e instanceof Error ? e.message : e);
    }
  }
  return json(ok({ results, notified: Boolean(note) }));
});
