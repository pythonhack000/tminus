import { kinOf } from './kin.js';

const DONE = ['запущено', 'на полке'], BUILT = 'строю';
const byTouch = (a, b) => (b.at ?? 0) - (a.at ?? 0);

/** Его собственные, с которыми ещё есть что делать: мысли впереди проектов. Та, что сплавилась с другой, живёт уже в новой. */
export function ownOf({ ideas, studies }) {
  const melted = new Set(studies.filter(s => s.made && s.ideas.length > 1).flatMap(s => s.ideas));
  const left = ideas.filter(i => !DONE.includes(i.st) && (i.project || !melted.has(i.id)));
  return [...left.filter(i => i.st !== BUILT), ...left.filter(i => i.st === BUILT).sort(byTouch)];
}

/** Первые две об одном и том же, которые ещё не ковали вместе. Два проекта не склеиваем: их он уже строит порознь. */
export function twinsOf(own, offers, studies) {
  const met = (a, b) => studies.some(s => s.ideas.includes(a.id) && s.ideas.includes(b.id));
  for (const a of own.filter(i => i.st !== BUILT)) {
    const b = kinOf(a, [...own, ...offers].filter(o => !met(a, o)));
    if (b) return [a, b];
  }
  return null;
}

/** Названия отданных идей: взятых, найденных и той, что с тех пор уже не видна. */
export const namesOf = (study, { ideas, finds }) => study.ideas.map(id => [...ideas, ...finds].find(i => i.id === id)?.t ?? 'убранная идея');

/** Что предлагают: сперва то, где есть план. Побывавшее в кузне лежит там, второй раз его не показывают. */
export function offersOf({ finds, studies }) {
  const forged = new Set(studies.flatMap(s => s.ideas)), left = finds.filter(f => !forged.has(f.id));
  return [...left.filter(f => f.plan.length), ...left.filter(f => !f.plan.length)];
}

/** Счёт кузни одной строкой: «за 2, против 1, умерло 6». Чего не было, про то молчит. */
export function tallyOf({ voices, dead }) {
  const yes = voices.filter(v => v.yes).length, no = voices.length - yes;
  return [yes && `за ${yes}`, no && `против ${no}`, dead.length && `умерло ${dead.length}`].filter(Boolean).join(', ');
}

/** Что куют из мыслей. Кованое для заявки или поста лежит при них. */
export const ideaStudies = studies => studies.filter(s => !s.about);
/** Последнее, что ковали для этой заявки или поста. */
export const studyAbout = (studies, about) => studies.find(s => s.about && (about.track ? s.about.track === about.track : s.about.post === about.post));
