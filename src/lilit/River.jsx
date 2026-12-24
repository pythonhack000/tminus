import { AnimatePresence, motion } from 'motion/react';
import { TZ, num } from './data.js';
import { WIDE, arms } from './river.js';
import { GLIDE, Glyph, I, Num, SOFT, SPRING, haptic } from './ui.jsx';

const IN_H = 64, OUT_H = 54;
const SHORT = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: TZ });
const shortOf = month => SHORT.format(new Date(`${month}-15T12:00:00+05:00`)).replace('.', '');
const TONES = [1, 0.66, 0.44, 0.28, 0.18];

/** Рукава текут сверху вниз: сперва верхние, потом русло, потом нижние. */
function Arms({ parts, height, isInlet, only }) {
  return (
    <svg className="arms" viewBox={`0 0 ${WIDE} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {arms(parts, height, isInlet).map((p, i) => (
        <motion.path key={p.id} initial={{ d: p.d, clipPath: 'inset(0 0 100% 0)' }} animate={{ d: p.d, clipPath: 'inset(0 0 0% 0)' }}
          transition={{ d: SOFT, clipPath: { duration: 0.6, ease: GLIDE, delay: isInlet ? i * 0.08 : 0.5 } }}
          style={{ fillOpacity: only && only !== p.id ? 0.1 : TONES[isInlet ? i : p.id === 'left' ? 0 : 1] }} />
      ))}
    </svg>
  );
}

export function River({ month, flow, name, shown, unit, icons, only, onOnly, onUnit, onOutlet }) {
  const dry = !flow.total;
  return (
    <section className={`river${dry ? ' dry' : ''}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={month} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          {!dry && (
            <>
              <div className="ends" style={{ '--n': flow.sources.length }}>
                {flow.sources.map(s => (
                  <button key={s.id} data-deed="silent" aria-pressed={only === s.id} className={only && only !== s.id ? 'dim' : ''} onClick={() => { haptic('select'); onOnly(only === s.id ? null : s.id); }}>
                    <Glyph icon={icons[s.id]} /><span>{s.id}</span><b>{num(s.v)}</b>
                  </button>
                ))}
              </div>
              <Arms parts={flow.sources} height={IN_H} isInlet only={only} />
            </>
          )}
          <button className="bed" data-total data-deed="silent" onClick={onUnit} aria-label={`${name}: ${shown} ${unit}. Поменять валюту`}>
            <Num value={shown} /><span>{dry ? `${unit}, ${name.toLowerCase()} пока сухой` : `${unit} за ${name.toLowerCase()}`} <I.swap /></span>
          </button>
          {!dry && (
            <>
              <Arms parts={flow.outlets} height={OUT_H} />
              <div className="ends" style={{ '--n': flow.outlets.length }}>
                {flow.outlets.map(o => (
                  <button key={o.id} onClick={() => { haptic('select'); onOutlet(o.id); }}><b>{num(o.v)}</b><span>{o.id === 'invest' ? 'вложил' : 'на руках'}</span></button>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/** Полгода рядом: столбик это месяц, нажал и смотришь его реку. */
export function Months({ months, value, onPick }) {
  const most = Math.max(...months.map(m => m.total), 1);
  return (
    <div className="months" role="group" aria-label="Месяцы">
      {months.map(m => (
        <button key={m.id} data-deed="tab" aria-pressed={m.id === value} className={m.id === value ? 'on' : ''} aria-label={`${shortOf(m.id)}: ${num(m.total)}`} onClick={() => { haptic('select'); onPick(m.id); }}>
          <i><motion.b initial={{ scaleY: 0 }} animate={{ scaleY: Math.max(m.total / most, 0.02) }} transition={SPRING} /></i><span>{shortOf(m.id)}</span>
        </button>
      ))}
    </div>
  );
}
