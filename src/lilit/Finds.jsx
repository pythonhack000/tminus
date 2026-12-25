import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { rot } from './lines.js';
import { Gone } from './Gone.jsx';
import { I, SOFT, Sheet, haptic, useFly, useSay } from './ui.jsx';
import { arrive, eat } from './toss.js';
import { useFit } from './fitText.js';
import { tease, where } from './creature.js';
import { offersOf } from './forge.js';

const PLAN = ['Что', 'Кому', 'Болит', 'Платят', 'Начни'];
const WHO = 1, PAIN = 2; // строки плана, по которым решают
const UNDO_MS = 5000;
const TAKEN = [
  'Взяла в Атлас. Теперь иди и спроси трёх живых людей, {ты}, а не меня.',
  'Твоя. Сделай хоть одну до конца, {бля}, остальные подождут.',
  'Записала. Идея хорошая, исполнитель под вопросом, {ты}.',
];
const DROPPED = ['Нахуй так нахуй. Больше не покажу.', 'Выкинула. Найду другую, их дохуя, {бля}.', 'В помойку. Уважаю, {ты}, хоть что-то ты решил быстро.'];

function FindSheet({ f, onTake, onDrop, onGive }) {
  const take = useRef(null), forge = useRef(null);
  if (!f) return null;
  const named = f.plan.length === PLAN.length;
  return (
    <>
      <h2>{f.t}</h2>
      {f.pitch && <p>{f.pitch}</p>}
      {named ? <dl className="facts wide">{[...f.plan.map((text, i) => [PLAN[i], text]), ['Тут', f.fit]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        : [...f.plan, f.fit].filter(Boolean).map(text => <p key={text}>{text}</p>)}
      {f.u && <a className="btn sm" style={{ marginTop: 14, textDecoration: 'none' }} href={f.u} target="_blank" rel="noopener noreferrer"><I.link /> Откуда взяла</a>}
      <div className="btnrow">
        <button className="btn" data-deed="drop" onClick={() => onDrop(f)}>Нахуй</button>
        <button ref={forge} className="btn" data-deed="silent" onClick={() => onGive(f, forge.current)}>В кузню</button>
        <button ref={take} className="btn solid" data-deed="silent" onClick={() => onTake(f, take.current)}>Беру</button>
      </div>
    </>
  );
}

const TITLE_LINES = 3;

/** Одна находка: что, кому, где болит и сколько платят. Отказ она сжирает и выплёвывает следующую. */
function Offer({ f, came, onTake, onDrop, onGive, onOpen }) {
  const title = useRef(null);
  useFit(title, TITLE_LINES, f.t);
  // came: чем кончилась прошлая. Первая на экране встаёт сама.
  useLayoutEffect(() => { if (came.current) arrive(title.current, came.current.mouth); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const named = f.plan.length === PLAN.length;
  return (
    <section className="move offer" data-hold={f.id}>
      <h2 ref={title} className="movet" onClick={() => onOpen(f.id)}>{f.t}</h2>
      {f.pay && <p className="offerpay">{f.pay}</p>}
      <p className="moveh">{named ? f.plan[WHO] : f.pitch}</p>
      {named && <p className="moveh">{f.plan[PAIN]}</p>}
      <div className="btnrow">
        <button className="btn quiet" data-deed="silent" onClick={() => onDrop(f, title.current)}>Нахуй</button>
        <button className="btn quiet" data-deed="silent" onClick={() => onGive(f, title.current)}>В кузню</button>
        <button className="btn solid" data-deed="silent" onClick={() => onTake(f, title.current)}>Беру</button>
      </div>
    </section>
  );
}

// Идеи, которые разведчик притащил сам: он их ещё не брал и не выкидывал.
export function Finds({ st, set, act, match, onGive }) {
  const say = useSay();
  const fly = useFly();
  const [openId, setOpenId] = useState(null);
  const [gone, setGone] = useState(null);
  const [all, setAll] = useState(false);
  const timer = useRef(0), came = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const without = id => set.finds(xs => xs.filter(x => x.id !== id));

  const take = (f, el) => {
    haptic('success');
    tease('idea');
    came.current = {};
    fly(el, '[data-seg=atlas]', '+ идея');
    setOpenId(null);
    without(f.id);
    set.ideas(xs => [{ id: f.id, t: f.t, st: 'искра', words: [], asked: 0, yes: 0 }, ...xs]);
    act.takeFind(f);
    say(rot('find.take', TAKEN), 2);
  };
  const drop = (f, title) => {
    haptic('medium');
    came.current = { mouth: title && eat(title) };
    setOpenId(null);
    without(f.id);
    act.dropFind(f.id);
    setGone(f);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setGone(null), UNDO_MS);
    say(rot('find.drop', DROPPED), 1);
  };
  const restore = () => {
    haptic('select');
    came.current = { mouth: where() };
    act.keepFind(gone.id);
    set.finds(xs => [gone, ...xs]);
    setGone(null);
  };
  const give = (f, el) => {
    came.current = {};
    setOpenId(null);
    onGive([f.id], '', el);
  };
  const [first, ...rest] = offersOf(st).filter(f => match(`${f.t} ${f.pitch}`));

  return (
    <>
      <AnimatePresence initial={false}>
        {gone && <Gone key="gone" name={gone.t} onBack={restore} />}
      </AnimatePresence>
      {first && <Offer key={first.id} f={first} came={came} onTake={take} onDrop={drop} onGive={give} onOpen={setOpenId} />}
      {rest.length > 0 && !all && <button className="btn wide more" data-deed="silent" onClick={() => { haptic('select'); setAll(true); }}>Ещё {rest.length}</button>}
      <AnimatePresence initial={false}>
        {all && rest.map(f => (
          <motion.button layout key={f.id} data-hold={f.id} className="idea slim" onClick={() => setOpenId(f.id)}
            initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={SOFT}>
            <h4>{f.t}</h4>{f.pay && <span className="findpay">{f.pay.replace(/ в месяц$/, '')}</span>}
          </motion.button>
        ))}
      </AnimatePresence>
      {!first && <p className="mute" style={{ padding: '24px 0' }}>Всё разобрал. Заказывай новую, блядь.</p>}
      <Sheet open={!!openId} onClose={() => setOpenId(null)} label="Находка" tall>
        <FindSheet f={st.finds.find(f => f.id === openId)} onTake={take} onDrop={drop} onGive={give} />
      </Sheet>
    </>
  );
}
