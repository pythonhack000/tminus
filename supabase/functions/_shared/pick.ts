import type { serviceClient } from './http.ts';

type Db = ReturnType<typeof serviceClient>;

/** Put an opportunity on the owner's board as 'want' with its template steps; false when it is already there. */
export async function pickOpportunity(db: Db, owner: string, opportunityId: string, now: Date): Promise<boolean> {
  const { data: existing, error: readError } = await db.from('tracks').select('id').eq('user_id', owner).eq('opportunity_id', opportunityId).maybeSingle();
  if (readError) throw readError;
  if (existing) return false;
  const { error } = await db.from('tracks').insert({ user_id: owner, opportunity_id: opportunityId, status: 'want', updated_at: now.toISOString() });
  if (error) throw error;
  const { error: seedError } = await db.rpc('seed_steps', { p_opportunity: opportunityId, p_user: owner });
  if (seedError) throw seedError;
  return true;
}
