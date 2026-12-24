import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { rot } from './lines.js';
import { I, SOFT, Sheet, haptic, useFly, useSay } from './ui.jsx';
import { arrive, eat } from './toss.js';
import { tease, where } from './creature.js';

const PLAN = ['Что сделать', 'Кому', 'Где болит', 'Сколько платят', 'Первая версия'];
const UNDO_MS = 5000;
const TAKEN = [
  'Взяла в Атлас. Теперь иди и спроси трёх живых людей, {ты}, а не меня.',
  'Твоя. Сделай хоть одну до конца, {бля}, остальные подождут.',
  'Записала. Идея хорошая, исполнитель под вопросом, {ты}.',
];
const DROPPED = ['Нахуй так нахуй. Больше не покажу.', 'Выкинула. Найду другую, их дохуя, {бля}.', 'В помойку. Уважаю, {ты}, хоть что-то ты решил быстро.'];

function FindSheet({ f, onTake, onDrop }) {
  const take = useRef(null);
  if (!f) return null;
  const named = f.plan.length === PLAN.length;
  return (
    <>
      <h2>{f.t}</h2>
      {f.pitch && <p>{f.pitch}</p>}
      {f.plan.map((text, i) => (
        <div key={text}>
          <div className="sec">{named ? PLAN[i] : i ? '' : 'План'}</div>
          <p>{text}</p>
        </div>
      ))}
      {f.fit && <><div className="sec">Почему тут</div><p>{f.fit}</p></>}
      <p className="sethint">Цифры прикинул разведчик, рынок он не видел. Спроси живых.</p>
      {f.u && <a className="btn sm" style={{ marginTop: 14, textDecoration: 'none' }} href={f.u} target="_blank" rel="noopener noreferrer"><I.link /> Откуда взяла</a>}
      <div className="btnrow">
        <button className="btn" data-deed="drop" onClick={() => onDrop(f)}>Нахуй</button>
        <button ref={take} className="btn solid" data-deed="silent" onClick={() => onTake(f, take.current)}>Беру</button>
      </div>
    </>
  );
}

const LONG = 30, VERY_LONG = 60;

/** Одна находка на весь экран. Отказ она сжирает и выплёвывает следующую. */
function Offer({ f, came, onTake, onDrop, onOpen }) {
  const title = useRef(null);
  // came: чем кончилась прошлая. Первая на экране встаёт сама.
  useLayoutEffect(() => { if (came.current) arrive(title.current, came.current.mouth); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const size = f.t.length > VERY_LONG ? ' tiny' : f.t.length > LONG ? ' small' : '';
  const what = f.plan[0]?.startsWith(f.t) ? f.plan[1] : f.plan[0];
  return (
    <section className="move offer" data-hold={f.id}>
      <h2 ref={title} className={`movet${size}`} onClick={() => onOpen(f.id)}>{f.t}</h2>
      <p className="moveh">{what ?? f.pitch}</p>
      {f.pay && <p className="offerpay">{f.pay}</p>}
      <div className="btnrow">
        <button className="btn" data-deed="silent" onClick={() => onDrop(f, title.current)}>Нахуй</button>
        <button className="btn solid" data-deed="silent" onClick={() => onTake(f, title.current)}>Беру</button>
      </div>
    </section>
  );
}

// Идеи, которые разведчик притащил сам: он их ещё не брал и не выкидывал.
export function Finds({ st, set, act, match }) {
  const say = useSay();
  const fly = useFly();
  const [openId, setOpenId] = useState(null);
  const [gone, setGone] = useState(null);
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
  const [first, ...shown] = st.finds.filter(f => match(`${f.t} ${f.pitch}`));

  return (
    <>
      <AnimatePresence initial={false}>
        {gone && (
          <motion.div key="gone" className="line gone" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SOFT}>
            <span className="grow">Выкинула: {gone.t}</span>
            <button className="btn sm" data-deed="undo" onClick={restore}>Вернуть</button>
          </motion.div>
        )}
      </AnimatePresence>
      {first && <Offer key={first.id} f={first} came={came} onTake={take} onDrop={drop} onOpen={setOpenId} />}
      <AnimatePresence initial={false}>
        {shown.map(f => (
          <motion.button layout key={f.id} data-hold={f.id} className="idea find" onClick={() => setOpenId(f.id)}
            initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={SOFT}>
            <h4>{f.t}</h4>
            {f.pay && <span className="findpay">{f.pay}</span>}
            <span className="when">{f.plan[1] ?? f.pitch}</span>
          </motion.button>
        ))}
      </AnimatePresence>
      {!first && <p className="mute" style={{ padding: '24px 0' }}>Всё разобрал. Притащу ещё, как найду, блядь.</p>}
      <Sheet open={!!openId} onClose={() => setOpenId(null)} label="Находка" tall>
        <FindSheet f={st.finds.find(f => f.id === openId)} onTake={take} onDrop={drop} />
      </Sheet>
    </>
  );
}
