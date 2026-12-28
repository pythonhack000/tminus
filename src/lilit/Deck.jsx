import { useEffect, useRef, useState } from 'react';
import { animate, motion, useAnimate, useMotionTemplate, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { GLIDE, SOFT, SPRING, haptic, useFly } from './ui.jsx';
import { tease } from './creature.js';
import { ARM } from './Verdict.jsx';

// Вниз карту тянут короче, чем вбок: палец у нижнего края, а под стопкой среднее слово.
const ARM_DOWN = 96;
const FLICK_V = 600, FLICK_MIN = 40;
const AT_REST = { fontVariationSettings: "'wght' 820, 'wdth' 66" };
const BEHIND = 11; // на столько каждая задняя карта торчит из-под передней
const PIVOT = 0.9, WORD_BELOW = 51; // точка, к которой карта сжимается (transform-origin в styles.css); от её края до середины слова под стопкой
const KEYS = { ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'down' };

/** Решение, которое пришло не пальцем: словом под стопкой или стрелкой на клавиатуре. */
export function useCommand(on) {
  const [cmd, setCmd] = useState(null);
  const order = dir => setCmd({ dir, n: Date.now() });
  useEffect(() => {
    if (!on) return undefined;
    const key = e => {
      if (e.target.closest('input,textarea') || !KEYS[e.key]) return;
      e.preventDefault();
      order(KEYS[e.key]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [on]);
  return [cmd, order, () => setCmd(null)];
}

function TopCard({ item, face, ways, x, cmd, onDecide, onOpen, reveal }) {
  const [scope, animateEl] = useAnimate();
  const fly = useFly();
  const y = useMotionValue(BEHIND);
  const rotate = useTransform(x, [-240, 0, 240], [-8, 0, 8]);
  const wght = useTransform(x, [-170, 0, 170], [200, 820, 1000]);
  const wdth = useTransform(x, [-170, 0, 170], [28, 66, 100]);
  const leadFvs = useMotionTemplate`'wght' ${wght}, 'wdth' ${wdth}`;
  const right = useTransform(x, [24, ARM], [0, 1]);
  const left = useTransform(x, [-ARM, -24], [1, 0]);
  const down = useTransform(y, [24, ARM_DOWN], [0, 1]);
  const rightScale = useTransform(right, [0, 1], [0.72, 1]);
  const leftScale = useTransform(left, [0, 1], [0.72, 1]);
  const downScale = useTransform(down, [0, 1], [0.72, 1]);
  const [inv, setInv] = useState(false);
  const busy = useRef(false);
  const moved = useRef(false);
  const armed = useRef(false);

  useMotionValueEvent(x, 'change', v => {
    reveal.set(Math.min(1, Math.abs(v) / ARM));
    const on = Math.abs(v) > ARM;
    if (on !== armed.current) { armed.current = on; if (on) haptic('select'); }
  });

  // x и y держит и жест: ждём только scale и opacity, их никто не перебьёт.
  const go = async dir => {
    if (busy.current) return;
    busy.current = true;
    tease(dir === 'down' ? 'later' : dir);
    const el = scope.current, { to, say } = ways[dir];
    if (dir !== 'down') setInv(true); // вниз она ныряет в слово под стопкой своим лицом, белеть ей незачем
    animate(reveal, 1, { duration: 0.34 });
    if (dir === 'right') {
      haptic('medium');
      animate(x, 0, SOFT);
      await animateEl('.face', { opacity: 0 }, { duration: 0.16 });
      if (to) fly(el, to, say);
      const squash = SPRING, away = { duration: 0.4, ease: GLIDE };
      animate(y, -140, squash);
      await animateEl(el, { scaleY: 0.12 }, squash);
      animate(y, -330, away);
      await animateEl(el, { scaleX: 0.36, opacity: 0 }, away);
    } else if (dir === 'down') {
      haptic('light');
      animate(x, 0, SOFT);
      fly(el, to, say);
      const sink = { duration: 0.56, ease: GLIDE };
      animate(y, el.offsetHeight * (1 - PIVOT) + WORD_BELOW, sink);
      await animateEl(el, { scale: 0.08, opacity: [1, 1, 0] }, { ...sink, opacity: { ...sink, times: [0, 0.7, 1] } });
    } else {
      haptic('light');
      await animateEl('.face', { opacity: 0 }, { duration: 0.16 });
      await animateEl(el, { scaleY: 0.006 }, { duration: 0.3, ease: GLIDE });
      const fall = { duration: 0.56, ease: [0.5, 0, 0.75, 0.6] };
      animate(y, 640, fall);
      await animateEl(el, { opacity: 0.3 }, fall);
    }
    onDecide(item, dir);
  };

  useEffect(() => { x.set(0); reveal.set(0); animate(y, 0, SOFT); }, [x, y, reveal]);
  useEffect(() => { if (cmd) go(cmd.dir); }, [cmd]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.article ref={scope} data-hold={item.id} className={`card top${inv ? ' inv' : ''}`} style={{ x, y, rotate, zIndex: 10 }}
      initial={{ scale: 0.95 }} animate={{ scale: 1 }} transition={SOFT}
      drag dragDirectionLock dragMomentum={false} dragConstraints={{ top: 0 }} dragElastic={{ top: 0.06 }}
      onDragStart={() => { moved.current = true; }}
      onDragEnd={(_, info) => {
        const { x: dx, y: dy } = info.offset, { x: vx, y: vy } = info.velocity;
        const falls = dy > Math.abs(dx);
        if (falls && (dy > ARM_DOWN || (vy > FLICK_V && dy > FLICK_MIN))) go('down');
        else if (!falls && (Math.abs(dx) > ARM || (Math.abs(vx) > FLICK_V && Math.abs(dx) > FLICK_MIN))) go((Math.abs(dx) > ARM ? dx : vx) > 0 ? 'right' : 'left');
        else { animate(x, 0, SPRING); animate(y, 0, SPRING); }
        setTimeout(() => { moved.current = false; }, 0);
      }}
      onClick={() => { if (!moved.current && !busy.current) onOpen(item, scope.current); }}
      aria-label={item.t}>
      {face(item, { leadStyle: { fontVariationSettings: leadFvs }, x })}
      <div className="stamps" aria-hidden="true">
        <motion.span className="stamp" style={{ opacity: right, scale: rightScale }}>{ways.right.stamp}</motion.span>
        <motion.span className="stamp" style={{ opacity: left, scale: leftScale }}>{ways.left.stamp}</motion.span>
        <motion.span className="stamp" style={{ opacity: down, scale: downScale }}>{ways.down.stamp}</motion.span>
      </div>
    </motion.article>
  );
}

/**
 * Стопка карт: вправо, влево, вниз. Берёт всё место, что осталось на экране.
 * face(item, { leadStyle, x }) рисует карту; ways говорит, что написано на штампе каждой стороны и куда улетает слово.
 */
export function Deck({ items, face, ways, x, cmd, onDecide, onOpen, emptyText }) {
  const [top, ...rest] = items;
  const reveal = useMotionValue(0);
  return (
    <div className="deck">
      {!top && <div className="empty"><p>{emptyText}</p></div>}
      {rest.slice(0, 2).reverse().map((it, i, arr) => {
        const depth = arr.length - i;
        return (
          <motion.article key={it.id} className="card" aria-hidden="true"
            animate={{ scale: 1 - depth * 0.05, y: depth * BEHIND }} transition={SOFT} style={{ zIndex: 5 - depth }}>
            <motion.div className="face" style={{ opacity: depth === 1 ? reveal : 0 }}>{face(it, { leadStyle: AT_REST })}</motion.div>
          </motion.article>
        );
      })}
      {top && <TopCard key={top.id} item={top} face={face} ways={ways} x={x} cmd={cmd} onDecide={onDecide} onOpen={onOpen} reveal={reveal} />}
    </div>
  );
}
