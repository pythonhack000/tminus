import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionTemplate, useTransform } from 'motion/react';
import { verdict } from './fit.js';
import { I, SOFT, SPRING } from './ui.jsx';

export const ARM = 110;
const LEAN = { right: [260, 1000, 50, 112], left: [1000, 260, 112, 50], down: [300, 300, 60, 60] };
const WORDS = [['left', 'нахуй'], ['down', 'потом'], ['right', 'беру']];
export const DIR = { yes: 'right', no: 'left', later: 'down' };

// Слово тяжелеет и расширяется, пока карту тянут в его сторону; противоположное худеет.
function Word({ id, dir, label, on, dragX, disabled, onPick }) {
  const [wl, wr, dl, dr] = LEAN[dir];
  const w0 = on ? 880 : 470;
  const d0 = on ? 68 : 92;
  const wght = useTransform(dragX, [-ARM, 0, ARM], [wl, w0, wr]);
  const wdth = useTransform(dragX, [-ARM, 0, ARM], [dl, d0, dr]);
  const fvs = useMotionTemplate`'wght' ${wght}, 'wdth' ${wdth}`;
  return (
    <button className={`vword ${dir}${on ? ' on' : ''}`} disabled={disabled} onClick={() => onPick(dir)}
      aria-label={on ? `${label}, так советует Лилит` : label}>
      {on && <motion.span layoutId={`vslab-${id}`} className="vslab" transition={SPRING} />}
      <motion.span className="vl" style={{ fontVariationSettings: fvs }}>{label}</motion.span>
    </button>
  );
}

const TAKEN_MS = 7000;
/** Только что взятое: повисит под стопкой и уйдёт само. */
export function useTaken() {
  const [taken, setTaken] = useState(null);
  useEffect(() => {
    if (!taken) return undefined;
    const id = setTimeout(() => setTaken(null), TAKEN_MS);
    return () => clearTimeout(id);
  }, [taken]);
  return [taken, setTaken];
}

/**
 * Три слова под стопкой: они же стороны, куда карту бросают. Ниже одна строка: почему так, или куда делась взятая.
 * pick: слово, которое советует Лилит. taken: { id, said, step, open }.
 */
export function Choice({ id, words = WORDS, item, pick, why, dragX, onPick, undo, taken }) {
  return (
    <div className="verdict">
      <div className="vwords" role="group" aria-label="Решение по карточке">
        {words.map(([dir, l]) => <Word key={dir} id={id} dir={dir} label={l} on={pick === dir} dragX={dragX} disabled={!item} onPick={onPick} />)}
      </div>
      <div className="vwhy">
        <AnimatePresence mode="popLayout" initial={false}>
          {taken ? (
            <motion.button key={`took${taken.id}`} className="took" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SOFT} onClick={taken.open}>
              <span><b>{taken.said}</b> {taken.step}</span><I.arrow />
            </motion.button>
          ) : item && why && (
            <motion.span key={item.id} className="vtext" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SOFT}>
              <b>Л</b>{why}
            </motion.span>
          )}
        </AnimatePresence>
        {undo && <button className="vundo" onClick={undo.fn} aria-label={`Вернуть ${undo.label}`}><I.undo /></button>}
      </div>
    </div>
  );
}

/** Под стопкой подач приговор: Лилит уже выбрала и объясняет в днях, ты соглашаешься или споришь. */
export function Verdict({ item, now, ...rest }) {
  const { v, why } = item ? verdict(item, now) : {};
  return <Choice item={item} pick={DIR[v]} why={why} {...rest} />;
}
