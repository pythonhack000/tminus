import { AnimatePresence, motion } from 'motion/react';
import { trainedOn } from '../../supabase/functions/_shared/sets';
import { LINES } from '../life/voice';
import { I, SOFT } from './ui.jsx';

/** Что он сегодня тренировал, его же словами: наговорил ей, и оно тут. Ткнул в кадр, и записи нет. */
export function Trained({ drills, today, onDrop }) {
  const rows = trainedOn(drills, today);
  return (
    <AnimatePresence initial={false}>
      {rows.length > 0 && (
        <motion.section key="sport" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SOFT} style={{ overflow: 'hidden' }}>
          <h2 className="part">Спорт</h2>
          <ul className="tasks">
            <AnimatePresence initial={false}>
              {rows.map(d => (
                <motion.li key={d.id} layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SOFT} className="task trained">
                  <button className="taskbox" aria-label={`${d.words}: убрать`} data-deed="drop" onClick={() => onDrop(d.id)}><i><I.body /></i></button>
                  <b>{d.words}</b>
                  <span className="taskn">{d.spot === 'body' ? 'тренировка' : LINES.move.part[d.spot]}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
