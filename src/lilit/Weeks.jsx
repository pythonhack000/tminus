import { useState } from 'react';
import { motion } from 'motion/react';
import { GOAL, dayKey, fmtDate, num } from './data.js';
import { weeksOf } from './weeks.js';
import { GLIDE, haptic } from './ui.jsx';

const DAYS = 7, STEP_S = 0.045, FLOOR = 0.02;
const share = (v, top) => Math.max(v / top, FLOOR);

/** Путь к цели неделями: контур сколько надо, штриховка сколько пришло. Нажал на неделю, и под графиком она словами. */
export function Weeks({ incomes, saved }) {
  const [picked, setPicked] = useState(null);
  const weeks = weeksOf(incomes, { tjs: GOAL.tjs, by: dayKey(GOAL.by) }, saved, dayKey(Date.now()));
  const top = Math.max(...weeks.flatMap(w => [w.got, w.need]), 1), week = weeks.find(w => w.from === picked) ?? weeks.find(w => w.state === 'now') ?? weeks.at(-1);
  const words = week.state === 'now' ? 'Эта неделя' : `${fmtDate(`${week.from}T12:00:00+05:00`)} – ${fmtDate(`${week.until}T12:00:00+05:00`)}`;
  const tail = week.state === 'past' ? (week.got ? 'прошла' : 'пусто') : week.got >= week.need ? 'взята' : `${num((week.need - week.got) / DAYS)} в день`;
  return (
    <>
      <div className="weeks" role="group" aria-label="Недели до цели">
        {weeks.map((w, i) => (
          <button key={w.from} data-deed="silent" className={`${w.state}${w === week ? ' on' : ''}`} aria-pressed={w === week} aria-label={`${fmtDate(`${w.from}T12:00:00+05:00`)}: ${num(w.got)}${w.need ? ` из ${num(w.need)}` : ''}`} onClick={() => { haptic('select'); setPicked(w.from); }}>
            {w.need > 0 && <i className="needed" style={{ height: `${share(w.need, top) * 100}%` }} />}
            <motion.i className={w.got ? 'pat1' : 'dry'} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, delay: i * STEP_S, ease: GLIDE }} style={{ height: `${share(w.got, top) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="quota"><b>{words}: {num(week.got)}{week.need > 0 && ` из ${num(week.need)}`}</b><span>{tail}</span></p>
    </>
  );
}
