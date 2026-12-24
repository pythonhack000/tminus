import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'motion/react';
import { useNow } from '../life/useNow';
import { ago, dayKey, fmtTime, hoursLeft, num, plural } from './data.js';
import { prayersOf } from './day.js';
import { episode, nextMove, sceneOf, season } from '../../supabase/functions/_shared/moves';
import { LINES } from '../life/voice';
import { opener, rot } from './lines.js';
import { nowOf } from './now.js';
import { I, LilitLine, SOFT, SPRING, haptic, useOpener, useSay } from './ui.jsx';
import { useGo } from './Links.jsx';
import { mkTrack } from './Track.jsx';
import { rememberTitle } from './Splash.jsx';
import { arrive, eat, squeeze, toss } from './toss.js';
import { tease } from './creature.js';

const HOT_H = 48;
const people = n => `${num(n)} ${plural(n, 'участник', 'участника', 'участников')}`;
const MOVED = ['Записала. Кадр в ленте, следующий ход выше.', 'Сделал и не сдох, {ты}. Дальше.', 'Вот так бы каждый день, {бля}.'];
const WAVED = ['Ладно, вот другой.', 'Отмазался. Держи следующий, {ты}.'];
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

function Prayers({ prayers, onMark }) {
  return (
    <div className="prayers" role="group" aria-label="Намаз">
      {prayers.map(p => (
        <button key={p.id} className={`${p.done ? 'on' : ''}${p.next ? ' next' : ''}`} aria-pressed={p.done} onClick={() => onMark(p.id, !p.done)}>
          <span>{p.name}</span><b>{fmtTime(p.at)}</b><i>{p.done && <I.tick />}</i>
        </button>
      ))}
    </div>
  );
}

const BUTTON = { pick: 'Открыть стопку', track: 'Открыть', idea: 'Записать' };
const LONG = 22, VERY_LONG = 44;

const CELLS_MAX = 20;

/** Сезон: одна цель и сколько серий до неё. Клетка на серию, в последней кубок. */
function Season({ s, onOpen }) {
  const ahead = s.total - s.n + 1;
  if (s.over) {
    return <button className="season" onClick={onOpen}><span className="seasonrow"><b>Сезон закончился: {num(s.got)} из {num(s.tjs)} сомони</b></span><span className="seasonrow">Новую цель и срок поставь в настройках.</span></button>;
  }
  return (
    <button className="season" onClick={onOpen}>
      {s.total <= CELLS_MAX && <span className="cells" aria-hidden="true">{Array.from({ length: s.total }, (_, i) => <i key={i} className={i + 1 < s.n ? 'past' : i + 1 === s.n ? 'on' : ''}>{i + 1 === s.total ? <I.cup /> : i + 1}</i>)}</span>}
      <span className="seasonrow"><b>{s.rest ? `Осталось ${num(s.rest)} сомони` : `Цель взята: ${num(s.got)} сомони`}</b><span>{ahead === 1 ? 'финал' : `${ahead} ${plural(ahead, 'серия', 'серии', 'серий')}`}</span></span>
    </button>
  );
}

const SAYS_MS = 800; // её строка сдвигает экран, поэтому ждёт, пока ход долетит
const RESTS_MS = 1500; // к этому времени всё легло на места

/** Один ход. Выбрала Лилит, ему остаётся сделать или отмахнуться. */
function MoveCard({ move, s, came, onDid, onNah, onOpen }) {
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

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const SHOWN = 4;
const FRAME = { step: I.tick, work: I.code, post: I.content, sent: I.arrow, won: I.cup, idea: I.ideas, body: I.body, film: I.play, biz: I.shop, money: I.money };
const LEFT = {
  hack: ['хакатон', 'хакатона', 'хакатонов'], intern: ['стажировка', 'стажировки', 'стажировок'], job: ['отклик', 'отклика', 'откликов'],
  grant: ['школа или грант', 'школы или гранты', 'школ или грантов'], body: ['тренировка', 'тренировки', 'тренировок'], film: ['съёмка', 'съёмки', 'съёмок'],
  biz: ['клиент', 'клиента', 'клиентов'], money: ['подсчёт денег', 'подсчёта денег', 'подсчётов денег'],
};

/** Неделя как монтажная лента: каждое сделанное дело это кадр своего дня. Пустой день просто пустой. */
function Reel({ ep, today, flying }) {
  const [day, setDay] = useState(today);
  const own = ep.scenes.filter(s => s.day === day);
  return (
    <>
      <div className="parthead"><h2 className="part">Серия {ep.n}</h2><span>{ep.scenes.length} {plural(ep.scenes.length, 'сцена', 'сцены', 'сцен')}{ep.before > 0 && `, в прошлой ${ep.before}`}</span></div>
      <div className="reel" role="group" aria-label="Сцены по дням">
        {DAYS.map((name, i) => {
          const all = ep.scenes.filter(s => s.day === i);
          return (
            <button key={name} className={`${i === day ? 'on' : ''}${i > today ? ' ahead' : ''}`} aria-pressed={i === day} disabled={i > today} aria-label={`${name}: ${all.length}`} onClick={() => { haptic('select'); setDay(i); }}>
              <span className="frames">
                {all.length > SHOWN && <em>+{all.length - SHOWN}</em>}
                {all.slice(-SHOWN).reverse().map((s, n) => {
                  const Icon = FRAME[s.kind], away = flying && i === today && n === 0;
                  return <motion.i key={s.kind + s.at + away} layout data-slot={away || undefined} className={[s.back && 'back', away && 'away'].filter(Boolean).join(' ')} initial={{ scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING}><Icon /></motion.i>;
                })}
              </span>
              <span className="reelday">{name}</span>
            </button>
          );
        })}
      </div>
      {own.length > 0 && <ul className="takes">{own.map(s => <li key={s.kind + s.at}><b>{LINES.move.scene[s.kind]}</b>{s.title && ` ${s.title}`}</li>)}</ul>}
      {ep.left.length > 0 && <p className="toend">До воскресенья: {ep.left.map(x => `${x.n} ${plural(x.n, ...LEFT[x.id])}`).join(', ')}.</p>}
    </>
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
  const ep = useMemo(() => episode(st.board, now), [st.board, now]);
  const move = useMemo(() => nextMove(st.board, now), [st.board, now]);
  const run = useMemo(() => season(st.board, now), [st.board, now]);
  const [first] = hot;
  const burns = hot.filter(h => h.id !== move?.opp);
  const shot = st.shots.find(o => !st.decided.includes(o.id));
  const open = to => () => { haptic('select'); go(to); };
  const place = h => open({ tab: h.tab, seg: h.seg, id: h.id, open: h.kind !== 'owed' });

  const came = useRef(null);
  const [flying, setFlying] = useState(false);
  const mark = (what, on) => {
    haptic(on ? 'success' : 'light');
    set.marks(ms => (on ? [...ms, what] : ms.filter(m => m !== what)));
    act.mark(today.day, what, on);
  };
  const did = (heading, button) => {
    if (flying) return;
    haptic('light');
    came.current = {};
    const title = sceneOf(move);
    // Шаг прячется из ходов до ответа сервера, иначе он тут же предложит себя снова.
    const from = squeeze(heading, button);
    flushSync(() => {
      setFlying(true);
      set.board(b => ({ ...b, skips: [...b.skips, move.key], scenes: [...b.scenes, { kind: move.kind, at: Date.now(), title, cat: null }] }));
    });
    act.did(move.key, title);
    toss(from, document.querySelector('[data-slot]')).then(() => {
      haptic('success');
      setFlying(false);
      say(rot('move.did', MOVED), 2);
    });
  };
  const nah = heading => {
    haptic('light');
    came.current = { mouth: eat(heading) };
    set.board(b => ({ ...b, skips: [...b.skips, move.key] }));
    act.nah(today.day, move.key);
    setTimeout(() => say(rot('move.nah', WAVED), 2), SAYS_MS);
  };
  const openMove = open(move?.kind === 'idea' ? { tab: 'ideas', seg: 'notes' }
    : move?.kind === 'pick' ? { tab: 'opps', seg: 'stack', cat: move.cat } : { tab: 'opps', seg: 'pipe', id: move?.opp, open: true });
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
        <Season s={run} onOpen={open({ tab: 'money', seg: 'income' })} />
        {move ? <MoveCard key={move.key} move={move} s={run} came={came} onDid={did} onNah={nah} onOpen={openMove} />
          : <p className="calm">{ep.left.length ? 'Всё отмёл. Завтра принесу новое.' : 'Неделя закрыта. Иди живи.'}</p>}

        <LilitLine />
        {burns.map(h => {
          const [big, sub] = HOT[h.kind](h);
          return <Row key={h.kind + h.id} data-hold={h.id} onClick={place(h)}><span className="grow"><b>{h.t}</b><span className="sub">{sub}</span></span><span className="amt">{big}</span></Row>;
        })}
      </div>
      <div className="col">
        <Reel ep={ep} flying={flying} today={(new Date(`${today.day}T00:00:00Z`).getUTCDay() + 6) % 7} />

        <h2 className="part">Намаз</h2>
        <Prayers prayers={today.prayers} onMark={mark} />

        {shot && <><h2 className="part">Лучший шанс</h2><Shot o={shot} now={now} onTake={() => decide(true)} onSkip={() => decide(false)} /></>}

        {doing.length > 0 && <h2 className="part">Что сделал Клод</h2>}
        {doing.map(d => (
          <Row key={d.id} data-hold={d.id} onClick={open({ tab: 'opps', seg: 'pipe', id: d.id, open: true })}>
            <span className="grow"><b>{d.t}</b><span className="sub said">{d.now}</span></span>
            <span className={`tago${d.live ? ' live' : ''}`}>{d.live ? 'сейчас' : ago(d.at, now)}</span>
          </Row>
        ))}
      </div>
    </div>
  );
}
