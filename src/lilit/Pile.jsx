import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LINES } from '../life/voice';
import { FRAME, things } from './Day.jsx';
import { WEEKDAYS } from './Months.jsx';
import { TALL, byKind, pressed } from './pile.js';
import { GLIDE, SOFT, SPRING } from './ui.jsx';

const FALL = 54, LEGIBLE = 13, DIMMEST = 0.4;
const RISE_S = 0.03, DAY_S = 0.05, WAVE_S = 0.018, ROW_S = 0.05;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = kind => cap(LINES.move.scene[kind]);

/** Всё, что он сделал за день, плитка на дело. Новая падает сверху, и нажим волной уходит вниз. */
function Pile({ scenes, turn }) {
  const { gap, rows } = pressed(scenes.length), risen = useRef(false);
  useEffect(() => { risen.current = true; }, []);
  return (
    <span className="frames">
      <AnimatePresence>
        {[...scenes].reverse().map((s, i) => {
          const h = rows[i], floor = scenes.length - 1 - i, Icon = FRAME[s.kind];
          const look = { height: h, marginTop: i ? gap : 0, opacity: DIMMEST + (1 - DIMMEST) * (h / TALL) };
          const wave = { ...SOFT, delay: i * WAVE_S }, wait = risen.current ? 0 : turn * DAY_S + floor * RISE_S;
          return (
            // Новая плитка сперва не занимает места: лента растёт под ней плавно, а не прыжком.
            <motion.i key={floor} initial={{ ...look, marginBottom: risen.current ? -h : 0, y: -FALL, opacity: 0 }} animate={{ ...look, marginBottom: 0, y: 0 }} exit={{ height: 0, marginTop: 0, y: -FALL, opacity: 0 }}
              transition={{ ...wave, y: { ...SPRING, delay: wait }, opacity: { duration: 0.3, ease: GLIDE, delay: wait } }}>
              <motion.span initial={false} animate={{ scale: h / TALL, opacity: h >= LEGIBLE ? 1 : 0 }} transition={wave}><Icon /></motion.span>
            </motion.i>
          );
        })}
      </AnimatePresence>
    </span>
  );
}

export function Week({ days, by, today, day, onDay }) {
  return (
    <div className="reel" role="group" aria-label="Дела по дням">
      {days.map((d, i) => {
        const all = by.get(d) ?? [];
        return (
          <button key={d} className={`${d === day ? 'on' : ''}${d > today ? ' ahead' : ''}`} aria-pressed={d === day} disabled={d > today} aria-label={`${WEEKDAYS[i]}: ${things(all.length)}`} onClick={() => onDay(d)}>
            <Pile scenes={all} turn={i} />
            <span className="reelday">{WEEKDAYS[i]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Выбранный день словами: вид дела плиткой, рядом всё, что в нём сделано. */
export function Deeds({ scenes }) {
  return (
    <ul className="deeds">
      {byKind(scenes, nameOf).map(({ kind, words }, i) => {
        const Icon = FRAME[kind];
        return (
          <motion.li key={kind} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay: i * ROW_S }}>
            <i role="img" aria-label={nameOf(kind)}><Icon /></i>
            <p>{words.map(w => <span key={w}>{w}</span>)}</p>
          </motion.li>
        );
      })}
    </ul>
  );
}
