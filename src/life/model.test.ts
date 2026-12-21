import { countdown, formatDay, formatMoney, todayInDushanbe, totalsByCurrency, weekPost, type LifeEvent } from './model';

const NOW = new Date('2026-12-21T12:00:00Z');

describe('totalsByCurrency', () => {
  it('sums each currency on its own and skips the empty ones', () => {
    expect(totalsByCurrency([
      { amount: 500, currency: 'USD' },
      { amount: 0.1, currency: 'TJS' },
      { amount: 0.2, currency: 'TJS' },
      { amount: 250, currency: 'USD' },
    ])).toEqual([{ currency: 'TJS', total: 0.3 }, { currency: 'USD', total: 750 }]);
  });
});

describe('formatMoney', () => {
  it('groups thousands the Russian way and names the currency', () => {
    expect(formatMoney(4500, 'TJS').replace(/\s/g, ' ')).toBe('4 500 смн');
    expect(formatMoney(400000, 'USD').replace(/\s/g, ' ')).toBe('400 000 $');
    expect(formatMoney(2000.5, 'TJS').replace(/\s/g, ' ')).toBe('2 000,50 смн');
  });
});

describe('dates in Dushanbe', () => {
  it('reads a UTC evening as the next day in Dushanbe', () => {
    expect(formatDay('2026-12-20T20:30:00Z')).toBe('21.12');
    expect(todayInDushanbe(new Date('2026-12-20T20:30:00Z'))).toBe('2026-12-21');
  });
});

describe('countdown', () => {
  it('shows days and hours, and flags the last three days', () => {
    expect(countdown('2026-12-31T00:00:00Z', NOW)).toEqual({ text: '9 д 12 ч', urgent: false });
    expect(countdown('2026-12-22T00:00:00Z', NOW)).toEqual({ text: '12 ч 00 м', urgent: true });
  });

  it('says so when there is no date or it has passed', () => {
    expect(countdown(null, NOW).text).toBe('без даты');
    expect(countdown('2026-12-01T00:00:00Z', NOW).text).toBe('закрыто');
  });
});

describe('weekPost', () => {
  it('tells the week oldest first with the money and the voice notes', () => {
    const events: LifeEvent[] = [
      { id: 2, kind: 'won', at: '2026-12-20T10:00:00Z', title: 'Agent Harness', amount: 500, currency: 'USD' },
      { id: 1, kind: 'submitted', at: '2026-12-16T10:00:00Z', title: 'Agent Harness', amount: null, currency: null },
    ];
    expect(weekPost(events, 3).replace(/\s/g, ' ')).toBe(
      ['16.12 Подал: Agent Harness', '20.12 Победа: Agent Harness, 500 $', 'Голосовых заметок за неделю: 3'].join(' '),
    );
  });
});
