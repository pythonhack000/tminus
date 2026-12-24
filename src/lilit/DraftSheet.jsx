import { useState } from 'react';
import { motion } from 'motion/react';
import { SAY, shortTitle as short } from './data.js';
import { I, SOFT, Segmented, haptic, useSay } from './ui.jsx';
import { digest } from './route.js';
import { rot } from './lines.js';
import { Prompter } from './Prompter.jsx';

const STAGES = ['Идея', 'Черновик', 'Готово', 'Опубликовано'];
const TEXT_MAX = 4096;
const CAPTION_MAX = 1024;

function Bubble({ text }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
      <div className="chan">
        <div className="bubble"><p>{text || 'Пусто. Канал такое не простит.'}</p><span className="time">сейчас</span></div>
      </div>
      <div className="meter"><motion.i initial={false} animate={{ scaleX: Math.min(1, text.length / TEXT_MAX) }} transition={SOFT} /></div>
      <div className="row2" style={{ marginTop: 6 }}>
        <span>{text.length} из {TEXT_MAX}</span>
        <span>{text.length > CAPTION_MAX ? `с картинкой не влезет, подпись до ${CAPTION_MAX}` : 'влезет и подписью к фото'}</span>
      </div>
    </motion.div>
  );
}

/** Стадии поста: дошёл до любой одним тапом, назад тоже можно. */
function Stage({ status, onPick }) {
  const at = STAGES.indexOf(status);
  return (
    <div className="draftstages">
      {STAGES.map((s, i) => (
        <button key={s} className={`${i <= at ? 'done' : ''}${i === at ? ' on' : ''}`} aria-pressed={i === at} data-deed={i === STAGES.length - 1 ? 'tick' : 'silent'} onClick={() => onPick(s)}>
          <i><motion.b initial={false} animate={{ scaleX: i <= at ? 1 : 0 }} transition={SOFT} /></i>{s === 'Опубликовано' ? 'Вышел' : s}
        </button>
      ))}
    </div>
  );
}

export function DraftSheet({ draft, update, onStage, ideas, notes, links }) {
  const say = useSay();
  const [view, setView] = useState('text');
  if (!draft) return null;
  const heard = id => notes.filter(n => n.idea === id && !n.pending);
  const pullable = ideas.filter(i => i.id !== draft.idea && heard(i.id).length);
  const pull = idea => {
    haptic('select');
    update(draft.id, { t: `${draft.t.trim()}${draft.t.trim() ? '\n\n' : ''}${idea.t}: ${digest(heard(idea.id))}.`, idea: draft.idea ?? idea.id });
    say(rot('pull', [`Подтянула из «${short(idea.t)}». Теперь сократи, простыни никто не читает, {бля}.`, 'Вставила твои же слова. Если звучит тупо, вопросы к тебе, а не ко мне.']), 1);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft.t);
      haptic('success');
      say(SAY.copied, 1);
    } catch {
      say('Буфер не дался. Выдели текст и скопируй руками.', 1);
    }
  };
  return (
    <>
      <h2>{draft.kind}</h2>
      <div style={{ marginTop: 12 }}><Segmented id="draftview" value={view} onChange={setView} items={[{ v: 'text', l: 'Текст' }, { v: 'chan', l: 'В канале' }, { v: 'read', l: 'Суфлёр' }]} /></div>
      {view === 'read' && <Prompter text={draft.t} />}
      {view === 'chan' && <Bubble text={draft.t} />}
      {view === 'text' && (
          <>
            <textarea className="draft" style={{ minHeight: 190 }} value={draft.t} onChange={e => update(draft.id, { t: e.target.value })} placeholder="Пиши. Только не «всем привет», убью нахуй" />
            {pullable.length > 0 && (
              <>
                <div className="sec">Подтянуть из папок</div>
                <div className="opt">{pullable.map(i => <button key={i.id} onClick={() => pull(i)}><I.plus /> {short(i.t)}</button>)}</div>
              </>
            )}
          </>
      )}
      <Stage status={draft.st} onPick={st => onStage(draft, st)} />
      <div className="btnrow"><button className="btn solid" data-deed="copy" onClick={copy}><I.copy /> Скопировать</button></div>
      {links}
    </>
  );
}
