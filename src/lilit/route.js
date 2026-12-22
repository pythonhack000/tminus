export const THREAD_MS = 15 * 60e3;
const STEM = 5;
const MIN_LEN = 3;
const STOP = new Set(['это', 'как', 'что', 'про', 'для', 'или', 'так', 'там', 'тут', 'ещё', 'еще', 'надо', 'чтоб', 'чтобы', 'когда',
  'если', 'потом', 'очень', 'короче', 'кароче', 'типа', 'вот', 'его', 'она', 'они', 'мне', 'меня', 'был', 'была', 'будет', 'сам',
  'сама', 'всё', 'все', 'весь', 'одну', 'одно', 'один', 'идея', 'идею', 'идеи', 'блядь', 'сука', 'нахуй', 'пиздец', 'хуйня', 'даже']);

const words = text => (text.toLowerCase().match(/[a-zа-яё0-9]+/g) ?? []).filter(w => w.length >= MIN_LEN && !STOP.has(w));
const stem = w => w.slice(0, Math.max(3, Math.min(STEM, w.length - 1)));
const same = (a, b) => a === b || a.startsWith(b) || b.startsWith(a);

export const ideaStems = (idea, notes = []) => new Set([
  ...(idea.words ?? []).map(stem),
  ...words(idea.t).map(stem),
  ...notes.filter(n => n.idea === idea.id && !n.pending).flatMap(n => words(n.t).map(stem)),
]);

// Куда положить запись: в идею, с которой больше всего общих слов. Если слов не хватило,
// туда же, куда легла прошлая запись, пока он не замолчал на 15 минут.
export function route(text, ideas, notes, now = Date.now()) {
  const mine = words(text);
  const scored = ideas.map(idea => {
    const known = [...ideaStems(idea, notes)];
    const hits = mine.filter(w => known.some(k => same(k, stem(w))));
    return { idea: idea.id, score: new Set(hits.map(stem)).size, word: hits[0] };
  }).sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (best?.score && best.score > (second?.score ?? 0)) return { idea: best.idea, by: 'word', word: best.word };
  const prev = notes.find(n => n.idea && n.at);
  if (prev && now - prev.at < THREAD_MS) return { idea: prev.idea, by: 'thread' };
  return null;
}

// Скакал A, B и обратно в A: Лилит это замечает.
export const bounced = (notes, ideaId) => {
  const routed = notes.filter(n => n.idea).slice(0, 2);
  return routed.length === 2 && routed[0].idea !== ideaId && routed[1].idea === ideaId;
};

const PHRASE_MAX = 48;
const FILLER = /^(и|а|ещё|еще|кстати|короче|кароче|типа|вот|так|ну)[\s,]+/i;
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const unfill = s => (FILLER.test(s) ? unfill(s.replace(FILLER, '')) : s);

// Первая мысль записи: без «и ещё», «короче» в начале и не длиннее одной строки.
export const phrase = t => {
  const first = unfill(t.split(/[.!?:;]/)[0].trim().replace(/\s+/g, ' '));
  return first.length > PHRASE_MAX && first.includes(',') ? first.split(',')[0].trim() : first;
};

// Суть папки из первых фраз записей, без выдумок: только то, что он сам наговорил.
export const digest = (notes, max = 3) => [...new Set(notes.filter(n => !n.pending).map(n => lower1(phrase(n.t))).filter(Boolean))]
  .slice(0, max).join('; ');

export const postFrom = (idea, notes) => [
  `${idea.t}.`,
  ...[...notes].reverse().slice(0, 4).map(n => (/[.!?…]$/.test(n.t.trim()) ? n.t.trim() : `${n.t.trim()}.`)),
  idea.next && `Дальше: ${lower1(idea.next)}.`,
].filter(Boolean).join(' ');
