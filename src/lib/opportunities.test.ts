import { makeOpp, NOW } from '../test/fixtures';
import { radarQueue } from './opportunities';

describe('radarQueue', () => {
  const items = [
    makeOpp('late', { apply_deadline: '2026-12-25T00:00:00Z' }),
    makeOpp('soon', { apply_deadline: '2026-12-12T00:00:00Z' }),
    makeOpp('big', { apply_deadline: '2026-12-26T00:00:00Z', prize_usd: 100_000, kind: 'hackathon', mode: 'online' }),
    makeOpp('no', { verdict: 'no' }),
    makeOpp('taken', { track_status: 'want', track_id: 't1' }),
    makeOpp('shut', { status: 'closed' }),
  ];

  it('keeps untriaged open items the owner can enter', () => {
    expect(radarQueue(items, NOW).map((o) => o.id)).not.toEqual(expect.arrayContaining(['no', 'taken', 'shut']));
    expect(radarQueue(items, NOW, { showIneligible: true }).map((o) => o.id)).toContain('no');
  });

  it('puts the nearest deadline first inside a tier', () => {
    const ids = radarQueue(items, NOW).map((o) => o.id);
    expect(ids.indexOf('soon')).toBeLessThan(ids.indexOf('late'));
  });

  it('leaves out cards already decided in this sitting', () => {
    expect(radarQueue(items, NOW, { skip: new Set(['soon']) }).map((o) => o.id)).not.toContain('soon');
  });
});
