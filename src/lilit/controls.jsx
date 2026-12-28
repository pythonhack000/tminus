import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useIsPresent, useMotionTemplate, useMotionValue, useTransform } from 'motion/react';
import { GLIDE, I, SPRING, haptic } from './ui.jsx';

const KNOB = 48;
const PAD = 4;
const CONFIRM_AT = 0.86;
const DELETE_AT = -110;

// Необратимое (подал, удалил) делается протяжкой: в час ночи палец промахивается по кнопкам.
export function SlideConfirm({ label, doneLabel, onConfirm, btnRef }) {
  const track = useRef(null);
  const [max, setMax] = useState(240);
  const [done, setDone] = useState(false);
  const x = useMotionValue(0);
  const fill = useTransform(x, v => (v + KNOB + PAD * 2) / (max + KNOB + PAD * 2));
  const fade = useTransform(x, [0, max * 0.55], [1, 0]);
  const wdth = useTransform(x, [0, max], [86, 40]);
  const fvs = useMotionTemplate`'wght' 640, 'wdth' ${wdth}`;

  useLayoutEffect(() => { setMax(track.current.offsetWidth - KNOB - PAD * 2); }, []);

  const finish = () => {
    setDone(true);
    haptic('heavy');
    animate(x, max, SPRING);
    onConfirm();
  };

  return (
    <div ref={el => { track.current = el; if (btnRef) btnRef.current = el; }} className={`slide${done ? ' done' : ''}`}>
      <motion.i className="slidefill" style={{ scaleX: fill }} />
      <motion.span className="slidelbl" style={{ opacity: done ? 1 : fade, fontVariationSettings: done ? undefined : fvs }}>
        {done ? doneLabel : label}
      </motion.span>
      <motion.button className="slideknob" style={{ x }} aria-label={`${label}: протяни вправо или нажми Enter`}
        drag={done ? false : 'x'} dragConstraints={{ left: 0, right: max }} dragElastic={0.04} dragMomentum={false}
        onDragEnd={() => { if (x.get() > max * CONFIRM_AT) finish(); else animate(x, 0, SPRING); }}
        onKeyDown={e => { if (!done && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finish(); } }}>
        {done ? <I.check /> : <I.arrow />}
      </motion.button>
    </div>
  );
}

// Строка уезжает влево, под ней проступает «Удалить»; дотянул до порога — строка схлопывается.
export function SwipeRow({ children, onDelete, label = 'Удалить' }) {
  const x = useMotionValue(0);
  const shown = useTransform(x, [DELETE_AT, -24, 0], [1, 0.35, 0]);
  const wdth = useTransform(x, [DELETE_AT, -24], [100, 50]);
  const fvs = useMotionTemplate`'wght' 800, 'wdth' ${wdth}`;
  const present = useIsPresent();
  // База не дала удалить, и строка вернулась в список: пусть въедет обратно, а не висит пустой.
  useEffect(() => { if (present) animate(x, 0, SPRING); }, [present, x]);
  return (
    <motion.div className="swiperow" layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
      exit={{ height: 0, opacity: 0, transition: { duration: 0.36 } }}>
      <motion.span className="swipeback" style={{ opacity: shown, fontVariationSettings: fvs }}>{label}</motion.span>
      <motion.div className="swipefront" style={{ x }} drag="x" dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.8, right: 0 }}
        onDragEnd={(_, info) => {
          if (info.offset.x > DELETE_AT && info.velocity.x > -700) return;
          haptic('medium');
          animate(x, -420, { duration: 0.36, ease: GLIDE }).then(onDelete);
        }}>
        {children}
      </motion.div>
    </motion.div>
  );
}
