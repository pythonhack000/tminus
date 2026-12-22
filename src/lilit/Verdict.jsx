import { AnimatePresence, motion, useMotionTemplate, useTransform } from 'motion/react';
import { fit, verdict, WORK_H } from './fit.js';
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

// Под стопкой приговор: Лилит уже выбрала и объясняет в часах, ты соглашаешься или споришь.
export function Verdict({ id, item, now, dragX, onPick, undo }) {
  const pick = item ? verdict(item, now) : null;
  return (
    <div className="verdict">
      <div className="vwords" role="group" aria-label="Решение по карточке">
        {OPTS.map(([v, l]) => <Word key={v} id={id} v={v} label={l} on={pick?.v === v} dragX={dragX} disabled={!item} onPick={onPick} />)}
      </div>
      <div className="vwhy">
        <AnimatePresence mode="popLayout" initial={false}>
          {pick && (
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

export function FitBars({ item, now }) {
  const f = fit(item, now);
  const top = Math.max(f.need, item.dl ? f.avail : 0, 1);
  return (
    <div className="fit">
      <div className="fr"><span>Работы по шагам</span><b>~{Math.round(f.need)} ч</b></div>
      <div className="fb"><motion.i className="pat0" initial={{ scaleX: 0 }} animate={{ scaleX: f.need / top }} transition={{ ...SOFT, delay: 0.15 }} /></div>
      {item.dl ? (
        <>
          <div className="fr"><span>Влезет до дедлайна, по {WORK_H} ч в день</span><b>~{Math.round(f.avail)} ч</b></div>
          <div className="fb"><motion.i className="pat1" initial={{ scaleX: 0 }} animate={{ scaleX: f.avail / top }} transition={{ ...SOFT, delay: 0.3 }} /></div>
        </>
      ) : <div className="fr"><span>Срока нет</span></div>}
      {f.wait > 0 && <div className="fr"><span>И ещё {f.wait} дн ждать, пока люди напишут рекомендации</span></div>}
    </div>
  );
}
