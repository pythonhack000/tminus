import { STAGES, num } from './data.js';

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const headline = t => t.trim().split(/[.!?\n]/)[0].trim();

// tab, seg и id говорят, где вещь лежит; open просит сразу её раскрыть.
const link = {
  track: t => ({
    icon: 'deck', t: t.t, sub: t.result ? `заявка, ${t.result.won ? 'взяли' : 'мимо'}` : `заявка, ${lower1(STAGES[t.stage])}`,
    to: { tab: 'opps', seg: 'pipe', id: t.id, open: true },
  }),
  idea: i => ({ icon: 'ideas', t: i.t, sub: `идея, ${i.st}`, to: { tab: 'ideas', seg: 'atlas', id: i.id, open: true } }),
  owed: p => ({ icon: 'cup', t: `$${num(p.usd)}`, sub: 'должны', to: { tab: 'money', seg: 'income', id: p.id } }),
  income: i => ({ icon: 'money', t: i.raw ?? `${num(i.tjs)} сомони`, sub: 'пришло', to: { tab: 'money', seg: 'income', id: i.id } }),
  draft: d => ({
    icon: 'content', t: headline(d.t) || 'Пустой черновик', sub: `${lower1(d.kind)}, ${lower1(d.st)}`,
    to: { tab: 'content', id: d.id, open: true },
  }),
};

const listOf = (st, kind) => ({ track: st.tracks, idea: st.ideas, owed: st.play, income: st.incomes, draft: st.drafts })[kind];

/** Где лежит сама вещь: туда вернёт «Назад», если от неё ушли по связи. */
export const placeOf = (st, kind, id) => link[kind](listOf(st, kind).find(x => x.id === id)).to;

/** Всё, что выросло из одной вещи: идея, заявка, в которую она превратилась, деньги за неё и посты о ней. */
export function linksOf(st, kind, id) {
  const it = listOf(st, kind).find(x => x.id === id);
  if (!it) return [];
  const grown = kind === 'track' || kind === 'idea';
  const trackId = kind === 'track' ? id : it.track;
  const idea = kind === 'idea' ? null : st.ideas.find(i => (it.idea ? i.id === it.idea : trackId && i.track === trackId));
  const track = kind === 'track' ? null : st.tracks.find(t => t.id === trackId);
  const money = grown && trackId
    ? [...st.play.filter(p => p.track === trackId).map(link.owed), ...st.incomes.filter(i => i.track === trackId).map(link.income)] : [];
  const drafts = grown ? st.drafts.filter(d => d[kind] === id).map(link.draft) : [];
  return [track && link.track(track), idea && link.idea(idea), ...money, ...drafts].filter(Boolean);
}
