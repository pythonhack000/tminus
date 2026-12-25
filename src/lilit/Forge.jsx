import { AnimatePresence } from 'motion/react';
import { Finds } from './Finds.jsx';
import { Gone } from './Gone.jsx';
import { StudyRow } from './Study.jsx';
import { I } from './ui.jsx';

/** Кузня: заказал новую идею или отдал свои, ниже то, что вышло, и что нашёл разведчик. */
export function Forge({ st, set, act, match, gone, onBack, onNew, onPick, onGive, onOpen, onAgain }) {
  const busy = st.studies.some(s => !s.ideas.length && !s.answer && !s.lost);
  return (
    <>
      <div className="anvil">
        {!busy && <button className="btn solid forgego" data-deed="chew" onClick={onNew}>Выкуй новую<I.hammer /></button>}
        <button className="btn wide" data-deed="silent" onClick={onPick}>Отдать свои</button>
      </div>
      <AnimatePresence initial={false}>{gone && <Gone key="gone" name={gone} onBack={onBack} />}</AnimatePresence>
      <AnimatePresence initial={false}>
        {st.studies.filter(s => !s.made).map(s => <StudyRow key={s.id} study={s} st={st} onOpen={onOpen} onAgain={onAgain} />)}
      </AnimatePresence>
      <Finds st={st} set={set} act={act} match={match} onGive={onGive} />
    </>
  );
}
