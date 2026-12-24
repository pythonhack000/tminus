import { AnimatePresence, motion } from 'motion/react';
import { fmtTime } from './data.js';
import { GLIDE, I, SOFT, haptic } from './ui.jsx';

const MIN = 6e4, HOUR_MIN = 60;
const span = ms => {
  const all = Math.max(1, Math.round(ms / MIN)), h = Math.floor(all / HOUR_MIN), m = all % HOUR_MIN;
  return [h && `${h} ч`, (m || !h) && `${m} мин`].filter(Boolean).join(' ');
};
const LAST = 'isha'; // ночью часы пугать незачем: отметка живёт до конца суток
const SAID = { done: 'прочитан', missed: 'время прошло, не отмечен', now: 'идёт сейчас', ahead: 'впереди' };

/** Сверху тот, чьё время идёт. Пока он не отмечен, имя не стоит на месте. */
export function Prayers({ today, now, onMark }) {
  const { prayers, current, next } = today;
  const due = current && !current.done ? current : null, all = prayers.every(p => p.done);
  return (
    <section className={`pray${due ? ' due' : ''}`} aria-label="Намаз">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={due?.id ?? 'rest'} className="praynow" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={SOFT}>
          {due ? (
            <>
              <div className="grow"><b className="prayname">{due.name}</b><span>{due.id === LAST ? 'сейчас, отметь до полуночи' : `сейчас, ещё ${span(due.till - now)}`}</span></div>
              <button className="btn solid" data-deed="tick" onClick={() => { haptic('success'); onMark(due.id, true); }}>Прочитал</button>
            </>
          ) : (
            <div className="grow"><b className="prayname">{all ? 'Все пять' : next.name}</b><span>{all ? `прочитаны. ${next.name} в ${fmtTime(next.at)}` : `в ${fmtTime(next.at)}, через ${span(next.at - now)}`}</span></div>
          )}
        </motion.div>
      </AnimatePresence>
      {due && <div className="prayleft" aria-hidden="true"><motion.i initial={false} animate={{ scaleX: (due.till - now) / (due.till - due.at) }} transition={{ duration: 0.8, ease: GLIDE }} /></div>}
      <div className="prayers" role="group" aria-label="Пять намазов">
        {prayers.map(p => (
          <button key={p.id} className={`${p.state}${next.id === p.id && p.state === 'ahead' ? ' next' : ''}`} aria-pressed={p.done} aria-label={`${p.name}, ${fmtTime(p.at)}: ${SAID[p.state]}`} onClick={() => onMark(p.id, !p.done)}>
            <span>{p.name}</span><b>{fmtTime(p.at)}</b><i>{p.done && <I.tick />}</i>
          </button>
        ))}
      </div>
    </section>
  );
}
