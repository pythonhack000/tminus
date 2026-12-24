import { motion } from 'motion/react';
import { LINES } from '../life/voice';
import { FRAME, things } from './Day.jsx';
import { groupOf, monthsIn, weeksIn } from './heap.js';
import { I, SPRING } from './ui.jsx';

export const GROUP_NAMES = { ...LINES.move.spheres, won: 'Победы', idea: 'Мысли' };
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const DROP_MS = 14, NEXT_MS = 45, LAST_DROP_MS = 520; // кадр за кадром, башня за башней, но не дольше этого
const late = (column, i) => ({ animationDelay: `${column * NEXT_MS + Math.min(i * DROP_MS, LAST_DROP_MS)}ms` });
const dim = (only, kind) => (only && only !== groupOf(kind) ? ' dim' : '');
// Победа ложится в основание: на ней стоит всё остальное.
const stacked = scenes => [...scenes].sort((a, b) => (b.kind === 'won') - (a.kind === 'won') || a.at - b.at);

/** Месяц: куча кадров на каждую неделю. Нажал на неделю и упал в неё. */
export function Month({ from, until, today, scenes, taken, only, onWeek }) {
  return (
    <div className="heap" role="group" aria-label="Недели месяца">
      {weeksIn(from, until, scenes).map((w, c) => {
        const last = Number(w.until.slice(8)) - 1 || new Date(Date.parse(w.until) - 1).getUTCDate();
        return (
          <button key={w.from} data-deed="tab" disabled={w.from > today} className={`${taken(w.from) ? 'taken' : ''}${w.from <= today && today < w.until ? ' now' : ''}`} aria-label={`${Number(w.from.slice(8))}–${last}: ${things(w.scenes.length)}`} onClick={e => onWeek(w.from, e.currentTarget)}>
            <span className="bricks" aria-hidden="true">
              {stacked(w.scenes).map((s, i) => { const Icon = FRAME[s.kind]; return <i key={s.kind + s.at} className={`${s.kind === 'won' ? 'cup' : ''}${dim(only, s.kind)}`} style={late(c, i)}><Icon /></i>; })}
            </span>
            <span>{Number(w.from.slice(8))}–{last}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Год: город, где каждый месяц это башня. */
export function Year({ year, today, scenes, only, onMonth }) {
  return (
    <div className="city" role="group" aria-label="Месяцы года">
      {monthsIn(year, scenes).map((m, c) => (
        <button key={m.id} data-deed="tab" disabled={!m.scenes.length} className={today.startsWith(m.id) ? 'now' : ''} aria-label={`${MONTHS[c]}: ${things(m.scenes.length)}`} onClick={e => onMonth(m.from, e.currentTarget)}>
          <span className="bricks" aria-hidden="true">
            {stacked(m.scenes).map((s, i) => <i key={s.kind + s.at} className={`${s.kind === 'won' ? 'cup' : ''}${dim(only, s.kind)}`} style={late(c, i)}>{s.kind === 'won' && <I.cup />}</i>)}
          </span>
          <span>{MONTHS[c]}</span>
        </button>
      ))}
    </div>
  );
}

const SMALL = 20, GROWS = 32;
/** Чем жил: чем больше сделал, тем крупнее слово. Нажал, и в куче остались только эти кадры. */
export function Lived({ groups, only, onOnly }) {
  return (
    <ul className="lived">
      {groups.map(g => (
        <motion.li key={g.id} layout="position" transition={SPRING}>
          <button data-deed="silent" aria-pressed={only === g.id} className={only && only !== g.id ? 'dim' : ''} style={{ fontSize: SMALL + GROWS * g.size }} onClick={() => onOnly(only === g.id ? null : g.id)}>
            <span>{GROUP_NAMES[g.id]}</span><em>{g.n}</em>
          </button>
        </motion.li>
      ))}
    </ul>
  );
}
