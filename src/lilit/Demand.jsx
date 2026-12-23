import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { I, Num, SPRING, haptic } from './ui.jsx';
import { SlideConfirm } from './controls.jsx';

// С трёх «заплачу» база пускает идею в подачу; раньше она откажет.
export const NEED_YES = 3;
const LAUNCH = [['2 недели', 14], ['месяц', 30], ['2 месяца', 60]];
const DAY_MS = 864e5;
const MANY = 999;

function Counter({ label, value, max = MANY, onChange }) {
  const step = by => () => { haptic('select'); onChange(value + by); };
  const tap = { whileTap: { scale: 0.86 }, transition: SPRING };
  return (
    <div className="line counter">
      <span className="grow">{label}</span>
      <motion.button {...tap} className="vundo" disabled={value <= 0} onClick={step(-1)} aria-label={`${label}: убрать`}><I.minus /></motion.button>
      <Num value={value} wght={820} wdth={70} />
      <motion.button {...tap} className="vundo" disabled={value >= max} onClick={step(1)} aria-label={`${label}: добавить`}><I.plus /></motion.button>
    </div>
  );
}

export function Demand({ idea, onCount, onBuild }) {
  const [days, setDays] = useState(30);
  const slide = useRef(null);
  const { asked, yes } = idea;
  return (
    <>
      <div className="sec">Спрос</div>
      <Counter label="Спросил людей" value={asked} onChange={n => onCount(n, Math.min(yes, n))} />
      <Counter label="Готовы платить" value={yes} max={asked} onChange={n => onCount(asked, n)} />
      {yes < NEED_YES ? <p className="sethint">Три «заплачу», и пущу в подачу. Без них ты строишь для себя и своей мамы.</p> : (
        <>
          <div className="sec">Запуск через</div>
          <div className="opt" style={{ marginBottom: 14 }}>
            {LAUNCH.map(([l, d]) => <button key={d} className={days === d ? 'on' : ''} onClick={() => { haptic('select'); setDays(d); }}>{l}</button>)}
          </div>
          <SlideConfirm label="Протяни, если строишь" doneLabel="Строим" btnRef={slide} onConfirm={() => onBuild(Date.now() + days * DAY_MS, slide.current)} />
        </>
      )}
    </>
  );
}
