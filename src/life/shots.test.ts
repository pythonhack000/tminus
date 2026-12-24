import { describe, expect, it } from 'vitest';
import type { MyOpportunity } from '../lib/types';
import { bestShots } from './shots';

const NOW = Date.parse('2026-12-24T10:00:00+05:00');
const hack = (id: string, prize_usd: number | null, participants: number | null, days = 14, more: Partial<MyOpportunity> = {}) => ({
  id, kind: 'hackathon', title: id, prize_usd, participants, status: 'open', verdict: 'yes', track_status: 'new',
  apply_deadline: new Date(NOW + days * 864e5).toISOString(), ...more,
}) as MyOpportunity;
const ids = (list: MyOpportunity[]) => bestShots(list, NOW).map((o) => o.id);

describe('bestShots', () => {
  it('puts prize money per person first, not the biggest prize', () => {
    expect(ids([hack('crowded', 50_000, 5_000), hack('quiet', 15_000, 400), hack('gold', 86_680, 89)])).toEqual(['gold', 'quiet', 'crowded']);
  });
  it('does not let an empty page beat a real one', () => {
    expect(ids([hack('empty', 1_000, 1), hack('real', 10_000, 100)])).toEqual(['real', 'empty']);
  });
  it('takes a crowd the page does not show for a big one', () => {
    expect(ids([hack('kaggle', 50_000, null), hack('small', 10_000, 100)])).toEqual(['small', 'kaggle']);
  });
  it('leaves out what has no prize, no time to build, rules nobody read or that bar him, or his own decision', () => {
    expect(ids([
      hack('free', 0, 10), hack('unread', 9_000, 10, 14, { verdict: 'maybe' }), hack('tomorrow', 9_000, 10, 1), hack('barred', 9_000, 10, 14, { verdict: 'no' }),
      hack('taken', 9_000, 10, 14, { track_status: 'want' }), hack('job', 9_000, 10, 14, { kind: 'job' }),
    ])).toEqual([]);
  });
});
