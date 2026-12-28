import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useNow } from '../life/useNow';
import { dayKey, hoursLeft, num, plural } from './data.js';
import { prayersOf } from './day.js';
import { dayPlan, dayScore, habitOf, nextMove, season, waitingAt } from '../../supabase/functions/_shared/moves';
import { placeAt, rhythmOf } from '../../supabase/functions/_shared/rhythm';
import { isPrayer, meantAt, setMark } from '../../supabase/functions/_shared/sets';
import { LINES } from '../life/voice';
import { opener, rot } from './lines.js';
import { nowOf } from './now.js';
import { closeMove } from './close';
import { I, LilitLine, POUR, SOFT, SPRING, haptic, useOpener, useSay } from './ui.jsx';
import { Roll } from './Roll.jsx';
import { Struck } from './Struck.jsx';
import { useGo } from './Links.jsx';
import { mkTrack } from './Track.jsx';
import { Prayers } from './Prayers.jsx';
import { rememberTitle } from './Splash.jsx';
import { useFit } from './fitText.js';
import { arrive, eat, strike, unstrike, yank } from './toss.js';
import { Day, ItemSheet } from './Day.jsx';
import { Trained } from './Trained.jsx';
import { Goals } from './Goals.jsx';
import { Goal, Wins } from './Wins.jsx';
import { tease } from './creature.js';
import { closedPlay } from './told';

const HOT_H = 48;
const LIES_MS = 1800, BEAT_MS = 240; // черта легла, и секунду видно, что дело убито
const people = n => `${num(n)} ${plural(n, 'участник', 'участника', 'участников')}`;
const MOVED = ['Записала. Следующий ход выше.', 'Сделал и не сдох, {ты}. Дальше.', 'Вот так бы каждый день, {бля}.'];
const WAVED = ['Ладно, вот другой.', 'Отмазался. Держи следующий, {ты}.'];
const PART = ['Эта часть дня закрыта, {ты}. Свободен до следующей.', 'Тут чисто, {бля}. Иди подыши, дальше я сама позову.', 'Всё отсюда вычеркнула. Даже скучно с тобой, {ты}.'];
const TRAINED = ['Записала. Мясо растёт.', 'Есть, вписала в спорт.'];
const WHAT = ['Засчитала. А что делал? Скажи голосом, впишу.', 'Есть. Наговори мне, что именно, и оно ляжет в спорт.'];
const CLOSED = ['День закрыт, {бля}. Даже придраться не к чему.', 'Всё вычеркнула. Кто ты такой и куда дел моего лентяя?'];
const IDLE = ['Ну? Я жду, {ты}.', 'Сидишь и пялишься, {бля}. Жми давай.', 'За уши тебя тянуть или сам встанешь?'];
const KEPT = ['Не вычеркну. Твоё видео лежит в боте, я его видела, {ты}.', 'Там доказательство, {бля}. Удали видео в боте, тогда поговорим.'];
const TAKEN = ['Взял. Теперь делай, а не любуйся, {ты}.', 'Взял, {бля}. Первый шаг сегодня, не завтра.'];
const PASSED = ['Мимо так мимо. Следующий давай.', 'Не твоё, поняла. Убрала нахуй.'];

const HOT = {
  track: h => [h.big, h.next ? `Дальше: ${h.next}` : 'Шаги закрыты, отправляй'],
  step: h => ['проспал', h.next ? `Обещал: ${h.next}` : 'Срок шага вышел'],
  owed: h => [`$${h.usd}`, 'Обещали и не заплатили'],
};

function Row({ children, ...props }) {
  return <motion.button layout="position" className="line row" transition={SOFT} {...props}>{children}</motion.button>;
}

const BUTTON = { pick: 'Открыть стопку', track: 'Открыть', idea: 'Записать' };
const TITLE_LINES = 3;
const GONE_ROW = { height: 0, opacity: 0, marginTop: 0 };

const DESK = ['step', 'work', 'track'];
/** Имя строки дня. Не меняется, когда дело сделано: иначе она бы пересобралась и черта началась бы заново. У одной заявки за день бывает два шага. */
const rowId = t => (DESK.includes(t.kind) ? `desk:${t.of}:${t.say ?? t.what ?? ''}` : `${t.kind}:${t.item ?? t.of ?? t.cat ?? ''}`);

/** Ходов больше нет: либо день закрыт, либо он от всего отмахнулся. */
const closedWords = (score, prayersLeft) => {
  if (prayersLeft && score.done + prayersLeft === score.of) return ['Остался намаз', 'Дела закрыты. Помолись, отметь ниже, и день твой.'];
  return score.done >= score.of ? ['День закрыт', 'Завтра принесу новое. Иди живи.'] : ['Всё отмёл', 'Список ниже ещё живой: ткни любое дело, и день не пропал.'];
};

const STIRS = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
const SAYS_MS = 1200, SAYS_AFTER_MS = 760; // её строка сдвигает экран, поэтому ждёт, пока ход долетит или карточка переедет
const IDLE_MS = 9000; // столько он может смотреть на ход и ничего не трогать
const BUSY_MS = 400; // она сама чем-то занята, спросить ещё раз
const RESTS_MS = 2200; // к этому времени всё легло на места
const rest = ms => new Promise(done => { setTimeout(done, ms); });

/** Слова хода. spat: рот, из которого вылетает этот. killed: дело сделано, она его вычёркивает. */
function Words({ move, s, spat, killed, onIdle, onOpen }) {
  const text = useMemo(() => ({ title: LINES.move.title(move), how: LINES.move.how(move, s), left: move.left === null ? '' : LINES.move.left(move.left) }), [move.key, move.why, s.tjs, s.by]);
  const title = useRef(null);
  useFit(title, TITLE_LINES, text.title);
  useLayoutEffect(() => {
    if (spat.current) arrive(title.current, spat.current);
    else if (move.why === 'back') tease('back');
    spat.current = null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = setTimeout(() => rememberTitle(title.current), RESTS_MS);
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
    <>
      {move.why === 'back' && <p className="moveback">Два дня тебя не было. Долгов нет, начинаем с малого.</p>}
      <h2 ref={title} className="movet" onClick={move.opp || BUTTON[move.kind] ? onOpen : undefined}><Struck on={killed}>{text.title}</Struck></h2>
      <p className="moveh">{text.left} {text.how}</p>
    </>
  );
}

/** Один ход. Выбрала Лилит, ему остаётся сделать или отмахнуться. Сама карточка стоит, едут только слова. */
function MoveCard({ move, s, spat, killed, closed, onIdle, onDid, onNah, onOpen }) {
  const [still] = useState(() => !!document.getElementById('splash'));
  const opens = BUTTON[move?.kind], word = opens ?? LINES.move[move?.kind === 'work' ? 'sat' : move?.kind === 'post' ? 'put' : 'did'];
  return (
    <motion.section className={`move${killed ? ' killed' : ''}`} initial={still ? false : { opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={SPRING}>
      <Roll at={move?.key ?? closed[0]} className="movebody">
        {move ? <Words key={move.key} move={move} s={s} spat={spat} killed={killed} onIdle={onIdle} onOpen={onOpen} />
          : <><h2 className="movet">{closed[0]}</h2><p className="moveh">{closed[1]}</p></>}
      </Roll>
      <AnimatePresence initial={false}>
        {move && (
          <motion.div key="row" className="btnrow" initial={GONE_ROW} animate={{ height: 'auto', opacity: 1, marginTop: 0 }} exit={GONE_ROW} transition={SPRING}>
            <button className="btn quiet" data-deed="silent" disabled={killed} onClick={onNah}>{LINES.move.nah}</button>
            <button className="btn solid" data-deed={opens ? undefined : 'silent'} aria-disabled={killed} onClick={opens ? onOpen : onDid}><Roll as="span" at={killed ? 'done' : word}>{killed ? <I.tick /> : word}</Roll></button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function Shot({ o, now, onTake, onSkip }) {
  const days = Math.floor(hoursLeft(o.dl, now) / 24);
  return (
    <motion.div key={o.id} className="shot" {...POUR} transition={SPRING}>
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
  const score = dayScore(tasks, today.read.length);
  const rhythm = rhythmOf(today.day), start = rhythm[placeAt(now, rhythm)] ?? 0;
  const [first] = hot;
  const burns = hot.filter(h => h.id !== move?.opp && !tasks.some(t => t.opp === h.id));
  const shot = st.shots.find(o => !st.decided.includes(o.id));
  const open = to => () => { haptic('select'); go(to); };
  const place = h => open({ tab: h.tab, seg: h.seg, id: h.id, open: h.kind !== 'owed' });

  const last = score.done + 1 === score.of;
  const column = useRef(null), spat = useRef(null), leaving = useRef(new Map());
  const [killing, setKilling] = useState(null); // ход, по которому сейчас идёт черта: карточка держит его, пока она не легла
  const [held, setHeld] = useState([]); // вычеркнутое лежит на глазах, пока она с ним не закончит
  const shown = killing ?? move;
  // С чем открыта форма своего дела: пустая, дело из списка или новое под цель. null: закрыта.
  const [adding, setAdding] = useState(null);
  const mark = (what, on) => {
    haptic(on ? 'success' : 'light');
    const gone = on ? [] : [what, setMark(what)].filter(m => st.marks.includes(m)); // без намаза нет и подхода после него
    set.marks(ms => (on ? [...ms, what] : ms.filter(m => !gone.includes(m))));
    if (isPrayer(what)) set.board(b => ({ ...b, prayed: b.prayed + (on ? 1 : -1) }));
    else if (on) trained(what.slice(0, -1));
    if (on && last && isPrayer(what)) { tease('closed'); say(rot('day.closed', CLOSED), 2); }
    if (on) act.mark(today.day, what, true); else gone.forEach(m => act.mark(today.day, m, false));
  };
  // Сделал то, что сам наметил: слова уже есть. Иначе она спросит, что это было.
  const trained = spot => {
    const words = meantAt(st.board.drills, spot, today.day);
    if (words) {
      const row = { id: crypto.randomUUID(), spot, words, done: true, on: today.day };
      set.board(b => ({ ...b, drills: [...b.drills, row] }));
      act.trained(row);
    }
    say(words ? rot('sport.did', TRAINED) : rot('sport.what', WHAT), 2);
  };
  const untrained = id => {
    haptic('light');
    set.board(b => ({ ...b, drills: b.drills.filter(d => d.id !== id) }));
    act.untrained(id);
  };
  const markDay = (day, what, on) => {
    if (day === today.day) { mark(what, on); return; }
    haptic(on ? 'success' : 'light');
    act.mark(day, what, on);
  };
  const titleOf = () => column.current?.querySelector('.movet');
  const rowOf = id => document.querySelector(`[data-task="${CSS.escape(id)}"] .struck`);
  const keepRow = id => { clearTimeout(leaving.current.get(id)); leaving.current.delete(id); setHeld(ids => (ids.includes(id) ? ids : [...ids, id])); };
  const letRow = id => leaving.current.set(id, setTimeout(() => { leaving.current.delete(id); setHeld(ids => ids.filter(x => x !== id)); }, LIES_MS));
  const praise = (m, id) => {
    const { place } = tasks.find(t => t.id === id) ?? {}, cleared = place && waitingAt(tasks, place).every(t => t.id === id);
    tease(last ? 'closed' : cleared ? 'right' : closedPlay(m));
    if (habitOf({ kind: m.kind, of: m.of ?? m.what }) === 'body' && !last) trained('body');
    else say(last ? rot('day.closed', CLOSED) : cleared ? rot('part.closed', PART) : rot('move.did', MOVED), 2);
  };
  /** Дело закрыто сразу, а черта идёт по нему там, где он нажал, и заодно там, где оно видно ещё. */
  const finish = async (m, onCard) => {
    haptic('light');
    const id = rowId(m), carded = move?.key === m.key;
    flushSync(() => { keepRow(id); if (carded) setKilling(move); closeMove(set, act, m); });
    const words = [carded && titleOf()?.querySelector('.struck'), rowOf(id)];
    await strike(...(onCard ? words : words.reverse()));
    haptic('success');
    letRow(id);
    if (carded) { await rest(BEAT_MS); setKilling(null); await rest(SAYS_AFTER_MS); }
    praise(m, id);
  };
  const did = () => { if (!killing) void finish(move, true); };
  const tick = async (t, row) => {
    if (killing?.key === t.key) return;
    if (t.kept) { haptic('error'); say(rot('move.kept', KEPT), 2); return; }
    haptic('light');
    if (t.at === null) { void finish(t, false); return; }
    keepRow(t.id);
    await unstrike(row.querySelector('.struck'));
    set.board(b => ({ ...b, scenes: b.scenes.filter(s => s.at !== t.at) }));
    act.undid(t.key, today.day);
    letRow(t.id);
  };
  const nah = () => {
    haptic('light');
    spat.current = eat(titleOf());
    set.board(b => ({ ...b, skips: [...b.skips, move.key] }));
    act.nah(today.day, move.key);
    setTimeout(() => say(rot('move.nah', WAVED), 2), SAYS_MS);
  };
  const placeOf = m => (m.kind === 'idea' ? { tab: 'ideas', seg: 'notes' }
    : m.kind === 'pick' && !m.opp ? { tab: 'opps', seg: 'stack' } : { tab: 'opps', seg: 'pipe', id: m.opp, open: true });
  const openTask = t => (t.kind === 'own' ? () => setAdding(st.board.items.find(i => i.id === t.item) ?? {}) : t.kind === 'pick' || t.opp ? open(placeOf(t)) : undefined);
  const deadlineOf = t => hoursLeft(st.tracks.find(x => x.id === t.opp)?.dl, now);
  const saveItem = item => {
    set.board(b => ({ ...b, items: b.items.some(i => i.id === item.id) ? b.items.map(i => (i.id === item.id ? item : i)) : [...b.items, item] }));
    act.item(item);
    setAdding(null);
  };
  const dropItem = id => {
    set.board(b => ({ ...b, items: b.items.filter(i => i.id !== id) }));
    act.dropItem(id);
    if (adding.id) setAdding(null);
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
      <div ref={column} className="col">
        <MoveCard move={shown} s={run} spat={spat} killed={killing !== null} closed={closedWords(score, today.prayers.length - today.read.length)} onIdle={() => say(rot('move.idle', IDLE), 1)} onDid={did} onNah={nah} onOpen={shown && open(placeOf(shown))} />
        <LilitLine />
        <Prayers today={today} now={now} meant={today.set && meantAt(st.board.drills, today.set, today.day)} onMark={mark} />
        <Trained drills={st.board.drills} today={today.day} onDrop={untrained} />
        <Day tasks={tasks} score={score} start={start} move={move} held={held} leftOf={deadlineOf} onTick={tick} onOpen={openTask} onAdd={() => setAdding({})} />
        {burns.length > 0 && <h2 className="part">Сроки</h2>}
        {burns.map(h => {
          const [big, sub] = HOT[h.kind](h);
          return <Row key={h.kind + h.id} data-hold={h.id} onClick={place(h)}><span className="grow"><b>{h.t}</b><span className="sub">{sub}</span></span><span className="amt">{big}</span></Row>;
        })}
      </div>
      <div className="col">
        <Goals board={st.board} today={today.day} set={set} act={act} onWay={(goal, item) => setAdding(item ?? { goal: goal.id })}>
          <Goal s={run} onOpen={open({ tab: 'money', seg: 'income' })} />
        </Goals>
        <Wins board={st.board} today={today.day} marks={today.read} soon={today.prayers.filter(p => p.state === 'ahead').map(p => p.id)} onMark={markDay} />

        {shot && <><h2 className="part">Лучший шанс</h2><Shot o={shot} now={now} onTake={() => decide(true)} onSkip={() => decide(false)} /></>}
      </div>
      <ItemSheet open={adding !== null} seed={adding} items={st.board.items} goals={st.board.goals.filter(g => g.at === null)} today={today.day} onSave={saveItem} onDrop={dropItem} onClose={() => setAdding(null)} />
    </div>
  );
}
