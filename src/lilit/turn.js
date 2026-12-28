// Смена вкладки. От пальца по экрану идёт волна: старые строки утягивает вбок, новые едут следом за ними.
const WAVE_MS = 640, LAG_MS = 200, PHONE = 480, GAP = 24, ROWS = 26, BLEEDS = 40;
const EASE = 'cubic-bezier(.35,.02,.12,1)';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let finger = Infinity;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { finger = e.clientY; }, true);

/** Насколько позже касания волна дойдёт до строки: чем дальше от пальца, тем позже. */
export const lagOf = (y, from, height) => Math.round(LAG_MS * Math.min(Math.abs(y - Math.min(Math.max(from, 0), height)) / height, 1));

/** Что на экране едет само по себе: дети прокрутки. Колонки и то, через что прошла черта below, разобраны на своих. */
function partsOf(view, below) {
  const split = el => {
    const r = el.getBoundingClientRect();
    return el.children.length && (el.classList.contains('col') || (r.top < below && r.bottom > below)) ? [...el.children].flatMap(split) : [[el, r]];
  };
  return [...view.querySelectorAll('.scroll')].flatMap(s => [...s.children]).flatMap(split);
}

const rowsOf = (view, below) => partsOf(view, below).filter(([, r]) => r.height && r.bottom > 0 && r.top < innerHeight && r.top >= below).slice(0, ROWS);

/** Обрез строки r, пока край идёт через экран frame: за ним уже новое, перед ним ещё старое. */
export function cutsOf(r, frame, rightward, out) {
  const at = edge => {
    const [left, right] = out === rightward ? [edge - r.left, -BLEEDS] : [-BLEEDS, r.right - edge];
    return { clipPath: `inset(-${BLEEDS}px ${right}px -${BLEEDS}px ${left}px)` };
  };
  const way = [at(frame.left), at(frame.right)];
  return rightward ? way : way.reverse();
}

function wave(view, dir, below, out) {
  const frame = view.getBoundingClientRect(), here = { translate: '0 0' }, away = { translate: `${(out ? -dir : dir) * (frame.width + GAP)}px 0` };
  const slide = out ? [here, away] : [away, here];
  // На широком экране ехать далеко, поэтому там по строкам идёт край. Вкладки слева, от них он и начинает.
  const rightward = below === -Infinity || dir < 0;
  return rowsOf(view, below).map(([el, r]) => el.animate(frame.width <= PHONE ? slide : cutsOf(r, frame, rightward, out), {
    duration: WAVE_MS, delay: lagOf(Math.max(r.top, 0), finger, innerHeight), easing: EASE, fill: out ? 'both' : 'backwards',
  }));
}

/** Копия того, что уходит: настоящее React сейчас уберёт. Ни нажать, ни найти её нельзя, холсты перерисованы. */
function ghostOf(el) {
  const ghost = el.cloneNode(true), inks = el.querySelectorAll('canvas'), fields = el.querySelectorAll('input,textarea');
  ghost.classList.add('leaving');
  ghost.inert = true;
  ghost.querySelectorAll('[data-hold],[data-task],[id]').forEach(x => ['data-hold', 'data-task', 'id'].forEach(name => x.removeAttribute(name)));
  ghost.querySelectorAll('input,textarea').forEach((f, i) => { f.value = fields[i].value; });
  ghost.querySelectorAll('canvas').forEach((c, i) => { if (inks[i].width && inks[i].height) c.getContext('2d')?.drawImage(inks[i], 0, 0); });
  return ghost;
}

/** below: выше этой черты всё стоит на месте. */
export function leave(view, dir, below = -Infinity) {
  if (still() || !view) return;
  const ghost = ghostOf(view), scrolls = view.querySelectorAll('.scroll');
  view.closest('.app').append(ghost);
  ghost.querySelectorAll('.scroll').forEach((s, i) => { s.scrollTop = scrolls[i].scrollTop; });
  for (const [el, r] of partsOf(ghost, below)) if (r.top < below) el.style.visibility = 'hidden';
  Promise.allSettled(wave(ghost, dir, below, true).map(a => a.finished)).then(() => ghost.remove());
}

export function enter(view, dir, below = -Infinity) {
  if (!still() && view) wave(view, dir, below, false);
}

const rolls = new WeakMap();
const ROLLING = { overflow: 'clip', maskImage: 'linear-gradient(transparent,#000 var(--edge,14px),#000 calc(100% - var(--edge,14px)),transparent)' };
const liftOf = el => new DOMMatrix(getComputedStyle(el).transform).f;

/** Слова в рамке сменились: старые уходят вверх, новые едут за ними вплотную, рамка сама берёт новый рост. Зови до перемены, а то, что вернёт, сразу после. */
export function roll(box) {
  const old = box.firstElementChild, from = box.offsetHeight;
  if (still() || !from) return () => {};
  const ghost = ghostOf(old), tall = old.offsetHeight, lift = liftOf(old);
  Object.assign(ghost.style, { position: 'absolute', inset: '0 0 auto' });
  ghost.setAttribute('aria-hidden', 'true');
  return () => {
    rolls.get(box)?.();
    const now = box.firstElementChild, run = { duration: WAVE_MS, easing: EASE };
    const y = v => ({ transform: `translateY(${v}px)` });
    const runs = [box.animate([{ ...ROLLING, height: `${from}px` }, { ...ROLLING, height: `${box.offsetHeight}px` }], run), now.animate([y(tall + lift), y(0)], run)];
    box.append(ghost);
    runs.push(ghost.animate([y(lift), y(-tall)], { ...run, fill: 'forwards' }));
    const stop = () => { for (const a of runs) a.cancel(); ghost.remove(); rolls.delete(box); };
    rolls.set(box, stop);
    runs[0].finished.then(stop, () => {});
  };
}

/** Пока вокруг всё складывается, el стоит на экране там же, где его нажали: под пальцем ничего не уезжает. */
export function keep(el, ms) {
  const view = el.closest('.scroll'), top = el.getBoundingClientRect().top, until = performance.now() + ms;
  const hold = now => {
    view.scrollTop += el.getBoundingClientRect().top - top;
    if (now < until) requestAnimationFrame(hold);
  };
  requestAnimationFrame(hold);
}
