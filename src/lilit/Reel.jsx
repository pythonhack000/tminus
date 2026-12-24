import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { dayKey } from './data.js';
import { I, SOFT, SPRING, haptic } from './ui.jsx';
import { CLIPS, tipsOf } from './content.js';
import { launchData } from '../life/telegram';
import { episode, posted, season } from '../../supabase/functions/_shared/moves';
import { LINES } from '../life/voice';

const SUNDAY = 6;

/** Серия недели: три вертикальных кадра и как снять тот, до которого дошла очередь. Кружок в боте закрывает кадр сам. */
export function Reel({ board, now, onShot, onPost }) {
  const ep = episode(board, now), run = season(board, now);
  const shot = Math.min(ep.scenes.filter(s => s.kind === 'film').length, CLIPS);
  const [looked, setLooked] = useState(null);
  const at = looked ?? Math.min(shot, CLIPS - 1);
  const sunday = (new Date(`${dayKey(now)}T00:00:00Z`).getUTCDay() + 6) % 7 === SUNDAY;
  const due = sunday ? ep.n : ep.n - 1;
  const waits = (sunday ? ep.scenes.length : due > 0 && ep.before) && !posted(board, now);
  const chat = launchData() && window.Telegram?.WebApp;
  const film = () => { setLooked(null); onShot(); };
  return (
    <section>
      <div className="parthead"><h2 className="part">Серия {ep.n}</h2><span>{shot === CLIPS ? 'снята' : `снято ${shot} из ${CLIPS}`}</span></div>
      <div className="frames">
        {LINES.move.shots(ep, run).map((text, i) => (
          <motion.button key={i} className={`frame${i < shot ? ' done' : ''}${i === at ? ' on' : ''}`} data-deed="silent" aria-pressed={i === at} aria-label={`Кадр ${i + 1}: ${text}`}
            animate={{ y: i === at ? -6 : 0 }} transition={SPRING} onClick={() => { haptic('select'); setLooked(i); }}>
            <b>{i < shot ? <I.tick /> : i + 1}</b><span>{text}</span>
          </motion.button>
        ))}
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.ul key={at} className="tips" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SOFT}>
          {tipsOf(run)[at].map(t => <li key={t}>{t}</li>)}
        </motion.ul>
      </AnimatePresence>
      <div className="btnrow">
        {shot < CLIPS && <button className={`btn${chat ? '' : ' solid'}`} data-deed="tick" onClick={film}>Снял</button>}
        {chat && shot < CLIPS && <button className="btn solid" data-deed="silent" onClick={() => chat.close()}>Снять кружок</button>}
        {waits && <button className="btn solid" data-deed="tick" onClick={onPost}>Выложил серию {due}</button>}
      </div>
    </section>
  );
}
