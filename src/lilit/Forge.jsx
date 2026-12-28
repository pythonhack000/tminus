import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gone } from './Gone.jsx';
import { Roll } from './Roll.jsx';
import { StudyRow } from './Study.jsx';
import { I, SOFT, SPRING, haptic } from './ui.jsx';
import { ideaStudies, offersOf, ownOf, twinsOf } from './forge.js';
import { eat } from './toss.js';

const MOST = 5, SHOWN = 3;
const WISH_MAX = 300;
const JOIN = 'Это одна мысль, сказанная дважды. Собери из них одну.';
const OPENS = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: SOFT, style: { overflow: 'hidden' } };

function Pick({ idea, on, full, onTap }) {
  const title = useRef(null);
  const tap = () => {
    if (!on && full) { haptic('error'); return; }
    haptic('select');
    if (!on) eat(title.current);
    onTap();
  };
  return (
    <button className={`idea pickrow${on ? ' on' : ''}${!on && full ? ' full' : ''}`} data-hold={idea.id} data-deed="silent" aria-pressed={on} onClick={tap}>
      <span className="grow"><h4 ref={title}>{idea.t}</h4>{idea.pitch && <span className="when">{idea.pitch}</span>}</span>
      <span className="tickbox" aria-hidden="true"><AnimatePresence>{on && <motion.i initial={false} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING}><I.tick /></motion.i>}</AnimatePresence></span>
    </button>
  );
}

/** Кузня: куёт новую из ничего или из того, что он отметил ниже. Одну мысль, сказанную дважды, предлагает соединить. */
export function Forge({ st, picked, onPicked, gone, onBack, onNew, onGive, onOwn, onOpen, onAgain }) {
  const go = useRef(null);
  const [wish, setWish] = useState(''), [all, setAll] = useState(false);
  const own = ownOf(st), offers = offersOf(st), twins = twinsOf(own, offers, st.studies);
  const near = own.filter((i, n) => n < SHOWN || (!all && picked.includes(i.id))), rest = own.filter(i => !near.includes(i)), hidden = rest.length + offers.length;
  const given = ideaStudies(st.studies), busy = given.some(s => !s.ideas.length && !s.answer && !s.lost);
  const row = i => <Pick key={i.id} idea={i} on={picked.includes(i.id)} full={picked.length >= MOST} onTap={() => onPicked(xs => (xs.includes(i.id) ? xs.filter(x => x !== i.id) : [...xs, i.id]))} />;
  const studies = given.filter(s => !s.made), study = s => <StudyRow key={s.id} study={s} st={st} onOpen={onOpen} onAgain={onAgain} />;
  const give = () => {
    if (!picked.length) { onNew(); return; }
    onGive(picked, wish.trim(), go.current);
    setWish('');
  };
  const order = picked.length > 1 ? `Сковать ${picked.length} в одну` : picked.length ? 'В кузню' : 'Выкуй новую';
  return (
    <>
      <div className="anvil">
        <AnimatePresence initial={false}>
          {(picked.length > 0 || !busy) && <motion.div key="go" {...OPENS}><button ref={go} className="btn solid forgego" data-deed="chew" onClick={give}><Roll as="span" at={order}>{order}</Roll><I.hammer /></button></motion.div>}
          {picked.length > 0 && <motion.div key="wish" {...OPENS}><input className="field" value={wish} maxLength={WISH_MAX} onChange={e => setWish(e.target.value)} placeholder="Что учесть: неделя времени, денег ноль" aria-label="Что учесть" /></motion.div>}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>{gone && <Gone key="gone" name={gone} onBack={onBack} />}</AnimatePresence>
      <AnimatePresence initial={false}>{studies.filter(s => !s.answer).map(study)}</AnimatePresence>
      <div className="sec row2"><span>Твои</span><button className="btn sm" data-deed="silent" onClick={onOwn}><I.plus /> Своя</button></div>
      <AnimatePresence initial={false}>
        {twins && (
          <motion.div key={twins[0].id + twins[1].id} className="twins" {...OPENS}>
            <span className="mixed">{twins[0].t}<i>+</i>{twins[1].t}</span>
            <button className="btn sm solid" data-deed="chew" onClick={e => onGive(twins.map(i => i.id), JOIN, e.currentTarget)}>Соединить</button>
          </motion.div>
        )}
      </AnimatePresence>
      {near.map(row)}
      <AnimatePresence initial={false}>
        {all && (
          <motion.div key="rest" {...OPENS}>
            {rest.map(row)}
            {offers.length > 0 && <div className="sec">Найденные</div>}
            {offers.map(row)}
          </motion.div>
        )}
      </AnimatePresence>
      {hidden > 0 && !all && <button className="btn wide more" data-deed="silent" onClick={() => { haptic('select'); setAll(true); }}>Ещё {hidden}</button>}
      <AnimatePresence initial={false}>{studies.filter(s => s.answer).map(study)}</AnimatePresence>
    </>
  );
}
