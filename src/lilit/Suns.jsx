import { motion } from 'motion/react';
import { PRAYERS } from './day.js';
import { WEEKDAYS } from './Months.jsx';
import { SPRING } from './ui.jsx';

// У каждого намаза своё солнце: из-за края, в зените, клонится, садится, а ночью месяц.
const DISCS = {
  fajr: 'M7.4 17a4.6 4.6 0 0 1 9.2 0z',
  dhuhr: 'M12 2.5a5.4 5.4 0 1 1 0 10.8 5.4 5.4 0 0 1 0-10.8z',
  asr: 'M12 6.6a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6z',
  maghrib: 'M4.2 17a7.8 7.8 0 0 1 15.6 0z',
  isha: 'M16.9 12.9A6.4 6.4 0 1 1 10.4 3.6a5.2 5.2 0 0 0 6.5 9.3z',
};
const FULL = PRAYERS.length;

/** Неделя намазов: день столбцом, сверху вниз солнце идёт от рассвета к ночи. Нажал, и отметка встала или снялась. */
export function Suns({ days, prayed, today, soon, onMark }) {
  return (
    <div className="suns" role="group" aria-label="Намазы недели">
      {days.map((day, i) => {
        const done = prayed.get(day) ?? [];
        return (
          <div key={day} className={`${done.length === FULL ? 'whole' : ''}${day > today ? ' ahead' : ''}`}>
            {PRAYERS.map(([id, name]) => {
              const on = done.includes(id), early = !on && day === today && soon.includes(id);
              return (
                <button key={id} data-deed="silent" className={on ? 'on' : early ? 'soon' : ''} disabled={day > today || early} aria-pressed={on} aria-label={`${WEEKDAYS[i]}, ${name}`} onClick={() => onMark(day, id, !on)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path className="edge" d="M3 20h18" /><path d={DISCS[id]} /><motion.path className="lit" d={DISCS[id]} initial={false} animate={{ scale: on ? 1 : 0 }} transition={SPRING} /></svg>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
