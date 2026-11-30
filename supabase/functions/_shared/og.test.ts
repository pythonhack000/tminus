import { describe, expect, it } from 'vitest';
import { cardText } from './og';

const row = (outcome: 'won' | 'submitted', prize: number | null = null) => ({ outcome, prize_usd: prize });

describe('cardText', () => {
  it('states entries, wins and prize money', () => {
    expect(cardText([row('won', 1500), row('submitted'), row('won', 500)], 'Test Person')).toEqual({
      headline: 'Entered 3 hackathons.', detail: 'Won 2, $2,000 in prizes.', footer: 'Test Person, hackathon record',
    });
  });
  it('keeps quiet about wins before the first one and works without a name', () => {
    expect(cardText([row('submitted')], null)).toEqual({ headline: 'Entered 1 hackathon.', detail: null, footer: 'Hackathon record' });
  });
  it('has a line for an empty record', () => {
    expect(cardText([], null).headline).toBe('No hackathon entries yet.');
  });
});
