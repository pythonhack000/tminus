import { STAGES, num } from './data.js';
import { isSent } from './answers.js';

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const headline = t => t.trim().split(/[.!?\n]/)[0].trim();

// tab, seg и id говорят, где вещь лежит; open просит сразу её раскрыть.
const link = {
  track: t => ({
    icon: 'deck', t: t.t, sub: t.result ? `заявка, ${t.result.won ? t.result.award ?? 'взяли' : 'мимо'}` : `заявка, ${lower1(STAGES[t.stage])}`,
    to: { tab: 'opps', seg: isSent(t) ? 'stats' : 'pipe', id: t.id, open: true },
  }),
  idea: i => ({ icon: 'ideas', t: i.t, sub: `${i.project ? 'проект' : 'идея'}, ${i.st}`, to: { tab: 'ideas', seg: 'atlas', id: i.id, open: true } }),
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

// В папке может лежать несколько проектов («jam.kiosk» и «jam.quiz»): заявка у них общая.
const isOf = (idea, track) => idea.track === track.id || (!!track.folder && idea.project?.split('.')[0] === track.folder);

/** Заявки, в которые ушла идея или проект. */
export const tracksOf = (st, idea) => st.tracks.filter(t => isOf(idea, t));

/** Работы заявки, которых в атласе ещё нет: остальные и так видны среди связанного. */
export function looseWorks(st, trackId) {
  const works = st.tracks.find(t => t.id === trackId)?.works ?? [];
  const kept = new Set(st.ideas.map(i => i.t));
  return works.filter(w => !kept.has(w.name.split(':')[0]));
}

/** Всё, что выросло из одной вещи: идея, заявка, в которую она превратилась, деньги за неё и посты о ней. */
export function linksOf(st, kind, id) {
  const it = listOf(st, kind).find(x => x.id === id);
  if (!it) return [];
  const grown = kind === 'track' || kind === 'idea';
  const own = kind === 'track' ? [it] : (kind === 'idea' ? tracksOf(st, it) : st.tracks.filter(t => t.id === it.track));
  const tracks = kind === 'track' ? [] : own;
  const ideas = kind === 'idea' ? [] : st.ideas.filter(i => (it.idea ? i.id === it.idea : own.some(t => isOf(i, t))));
  const from = new Set(own.map(t => t.id));
  const money = grown ? [...st.play.filter(p => from.has(p.track)).map(link.owed), ...st.incomes.filter(i => from.has(i.track)).map(link.income)] : [];
  const drafts = grown ? st.drafts.filter(d => d[kind] === id).map(link.draft) : [];
  return [...tracks.map(link.track), ...ideas.map(link.idea), ...money, ...drafts];
}
