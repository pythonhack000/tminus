import { AnimatePresence, motion } from 'motion/react';
import { fmtTime } from './data.js';
import { Level } from './Months.jsx';
import { I, SOFT, haptic } from './ui.jsx';

const MIN = 6e4, HOUR_MIN = 60;
const span = ms => {
  const all = Math.max(1, Math.round(ms / MIN)), h = Math.floor(all / HOUR_MIN), m = all % HOUR_MIN;
  return [h && `${h} ч`, (m || !h) && `${m} мин`].filter(Boolean).join(' ');
};
const LAST = 'isha'; // ночью часы пугать незачем: отметка живёт до конца суток
const SAID = { done: 'прочитан', missed: 'время прошло, не отмечен', now: 'идёт сейчас', ahead: 'впереди' };
const LOWEST = 0.08; // у последних минут дно всё ещё видно

/** Пять стаканов. Тот, чьё время идёт, пустеет вместе с ним, прочитанный стоит полный. */
export function Prayers({ today, now, onMark }) {
  const { prayers, current, next } = today;
  const due = current && !current.done ? current : null, all = prayers.every(p => p.done);
  const levelOf = p => (p.done ? 1 : p.id === due?.id ? Math.min(Math.max((p.till - now) / (p.till - p.at), LOWEST), 0.99) : 0);
  return (
    <section className={`pray${due ? ' due' : ''}`} aria-label="Намаз">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={due?.id ?? 'rest'} className="praynow" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={SOFT}>
          <div className="grow">
            <b className="prayname">{due?.name ?? (all ? 'Все пять' : next.name)}</b>
            <span>{due ? (due.id === LAST ? 'до полуночи' : `ещё ${span(due.till - now)}`) : all ? `${next.name} в ${fmtTime(next.at)}` : `через ${span(next.at - now)}`}</span>
          </div>
          {due && <button className="btn solid" data-deed="tick" onClick={() => { haptic('success'); onMark(due.id, true); }}>Прочитал</button>}
        </motion.div>
      </AnimatePresence>
      <div className={`prayers${all ? ' all' : ''}`} role="group" aria-label="Пять намазов">
        {prayers.map((p, i) => (
          <button key={p.id} className={`${p.state}${next.id === p.id && p.state === 'ahead' ? ' next' : ''}`} style={{ '--late': `${i * 60}ms` }} aria-pressed={p.done} aria-label={`${p.name}, ${fmtTime(p.at)}: ${SAID[p.state]}`} onClick={() => onMark(p.id, !p.done)}>
            <i className="glass"><Level part={levelOf(p)} /><b>{p.done ? <I.tick /> : fmtTime(p.at)}</b></i>
            <span>{p.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
