import { useState } from 'react';
import { motion } from 'motion/react';
import { useNow } from '../life/useNow';
import { ask, askedOf, isThinking, useMinds, useTalk } from './minds';
import { SOFT, haptic } from './ui.jsx';

const NAMES = { lilit: 'Лилит', codex: 'Codex', gemini: 'Gemini', deepseek: 'DeepSeek', grok: 'Grok' };

const silence = (who, talk, thinking) => (!thinking || talk.words[who]?.lost ? 'Молчит, сука.' : who === 'lilit' && talk.to === 'all' ? 'Слушаю остальных, потом скажу, кто из них пиздит.' : 'Думает…');

function Answers({ talk, thinking }) {
  return (
    <div className="minds" aria-live="polite">
      <p className="askedq">{talk.q}</p>
      {askedOf(talk).map(who => {
        const text = talk.words[who]?.text;
        return (
          <motion.div layout="position" key={who} className={`mind${who === 'lilit' ? ' hers' : ''}`} transition={SOFT}>
            <b>{NAMES[who]}</b>
            <motion.p key={text ? 'said' : 'wait'} className={text ? '' : 'mute'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
              {text || silence(who, talk, thinking)}
            </motion.p>
          </motion.div>
        );
      })}
    </div>
  );
}

/** Вопрос прямо с карточки. Мозги живут на маке, поэтому, когда он спит, спрашивать некого. */
export function Ask({ about, facts, quick }) {
  const talk = useTalk(about), there = useMinds(), now = useNow().getTime();
  const [q, setQ] = useState('');
  const thinking = !!talk && isThinking(talk, now);
  const go = to => { haptic('medium'); ask(about, facts, to, q.trim()); setQ(''); };
  return (
    <>
      <div className="sec">Спросить</div>
      {talk && <Answers talk={talk} thinking={thinking} />}
      {!there && <p className="mute">Мозги живут на маке, а он спит. Разбуди его, и спрошу.</p>}
      {there && !thinking && (
        <>
          <textarea className="field askfield" rows={2} aria-label="Вопрос" value={q} onChange={e => setQ(e.target.value)} placeholder="Что тебя тут ебёт?" />
          {q.trim() ? (
            <div className="btnrow">
              <button className="btn" onClick={() => go('lilit')}>Лилит</button>
              <button className="btn solid" onClick={() => go('all')}>Всех пятерых</button>
            </div>
          ) : (
            <div className="opt">{quick.map(w => <button key={w} onClick={() => { haptic('select'); setQ(w); }}>{w}</button>)}</div>
          )}
        </>
      )}
    </>
  );
}
