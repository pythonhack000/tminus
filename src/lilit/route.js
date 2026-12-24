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
