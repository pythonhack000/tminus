import { motion } from 'motion/react';
import { LINES } from '../life/voice';
import { things } from './Day.jsx';
import { PRAYERS_A_DAY } from '../../supabase/functions/_shared/moves';
import { groupOf, monthsIn } from './months.js';
import { I, SPRING } from './ui.jsx';

export const GROUP_NAMES = { ...LINES.move.spheres, won: 'Победы', idea: 'Мысли' };
export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const FULL_DAY = 4, NEXT_MS = 12, NEXT_MONTH_MS = 40;
const weekday = day => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Сетка месяца. Что лежит в клетке дня, решает тот, кто её рисует. */
export function DayGrid({ days, today, day, label, cell, off, onDay }) {
  return (
    <div className="month" role="group" aria-label="Дни месяца">
      {WEEKDAYS.map(d => <span key={d} className="monthday">{d}</span>)}
      {days.map((d, i) => (
        <button key={d} data-deed="silent" style={{ gridColumn: i ? undefined : weekday(d) + 1, '--late': `${i * NEXT_MS}ms` }} className={`${d === day ? 'on' : ''}${d === today ? ' now' : ''}`}
          aria-pressed={d === day} disabled={off?.(d)} aria-label={`${Number(d.slice(8))}: ${label(d)}`} onClick={() => onDay(d)}>
          {cell(d)}
        </button>
      ))}
    </div>
  );
}

/** Уровень в стакане поднимается снизу. */
export const Level = ({ part }) => part > 0 && <i className="level" style={{ '--part': part }} />;

/** Месяц: день наливается делами, а когда выбран намаз, то намазами. */
export function Month({ days, by, prayed, today, day, only, onDay }) {
  const own = d => (by.get(d) ?? []).filter(s => !only || groupOf(s.kind) === only);
  const partOf = (d, all) => (only === 'pray' ? (prayed.get(d)?.length ?? 0) / PRAYERS_A_DAY : Math.min(all.length / FULL_DAY, 1));
  return (
    <DayGrid days={days} today={today} day={day} off={d => d > today} label={d => things(own(d).length)} onDay={onDay}
      cell={d => { const all = own(d); return <><Level part={partOf(d, all)} /><b>{all.some(s => s.kind === 'won') ? <I.cup /> : Number(d.slice(8))}</b></>; }} />
  );
}

/** Год: двенадцать стаканов, полный у самого рабочего месяца. */
export function Year({ year, today, scenes, prayedIn, only, onMonth }) {
  const months = monthsIn(year, scenes.filter(s => !only || groupOf(s.kind) === only)).map((m, i, all) => ({ ...m, n: only === 'pray' ? prayedIn(m.from, all[i + 1]?.from ?? `${Number(year) + 1}-01-01`) : m.scenes.length }));
  const most = Math.max(...months.map(m => m.n), 1);
  return (
    <div className="year" role="group" aria-label="Месяцы года">
      {months.map((m, i) => {
        const { n } = m;
        return (
          <button key={m.id} data-deed="tab" style={{ '--late': `${i * NEXT_MONTH_MS}ms` }} disabled={m.id > today.slice(0, 7)} className={today.startsWith(m.id) ? 'now' : ''} aria-label={`${MONTHS[i]}: ${things(n)}`} onClick={e => onMonth(m.from, e.currentTarget)}>
            <span className="glass"><Level part={n / most} />{n > 0 && <b>{n}</b>}{m.scenes.some(s => s.kind === 'won') && <I.cup />}</span>
            {MONTHS[i]}
          </button>
        );
      })}
    </div>
  );
}

const SMALL = 20, GROWS = 32;
/** Чем жил: чем больше сделал, тем крупнее слово. Нажал, и в стаканах осталось только это. */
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
