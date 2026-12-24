import { carry, swallow, where } from './creature.js';

const RISE = 90, ALONE_MS = 460, LOST_MS = 1300; // без сгустка кадр летит сам; если его бросили по дороге, он всё равно считается
const EATEN_MS = 270, SQUEEZED_MS = 200, SPAT_MS = 420, SPAT_AFTER_MS = 330, NEXT_AFTER_MS = 520;
const TABS_H = 104;
const WIDE = 58, NARROW = 25;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const width = w => ({ fontVariationSettings: `'wght' 900,'wdth' ${w}` });
const toward = (el, [x, y]) => { const [cx, cy] = middle(el); return `translate(${x - cx}px,${y - cy}px) scale(.1)`; };

/** Заголовок сжимается в точку. Летит копия: настоящий в этот миг уже меняется на следующий. */
function shrink(title, to, ms) {
  const root = title.closest('.app'), frame = root.getBoundingClientRect(), r = title.getBoundingClientRect();
  const copy = title.cloneNode(true);
  copy.removeAttribute('id');
  Object.assign(copy.style, { position: 'absolute', zIndex: 54, margin: 0, pointerEvents: 'none', left: `${r.left - frame.left}px`, top: `${r.top - frame.top}px`, width: `${r.width}px`, fontSize: getComputedStyle(title).fontSize });
  copy.setAttribute('aria-hidden', 'true');
  root.append(copy);
  copy.animate([{ transform: 'none', ...width(WIDE) }, { transform: toward(copy, to), ...width(NARROW) }], { duration: ms, easing: 'cubic-bezier(.55,0,.85,.35)', fill: 'forwards' })
    .finished.finally(() => copy.remove());
}

/** «Не сейчас»: она сжирает ход. Вернёт, откуда потом выплюнуть следующий, или null, когда её нет. */
export function eat(title) {
  const mouth = where();
  if (!mouth || still()) return null;
  swallow();
  shrink(title, mouth, EATEN_MS);
  return mouth;
}

/** Следующий ход: вылетает из неё, а после сделанного просто раздвигается на своём месте. */
export function arrive(title, mouth) {
  if (still()) return;
  for (const a of title.getAnimations()) a.cancel(); // иначе меряем заголовок посреди его же полёта
  const from = { ...(mouth && { transform: toward(title, mouth) }), ...width(NARROW), opacity: 0 };
  title.animate([from, { transform: 'none', ...width(WIDE + 9), opacity: 1, offset: 0.7 }, { transform: 'none', ...width(WIDE), opacity: 1 }],
    { duration: SPAT_MS, delay: mouth ? SPAT_AFTER_MS : NEXT_AFTER_MS, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
}

/** «Сделал»: ход сжимается в кнопку. Вернёт, откуда полетит его кадр. */
export function squeeze(title, button) {
  const at = middle(button);
  if (!still()) shrink(title, at, SQUEEZED_MS);
  return at;
}

/** Она хватает кадр и швыряет его в сегодняшний день. Сбудется, когда кадр лёг. */
export function toss(from, slot) {
  if (still() || !slot) return Promise.resolve();
  const [x, y] = middle(slot), to = [x, Math.min(y, innerHeight - TABS_H)];
  const frame = slot.cloneNode(true);
  const { width: w, height: h } = slot.getBoundingClientRect();
  frame.className = 'tossed';
  frame.removeAttribute('style');
  Object.assign(frame.style, { width: `${w}px`, height: `${h}px` });
  slot.closest('.app').append(frame);
  const put = ([px, py]) => { frame.style.transform = `translate(${px - w / 2}px,${py - h / 2}px)`; };
  put(from);
  return new Promise(landed => {
    const lost = setTimeout(landed, LOST_MS);
    const done = () => { clearTimeout(lost); landed(); };
    if (carry({ from, to, put, landed: done })) return;
    const up = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - RISE];
    frame.animate([from, up, to].map(([px, py]) => ({ transform: `translate(${px - w / 2}px,${py - h / 2}px)` })), { duration: ALONE_MS, easing: 'cubic-bezier(.3,0,.4,1)', fill: 'forwards' }).finished.then(done, done);
  }).finally(() => frame.remove());
}
