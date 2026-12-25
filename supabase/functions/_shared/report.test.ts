import { describe, expect, it } from 'vitest';
import { reportText, type DayFacts } from './report.ts';

const EMPTY: DayFacts = { sent: [], won: [], cash: [], steps: [], projects: [], own: [], prayed: 0, next: null };

describe('the evening report', () => {
  it('says what went out and where to, what got done and what is next', () => {
    const text = reportText({
      ...EMPTY, sent: [{ title: 'Swift Student Challenge', org: 'Apple' }], steps: [{ what: 'CV готово', of: 'ETH' }],
      projects: [{ title: 'Об ҳаст?', state: 'роль обходчика работает' }], own: [{ name: 'тренировка', n: 1 }, { name: 'клиенты', n: 2 }],
      cash: [{ sum: 236, currency: 'TJS' }], prayed: 3, next: { title: 'One of Me', day: '2027-01-11', left: 17 },
    }, '2026-12-25');
    for (const part of ['Swift Student Challenge → Apple', 'ETH: CV готово', 'Об ҳаст?: роль обходчика работает', 'тренировка, клиенты ×2', '236 TJS', '3 из 5', 'One of Me', '17 дней']) expect(text).toContain(part);
  });
  it('is short about an empty day and folds a long list', () => {
    expect(reportText(EMPTY, '2026-12-25').split('\n\n')).toHaveLength(3);
    const sent = Array.from({ length: 9 }, (_, i) => ({ title: `Заявка ${i + 1}`, org: null }));
    const text = reportText({ ...EMPTY, sent }, '2026-12-25');
    expect(text).toContain('Заявка 6');
    expect(text).not.toContain('Заявка 7');
    expect(text).toContain('ещё 3');
  });
});
