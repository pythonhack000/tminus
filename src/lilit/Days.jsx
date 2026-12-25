import { plural } from './data.js';

const LATE_MS = 22; // клетка за клеткой, вся полоса встаёт за полсекунды
export const inDays = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const WORDS = { work: n => `${inDays(n)} работы`, wait: n => `${inDays(n)} ждать рекомендацию`, free: n => `${inDays(n)} запаса` };

/** Срок, который видно целиком: клетка это день, залитые уйдут на работу. */
export function Days({ plan, legend = false }) {
  const { cells, more, short } = plan;
  const counts = [['work', plan.work], ['wait', plan.wait], ['free', plan.spare]].filter(([, n]) => n > 0);
  const said = [...counts.map(([k, n]) => WORDS[k](n)), short && `не хватает: ${inDays(short)}`].filter(Boolean).join(', ');
  return (
    <div className="days">
      <div className="dayrow" role="img" aria-label={said}>
        {cells.map((c, i) => <i key={i} className={c} style={{ animationDelay: `${i * LATE_MS}ms` }} />)}
        {more > 0 && <em>+{more}</em>}
      </div>
      {legend && <p>{counts.map(([k, n]) => <span key={k}><i className={k} />{WORDS[k](n)}</span>)}{short > 0 && <b>Не хватает: {inDays(short)}</b>}</p>}
    </div>
  );
}
