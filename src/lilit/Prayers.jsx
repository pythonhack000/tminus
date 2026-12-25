import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { setMark } from '../../supabase/functions/_shared/sets.ts';
import { fmtTime } from './data.js';
import { skyOf } from './sky.js';
import { GLIDE, I, SOFT, haptic } from './ui.jsx';

const MIN = 6e4, HOUR_MIN = 60;
const span = ms => {
  const all = Math.max(1, Math.round(ms / MIN)), h = Math.floor(all / HOUR_MIN), m = all % HOUR_MIN;
  return [h && `${h} ч`, (m || !h) && `${m} мин`].filter(Boolean).join(' ');
};
const LAST = 'isha'; // ночью часы пугать незачем: отметка живёт до конца суток
const SAID = { done: 'прочитан', missed: 'время прошло, не отмечен', now: 'идёт сейчас', ahead: 'впереди' };
const TALL = 124, TOP = 18, BOTTOM = 18; // небо в пикселях, поля под солнце и отметки
const RISE_S = 1.8, STEP_S = 0.8;

/** Солнце идёт по своему пути от рассвета до этой минуты. Под горизонтом от него остаётся кольцо. */
function Sun({ sky, now, toPx }) {
  const still = useReducedMotion(), t = useMotionValue(still ? now : sky.from), risen = useRef(false);
  useEffect(() => {
    if (still) { t.set(now); return undefined; }
    const run = animate(t, now, { duration: risen.current ? STEP_S : RISE_S, ease: GLIDE });
    risen.current = true;
    return () => run.stop();
  }, [now, still, t]);
  const x = useTransform(t, v => sky.at(v).x), y = useTransform(t, v => toPx(sky.at(v).y));
  const d = useTransform(t, v => sky.path(v, toPx));
  const transform = useMotionTemplate`translate(${x}cqw,${y}px)`;
  const core = useTransform(t, v => (sky.at(v).y > 0 ? 1 : 0.35));
  return (
    <>
      <svg viewBox={`0 0 100 ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="way" d={sky.path(sky.to, toPx)} />
        <motion.path className="walked" d={d} />
        <rect y={toPx(0)} width="100" height={TALL - toPx(0)} />
        <line x2="100" y1={toPx(0)} y2={toPx(0)} />
      </svg>
      <motion.i className="sun" style={{ transform }} aria-hidden="true"><motion.i style={{ scale: core }} /></motion.i>
    </>
  );
}

/** Намаз по солнцу: пять отметок на его пути, нажал на колонку, и прочитан. Прочитал, и на том же месте встаёт подход. meant: что он сам на него наметил. */
export function Prayers({ today, now, meant, onMark }) {
  const { prayers, current, next, day, set } = today;
  const due = current && !current.done ? current : null, all = prayers.every(p => p.done);
  const [big, small] = due ? [due.name, due.id === LAST ? 'до полуночи' : `ещё ${span(due.till - now)}`]
    : set ? ['Подход', meant ?? `${next.name} через ${span(next.at - now)}`]
      : all ? ['Все пять', `${next.name} в ${fmtTime(next.at)}`] : [next.name, `через ${span(next.at - now)}`];
  const sky = useMemo(() => skyOf(prayers), [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const toPx = y => TOP + ((1 - y) / (1 - sky.low)) * (TALL - TOP - BOTTOM);
  return (
    <section className={`pray${due ? ' due' : ''}`} aria-label="Намаз">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={due?.id ?? (set ? setMark(set) : 'rest')} className="praynow" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={SOFT}>
          <div className="grow">
            <b className="prayname">{big}</b>
            <span>{small}</span>
          </div>
          {due && <button className="btn solid" data-deed="tick" onClick={() => { haptic('success'); onMark(due.id, true); }}>Прочитал</button>}
          {!due && set && <button className="btn solid" data-deed="workout" onClick={() => { haptic('success'); onMark(setMark(set), true); }}>Сделал</button>}
        </motion.div>
      </AnimatePresence>
      <div className="sky">
        <Sun key={day} sky={sky} now={now} toPx={toPx} />
        <div className="prayers" role="group" aria-label="Пять намазов">
          {prayers.map(p => (
            <button key={p.id} className={`${p.state}${p.moved ? ' moved' : ''}`} style={{ paddingTop: TALL }} aria-pressed={p.done} aria-label={`${p.name}, ${fmtTime(p.at)}: ${SAID[p.state]}${p.moved ? ', подход сделан' : ''}`} onClick={() => onMark(p.id, !p.done)}>
              <i style={{ top: toPx(sky.at(p.at).y) }}><AnimatePresence initial={false}>{p.done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SOFT}><I.tick /></motion.span>}</AnimatePresence></i>
              <b>{p.name}</b>{fmtTime(p.at)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
