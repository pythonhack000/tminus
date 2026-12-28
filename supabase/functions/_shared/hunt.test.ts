import { huntPrompt, huntedOf, parseHunt } from './hunt';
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

  it('takes a free thing and a trip that is paid for, not one he would pay for himself', () => {
    const trip = (over = {}) => find({ kind: 'conference', title: 'Paid trip', funding: 'fully_funded', mode: 'onsite', location_country: 'DE', prize_usd: null, ...over });
    const free = find({ kind: 'credits', title: 'Free server', prize_usd: null, apply_deadline: null });
    const bad = [trip({ title: 'Half paid', funding: 'partial' }), trip({ title: 'Webinar', mode: 'online' }), trip({ title: 'Work', kind: 'internship' })];
    expect(parseHunt({ new: [free, ...bad, trip()] }, links, [], NOW)!.finds.map((f) => f.title)).toEqual(['Free server', 'Paid trip']);
  });

  it('takes a small hackathon only when it flies him in', () => {
    const small = find({ title: 'Campus hack', org: 'Some school', prize_usd: 500, mode: 'onsite', location_country: 'ES' });
    expect(parseHunt({ new: [small, { ...small, title: 'Campus hack, flights paid', funding: 'fully_funded' }] }, links, [], NOW)!.finds.map((f) => f.title)).toEqual(['Campus hack, flights paid']);
  });

  it('takes a hackathon in his own city whatever the prize', () => {
    const local = find({ title: 'Dushanbe hack', org: 'A ministry', prize_usd: null, mode: 'onsite', location_country: 'TJ' });
    expect(parseHunt({ new: [local, { ...local, title: 'Online one', mode: 'online' }] }, links, [], NOW)!.finds.map((f) => f.title)).toEqual(['Dushanbe hack']);
  });

  it('takes money and doors for his own project, but not a conference he would pay his way to', () => {
    const own = (over = {}) => find({ kind: 'other', title: 'Accelerator', org: 'Some fund', funding: 'free', mode: 'onsite', location_country: 'KZ', prize_usd: null, ...over });
    const bad = [own({ title: 'Conference', kind: 'conference' }), own({ title: 'Course', kind: 'course' }), own({ title: 'With a fee', funding: 'paid' })];
    expect(parseHunt({ new: [...bad, own(), own({ title: 'Dushanbe contest', location_country: 'TJ' })] }, links, [], NOW)!.finds.map((f) => f.title)).toEqual(['Accelerator', 'Dushanbe contest']);
  });

  it('takes a brief only for a card it was asked about', () => {
    const other = '22222222-2222-4222-8222-222222222222';
    expect(parseHunt({ new: [], briefs: [{ id: ID, brief }, { id: other, brief }] }, [], [{ id: ID }], NOW)!.briefs).toEqual([{ id: ID, brief }]);
  });

  it('says so when the answer is not what was asked for', () => {
    expect(parseHunt(null, links, [], NOW)).toBeNull();
    expect(parseHunt('no idea', links, [], NOW)).toBeNull();
  });

  it('tells it what is known already, free things and trips before the crowd of hackathons', () => {
    const row = (title: string, over = {}) => ({ id: ID, title, url: 'https://x.dev', summary: null, prize_usd: null, org: null, participants: null, brief: null, kind: 'hackathon', funding: null, mode: null, location_country: null, ...over });
    const rows = [row('Hack'), row('Server', { kind: 'credits' }), row('Trip', { kind: 'conference', funding: 'fully_funded', mode: 'onsite', location_country: 'DE' }), row('Webinar', { kind: 'conference' })];
    expect(huntedOf(rows).map((o) => o.title)).toEqual(['Server', 'Trip', 'Hack']);
  });

  it('goes round the whole world in four hunts, two parts of it at a time', () => {
    const hunts = ['2026-12-28', '2026-12-31', '2027-01-03', '2027-01-06'].map(huntPrompt);
    for (const place of ['Германия', 'Япония', 'Сингапур', 'ОАЭ', 'Канада', 'Бразилия', 'Казахстан']) {
      const asked = hunts.filter((h) => h.includes(place)).length;
      expect(asked, place).toBeGreaterThan(0);
      expect(asked, place).toBeLessThan(4);
    }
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
