import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'motion/react';
import { useNow } from '../life/useNow';
import { ago, dayKey, hoursLeft, num, plural } from './data.js';
import { prayersOf } from './day.js';
import { dayPlan, dayScore, nextMove, sceneOf, season } from '../../supabase/functions/_shared/moves';
import { LINES } from '../life/voice';
import { opener, rot } from './lines.js';
import { nowOf } from './now.js';
import { LilitLine, SOFT, SPRING, haptic, useOpener, useSay } from './ui.jsx';
import { useGo } from './Links.jsx';
import { mkTrack } from './Track.jsx';
import { rememberTitle } from './Splash.jsx';
import { arrive, eat, squeeze, strike, toss, yank } from './toss.js';
import { Day, ItemSheet } from './Day.jsx';
import { Goal, Wins } from './Wins.jsx';
import { tease } from './creature.js';

const HOT_H = 48;
const people = n => `${num(n)} ${plural(n, 'участник', 'участника', 'участников')}`;
const MOVED = ['Записала. Следующий ход выше.', 'Сделал и не сдох, {ты}. Дальше.', 'Вот так бы каждый день, {бля}.'];
const WAVED = ['Ладно, вот другой.', 'Отмазался. Держи следующий, {ты}.'];
const CLOSED = ['День закрыт, {бля}. Даже придраться не к чему.', 'Всё вычеркнула. Кто ты такой и куда дел моего лентяя?'];
const IDLE = ['Ну? Я жду, {ты}.', 'Сидишь и пялишься, {бля}. Жми давай.', 'За уши тебя тянуть или сам встанешь?'];
const TAKEN = ['Взял. Теперь делай, а не любуйся, {ты}.', 'Взял, {бля}. Первый шаг сегодня, не завтра.'];
const PASSED = ['Мимо так мимо. Следующий давай.', 'Не твоё, поняла. Убрала нахуй.'];

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
// Шаги T-minus заведены по-английски; здесь они зовутся так же, как в ходах.
const RU = new Map(Object.entries(LINES.move.steps).map(([en, ru]) => [lower1(en), lower1(ru)]));
const ru = step => RU.get(step) ?? step;

const HOT = {
  track: h => [h.big, h.next ? `Дальше: ${ru(h.next)}` : 'Шаги закрыты, отправляй'],
  step: h => ['проспал', h.next ? `Обещал: ${ru(h.next)}` : 'Срок шага вышел'],
  owed: h => [`$${h.usd}`, 'Обещали и не заплатили'],
};

function Row({ children, ...props }) {
  return <motion.button layout="position" className="line row" transition={SOFT} {...props}>{children}</motion.button>;
}

const BUTTON = { pick: 'Открыть стопку', track: 'Открыть', idea: 'Записать' };
const LONG = 22, VERY_LONG = 44;

const DESK = ['step', 'work', 'track'];
/** Имя строки дня. Не меняется, когда дело сделано: иначе она бы пересобралась и черта началась бы заново. */
const rowId = t => `${DESK.includes(t.kind) ? 'desk' : t.kind}:${t.item ?? t.of ?? t.cat ?? ''}`;

/** Ходов больше нет: либо день закрыт, либо он от всего отмахнулся. */
function Closed({ score }) {
  const full = score.done >= score.of;
  return (
    <section className="move">
      <h2 className="movet">{full ? 'День закрыт' : 'Всё отмёл'}</h2>
      <p className="moveh">{full ? 'Завтра принесу новое. Иди живи.' : 'Список ниже ещё живой: ткни любое дело, и день не пропал.'}</p>
    </section>
  );
}

const STIRS = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
const SAYS_MS = 1200; // её строка сдвигает экран, поэтому ждёт, пока ход долетит
const IDLE_MS = 9000; // столько он может смотреть на ход и ничего не трогать
const BUSY_MS = 400; // она сама чем-то занята, спросить ещё раз
const RESTS_MS = 2200; // к этому времени всё легло на места

/** Один ход. Выбрала Лилит, ему остаётся сделать или отмахнуться. */
function MoveCard({ move, s, came, onIdle, onDid, onNah, onOpen }) {
  const text = useMemo(() => ({ title: LINES.move.title(move), how: LINES.move.how(move, s), left: move.left === null ? '' : LINES.move.left(move.left) }), [move.key, move.why, s.tjs, s.by]);
  const size = text.title.length > VERY_LONG ? ' tiny' : text.title.length > LONG ? ' small' : '';
  const opens = move.opp || BUTTON[move.kind];
  const title = useRef(null);
  // came: чем кончился прошлый ход. Первый на экране встаёт сам.
  useLayoutEffect(() => {
    if (came.current) arrive(title.current, came.current.mouth);
    else if (move.why === 'back') tease('back');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = setTimeout(() => rememberTitle(title.current, title.current?.closest('.app').dataset.theme), RESTS_MS);
    return () => clearTimeout(id);
  }, [text.title]);
  // Один раз за ход. Тронул экран: значит, живой, отсчёт заново.
  useEffect(() => {
    let id = 0;
    const wait = () => { clearTimeout(id); id = setTimeout(pull, IDLE_MS); };
    const busy = () => { id = setTimeout(pull, BUSY_MS); };
    const quit = () => { clearTimeout(id); STIRS.forEach(e => removeEventListener(e, wait, true)); };
    const pull = () => {
      const seen = !document.hidden && title.current.getBoundingClientRect().top > 0 && !document.querySelector('.sheet');
      if (!seen) wait(); else if (yank(title.current, onIdle)) quit(); else busy();
    };
    STIRS.forEach(e => addEventListener(e, wait, { capture: true, passive: true }));
    wait();
    return quit;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.section className="move" initial={came.current || document.getElementById('splash') ? false : { opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={SPRING}>
      {move.why === 'back' && <p className="moveback">Два дня тебя не было. Долгов нет, начинаем с малого.</p>}
      <h2 ref={title} className={`movet${size}`} onClick={opens ? onOpen : undefined}>{text.title}</h2>
      <p className="moveh">{text.left} {text.how}</p>
      <div className="btnrow">
        <button className="btn" data-deed="silent" onClick={() => onNah(title.current)}>{LINES.move.nah}</button>
        <button className="btn solid" data-deed={BUTTON[move.kind] ? undefined : 'silent'} onClick={BUTTON[move.kind] ? onOpen : e => onDid(title.current, e.currentTarget)}>{BUTTON[move.kind] ?? (move.kind === 'work' ? LINES.move.sat : move.kind === 'post' ? LINES.move.put : LINES.move.did)}</button>
      </div>
    </motion.section>
  );
}

function Shot({ o, now, onTake, onSkip }) {
  const days = Math.floor(hoursLeft(o.dl, now) / 24);
  return (
    <motion.div key={o.id} className="shot" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>
      <span className="shotsum">{o.lead}</span>
      <h3>{o.t}</h3>
      <p>{o.people ? `${people(o.people)}, ` : ''}{days} {plural(days, 'день', 'дня', 'дней')} до сдачи. <a href={o.u} target="_blank" rel="noreferrer">Правила</a></p>
      <div className="btnrow"><button className="btn" onClick={onSkip}>Не моё</button><button className="btn solid" onClick={onTake}>Беру</button></div>
    </motion.div>
  );
}

export function Now({ st, set, act }) {
  const go = useGo();
  const say = useSay();
  const now = useNow().getTime();
  const { hot, doing, waiting, silent } = useMemo(() => nowOf(st, now), [st, now]);
  const today = useMemo(() => prayersOf(st.marks, now), [st.marks, now]);
  const move = useMemo(() => nextMove(st.board, now), [st.board, now]);
  const run = useMemo(() => season(st.board, now), [st.board, now]);
  const tasks = useMemo(() => dayPlan(st.board, now).map(t => ({ ...t, id: rowId(t) })), [st.board, now]);
  const score = dayScore(tasks);
  const [first] = hot;
  const burns = hot.filter(h => h.id !== move?.opp && !tasks.some(t => t.opp === h.id));
  const shot = st.shots.find(o => !st.decided.includes(o.id));
  const open = to => () => { haptic('select'); go(to); };
  const place = h => open({ tab: h.tab, seg: h.seg, id: h.id, open: h.kind !== 'owed' });

  const came = useRef(null);
  const [flying, setFlying] = useState(null);
  const [adding, setAdding] = useState(false);
  const mark = (what, on) => {
    haptic(on ? 'success' : 'light');
    set.marks(ms => (on ? [...ms, what] : ms.filter(m => m !== what)));
    act.mark(today.day, what, on);
  };
  /** Дело сделано: сцена сразу на доске, сервер догонит. Вернёт имя его строки. */
  const close = m => {
    const title = sceneOf(m), item = m.kind === 'own' ? m.key.split(':')[1] : null;
    set.board(b => ({ ...b, scenes: [...b.scenes, { kind: m.kind, at: Date.now(), title, cat: null, item }] }));
    act.did(m.key, title);
    return rowId({ ...m, item });
  };
  const rowOf = id => document.querySelector(`[data-task="${CSS.escape(id)}"]`);
  const last = score.done + 1 === score.of;
  const crossed = row => strike(row?.querySelector('.cut')).then(() => {
    haptic('success');
    if (last) tease('closed');
    say(last ? rot('day.closed', CLOSED) : rot('move.did', MOVED), 2);
  });
  const did = (heading, button) => {
    if (flying) return;
    haptic('light');
    came.current = {};
    const from = squeeze(heading, button);
    let id;
    flushSync(() => { id = close(move); setFlying(id); });
    const row = rowOf(id);
    row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    toss(from, row?.querySelector('[data-slot]')).then(() => { setFlying(null); return crossed(row); });
  };
  const tick = (t, row) => {
    if (flying) return;
    if (t.at !== null) {
      haptic('light');
      set.board(b => ({ ...b, scenes: b.scenes.filter(s => s.at !== t.at) }));
      act.undid(t.key, today.day);
      return;
    }
    haptic('light');
    if (move?.key === t.key) came.current = {};
    flushSync(() => { close(t); });
    crossed(row);
  };
  const nah = heading => {
    haptic('light');
    came.current = { mouth: eat(heading) };
    set.board(b => ({ ...b, skips: [...b.skips, move.key] }));
    act.nah(today.day, move.key);
    setTimeout(() => say(rot('move.nah', WAVED), 2), SAYS_MS);
  };
  const placeOf = m => (m.kind === 'idea' ? { tab: 'ideas', seg: 'notes' }
    : m.kind === 'pick' && !m.opp ? { tab: 'opps', seg: 'stack', cat: m.cat } : { tab: 'opps', seg: 'pipe', id: m.opp, open: true });
  const openTask = t => (t.kind === 'own' ? () => setAdding(true) : t.kind === 'pick' || t.opp ? open(placeOf(t)) : undefined);
  const deadlineOf = t => hoursLeft(st.tracks.find(x => x.id === t.opp)?.dl, now);
  const saveItem = item => {
    set.board(b => ({ ...b, items: b.items.some(i => i.id === item.id) ? b.items.map(i => (i.id === item.id ? item : i)) : [...b.items, item] }));
    act.item(item);
    setAdding(false);
  };
  const dropItem = id => {
    set.board(b => ({ ...b, items: b.items.filter(i => i.id !== id) }));
    act.dropItem(id);
  };
  const decide = took => {
    haptic(took ? 'success' : 'light');
    set.decided(d => [...d, shot.id]);
    set.history(h => [...h, { id: shot.id, dir: took ? 'right' : 'left' }]);
    if (took) {
      const plan = mkTrack(shot);
      set.tracks(ts => (ts.some(t => t.id === shot.id) ? ts : [plan, ...ts]));
      act.take(shot, plan);
    } else act.skip(shot);
    say(took ? rot('shot.take', TAKEN) : rot('shot.skip', PASSED), 2);
  };

  useOpener('now', st.greeted, set.greeted, () => {
    const owed = st.play.filter(p => p.due && p.due < now).reduce((a, p) => a + p.usd, 0);
    return opener('now', {
      today: waiting.find(w => dayKey(w.at) === dayKey(now))?.t,
      live: doing.find(d => d.live),
      hot: first?.kind === 'track' && first.at < HOT_H ? first : null,
      late: waiting.find(w => w.late)?.t,
      owed: owed ? num(owed) : null,
      waiting: waiting.length + silent,
      pool: num(st.opps.filter(o => !st.decided.includes(o.id) && !(st.later[o.id] > now)).length),
    });
  });

  return (
    <div className="scroll now">
      <div className="col">
        {move ? <MoveCard key={move.key} move={move} s={run} came={came} onIdle={() => say(rot('move.idle', IDLE), 1)} onDid={did} onNah={nah} onOpen={open(placeOf(move))} />
          : <Closed score={score} />}
        <LilitLine />
        <Day tasks={tasks} score={score} move={move} flying={flying} prayers={today.prayers} leftOf={deadlineOf} onMark={mark} onTick={tick} onOpen={openTask} onAdd={() => setAdding(true)} />
        {burns.length > 0 && <h2 className="part">Сроки</h2>}
        {burns.map(h => {
          const [big, sub] = HOT[h.kind](h);
          return <Row key={h.kind + h.id} data-hold={h.id} onClick={place(h)}><span className="grow"><b>{h.t}</b><span className="sub">{sub}</span></span><span className="amt">{big}</span></Row>;
        })}
      </div>
      <div className="col">
        <Wins board={st.board} today={today.day} />
        <Goal s={run} onOpen={open({ tab: 'money', seg: 'income' })} />

        {shot && <><h2 className="part">Лучший шанс</h2><Shot o={shot} now={now} onTake={() => decide(true)} onSkip={() => decide(false)} /></>}

        {doing.length > 0 && <h2 className="part">Что сделал Клод</h2>}
        {doing.map(d => (
          <Row key={d.id} data-hold={d.id} onClick={open({ tab: 'opps', seg: 'pipe', id: d.id, open: true })}>
            <span className="grow"><b>{d.t}</b><span className="sub said">{d.now}</span></span>
            <span className={`tago${d.live ? ' live' : ''}`}>{d.live ? 'сейчас' : ago(d.at, now)}</span>
          </Row>
        ))}
      </div>
      <ItemSheet open={adding} items={st.board.items} today={today.day} onSave={saveItem} onDrop={dropItem} onClose={() => setAdding(false)} />
    </div>
  );
}
