import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useDragControls, useMotionTemplate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';

export const SPRING = { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 };
export const SOFT = { type: 'spring', stiffness: 300, damping: 32 };
export const SHEET = { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 };
const OPENER_DELAY_MS = 350;

export function haptic(kind = 'light') {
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
    const squeeze = animate(w, 25, { duration: 0.12, ease: [0.4, 0, 1, 1] });
    squeeze.then(() => {
      if (!alive) return;
      setShown(value);
      animate(w, wdth, { type: 'spring', stiffness: 460, damping: 20 });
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

export function Segmented({ id, items, value, onChange }) {
  return (
    <div className="seg" role="tablist">
      {items.map(it => {
        const on = value === it.v;
        return (
          <button key={it.v} type="button" role="tab" aria-selected={on} className={on ? 'on' : ''} data-seg={it.v}
            onClick={() => { if (!on) { haptic('select'); onChange(it.v); } }}>
            {on && <motion.span layoutId={`seg-${id}`} className="segpill" transition={SPRING} />}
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
export const useLineShown = () => !!useContext(LineCtx)[0];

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

export function LilitProvider({ muted, scope, children }) {
  const [line, setLine] = useState(null);
  const timer = useRef(0);
  const say = useCallback((text, level = 1) => {
    if (muted) return;
    clearTimeout(timer.current);
    setLine({ text, level, scope, id: Date.now() });
    timer.current = setTimeout(() => setLine(null), 2400 + text.length * 40);
  }, [muted, scope]);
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

export function LilitLine({ float = false }) {
  const [line, setLine] = useContext(LineCtx);
  return (
    <AnimatePresence initial={false}>
      {line && (
        <motion.div key="line" className={`lilit${float ? ' float' : ''}`} {...(float ? FLOAT_MOTION : PUSH_MOTION)}
          transition={SPRING} onClick={() => setLine(null)}>
          <motion.div key={line.id} className={`slab l${line.level}`} initial={{ x: -14, scaleY: 0.6 }} animate={{ x: 0, scaleY: 1 }} transition={SPRING}>
            <b>Л</b><span>{line.text}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Sheet({ open, onClose, label, children, tall = false }) {
  const controls = useDragControls();
  const y = useMotionValue(0);
  const radius = useTransform(y, [0, 160], [30, 44]);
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
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.section key="sheet" className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label={label}
            style={{ y, borderTopLeftRadius: radius, borderTopRightRadius: radius }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={SHEET}
            drag="y" dragControls={controls} dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.7 }}
            onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 650) onClose(); }}>
            <LilitLine float />
            <div className="grab" onPointerDown={e => controls.start(e)}><i /></div>
            <div className="sheetbody">{children}</div>
          </motion.section>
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
            transition={{ duration: 0.75, ease: [0.3, 0, 0.2, 1] }}
            onAnimationComplete={() => { haptic('success'); setFlight(null); }}>
            <motion.div className="fly" style={{ translateX: '-50%', translateY: '-50%', position: 'relative' }}
              animate={{ scale: [1, 1.15, 0.45], opacity: [1, 1, 0.2] }} transition={{ duration: 0.75, times: [0, 0.4, 1] }}>
              {flight.label}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FlyCtx.Provider>
  );
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
const svg = (d, size = 22) => function Icon(props) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...props}>{d}</svg>;
};

export const I = {
  deck: svg(<><rect {...P} x="7" y="3.5" width="11" height="15" rx="3" /><path {...P} d="M5 7.5v9a3 3 0 0 0 3 3h7" /></>),
  ideas: svg(<path {...P} d="M4 12h1.5M8 8v8M11.5 5v14M15 9v6M18.5 11v2" />),
  money: svg(<><circle {...P} cx="12" cy="12" r="8" /><path {...P} d="M12 7.5v9M14.6 9.6c-.4-.8-1.4-1.3-2.6-1.3-1.5 0-2.5.7-2.5 1.7 0 2.4 5 1.3 5 3.8 0 1-1 1.7-2.5 1.7-1.2 0-2.2-.5-2.6-1.3" /></>),
  content: svg(<><rect {...P} x="3.5" y="5" width="17" height="14" rx="3" /><path {...P} d="M10.5 9.5v5l4-2.5z" /></>),
  x: svg(<path {...P} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />, 24),
  check: svg(<path {...P} d="M5 12.5l4.5 4.5L19 7.5" />, 24),
  tick: svg(<path {...P} strokeWidth="2.4" d="M5.5 12.5l4 4L18.5 8" />, 16),
  undo: svg(<path {...P} d="M9 7.5L5 11.5l4 4M5.5 11.5H14a5 5 0 0 1 0 10h-2" />, 20),
  plus: svg(<path {...P} d="M12 5v14M5 12h14" />, 20),
  mic: svg(<><rect {...P} x="9" y="3.5" width="6" height="11" rx="3" /><path {...P} d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>, 24),
  play: svg(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />, 16),
  pause: svg(<path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor" />, 16),
  copy: svg(<><rect {...P} x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path {...P} d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" /></>, 18),
  link: svg(<path {...P} d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />, 18),
  gear: svg(<><circle {...P} cx="12" cy="12" r="3" /><path {...P} d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M6 18l1.6-1.6M16.4 7.6L18 6" /></>, 20),
  search: svg(<><circle {...P} cx="11" cy="11" r="6.5" /><path {...P} d="M16 16l4 4" /></>, 18),
  back: svg(<path {...P} d="M14.5 5.5L8 12l6.5 6.5" />, 22),
  photo: svg(<><rect {...P} x="3.5" y="5.5" width="17" height="13" rx="3" /><circle {...P} cx="9" cy="10.5" r="1.6" /><path {...P} d="M20.5 15.5l-4.5-4-6.5 7" /></>, 18),
  text: svg(<path {...P} d="M5 7h14M5 12h14M5 17h9" />, 18),
  lock: svg(<><rect {...P} x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path {...P} d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>, 16),
  swap: svg(<path {...P} d="M7 7h11l-3-3M17 17H6l3 3" />, 16),
  arrow: svg(<path {...P} d="M5 12h14M13 6l6 6-6 6" />, 22),
};
