import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { pickIdeas, weekNote, type Candidate } from '../_shared/ideas/scout.ts';
import { fetchGithub, fetchHn, fetchProductHunt } from '../_shared/ideas/sources.ts';
import { intoApp, sendTelegram } from '../_shared/telegram.ts';


const SOURCE_TIMEOUT_MS = 45_000;
const WEEK_MS = 7 * 86400_000;
const WEEK_TOP = 3;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms))]);
}

// Daily: public launches -> scored ideas in the atlas as "new". ?run=week: the week's top three in Telegram.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-cron-key', 'CRON_KEY');
  if (denied) return denied;

  const db = serviceClient();
  const owner = env('OWNER_USER_ID');
  const now = new Date();

  if (new URL(req.url).searchParams.get('run') === 'week') {
    const { data, error } = await db.from('ideas').select('title, score, fit, source_url')
      .eq('user_id', owner).eq('origin', 'auto').eq('status', 'new').gte('found_at', new Date(now.getTime() - WEEK_MS).toISOString())
      .order('score', { ascending: false }).limit(WEEK_TOP);
    if (error) return json(fail(`read failed: ${error.message}`), 500);
    const text = weekNote(data ?? []);
    if (!text) return json(ok({ telegram: 'quiet' }));
    try {
      await sendTelegram(text, intoApp());
      return json(ok({ telegram: 'sent', ideas: data?.length ?? 0 }));
    } catch (e) {
      return json(fail(`telegram failed: ${e instanceof Error ? e.message : String(e)}`), 502);
    }
  }

  const githubToken = Deno.env.get('GITHUB_TOKEN');
  const sources: { name: string; run: () => Promise<Candidate[]> }[] = [
    { name: 'ideas:hn', run: () => fetchHn(now) },
    { name: 'ideas:github', run: () => fetchGithub(now, githubToken) },
    { name: 'ideas:producthunt', run: () => fetchProductHunt() },
  ];
  const report: { source: string; found: number; inserted: number; error: string | null }[] = [];
  const candidates: Candidate[] = [];

  for (const source of sources) {
    try {
      const found = await withTimeout(source.run(), SOURCE_TIMEOUT_MS);
      candidates.push(...found);
      report.push({ source: source.name, found: found.length, inserted: 0, error: null });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`ideas-scout: ${source.name} failed`, message);
      report.push({ source: source.name, found: 0, inserted: 0, error: message.slice(0, 500) });
    }
  }

  const picked = pickIdeas(candidates);
  for (const row of report.filter((r) => !r.error)) {
    const items = picked.filter((i) => `ideas:${i.source_name}` === row.source);
    if (!items.length) continue;
    const { data, error } = await db.rpc('add_found_ideas', { p_user: owner, p_items: items });
    if (error) return json(fail(`insert failed: ${error.message}`), 500);
    row.inserted = data as number;
  }
  const added = report.reduce((n, r) => n + r.inserted, 0);
  const { error: logError } = await db.from('scan_runs').insert(report);
  if (logError) console.error('ideas-scout: run log failed', logError.message);

  const allFailed = report.every((r) => r.error);
  return allFailed
    ? json(fail(`every source failed: ${report.map((r) => `${r.source}: ${r.error}`).join('; ')}`), 502)
    : json(ok({ report, candidates: candidates.length, picked: picked.length, added }));
});
