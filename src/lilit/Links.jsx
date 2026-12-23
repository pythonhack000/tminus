import { createContext, useContext } from 'react';
import { motion } from 'motion/react';
import { linksOf, placeOf } from './links.js';
import { Glyph, I, SPRING, haptic } from './ui.jsx';

// Переход к вещи из другого раздела. Вторым идёт место, куда вернёт «Назад» Телеграма.
export const GoCtx = createContext(() => {});
export const useGo = () => useContext(GoCtx);

function useLinks(st, kind, id) {
  const go = useGo();
  return linksOf(st, kind, id).map(l => ({ ...l, open: () => { haptic('select'); go(l.to, placeOf(st, kind, id)); } }));
}

export function Links({ st, kind, id }) {
  const links = useLinks(st, kind, id);
  if (!links.length) return null;
  return (
    <>
      <div className="sec">Связано</div>
      <div className="chain">
        {links.map((l, i) => (
          <motion.button key={l.to.tab + l.to.id} className="link" onClick={l.open}
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.08 + i * 0.05 }}>
            <Glyph icon={l.icon} />
            <span className="grow"><b>{l.t}</b><span className="sub">{l.sub}</span></span>
            <I.arrow />
          </motion.button>
        ))}
      </div>
    </>
  );
}

// То же в строке списка: откуда взялись эти деньги.
export function LinkChips({ st, kind, id }) {
  return useLinks(st, kind, id).map(l => {
    const Icon = I[l.icon];
    return <button key={l.to.tab + l.to.id} className="tofile in" onClick={l.open}><Icon /><span className="in1">{l.t}</span></button>;
  });
}
