import { AnimatePresence, motion } from 'motion/react';
import { SOFT } from './ui.jsx';
import { DESK, STEP, hookOf } from './content.js';
import { dayLong } from './Diary.jsx';

function Paper({ draft, go, onOpen, onNext }) {
  const { hook, body } = hookOf(draft.t);
  return (
    <motion.article layout className={`paper${draft.st === 'Готово' ? ' ready' : ''}`} data-hold={draft.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -40, transition: { duration: 0.3 } }} transition={SOFT}>
      <button className="paperopen" onClick={() => onOpen(draft.id)}>
        <span className="mute">{draft.kind}{draft.day && `, ${dayLong(draft.day)}`}</span>
        <h3>{hook || 'Первой фразы ещё нет'}</h3>
        {body && <p>{body}</p>}
      </button>
      <button className={`btn sm${draft.st === 'Готово' ? ' solid' : ''}`} data-deed={draft.st === 'Готово' ? 'tick' : 'silent'} onClick={e => onNext(draft, e.currentTarget)}>{go}</button>
    </motion.article>
  );
}

/** Посты по стадиям, готовые сверху. Вышедшие одной строкой каждый. */
export function Desk({ drafts, onOpen, onNext }) {
  const out = drafts.filter(d => d.st === 'Опубликовано');
  return (
    <>
      {DESK.map(st => ({ st, list: drafts.filter(d => d.st === st) })).filter(g => g.list.length).map(({ st, list }) => (
        <section key={st}>
          <div className="sec row2"><span>{st}</span><span>{list.length}</span></div>
          <AnimatePresence initial={false}>{list.map(d => <Paper key={d.id} draft={d} go={STEP[st]} onOpen={onOpen} onNext={onNext} />)}</AnimatePresence>
        </section>
      ))}
      {out.length > 0 && <div className="sec row2"><span>Вышло</span><span>{out.length}</span></div>}
      {out.map(d => <button key={d.id} className="line row" onClick={() => onOpen(d.id)}><span className="grow">{hookOf(d.t).hook || d.kind}</span><span className="mute">{d.day ? dayLong(d.day) : d.kind.toLowerCase()}</span></button>)}
    </>
  );
}
