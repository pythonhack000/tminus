import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion/react';
import { useNow } from '../life/useNow';
import { ago, dayKey, num, whenOf } from './data.js';
import { opener } from './lines.js';
import { nowOf } from './now.js';
import { Glyph, LilitLine, Num, SOFT, SPRING, haptic, useOpener } from './ui.jsx';
import { useGo } from './Links.jsx';

const HOT_H = 48;
const SOON_SHOWN = 3;
const BURN_S = 1.1;
const CORD = 'M4 15C38 3 66 5 98 14s62 11 94 2 58-14 90-4 40 9 60 1';
const SPARK = ['M0-6v-6', 'M5-3.5l5-4', 'M6 2.5l6 2', 'M1 7l1 6', 'M-4.5 5l-4 4.5'];

const HOT = {
  track: h => [h.left, h.next ? `дальше: ${h.next}` : 'шаги закрыты, отправляй'],
  card: h => [h.left, 'не решил: беру или нахуй'],
  step: h => ['проспал', h.next ? `обещал: ${h.next}` : 'срок шага вышел'],
  owed: h => [`$${h.usd}`, 'обещали и не заплатили'],
};

// Фитиль: целый шнур это две недели, искра стоит там, где время сейчас. При открытии он догорает до неё.
function Fuse({ rest }) {
  const reduced = useReducedMotion();
  const cord = useRef(null), live = useRef(null), spark = useRef(null);
  const at = useMotionValue(reduced ? rest : 1);
  const place = v => {
    const all = cord.current.getTotalLength(), p = cord.current.getPointAtLength(v * all);
    live.current.style.strokeDasharray = `${v * all} ${all}`;
    spark.current.setAttribute('transform', `translate(${p.x} ${p.y})`);
  };
  useMotionValueEvent(at, 'change', place);
  useEffect(() => {
    place(at.get());
    const burn = animate(at, rest, { duration: reduced ? 0 : BURN_S, ease: [0.3, 0, 0.1, 1] });
    return () => burn.stop();
  }, [rest, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg className="fuse" viewBox="0 0 354 30" aria-hidden="true">
      <path ref={cord} className="ash" d={CORD} />
      <path ref={live} className="cord" d={CORD} />
      <g ref={spark} className="spark">{SPARK.map(d => <path key={d} d={d} />)}</g>
    </svg>
  );
}

function Hot({ h, onOpen }) {
  const [big, sub] = HOT[h.kind](h);
  return (
    <motion.button className="hot" data-hold={h.id} onClick={onOpen} whileTap={{ scale: 0.985 }} transition={SPRING}>
      <Num value={big} wght={900} wdth={58} />
      <Fuse rest={h.rest} />
      <span className="hott">{h.t}</span>
      <span className="mute">{sub}</span>
    </motion.button>
  );
}

function Row({ children, late = false, ...props }) {
  return <motion.button layout="position" className={`line row${late ? ' late' : ''}`} transition={SOFT} {...props}>{children}</motion.button>;
}

function Steps({ done, all }) {
  return <span className="ticks" aria-label={`${done} из ${all} шагов`}>{Array.from({ length: all }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</span>;
}

export function Now({ st, set }) {
  const go = useGo();
  const now = useNow().getTime();
  const { hot, doing, waiting, silent, corners } = useMemo(() => nowOf(st, now), [st, now]);
  const [first, ...rest] = hot;
  const open = to => () => { haptic('select'); go(to); };
  const track = id => open({ tab: 'opps', seg: 'pipe', id, open: true });
  const place = h => open({ tab: h.tab, seg: h.seg, id: h.id, open: h.kind === 'track' || h.kind === 'step' });

  useOpener('now', st.greeted, set.greeted, () => {
    const owed = st.play.filter(p => p.due && p.due < now).reduce((a, p) => a + p.usd, 0);
    return opener('now', {
      today: waiting.find(w => dayKey(w.at) === dayKey(now))?.t,
      live: doing.find(d => d.live),
      hot: first?.kind === 'track' && first.at < HOT_H ? first : null,
      late: waiting.find(w => w.late)?.t,
      owed: owed ? num(owed) : null,
      waiting: waiting.length + silent,
      pool: corners[0].big,
    });
  });

  return (
    <div className="scroll">
      <LilitLine />
      {first ? <Hot h={first} onOpen={place(first)} /> : <p className="calm">Ни одного срока. Свайпни что-нибудь в стопке, а то сдохнешь от скуки.</p>}
      {rest.map(h => {
        const [big, sub] = HOT[h.kind](h);
        return <Row key={h.kind + h.id} data-hold={h.id} onClick={place(h)}><span className="grow"><b>{h.t}</b><span className="sub">{sub}</span></span><span className="amt">{big}</span></Row>;
      })}

      <div className="sec">Что сделал Клод</div>
      {!doing.length && <p className="mute">Три дня ни одна сессия не отчиталась.</p>}
      {doing.map(d => (
        <Row key={d.id} data-hold={d.id} onClick={track(d.id)}>
          <span className="grow">
            <b>{d.t}</b>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={d.now} className="sub said" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING}>{d.now}</motion.span>
            </AnimatePresence>
            <Steps done={d.done} all={d.all} />
          </span>
          <span className={`tago${d.live ? ' live' : ''}`}>{d.live ? 'сейчас' : ago(d.at, now)}</span>
        </Row>
      ))}

      <div className="corners">
        {corners.map(c => (
          <Row key={c.k} late={c.late} onClick={open(c.to)}>
            <Glyph icon={c.icon} />
            <span className="grow"><b>{c.name}</b><span className="sub">{c.sub}</span></span>
            <Num value={c.big} wght={820} wdth={70} />
          </Row>
        ))}
      </div>

      {waiting.length + silent > 0 && <div className="sec">Ждёшь ответа</div>}
      {waiting.slice(0, SOON_SHOWN).map(w => (
        <Row key={w.id} onClick={track(w.id)}><span className="grow"><b>{w.t}</b></span><span className="amt">{w.late ? `молчат с ${whenOf(w.at)}` : whenOf(w.at)}</span></Row>
      ))}
      {silent > 0 && <Row onClick={open({ tab: 'opps', seg: 'pipe' })}><span className="grow mute">Без даты ответа</span><span className="amt">{num(silent)}</span></Row>}
    </div>
  );
}
