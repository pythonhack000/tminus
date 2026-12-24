import { AnimatePresence, motion, useMotionTemplate, useTransform } from 'motion/react';
import { verdict } from './fit.js';
import { I, SOFT, SPRING } from './ui.jsx';

export const ARM = 110;
const OPTS = [['no', 'нахуй'], ['later', 'потом'], ['yes', 'беру']];
const LEAN = { yes: [260, 1000, 50, 112], no: [1000, 260, 112, 50], later: [300, 300, 60, 60] };

// Слово тяжелеет и расширяется, пока карту тянут в его сторону; противоположное худеет.
function Word({ id, v, label, on, dragX, disabled, onPick }) {
  const [wl, wr, dl, dr] = LEAN[v];
  const w0 = on ? 880 : 470;
  const d0 = on ? 68 : 92;
  const wght = useTransform(dragX, [-ARM, 0, ARM], [wl, w0, wr]);
  const wdth = useTransform(dragX, [-ARM, 0, ARM], [dl, d0, dr]);
  const fvs = useMotionTemplate`'wght' ${wght}, 'wdth' ${wdth}`;
  return (
    <button className={`vword ${v}${on ? ' on' : ''}`} disabled={disabled} onClick={() => onPick(v)}
      aria-label={on ? `${label}, так советует Лилит` : label}>
      {on && <motion.span layoutId={`vslab-${id}`} className="vslab" transition={SPRING} />}
      <motion.span className="vl" style={{ fontVariationSettings: fvs }}>{label}</motion.span>
    </button>
  );
}

// Под стопкой приговор: Лилит уже выбрала и объясняет в днях, ты соглашаешься или споришь.
// Взял карточку, и на том же месте видно, куда она делась и с чего начать.
export function Verdict({ id, item, now, dragX, onPick, undo, taken }) {
  const pick = item ? verdict(item, now) : null;
  return (
    <div className="verdict">
      <div className="vwords" role="group" aria-label="Решение по карточке">
        {OPTS.map(([v, l]) => <Word key={v} id={id} v={v} label={l} on={pick?.v === v} dragX={dragX} disabled={!item} onPick={onPick} />)}
      </div>
      <div className="vwhy">
        <AnimatePresence mode="popLayout" initial={false}>
          {taken ? (
            <motion.button key={`took${taken.id}`} className="took" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SOFT} onClick={taken.open}>
              <span><b>Взял. Первый шаг:</b> {taken.step}</span><I.arrow />
            </motion.button>
          ) : pick && (
            <motion.span key={item.id} className="vtext" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SOFT}>
              <b>Л</b>{pick.why}
            </motion.span>
          )}
        </AnimatePresence>
        {undo && <button className="vundo" onClick={undo.fn} aria-label={`Вернуть ${undo.label}`}><I.undo /></button>}
      </div>
    </div>
  );
}
