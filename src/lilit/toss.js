import { carry, cross, swallow, tug, where } from './creature.js';

const RISE = 90, ALONE_MS = 760, LOST_MS = 2400; // без сгустка кадр летит сам; если его бросили по дороге, он всё равно считается
const EATEN_MS = 460, SQUEEZED_MS = 360, SPAT_MS = 680, SPAT_AFTER_MS = 520, NEXT_AFTER_MS = 700;
const TABS_H = 104;
const BUMP_MS = 520; // вкладка вздрагивает, когда в неё прилетело
const PULL = 22, LEAN = 3.5, GRIP = 10, SLIPS_MS = 760;
const STROKE_AT = 0.56, ALONE_STROKE_MS = 760, CATCH_UP_MS = 360, UNDONE_MS = 520; // черта идёт чуть ниже середины строки, как по строчным буквам
const JOLT = [{ transform: 'none' }, { transform: 'translate(4px,1px) rotate(-.5deg)', offset: 0.28 }, { transform: 'translate(-1.5px,0)', offset: 0.62 }, { transform: 'none' }], JOLT_MS = 460;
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
  copy.animate([{ transform: 'none', ...width(WIDE) }, { transform: toward(copy, to), ...width(NARROW) }], { duration: ms, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' })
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
  // Раздвигается масштабом, а не осью ширины: от оси строки ломаются заново и экран под ними скачет.
  if (!mouth) title.style.transformOrigin = '0 50%';
  title.animate([{ transform: mouth ? toward(title, mouth) : 'scaleX(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: SPAT_MS, delay: mouth ? SPAT_AFTER_MS : NEXT_AFTER_MS, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
}

/** Он залип: она хватает заголовок и дёргает на себя, пока не соскользнёт. false: ей не до того. */
export function yank(title, slipped) {
  const mouth = where();
  if (!mouth || still()) return false;
  const text = document.createRange();
  text.selectNodeContents(title);
  const r = text.getBoundingClientRect(), hold = mouth.map((v, i) => [Math.min(Math.max(v, r.left + GRIP), r.right - GRIP), Math.min(Math.max(v, r.top + GRIP), r.bottom - GRIP)][i]);
  const far = Math.hypot(mouth[0] - hold[0], mouth[1] - hold[1]), way = far > GRIP ? [(mouth[0] - hold[0]) / far, (mouth[1] - hold[1]) / far] : [0, -1];
  const own = title.getBoundingClientRect(), lean = (hold[0] < r.left + r.width / 2 ? -1 : 1) * way[1] * LEAN;
  title.style.transformOrigin = `${r.right - (hold[0] - r.left) - own.left}px ${r.bottom - own.top}px`; // держится за дальний угол
  const pose = pull => `translate(${way[0] * PULL * pull}px,${way[1] * PULL * pull}px) rotate(${lean * pull}deg) scale(${1 + 0.05 * pull})`;
  return tug({
    at: pull => hold.map((v, i) => v + way[i] * PULL * 1.3 * pull),
    put: pull => { title.style.transform = pull ? pose(pull) : ''; },
    landed: () => {
      title.style.transform = '';
      title.animate([{ transform: pose(1) }, { transform: pose(-0.35), offset: 0.3 }, { transform: pose(0.16), offset: 0.58 }, { transform: 'none' }], { duration: SLIPS_MS, easing: 'ease-out' });
      slipped();
    },
  });
}

/** «Сделал»: ход сжимается в кнопку. Вернёт, откуда полетит его кадр. */
export function squeeze(title, button) {
  const at = middle(button);
  if (!still()) shrink(title, at, SQUEEZED_MS);
  return at;
}

/** Точка на тексте: доля 0 у первой буквы, 1 за последней, через все его строки. */
function along(text) {
  const rows = [...text.getClientRects()], whole = rows.reduce((a, r) => a + r.width, 0);
  return part => {
    let rest = part * whole;
    const row = rows.find(r => { if (rest <= r.width) return true; rest -= r.width; return false; }) ?? rows.at(-1);
    return [row.left + Math.min(rest, row.width), row.top + row.height * STROKE_AT];
  };
}

/** Она вычёркивает дело: рука ложится на первую букву и тащит черту до последней. Сбудется, когда дотащила. */
export function strike(text) {
  if (still() || !text) return Promise.resolve();
  const put = part => text.style.setProperty('--cut', part);
  put(0);
  return new Promise(landed => {
    // Бросила на полпути, чтоб взяться за следующую: черта доезжает сама, а не прыгает в конец.
    const lost = setTimeout(() => text.animate([{ '--cut': getComputedStyle(text).getPropertyValue('--cut') }, { '--cut': 1 }], { duration: CATCH_UP_MS, easing: 'ease-in-out' }).finished.then(landed, landed), LOST_MS);
    const done = () => { clearTimeout(lost); landed(); };
    if (cross({ at: along(text.firstChild), put, landed: done })) return;
    text.animate([{ '--cut': 0 }, { '--cut': 1 }], { duration: ALONE_STROKE_MS, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.then(done, done);
  }).finally(() => {
    text.style.removeProperty('--cut');
    text.animate(JOLT, { duration: JOLT_MS, easing: 'ease-out' });
  });
}

/** Передумал: черта сматывается туда, откуда пришла. Сбудется, когда слова снова чистые. */
export function unstrike(text) {
  if (still() || !text) return Promise.resolve();
  const back = text.animate([{ '--cut': 1 }, { '--cut': 0 }], { duration: UNDONE_MS, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  // Держит слова чистыми, пока экран не перерисуется. Вернётся дело вычеркнутым, и черта будет на месте.
  return back.finished.then(() => { requestAnimationFrame(() => requestAnimationFrame(() => back.cancel())); }, () => {});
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

/** Она швыряет дело в его вкладку, и вкладка от этого вздрагивает. */
export function hurl(row, tab, label) {
  if (still() || !row || !tab) return Promise.resolve();
  const from = middle(row), to = middle(tab), chip = document.createElement('div');
  chip.className = 'fly hurled';
  chip.textContent = label;
  tab.closest('.app').append(chip);
  const put = ([x, y]) => { chip.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; };
  put(from);
  return new Promise(landed => {
    const lost = setTimeout(landed, LOST_MS);
    const done = () => { clearTimeout(lost); landed(); };
    if (carry({ from, to, put, landed: done })) return;
    const up = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - RISE];
    chip.animate([from, up, to].map(([x, y]) => ({ transform: `translate(${x}px,${y}px) translate(-50%,-50%)` })), { duration: ALONE_MS, easing: 'cubic-bezier(.3,0,.4,1)', fill: 'forwards' }).finished.then(done, done);
  }).finally(() => {
    chip.remove();
    tab.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 0.97 }, { scale: 1 }], { duration: BUMP_MS, easing: 'cubic-bezier(.3,0,.3,1)' });
  });
}
