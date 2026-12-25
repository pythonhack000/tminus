import { dayKey } from './data.js';
import { I } from './ui.jsx';
import { CLIPS } from './content.js';
import { launchData } from '../life/telegram';
import { episode, posted, season } from '../../supabase/functions/_shared/moves';
import { LINES } from '../life/voice';

const SUNDAY = 6;

/** Серия недели: три куска, которые надо снять. Кружок в боте закрывает кусок сам. */
export function Reel({ board, now, onShot, onPost }) {
  const ep = episode(board, now), run = season(board, now);
  const shot = Math.min(ep.scenes.filter(s => s.kind === 'film').length, CLIPS);
  const sunday = (new Date(`${dayKey(now)}T00:00:00Z`).getUTCDay() + 6) % 7 === SUNDAY;
  const due = sunday ? ep.n : ep.n - 1;
  const waits = (sunday ? ep.scenes.length : due > 0 && ep.before) && !posted(board, now);
  const chat = launchData() && window.Telegram?.WebApp;
  return (
    <section>
      <div className="parthead"><h2 className="part">Серия {ep.n}</h2><span>{shot === CLIPS ? 'снята' : `${shot} из ${CLIPS}`}</span></div>
      <ol className="cuts">
        {LINES.move.shots(ep, run).map((text, i) => <li key={text} className={i < shot ? 'done' : ''}><i>{i < shot ? <I.tick /> : i + 1}</i><span>{text}</span></li>)}
      </ol>
      <div className="btnrow">
        {shot < CLIPS && <button className={`btn${chat ? '' : ' solid'}`} data-deed="tick" onClick={onShot}>Снял</button>}
        {chat && shot < CLIPS && <button className="btn solid" data-deed="silent" onClick={() => chat.close()}>Снять кружок</button>}
        {waits && <button className="btn solid" data-deed="tick" onClick={onPost}>Выложил серию {due}</button>}
      </div>
    </section>
  );
}
