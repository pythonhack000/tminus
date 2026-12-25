import { huntPrompt, parseHunt } from './hunt';
import { ingestBody } from './opportunity';

const NOW = Date.parse('2026-12-25T12:00:00+05:00');
const ID = '11111111-1111-4111-8111-111111111111';
const brief = { about: 'Собрать агента за месяц', prizes: ['1 место: $12 000'], aim: 'Второе место', win_usd: 8000 };
const find = (over = {}) => ({ kind: 'hackathon', title: 'Agents Cup', org: 'OpenAI', url: 'https://openai.com/cup', summary: 'Build an agent.', apply_deadline: '2027-02-01T00:00:00Z', prize_usd: 50000, themes: ['ai'], verdict: 'yes', reason: 'Можно из любой страны.', brief, ...over });
const links = ['https://www.openai.com/news', 'https://github.com/x'];

describe('parseHunt', () => {
  it('keeps what was found on a site the search showed', () => {
    const read = parseHunt({ new: [find()], briefs: [] }, links, [], NOW)!;
    expect(read.finds).toHaveLength(1);
    expect(read.finds[0]).toMatchObject({ title: 'Agents Cup', source: 'hunt', brief });
  });

  it('drops made up pages, closed doors, other kinds and broken items, each on its own', () => {
    const bad = [find({ url: 'https://openai-prizes.com/cup' }), find({ apply_deadline: '2026-12-01T00:00:00Z' }), find({ kind: 'job' }), find({ verdict: 'no' }), find({ org: 'Some school', prize_usd: 500 }), find({ url: 'ftp://openai.com' }), { title: 'only a title' }, 7];
    expect(parseHunt({ new: [...bad, find()] }, links, [], NOW)!.finds.map((f) => f.title)).toEqual(['Agents Cup']);
  });

  it('takes a brief only for a card it was asked about', () => {
    const other = '22222222-2222-4222-8222-222222222222';
    expect(parseHunt({ new: [], briefs: [{ id: ID, brief }, { id: other, brief }] }, [], [{ id: ID }], NOW)!.briefs).toEqual([{ id: ID, brief }]);
  });

  it('says so when the answer is not what was asked for', () => {
    expect(parseHunt(null, links, [], NOW)).toBeNull();
    expect(parseHunt('no idea', links, [], NOW)).toBeNull();
  });

  it('asks with the date in it', () => expect(huntPrompt('2026-12-25')).toContain('Сегодня 2026-12-25'));
});

describe('a brief on the way in', () => {
  const body = (b: unknown) => ingestBody.safeParse({ items: [find({ brief: b })] });
  it('goes through whole and may lack the money', () => {
    expect(body({ about: 'Кредиты', aim: 'Кредиты на два проекта' }).data?.items[0].brief).toEqual({ about: 'Кредиты', prizes: [], aim: 'Кредиты на два проекта', win_usd: null });
  });
  it('is refused without what it is about', () => expect(body({ prizes: ['$5'] }).success).toBe(false));
});
