import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useT } from '../i18n';
import { tMinus } from '../lib/countdown';
import { useNow } from '../ui/useNow';

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

function Flap({ char }: { char: string }) {
  const still = useReducedMotion();
  return (
    <span className="flap">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={char}
          className="flap__char"
          initial={still ? false : { rotateX: -90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={still ? undefined : { rotateX: 90, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.3, 0, 0.2, 1] }}
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Group({ value, unit }: { value: string; unit: string }) {
  return (
    <span className="clock__group">
      <span className="clock__digits">{[...value].map((c, i) => <Flap key={i} char={c} />)}</span>
      <span className="clock__unit">{unit}</span>
    </span>
  );
}

export function TMinusClock({ deadline, now: fixed, size = 'lg' }: { deadline: string | null; now?: Date; size?: 'lg' | 'sm' }) {
  const t = tMinus(deadline, useNow(fixed));
  const tr = useT();
  if (t.state === 'rolling') return <span className={`clock clock--${size} clock--word`}>{tr.clockRolling}</span>;
  if (t.state === 'closed') return <span className={`clock clock--${size} clock--word`}>{tr.clockClosed}</span>;
  const label = tr.clockLabel(t.days, t.hours, t.minutes);
  return (
    <span className={`clock clock--${size}`} role="timer" aria-label={label}>
      <Group value={pad(t.days, t.days > 99 ? 3 : 2)} unit={tr.unitD} />
      <Group value={pad(t.hours)} unit={tr.unitH} />
      <Group value={pad(t.minutes)} unit={tr.unitM} />
      {size === 'lg' && <Group value={pad(t.seconds)} unit={tr.unitS} />}
    </span>
  );
}
