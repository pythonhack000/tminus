import { plural } from './data.js';
import { Mix } from './ui.jsx';

export const inDays = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const WORDS = { work: n => `${inDays(n)} работы`, wait: n => `${inDays(n)} ждать рекомендацию`, free: n => `${inDays(n)} запаса` };
const PAT = { work: 1, wait: 2, free: 'free' };

/** Срок одной полосой: заштрихованное уйдёт на работу, пустое останется в запас. Засечки это шаги со своим днём. */
export function Days({ plan, legend = false }) {
  const { have, short, due } = plan;
  const counts = [['work', plan.work], ['wait', plan.wait], ['free', plan.spare]].filter(([, n]) => n > 0);
  if (!have) return null;
  // Что не влезло до срока, в полосе не рисуется.
  let room = have;
  const parts = counts.map(([k, n]) => { const v = Math.min(n, room); room -= v; return { k, v, pat: PAT[k], label: v }; });
  const said = [...counts.map(([k, n]) => WORDS[k](n)), short && `не хватает: ${inDays(short)}`].filter(Boolean).join(', ');
  return (
    <div className="days">
      <div className="span" role="img" aria-label={said}>
        <Mix parts={parts} />
        {due.map(d => <em key={d} style={{ left: `${((d + 0.5) / have) * 100}%` }} />)}
      </div>
      {legend && <p>{counts.map(([k, n]) => <span key={k}><i className={`pat${PAT[k]}`} />{WORDS[k](n)}</span>)}{short > 0 && <b>Не хватает: {inDays(short)}</b>}</p>}
    </div>
  );
}
