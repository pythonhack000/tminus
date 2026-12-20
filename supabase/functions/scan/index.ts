import { checkKey, json, serviceClient } from '../_shared/http.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { brokenSources, prepareItems, scanMessage } from '../_shared/scan.ts';
import { cerebralvalley } from '../_shared/sources/cerebralvalley.ts';
import { ctftime } from '../_shared/sources/ctftime.ts';
import { devfolio } from '../_shared/sources/devfolio.ts';
import { devpost } from '../_shared/sources/devpost.ts';
import { kaggle } from '../_shared/sources/kaggle.ts';
import { starfield } from '../_shared/sources/starfield.ts';
import type { Source } from '../_shared/sources/types.ts';
import { sendTelegram } from '../_shared/telegram.ts';

const SOURCES: Source[] = [devpost, devfolio, ctftime, kaggle, starfield, cerebralvalley];
const SOURCE_TIMEOUT_MS = 45_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms))]);
}

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-cron-key', 'CRON_KEY');
  if (denied) return denied;

  const db = serviceClient();
  const now = new Date();
  const report: { source: string; found: number; inserted: number; error: string | null }[] = [];

  for (const source of SOURCES) {
    try {
      const items = prepareItems(await withTimeout(source.fetch(now), SOURCE_TIMEOUT_MS));
      // Fill-only: the scanner never overwrites what email, the routine or the owner already set.
      const { data, error } = items.length
        ? await db.rpc('upsert_opportunities', { items, fill_only: true })
        : { data: [], error: null };
      if (error) throw new Error(`upsert: ${error.message}`);
      const inserted = (data as { existed: boolean }[]).filter((r) => !r.existed).length;
      report.push({ source: source.name, found: items.length, inserted, error: null });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`scan: ${source.name} failed`, message);
      report.push({ source: source.name, found: 0, inserted: 0, error: message.slice(0, 500) });
    }
  }

  const { error: logError } = await db.from('scan_runs').insert(report);
  if (logError) console.error('scan: run log failed', logError.message);

  const { data: recent } = await db
    .from('scan_runs')
    .select('source, found, error')
    .order('ran_at', { ascending: false })
    .limit(SOURCES.length * 3);
  const text = scanMessage(report.reduce((n, r) => n + r.inserted, 0), brokenSources(recent ?? []));
  let telegram = 'quiet';
  if (text) {
    try {
      await sendTelegram(text);
      telegram = 'sent';
    } catch (e) {
      telegram = `failed: ${e instanceof Error ? e.message : String(e)}`;
      console.error('scan: telegram failed', telegram);
    }
  }

  const allFailed = report.every((r) => r.error);
  return allFailed ? json(fail(`every source failed: ${report.map((r) => `${r.source}: ${r.error}`).join('; ')}`), 502) : json(ok({ report, telegram }));
});
