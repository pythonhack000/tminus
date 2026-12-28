import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { rot } from './lines.js';
import { studyAbout } from './forge.js';
import { StudyRow, StudySheet } from './Study.jsx';
import { I, SOFT, haptic, useSay } from './ui.jsx';

const OPENS = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: SOFT, style: { overflow: 'hidden' } };

/** Чем кузня занята для этой заявки или поста, и как туда отдать. Без about отдавать нечего: сервер о вещи ещё не знает. */
export function useAnvil({ st, set, act }, about) {
  const say = useSay();
  const study = about && studyAbout(st.studies, about);
  const drop = () => {
    haptic('medium');
    set.studies(xs => xs.filter(x => x.id !== study.id));
    act.dropStudy(study.id);
  };
  const give = () => {
    const next = { id: crypto.randomUUID(), ideas: [], wish: '', at: Date.now(), taken: false, lost: false, about };
    set.studies(xs => [next, ...xs]);
    act.study(next.id, [], '', about);
    say(rot('anvil.give', ['Отнесла. Что напишет каждый второй, там сдохнет первым.', 'Лупят по твоей заявке. Напишу в бота, когда остынет, {бля}.', 'Ушло под молот. Не дыши, {ты}, а то спугнёшь.']), 2);
  };
  return { study, st, onGive: about && give, onDrop: drop, onAgain: () => { drop(); give(); } };
}

/** Наковальня при заявке или посте: отдать, дождаться, взять. text: куда ложится взятое, compose: как именно. */
export function Anvil({ study, st, name, compose, onGive, onDrop, onAgain, text, onPut }) {
  const say = useSay();
  const [open, setOpen] = useState(false);
  const mix = study?.answer?.mix, taken = !!mix && text.includes(mix.title);
  const take = () => {
    haptic('success');
    setOpen(false);
    onPut(compose(mix, text));
    say(rot('anvil.take', ['Лежит сверху в черновике. Дальше твоими словами, {ты}.', 'Взял? Теперь не проеби, {бля}.']), 1);
  };
  if (!study) return onGive && <button className="btn wide forgego" data-deed="chew" onClick={onGive}>{name}<I.hammer /></button>;
  return (
    <section className="anvilbox">
      <StudyRow study={study} st={st} title={name} onOpen={() => { haptic('select'); setOpen(!open); }} onAgain={onAgain} />
      <AnimatePresence initial={false}>
        {open && <motion.div key="open" {...OPENS}><StudySheet study={study} st={st} taken={taken} onTake={take} onDrop={() => { setOpen(false); onDrop(); }} /></motion.div>}
      </AnimatePresence>
    </section>
  );
}
