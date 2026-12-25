// Смена вкладки. От пальца по экрану идёт волна: старые строки утягивает вбок, новые едут следом за ними.
const WIPE_MS = 620, WAVE_MS = 640, LAG_MS = 200, PHONE = 480, GAP = 24, ROWS = 26, BLEEDS = 40;
const EASE = 'cubic-bezier(.35,.02,.12,1)';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let finger = Infinity;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { finger = e.clientY; }, true);

/** Насколько позже касания волна дойдёт до строки: чем дальше от пальца, тем позже. */
export const lagOf = (y, from, height) => Math.round(LAG_MS * Math.min(Math.abs(y - Math.min(Math.max(from, 0), height)) / height, 1));

/** Что на экране едет само по себе: дети прокрутки, а колонки разобраны на своих. */
function rowsOf(view, below) {
  const parts = [...view.querySelectorAll('.scroll')].flatMap(s => [...s.children]).flatMap(el => (el.classList.contains('col') ? [...el.children] : [el]));
  return parts.map(el => [el, el.getBoundingClientRect()]).filter(([, r]) => r.height && r.bottom > 0 && r.top < innerHeight && r.top >= below).slice(0, ROWS);
}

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
  const ghost = el.cloneNode(true), inks = el.querySelectorAll('canvas');
  ghost.classList.add('leaving');
  ghost.inert = true;
  ghost.querySelectorAll('[data-hold],[data-task],[id]').forEach(x => ['data-hold', 'data-task', 'id'].forEach(name => x.removeAttribute(name)));
  ghost.querySelectorAll('canvas').forEach((c, i) => { if (inks[i].width && inks[i].height) c.getContext('2d')?.drawImage(inks[i], 0, 0); });
  return ghost;
}

/** below: выше этой черты всё стоит на месте. */
export function leave(view, dir, below = -Infinity) {
  if (still() || !view) return;
  const ghost = ghostOf(view), scrolls = view.querySelectorAll('.scroll');
  view.closest('.app').append(ghost);
  ghost.querySelectorAll('.scroll').forEach((s, i) => { s.scrollTop = scrolls[i].scrollTop; });
  for (const el of ghost.querySelectorAll('.scroll>*')) if (el.getBoundingClientRect().top < below) el.style.visibility = 'hidden';
  Promise.allSettled(wave(ghost, dir, below, true).map(a => a.finished)).then(() => ghost.remove());
}

export function enter(view, dir, below = -Infinity) {
  if (!still() && view) wave(view, dir, below, false);
}

/** Один край идёт сверху вниз: над ним уже новый список, под ним ещё старый. Зови до перемены, а то, что вернёт, сразу после. */
export function wipe(box) {
  if (still()) return () => {};
  const from = box.offsetHeight, ghost = ghostOf(box.firstElementChild), run = { duration: WIPE_MS, easing: EASE };
  Object.assign(ghost.style, { position: 'absolute', inset: '0 0 auto' });
  return () => {
    const now = box.firstElementChild, to = now.offsetHeight, tall = Math.max(from, to);
    box.append(ghost);
    ghost.animate([{ clipPath: 'inset(0 -20px)' }, { clipPath: `inset(${tall}px -20px ${Math.max(from - to, 0)}px)` }], { ...run, fill: 'forwards' }).finished.finally(() => ghost.remove());
    now.animate([{ clipPath: `inset(0 -20px ${to}px)` }, { clipPath: `inset(0 -20px ${to - tall}px)` }], run);
    box.animate([{ height: `${from}px` }, { height: `${to}px` }], run);
  };
}
