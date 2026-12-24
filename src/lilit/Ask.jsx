import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useNow } from '../life/useNow';
import { HEARD_MS, ask, askedOf, isHeard, isThinking, useMinds, useTalk } from './minds';
import { fmtDl } from './data.js';
import { SOFT, haptic } from './ui.jsx';

const NAMES = { lilit: 'Лилит', gemini: 'Gemini', deepseek: 'DeepSeek', grok: 'Grok' };

const silence = (who, talk, thinking) => {
  if (!thinking || talk.words[who]?.lost) return 'Молчит, сука.';
  return who === 'lilit' && talk.to === 'all' ? 'Слушаю остальных, потом скажу, кто из них пиздит.' : 'Думает…';
};

function Answers({ talk, thinking }) {
  return (
    <div className="minds" aria-live="polite">
      <p className="askedq">{talk.q}</p>
      {!thinking && !isHeard(talk) ? <p className="mute">Мак не услышал. Спроси ещё раз.</p> : askedOf(talk).map(who => {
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
  const [, look] = useState(0);
  useEffect(() => {
    if (!talk || isHeard(talk)) return undefined;
    const id = setTimeout(() => look(n => n + 1), talk.at + HEARD_MS - Date.now() + 50);
    return () => clearTimeout(id);
  }, [talk]);
  const thinking = !!talk && isThinking(talk, Math.max(now, Date.now()));
  const go = to => { haptic('medium'); ask(about, `Сегодня ${fmtDl(new Date().toISOString())}.\n${facts}`, to, q.trim()); setQ(''); };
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
              <button className="btn solid" onClick={() => go('all')}>Весь совет</button>
            </div>
          ) : (
            <div className="opt">{quick.map(w => <button key={w} onClick={() => { haptic('select'); setQ(w); }}>{w}</button>)}</div>
          )}
        </>
      )}
    </>
  );
}
