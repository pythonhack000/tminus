import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeUrl, type OpportunityInput } from './opportunity.ts';

type Upserted = { id: string; url: string; existed: boolean };
const toRow = ({ verdict: _v, reason: _r, ...item }: OpportunityInput) => ({ ...item, url: normalizeUrl(item.url) });

/**
 * Puts finds into the catalogue, each with its verdict for him. The RPC merges one item at a time, so two spellings of
 * one url in a batch never collide. fillOnly: what is already known stays, only the gaps are filled.
 */
export async function fileFinds(db: SupabaseClient, owner: string, items: OpportunityInput[], fillOnly: boolean): Promise<{ fresh: string[]; updated: number }> {
  if (!items.length) return { fresh: [], updated: 0 };
  const { data, error } = await db.rpc('upsert_opportunities', { items: items.map(toRow), fill_only: fillOnly });
  if (error) throw error;
  // Count each url once, by whether it existed before this batch.
  const saved = new Map<string, Upserted>();
  for (const s of data as Upserted[]) if (!saved.has(s.url)) saved.set(s.url, s);
  const verdicts = new Map(items.filter((i) => i.verdict && i.reason && !(fillOnly && saved.get(normalizeUrl(i.url))!.existed)).map((i) => {
    const id = saved.get(normalizeUrl(i.url))!.id;
    return [id, { user_id: owner, opportunity_id: id, verdict: i.verdict, reason: i.reason, source: 'llm', stale: false, checked_at: new Date().toISOString() }];
  }));
  if (verdicts.size) {
    const written = await db.from('eligibility').upsert([...verdicts.values()], { onConflict: 'user_id,opportunity_id' });
    if (written.error) throw written.error;
  }
  const fresh = [...saved.values()].filter((s) => !s.existed).map((s) => s.url);
  return { fresh, updated: saved.size - fresh.length };
}
