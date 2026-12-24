import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { GOAL, TZ, dayKey, num } from './data.js';
import { haptic } from './ui.jsx';
import { mondayOf } from '../../supabase/functions/_shared/moves';

const WEEK_MS = 6048e5, WEEK_DAYS = 7;
const DAY = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: TZ });
const COLS = 28, PUDDLE = 0.05; // пустой бак всё равно с лужей на дне: видно, что его наливают
const PULL = 60, DRAG = 2.4, SPREAD = 900; // упругость столбика, вязкость и то, как волна идёт к соседям
const RISE = 2.2, SWELL = 2.5, SPLASH = 130;

/** Жидкость в баке: столбики на пружинах. Возвращает толчок в точке x (0..1). */
function useLiquid(box, wet, level) {
  const still = useReducedMotion();
  const push = useRef(() => {});
  const goal = useRef(level);
  useEffect(() => {
    if (level > goal.current) push.current(0.5, 2);
    goal.current = level;
  }, [level]);
  useEffect(() => {
    const at = Array(COLS).fill(0), speed = Array(COLS).fill(0);
    let height = still ? goal.current : 0, last = performance.now(), frame = 0;
    const draw = t => {
      const { offsetWidth: w, offsetHeight: h } = box.current, step = w / (COLS - 1), top = h * (1 - height);
      const y = at.map((v, i) => (top + v + (still ? 0 : Math.sin(t / 900 + i * 0.42) * SWELL)).toFixed(1));
      const line = y.slice(1).map((v, i) => `Q${(i * step).toFixed(1)} ${y[i]} ${((i + 0.5) * step).toFixed(1)} ${((Number(y[i]) + Number(v)) / 2).toFixed(1)}`).join('');
      wet.current.style.clipPath = `path("M0 ${y[0]}${line}L${w} ${y[COLS - 1]}V${h}H0Z")`;
    };
    const tick = t => {
      const dt = Math.min((t - last) / 1000, 1 / 30);
      last = t;
      height += (goal.current - height) * Math.min(1, RISE * dt);
      const pull = at.map((v, i) => -PULL * v - DRAG * speed[i] + SPREAD * ((at[i - 1] ?? v) + (at[i + 1] ?? v) - 2 * v));
      pull.forEach((a, i) => { speed[i] += a * dt; });
      speed.forEach((v, i) => { at[i] += v * dt; });
      draw(t);
      frame = requestAnimationFrame(tick);
    };
    push.current = (x, force = 1) => { speed.forEach((_, i) => { speed[i] += force * SPLASH * Math.exp(-(((i / (COLS - 1) - x) * 7) ** 2)); }); };
    if (still) { draw(0); return undefined; }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [box, wet, still]);
  return push;
}

/** Цель по деньгам: сколько осталось, сколько есть и сколько надо за эту неделю. */
export function Tank({ saved, week }) {
  const box = useRef(null), wet = useRef(null);
  const part = Math.min(saved / GOAL.tjs, 1), rest = Math.max(GOAL.tjs - saved, 0);
  const push = useLiquid(box, wet, Math.max(part, PUDDLE));
  const by = DAY.format(new Date(GOAL.by));
  const weeks = Math.max(1, Math.ceil((new Date(GOAL.by).getTime() - new Date(`${mondayOf(dayKey(Date.now()))}T00:00:00+05:00`).getTime()) / WEEK_MS));
  const quota = (rest + week) / weeks;
  const words = (
    <>
      <span>{rest ? 'Осталось заработать' : 'Цель взята'}</span>
      <b>{num(rest || saved)}</b>
      <span>сомони до {by}</span>
      <em>{num(saved)} из {num(GOAL.tjs)} уже есть</em>
    </>
  );
  const touch = e => {
    const r = box.current.getBoundingClientRect();
    push.current((e.clientX - r.left) / r.width, e.type === 'pointerdown' ? 1 : 0.12);
    if (e.type === 'pointerdown') haptic('light');
  };
  return (
    <section className="goal">
      <div ref={box} className="tank" onPointerDown={touch} onPointerMove={e => { if (e.buttons) touch(e); }}>
        <div className="tankwords">{words}</div>
        <div ref={wet} className="tankwords wet" aria-hidden="true">{words}</div>
      </div>
      {rest > 0 && <p className="quota"><b>За эту неделю {num(week)} из {num(quota)}</b> {week >= quota ? 'Норма взята, дальше в запас.' : `Держи так каждую неделю и к ${by} соберёшь. Это ${num(quota / WEEK_DAYS)} в день.`}</p>}
    </section>
  );
}
