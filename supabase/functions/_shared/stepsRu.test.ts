import { describe, expect, it } from 'vitest';
import { parseReword, rewordRequest, type AwardEn, type StepEn } from './stepsRu';

const steps: StepEn[] = [
  { id: 'm1', of: 'Kaggle', title: 'Rules accepted', evidence: 'Accept on the Rules tab before 6 Jan', done: false },
  { id: 'm2', of: 'Kaggle', title: 'Working MVP', evidence: null, done: true },
];
const awards: AwardEn[] = [{ id: 't1', award: '2nd place, headphones' }];
const reply = (body: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] });

describe('rewordRequest', () => {
  it('sends the detail of a step along with its title', () => {
    expect(JSON.stringify(rewordRequest(steps, awards))).toContain('Accept on the Rules tab');
  });
});

describe('parseReword', () => {
  it('puts the words back on the rows they were asked for', () => {
    const raw = reply({ steps: [{ i: 1, t: 'Прототип работает.', n: '' }, { i: 0, t: 'Прими правила', n: 'На вкладке Rules, до 6 января.' }], awards: [{ i: 0, t: '2 место, наушники' }] });
    expect(parseReword(raw, steps, awards)).toEqual({
      steps: [{ id: 'm2', ru: { t: 'Прототип работает' } }, { id: 'm1', ru: { t: 'Прими правила', n: 'На вкладке Rules, до 6 января' } }],
      awards: [{ id: 't1', award_ru: '2 место, наушники' }],
    });
  });

  it('drops rows nobody asked about and lines left in English', () => {
    const raw = reply({ steps: [{ i: 7, t: 'Лишний' }, { i: 0, t: 'Accept the rules' }], awards: [{ i: 0, t: '2nd place' }] });
    expect(parseReword(raw, steps, awards)).toEqual({ steps: [], awards: [] });
  });

  it('gives nothing for an answer that is not JSON', () => {
    expect(parseReword({ candidates: [] }, steps, awards)).toEqual({ steps: [], awards: [] });
  });
});
