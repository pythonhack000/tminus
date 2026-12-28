import { Fragment, createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { AnimatePresence, animate, motion, useDragControls, useMotionTemplate, useMotionValue, usePresence, useReducedMotion, useTransform } from 'motion/react';
import { swear } from './lines.js';
import { mouth, nudge, swallow, where } from './creature.js';
import { WHOLE, foldOf, homeRect, justPressed, wholeOf } from './fold.js';
import { enter, leave } from './turn.js';
import { Roll } from './Roll.jsx';
import './goo/tongue.js';

// Всё едет мягко и без отскока: затухание не ниже 2√жёсткости.
export const SPRING = { type: 'spring', stiffness: 170, damping: 27 };
export const SOFT = { type: 'spring', stiffness: 110, damping: 21 };
export const SHEET = { type: 'spring', stiffness: 150, damping: 25 };
export const GLIDE = [0.4, 0, 0.2, 1];
const SINK_S = 0.62;
/** Новое на экране наливается сверху вниз, ушедшее стекает. Буквы при этом целые: двигается только край. */
export const POUR = {
  initial: { clipPath: 'inset(0% -6% 100% -6%)', y: -12 },
  animate: { clipPath: 'inset(-20% -6% -20% -6%)', y: 0 },
  exit: { clipPath: 'inset(100% -6% -20% -6%)', y: 12 },
};
// Окно выходит из неё же: из той точки, где она сидит.
export const BORN = { initial: { scale: 0.24, opacity: 0 }, animate: { scale: 1, opacity: 1 } };
export function useBorn(box) {
  useLayoutEffect(() => {
    const at = where(), el = box.current, home = el?.offsetParent?.getBoundingClientRect();
    if (at && home) el.style.transformOrigin = `${at[0] - home.left - el.offsetLeft}px ${at[1] - home.top - el.offsetTop}px`;
  }, [box]);
}
const FOLD = { duration: 0.5, ease: [0.3, 0, 0.1, 1] }, SINK = { duration: 0.44, ease: [0.4, 0, 0.6, 1] };
const FADES = [0, 0.76, 1], MOUTH = 40;
const shiftOf = el => { const { e, f } = new DOMMatrix(getComputedStyle(el).transform); return [e, f]; };
// Вышло из неё, к ней в рот и уходит: края сходятся к её губам, буквы никто не плющит. Когда её не видно, съезжает вниз.
export const GONE = {
  gone: box => {
    const at = where(), el = box.current;
    if (!at || !el) return { y: '100%', opacity: [1, 1, 0], transition: { ...SINK, opacity: { ...SINK, times: FADES } } };
    const fold = foldOf(el.getBoundingClientRect(), { left: at[0] - MOUTH / 2, top: at[1] - MOUTH / 2, width: MOUTH, height: MOUTH }), [x, y] = shiftOf(el);
    if (!box.fed) box.fed = setTimeout(() => { box.fed = 0; swallow(); haptic('light'); }, FOLD.duration * 1000);
    return { clipPath: [WHOLE, fold.clip], x: x + fold.x, y: y + fold.y, opacity: [1, 1, 0], transition: { ...FOLD, opacity: { ...FOLD, times: FADES } } };
  },
};

const LANDS = [{ scale: 1 }, { scale: 0.975 }, { scale: 1 }], LANDS_MS = 420;
/**
 * Окно box растёт из home и складывается обратно; inside проявляется уже внутри. Дома нет, тогда снизу и вниз.
 * ghost: лицо того, что нажали. Оно тает, пока окно растёт, и встаёт на место, когда окно сложилось.
 * Отдаёт обрез окна для его style: напиши мы его в DOM сами, motion вернул бы старый при первой же перерисовке.
 */
export function useFold({ box, inside, ghost, x, y, home }) {
  const [here, gone] = usePresence();
  const reduced = useReducedMotion();
  const from = useRef(home), once = useRef(false);
  const clip = useMotionValue('none');
  useLayoutEffect(() => {
    const el = box.current, r = el.getBoundingClientRect(), dx = x.get(), dy = y.get(), again = once.current;
    once.current = true;
    if (here && again) from.current = justPressed() ?? from.current;
    const to = homeRect(from.current), fold = to && foldOf(r, to), runs = [];
    const run = (...what) => { const a = animate(...what); runs.push(a); return a; };
    const face = (opacity, how) => {
      if (!ghost?.current) return;
      if (fold) Object.assign(ghost.current.style, Object.fromEntries(Object.entries(fold.place).map(([k, v]) => [k, `${v}px`])));
      run(ghost.current, { opacity }, how);
    };
    if (reduced) {
      run(el, { opacity: here ? [0, 1] : 0 }, { duration: 0.2 }).then(() => { if (!here) gone(); });
    } else if (here) {
      if (!again) {
        inside.current.style.opacity = 0;
        x.set(fold?.x ?? 0);
        y.set(fold ? fold.y : r.height);
        el.style.transform = `translate(${x.get()}px,${y.get()}px)`; // значения доедут только к следующему кадру, а окно не должно мелькнуть
        if (fold) { clip.set(fold.clip); el.style.clipPath = fold.clip; }
      }
      run(x, 0, SOFT);
      run(y, 0, fold ? SOFT : SHEET);
      run(el, { opacity: 1 }, { duration: 0.1 });
      if (fold || again) run(clip, wholeOf(el), SOFT).then(() => clip.set('none'));
      face(0, { duration: 0.24 });
      run(inside.current, { opacity: 1, y: again ? 0 : [22, 0] }, { ...SOFT, delay: again ? 0 : 0.08 });
    } else {
      run(inside.current, { opacity: 0 }, { duration: 0.2 });
      if (fold) {
        face(1, { duration: 0.24, delay: 0.1 });
        run(x, dx + fold.x, FOLD);
        run(y, dy + fold.y, FOLD);
        if (!ghost) run(el, { opacity: [1, 1, 0] }, { ...FOLD, times: FADES });
        run(clip, [wholeOf(el), fold.clip], FOLD).then(() => {
          from.current.animate(LANDS, { duration: LANDS_MS, easing: 'cubic-bezier(.3,0,.2,1)' });
          nudge(from.current);
          gone();
        });
      } else run(y, r.height + 40, SINK).then(gone);
    }
    return () => { for (const a of runs) a.stop(); };
  }, [here]); // eslint-disable-line react-hooks/exhaustive-deps
  return clip;
}
const OPENER_DELAY_MS = 350;
const READ_MS = 3000, LETTER_MS = 40; // столько реплика висит, и ещё по столько на букву
const BREATH_S = 0.3; // вдох перед первым словом, тот же, что в say() у goo/pocket.js

let buzzed = 0;
/** Нажал, а своего отклика у кнопки нет: даём лёгкий. */
export const answerTouch = e => { if (e.target.closest('button,a,label') && performance.now() - buzzed > 80) haptic('light'); };

export function haptic(kind = 'light') {
  buzzed = performance.now();
  const h = window.Telegram?.WebApp?.HapticFeedback;
  if (h) {
    if (kind === 'select') h.selectionChanged();
    else if (kind === 'success' || kind === 'error' || kind === 'warning') h.notificationOccurred(kind);
    else h.impactOccurred(kind);
    return;
  }
  navigator.vibrate?.(kind === 'heavy' ? 18 : kind === 'success' ? [8, 40, 8] : 6);
}

// Число меняется сжатием по оси ширины Roboto Flex: сплющилось, подменилось, распрямилось.
export function Num({ value, className = '', wght = 860, wdth = 66 }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const w = useMotionValue(wdth);
  const fvs = useMotionTemplate`'wght' ${wght}, 'wdth' ${w}`;
  useEffect(() => {
    if (value === shown) return undefined;
    if (reduced) { setShown(value); return undefined; }
    let alive = true;
    const squeeze = animate(w, 25, { duration: 0.22, ease: GLIDE });
    squeeze.then(() => {
      if (!alive) return;
      setShown(value);
      animate(w, wdth, SPRING);
    });
    return () => { alive = false; squeeze.stop(); };
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <motion.span className={`num ${className}`} style={{ fontVariationSettings: fvs }}>{shown}</motion.span>;
}

export const OverlayCtx = createContext(null);
export function Overlay({ children }) {
  const el = useContext(OverlayCtx);
  return el ? createPortal(children, el) : null;
}

const FRONT = { type: 'spring', stiffness: 210, damping: 29 }, TAIL = { type: 'spring', stiffness: 92, damping: 19.5 };
const THINS = 0.055, THIN_MAX = 0.17; // насколько капля худеет, пока тянется
/** Капля под выбранным (.on среди соседей). Передний край бежит первым, задний догоняет, и на ходу она тоньше. */
export function Drop({ at, className }) {
  const box = useRef(null), was = useRef(null), reduced = useReducedMotion();
  const l = useMotionValue(0), r = useMotionValue(0), t = useMotionValue(0), b = useMotionValue(0);
  const clipPath = useTransform([l, r, t, b], ([left, right, top, bottom]) => {
    const { width = 0, height = 0, w = 0, h = 0, round = 0 } = was.current ?? {};
    const thin = v => Math.min(Math.max(v, 0) * THINS, Math.min(w, h) * THIN_MAX), x = thin(bottom - top - h), y = thin(right - left - w);
    return `inset(${top + y}px ${width - right + x}px ${height - bottom + y}px ${left + x}px round ${round}px)`;
  });
  useLayoutEffect(() => {
    const host = box.current.parentElement;
    const lie = flow => {
      const on = host.querySelector(':scope>.on'), first = !was.current;
      box.current.style.visibility = on ? '' : 'hidden';
      if (!on) return;
      const to = [on.offsetLeft, on.offsetLeft + on.offsetWidth, on.offsetTop, on.offsetTop + on.offsetHeight];
      was.current = { width: host.clientWidth, height: host.clientHeight, w: on.offsetWidth, h: on.offsetHeight, round: parseFloat(getComputedStyle(on).borderRadius) || 0 };
      const go = (edge, value, ahead) => { if (flow && !first && !reduced) animate(edge, value, ahead ? FRONT : TAIL); else edge.jump(value); };
      go(l, to[0], to[0] < l.get());
      go(r, to[1], to[1] > r.get());
      go(t, to[2], to[2] < t.get());
      go(b, to[3], to[3] > b.get());
    };
    lie(true);
    let seen = false;
    const eye = new ResizeObserver(() => { if (seen) lie(false); seen = true; });
    eye.observe(host);
    return () => eye.disconnect();
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  return <motion.i ref={box} aria-hidden="true" className={className} style={{ clipPath }} />;
}

/** Всё, что ниже bar, уезжает волной вбок, новое едет следом. dir: в какую сторону он шагнул. */
export function flip(bar, dir, change) {
  const view = bar.closest('.view'), below = bar.getBoundingClientRect().bottom;
  leave(view, dir, below);
  flushSync(change);
  enter(view, dir, below);
}

/** turns: сменой листается весь экран под ней, той же волной, что и вкладки. */
export function Segmented({ items, value, onChange, turns = false }) {
  const pick = (v, seg) => {
    haptic('select');
    if (!turns) { onChange(v); return; }
    const place = x => items.findIndex(it => it.v === x);
    flip(seg, Math.sign(place(v) - place(value)), () => onChange(v));
  };
  return (
    <div className="seg" role="tablist">
      <Drop at={value} className="segpill" />
      {items.map(it => {
        const on = value === it.v;
        return (
          <button key={it.v} type="button" role="tab" aria-selected={on} className={on ? 'on' : ''} data-seg={it.v}
            onClick={e => { if (!on) pick(it.v, e.currentTarget.parentElement); }}>
            <span className="segl">{it.l}{it.n != null && <em>{it.n}</em>}</span>
          </button>
        );
      })}
    </div>
  );
}

const LineCtx = createContext([null, () => {}]);
const SayCtx = createContext(() => {});
export const useSay = () => useContext(SayCtx);

// Первый заход во вкладку за сессию: Лилит здоровается по фактам, которые соберёт make.
export function useOpener(tab, greeted, setGreeted, make) {
  const say = useSay();
  useEffect(() => {
    if (greeted[tab]) return undefined;
    setGreeted(g => ({ ...g, [tab]: true }));
    const id = setTimeout(() => say(make(), 1), OPENER_DELAY_MS);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

// quiet: Лилит говорит только то, что горит (уровень 2 и выше), фоновые подъёбки молчат.
export function LilitProvider({ muted, quiet = false, scope, children }) {
  const [line, setLine] = useState(null);
  const timer = useRef(0);
  // Режим читается на момент реплики: экран настроек говорит сразу после смены громкости.
  const mode = useRef({ muted, quiet });
  useLayoutEffect(() => { mode.current = { muted, quiet }; }, [muted, quiet]);
  const say = useCallback((text, level = 1) => {
    if (mode.current.muted || (mode.current.quiet && level < 2)) return;
    clearTimeout(timer.current);
    const said = swear(text);
    setLine({ text: said, level, scope, id: Date.now() });
    mouth(said, level);
    timer.current = setTimeout(() => setLine(null), READ_MS + said.length * LETTER_MS);
  }, [scope]);
  const shown = line?.scope === scope ? line : null;
  return (
    <SayCtx.Provider value={say}>
      <LineCtx.Provider value={[shown, setLine]}>{children}</LineCtx.Provider>
    </SayCtx.Provider>
  );
}

// Лилит врезается в раскладку и расталкивает контент. Чем злее, тем жирнее.
// Над шторкой реплика висит над её краем: внутри шторки она бы двигала кнопки под пальцем.
const FLOAT_MOTION = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 10 } };
const PUSH_MOTION = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 } };

// Слова встают в том темпе, в каком их проговаривает жижа, и мат жирнее прочего.
const { took, RUDE } = window.LilitTongue;
const spoken = text => {
  let at = BREATH_S;
  return text.split(/\s+/).map(word => {
    const own = { word, at, rude: RUDE.test(word) };
    at += took(word);
    return own;
  });
};

export function LilitLine({ float = false }) {
  const [line, setLine] = useContext(LineCtx);
  return (
    <AnimatePresence initial={false}>
      {line && (
        <motion.div key="line" className={`lilit${float ? ' float' : ''}`} {...(float ? FLOAT_MOTION : PUSH_MOTION)}
          transition={SPRING} onClick={() => setLine(null)}>
          <motion.div className="slab" initial={{ x: -14, scaleY: 0.6 }} animate={{ x: 0, scaleY: 1 }} transition={SPRING}>
            <b>Л</b>
            <Roll at={line.id}>
              <span className={`l${line.level}`}>
                {spoken(line.text).map(({ word, at, rude }, i) => (
                  <Fragment key={i}>{i > 0 && ' '}<i className={rude ? 'rude' : undefined} style={{ animationDelay: `${at}s` }}>{word}</i></Fragment>
                ))}
              </span>
            </Roll>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

let deep = 0;
// Тянуть вниз можно за всю шапку шторки, а не за одну полоску.
const GRIPS = '.grab,.sheetbody>h2:first-child';

function SheetBox({ onClose, label, children, tall }) {
  const controls = useDragControls();
  const box = useRef(null), body = useRef(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const radius = useTransform(y, [0, 160], [30, 44]);
  const [home] = useState(justPressed);
  const clipPath = useFold({ box, inside: body, x, y, home });
  return (
    <motion.section ref={box} className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label={label}
      style={{ x, y, clipPath, borderTopLeftRadius: radius, borderTopRightRadius: radius }}
      drag="y" dragControls={controls} dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.7 }}
      onPointerDown={e => { if (e.target.closest(GRIPS)) controls.start(e); }}
      onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 650) onClose(); }}>
      <LilitLine float />
      <div className="grab"><i /></div>
      <div ref={body} className="sheetbody">{children}</div>
    </motion.section>
  );
}

export function Sheet({ open, onClose, label, children, tall = false }) {
  // Пока шторка открыта, всё за ней отходит назад.
  useEffect(() => {
    if (!open) return undefined;
    const app = document.querySelector('.app');
    deep += 1;
    app.toggleAttribute('data-deep', true);
    return () => { deep -= 1; app.toggleAttribute('data-deep', deep > 0); };
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const key = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  return (
    <Overlay>
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="scrim" className="scrim" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.36, ease: GLIDE }} />
          <SheetBox key="sheet" onClose={onClose} label={label} tall={tall}>{children}</SheetBox>
        </>
      )}
    </AnimatePresence>
    </Overlay>
  );
}

const FlyCtx = createContext(() => {});
export const useFly = () => useContext(FlyCtx);

// Сумма вылетает из кнопки и дугой падает в нужную вкладку.
export function FlyHost({ rootRef, children }) {
  const [flight, setFlight] = useState(null);
  const fly = useCallback((fromEl, toSelector, label) => {
    const root = rootRef.current;
    const to = root?.querySelector(toSelector);
    if (!root || !fromEl || !to) return;
    const R = root.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const x0 = a.left - R.left + a.width / 2, y0 = a.top - R.top + a.height / 2;
    const x1 = b.left - R.left + b.width / 2, y1 = b.top - R.top + b.height / 2;
    setFlight({ id: Date.now(), label, x0, y0, x1, y1 });
  }, [rootRef]);
  return (
    <FlyCtx.Provider value={fly}>
      {children}
      <AnimatePresence>
        {flight && (
          <motion.div key={flight.id} style={{ position: 'absolute', left: 0, top: 0, zIndex: 60, pointerEvents: 'none' }}
            initial={{ x: flight.x0, y: flight.y0 }}
            animate={{ x: [flight.x0, (flight.x0 + flight.x1) / 2, flight.x1], y: [flight.y0, Math.min(flight.y0, flight.y1) - 90, flight.y1] }}
            transition={{ duration: 0.9, ease: [0.3, 0, 0.2, 1] }}
            onAnimationComplete={() => { haptic('success'); setFlight(null); }}>
            <motion.div className="fly" style={{ translateX: '-50%', translateY: '-50%', position: 'relative' }}
              animate={{ scale: [1, 1.15, 0.45], opacity: [1, 1, 0.2] }} transition={{ duration: 0.9, times: [0, 0.4, 1] }}>
              {flight.label}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FlyCtx.Provider>
  );
}

const P = { fill: 'none', stroke: 'currentColor', pathLength: 1, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
const svg = (d, size = 22, className) => function Icon(props) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...props}>{d}</svg>;
};

export const I = {
  now: svg(<path {...P} d="M12.6 3.5c.5 3.2-5.3 5.3-5.3 10.2a4.9 4.9 0 0 0 9.8 0c0-2-.9-3.5-2-4.6-.3 1.3-.9 2-1.8 2.4.4-2.9.3-5.8-.7-8z" />),
  deck: svg(<><rect {...P} x="7" y="3.5" width="11" height="15" rx="3" /><path {...P} d="M5 7.5v9a3 3 0 0 0 3 3h7" /></>),
  ideas: svg(<path {...P} d="M4 12h1.5M8 8v8M11.5 5v14M15 9v6M18.5 11v2" />),
  money: svg(<><circle {...P} cx="12" cy="12" r="8" /><path {...P} d="M12 7.5v9M14.6 9.6c-.4-.8-1.4-1.3-2.6-1.3-1.5 0-2.5.7-2.5 1.7 0 2.4 5 1.3 5 3.8 0 1-1 1.7-2.5 1.7-1.2 0-2.2-.5-2.6-1.3" /></>),
  content: svg(<><rect {...P} x="3.5" y="5" width="17" height="14" rx="3" /><path {...P} d="M10.5 9.5v5l4-2.5z" /></>),
  x: svg(<path {...P} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />, 24),
  check: svg(<path {...P} d="M5 12.5l4.5 4.5L19 7.5" />, 24),
  flag: svg(<path {...P} d="M6 20.5v-16h12l-2.8 4 2.8 4H6" />),
  tick: svg(<path {...P} strokeWidth="2.4" d="M5.5 12.5l4 4L18.5 8" />, 16, 'drawn'),
  undo: svg(<path {...P} d="M9 7.5L5 11.5l4 4M5.5 11.5H14a5 5 0 0 1 0 10h-2" />, 20),
  plus: svg(<path {...P} d="M12 5v14M5 12h14" />, 20),
  minus: svg(<path {...P} d="M5 12h14" />, 20),
  mic: svg(<><rect {...P} x="9" y="3.5" width="6" height="11" rx="3" /><path {...P} d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>, 24),
  play: svg(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />, 16),
  pause: svg(<path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor" />, 16),
  copy: svg(<><rect {...P} x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path {...P} d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" /></>, 18),
  link: svg(<path {...P} d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />, 18),
  // Виды вложений: одна толщина штриха со всем набором, у каждого свой предмет, а не цветной квадрат.
  crypto: svg(<><circle {...P} cx="12" cy="12" r="8.5" /><path {...P} d="M10 8.2h3.1a1.9 1.9 0 0 1 0 3.8H10zM10 12h3.6a2 2 0 0 1 0 4H10zM10 8.2V16M11.2 6.6v1.6M13.2 6.6v1.6M11.2 16v1.4M13.2 16v1.4" /></>),
  gold: svg(<><path {...P} d="M3.5 17.5h17l-2.6-6.5H6.1zM6.1 11l1.4-3.5h9l1.4 3.5" /><path {...P} d="M10 14.3h4" /></>),
  stocks: svg(<><path {...P} d="M6.5 5v3M6.5 15v3.5M12 3.5v4M12 13v3.5M17.5 8v2.5M17.5 17v3" /><rect {...P} x="5" y="8" width="3" height="7" rx="1" /><rect {...P} x="10.5" y="7.5" width="3" height="5.5" rx="1" /><rect {...P} x="16" y="10.5" width="3" height="6.5" rx="1" /></>),
  vault: svg(<><rect {...P} x="3.5" y="4" width="17" height="14.5" rx="3" /><circle {...P} cx="12" cy="11.25" r="3.3" /><path {...P} d="M12 7.95v1.1M12 13.45v1.1M8.7 11.25h1.1M14.2 11.25h1.1M7 18.5v1.8M17 18.5v1.8" /></>),
  shop: svg(<path {...P} d="M4.5 9 6 4.5h12L19.5 9M4.5 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M5.5 11.3v8.2h13v-8.2M10.3 19.5v-4.3h3.4v4.3" />),
  stuck: svg(<path {...P} d="M7 3.5h10M7 20.5h10M8.2 3.5c0 4.3 7.6 4.6 7.6 8.5s-7.6 4.2-7.6 8.5M15.8 3.5c0 4.3-7.6 4.6-7.6 8.5s7.6 4.2 7.6 8.5M10.2 18.3h3.6" />),
  // Потоки дохода: Swarm это его сайты, дальше призы, работа и то, что принесли вложения.
  code: svg(<path {...P} d="M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5M13.3 5.5l-2.6 13" />),
  cup: svg(<path {...P} d="M7.5 4.5h9v4.3a4.5 4.5 0 0 1-9 0zM7.5 6.3H5.4a2.1 2.1 0 0 0 2.4 3.5M16.5 6.3h2.1a2.1 2.1 0 0 1-2.4 3.5M12 13.3v3.2M9 19.5h6M10 16.5h4" />),
  briefcase: svg(<><rect {...P} x="3.5" y="7.5" width="17" height="12" rx="2.5" /><path {...P} d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M11 12.5v1.8h2v-1.8" /></>),
  growth: svg(<path {...P} d="M4 17l5-5 3.5 3.5L20 8M15 8h5v5" />),
  moon: svg(<path {...P} d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" />),
  body: svg(<path {...P} d="M3.5 12h17M6.5 8v8M17.5 8v8M9 6.5v11M15 6.5v11" />),
  // Ползунки: шестерёнка в 20 px читалась как солнце, то есть как переключатель темы.
  gear: svg(<><path {...P} d="M4 8h8.5M16.5 8H20M4 16h3.5M11.5 16H20" /><circle {...P} cx="14.5" cy="8" r="2" /><circle {...P} cx="9.5" cy="16" r="2" /></>, 20),
  search: svg(<><circle {...P} cx="11" cy="11" r="6.5" /><path {...P} d="M16 16l4 4" /></>, 18),
  back: svg(<path {...P} d="M14.5 5.5L8 12l6.5 6.5" />, 22),
  photo: svg(<><rect {...P} x="3.5" y="5.5" width="17" height="13" rx="3" /><circle {...P} cx="9" cy="10.5" r="1.6" /><path {...P} d="M20.5 15.5l-4.5-4-6.5 7" /></>, 18),
  text: svg(<path {...P} d="M5 7h14M5 12h14M5 17h9" />, 18),
  lock: svg(<><rect {...P} x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path {...P} d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>, 16),
  swap: svg(<path {...P} d="M7 7h11l-3-3M17 17H6l3 3" />, 16),
  hammer: svg(<path {...P} d="M12.4 10.4 4.7 18a1.6 1.6 0 0 0 2.3 2.3l7.6-7.7M9 7.2l4.2-3.9 7.5 7.5-3.9 4.2zM9 7.2l2.6 2.6" />, 24),
  arrow: svg(<path {...P} d="M5 12h14M13 6l6 6-6 6" />, 22),
};

// Значок в плитке: вид денег в списке узнают по предмету.
export function Glyph({ icon, dashed = false }) {
  const Icon = I[icon] ?? I.money;
  return <span className={`kicon${dashed ? ' stuck' : ''}`}><Icon /></span>;
}

// Полоса долей: узор заливает кусок, а значок на куске тот же, что в строке под ней.
// Одинокий кусок всегда штриховкой: сплошной во всю полосу выглядит белой плитой. Пусто, и остаётся контур.
const MIX_ICON_MIN = 0.14;
export function Mix({ parts, onPick }) {
  const shown = parts.filter(p => p.v > 0), total = shown.reduce((a, p) => a + p.v, 0);
  return (
    <div className={`mix${total ? '' : ' none'}`} aria-hidden="true">
      {shown.map(p => {
        const Icon = I[p.icon];
        return (
          <motion.i key={p.k} className={`pat${shown.length === 1 ? 1 : p.pat}${p.dim ? ' dim' : ''}`} layout initial={{ flexGrow: 0 }} animate={{ flexGrow: p.v / total }} transition={SOFT} onClick={onPick && (() => onPick(p.k))}>
            {Icon && p.v / total >= MIX_ICON_MIN && <span className="mixicon"><Icon /></span>}
          </motion.i>
        );
      })}
    </div>
  );
}
