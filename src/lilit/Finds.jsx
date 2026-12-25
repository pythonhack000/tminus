import { useState } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { rot } from './lines.js';
import { I, Sheet, haptic, useSay } from './ui.jsx';
import { Deck, useCommand } from './Deck.jsx';
import { Choice, useTaken } from './Verdict.jsx';
import { Poster } from './Poster.jsx';
import { offersOf } from './forge.js';
import { kinOf } from './kin.js';

const PLAN = ['Что', 'Кому', 'Болит', 'Платят', 'Начни'], FIRST = 4;
const WAYS = { right: { stamp: 'БЕРУ', to: '[data-seg=atlas]', say: '+ идея' }, left: { stamp: 'НАХУЙ' }, down: { stamp: 'В КУЗНЮ', to: '[data-seg=forge]', say: 'в кузню' } };
const WORDS = [['left', 'нахуй'], ['down', 'в кузню'], ['right', 'беру']];
const SHEET_MS = 320; // лист уехал, теперь летит сама карта
const TAKEN = [
  'Взяла в Атлас. Теперь иди и спроси трёх живых людей, {ты}, а не меня.',
  'Твоя. Сделай хоть одну до конца, {бля}, остальные подождут.',
  'Записала. Идея хорошая, исполнитель под вопросом, {ты}.',
];
const DROPPED = ['Нахуй так нахуй. Больше не покажу.', 'Выкинула. Найду другую, их дохуя, {бля}.', 'В помойку. Уважаю, {ты}, хоть что-то ты решил быстро.'];

const isNamed = f => f.plan.length === PLAN.length;
const siteOf = url => new URL(url).hostname.replace(/^www\./, '');
const Rows = ({ rows, wide }) => <dl className={`facts${wide ? ' wide' : ''}`}>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const planOf = f => f.plan.map((text, i) => [PLAN[i], text]);
const LONG_NAME = 36, TIGHT = 68; // длинному имени меньше букву: под ним ещё план

/** Карта находки: имя плакатом, оно же «Что», сколько платят, и план до первого шага. kin: его собственная идея о том же. */
function FindFace({ f, kin, leadStyle, x }) {
  const twin = kin ? [['Как твоя', kin.t]] : [];
  return (
    <div className="face find">
      <Poster item={{ t: f.t, kind: f.u && siteOf(f.u) }} x={x} area={f.t.length > LONG_NAME ? TIGHT : undefined} />
      {f.pay && <div className="cut"><motion.div className="lead w" style={leadStyle}>{f.pay.replace(/ в месяц$/, '')}</motion.div></div>}
      {isNamed(f) ? <Rows rows={[...twin, ...planOf(f).slice(1)]} /> : <><p className="about">{f.pitch}</p><Rows rows={twin} /></>}
    </div>
  );
}

function FindSheet({ f, onPick }) {
  if (!f) return null;
  return (
    <>
      <h2>{f.t}</h2>
      {f.pitch && <p>{f.pitch}</p>}
      {isNamed(f) ? <Rows wide rows={[...planOf(f), ...(f.fit ? [['Тут', f.fit]] : [])]} />
        : [...f.plan, f.fit].filter(Boolean).map(text => <p key={text}>{text}</p>)}
      {f.u && <a className="btn sm" style={{ marginTop: 14, textDecoration: 'none' }} href={f.u} target="_blank" rel="noopener noreferrer"><I.link /> Откуда взяла</a>}
      <div className="btnrow">
        <button className="btn" data-deed="silent" onClick={() => onPick('left')}>Нахуй</button>
        <button className="btn" data-deed="silent" onClick={() => onPick('down')}>В кузню</button>
        <button className="btn solid" data-deed="silent" onClick={() => onPick('right')}>Беру</button>
      </div>
    </>
  );
}

/**
 * Идеи, которые разведчик притащил сам, той же стопкой, что и подачи. Вниз летит в кузню и прихватывает его собственную,
 * если та о том же. onGive(ids) возвращает заказ кузни, onOpen(id) открывает взятую.
 */
export function Finds({ st, set, act, own, onGive, onOpen }) {
  const say = useSay();
  const dragX = useMotionValue(0);
  const [openId, setOpenId] = useState(null);
  const [last, setLast] = useState(null);
  const [taken, setTaken] = useTaken();
  const [cmd, order, done] = useCommand(!openId);
  const items = offersOf(st), top = items[0];

  const decide = (f, dir) => {
    done();
    setTaken(null);
    if (dir === 'down') {
      const twin = kinOf(f, own);
      setLast({ f, dir, study: onGive(twin ? [f.id, twin.id] : [f.id]) });
      return;
    }
    setLast({ f, dir });
    set.finds(xs => xs.filter(x => x.id !== f.id));
    if (dir === 'left') {
      act.dropFind(f.id);
      say(rot('find.drop', DROPPED), 1);
      return;
    }
    set.ideas(xs => [{ id: f.id, t: f.t, pitch: f.pitch, st: 'искра', words: [], asked: 0, yes: 0 }, ...xs]);
    act.takeFind(f);
    if (f.plan[FIRST]) setTaken({ id: f.id, said: 'Твоя. Начни:', step: f.plan[FIRST], open: () => { haptic('select'); setTaken(null); onOpen(f.id); } });
    say(rot('find.take', TAKEN), 2);
  };
  const undo = () => {
    const { f, dir, study } = last;
    haptic('select');
    setLast(null);
    setTaken(null);
    if (study) {
      set.studies(xs => xs.filter(x => x.id !== study.id));
      act.dropStudy(study.id);
      return;
    }
    if (dir === 'right') set.ideas(xs => xs.filter(i => i.id !== f.id));
    set.finds(xs => [f, ...xs]);
    act.keepFind(f.id);
  };
  const fromSheet = dir => {
    setOpenId(null);
    setTimeout(() => order(dir), SHEET_MS);
  };

  return (
    <>
      <Deck items={items} face={(f, look) => <FindFace f={f} kin={kinOf(f, own)} {...look} />} ways={WAYS} x={dragX} cmd={cmd} onDecide={decide} onOpen={f => setOpenId(f.id)}
        emptyText="Всё разобрал. В кузне выкую ещё, блядь." />
      <Choice id="finds" words={WORDS} item={top} why={top?.fit} dragX={dragX} onPick={order} undo={last && { fn: undo, label: last.f.t }} taken={taken} />
      <Sheet open={!!openId} onClose={() => setOpenId(null)} label="Находка" tall>
        <FindSheet f={st.finds.find(f => f.id === openId)} onPick={fromSheet} />
      </Sheet>
    </>
  );
}
