import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { RATE, SAY, STAGES, ago, bigLeft, dayKey, dueWord, fmtDate, fmtDl, hoursLeft, num, whenOf } from './data.js';
import { rot } from './lines.js';
import { I, POUR, SOFT, SPRING, haptic, useFly, useSay } from './ui.jsx';
import { SlideConfirm } from './controls.jsx';
import { tease } from './creature.js';
import { Ask } from './Ask.jsx';
import { Days, inDays } from './Days.jsx';
import { daysPlan } from './days.js';
import { Phrase } from './Phrase.jsx';
import { Roll } from './Roll.jsx';
import { Struck } from './Struck.jsx';
import { strike, unstrike } from './toss.js';
import { amountOf, spaced } from './phrase.js';
import { DRAFT, FRESH_MS, Stages, hoursWord, isFresh, isLive, logOf, missTally, stepHours, tickStep, trackFacts, workLeft } from './Track.jsx';
import { prizeOf, workName } from './answers.js';
import { Anvil } from './Anvil.jsx';

const WHY = ['Слабая идея', 'Сырое демо', 'Плохое видео', 'Текст не дотянул', 'Соперники сильнее', 'Хуй знает'];
const WHY_JOB = ['Мало опыта', 'Резюме не зацепило', 'Страна или виза', 'Взяли другого', 'Молча', 'Хуй знает'];
const DAY_MS = 864e5;
const SUBMIT_SETTLE_MS = 700;
// Дальше пары строк черновик уже считается начатым.
const DRAFT_MIN = 120;
const QUICK = ['С чего начать сегодня?', 'Чем их зацепить?', 'Где я проебусь?'];
const inMonths = days => dayKey(Date.now() + days * DAY_MS);

function Reasons({ kind, onPick }) {
  return <div className="opt">{(kind === 'hack' ? WHY : WHY_JOB).map(w => <button key={w} data-deed="lost" onClick={() => onPick(w)}>{w}</button>)}</div>;
}

function Draft({ t, misses, update }) {
  const [asked, setAsked] = useState(false), open = asked || !!t.draft;
  const write = v => update(t.id, x => ({ ...x, draft: v, stage: v.length > DRAFT_MIN ? Math.max(x.stage, 2) : x.stage }));
  if (!open) {
    return t.stage < 3 && (
      <button className="btn wide" onClick={() => { haptic('select'); setAsked(true); update(t.id, x => ({ ...x, draft: DRAFT[x.kind] })); }}>
        <I.text /> Начать черновик
      </button>
    );
  }
  return (
    <>
      <div className="sec">Черновик заявки</div>
      {t.stage < 3 && misses.length > 0 && (
        <div className="lilit"><div className="slab l1"><b>Л</b><span>Прошлые проёбы: {misses.map(([w, n]) => `${w.toLowerCase()} ×${n}`).join(', ')}. Не повторяй.</span></div></div>
      )}
      <textarea className="draft" value={t.draft} onChange={e => write(e.target.value)} />
    </>
  );
}

const PRIZE = [
  'Взяли, дали ', { id: 'sum', kind: 'num', empty: 'сколько', say: v => `$${spaced(v)}`, hint: v => (amountOf(v.sum) ? `≈ ${num(amountOf(v.sum) * RATE)} сомони` : 'В долларах') },
  ', а заплатят до ', { id: 'due', kind: 'date', empty: 'какого числа', say: v => fmtDate(`${v}T12:00:00+05:00`), options: [[inMonths(14), 'две недели'], [inMonths(30), 'месяц'], [inMonths(90), 'три месяца']] }, '.',
];

/** Ответ пришёл. Взять могут и без денег: стажировку, грант, место на защите. */
function Outcome({ t, now, onWon, onLost }) {
  const [mode, setMode] = useState(null);
  const quiet = t.submittedAt ? Math.floor((now - t.submittedAt) / DAY_MS) : 0;
  return (
    <section className="nowstep">
      {!mode && (
        <>
          <h3>{t.resultsAt ? (t.resultsAt < now ? `Обещали ответить ${fmtDate(t.resultsAt)}` : `Ответят ${whenOf(t.resultsAt)}`) : 'Ждём ответ'}</h3>
          {quiet > 0 && <p>Отправил {fmtDate(t.submittedAt)}, тишина {inDays(quiet)}.</p>}
          <div className="btnrow">
            <button className="btn" onClick={() => { haptic('select'); setMode('lost'); }}>Не взяли</button>
            <button className="btn solid" onClick={() => { haptic('select'); setMode('won'); }}>Взяли</button>
          </div>
        </>
      )}
      {mode === 'lost' && <><h3>Почему, по-честному?</h3><Reasons kind={t.kind} onPick={onLost} /></>}
      {mode === 'won' && (
        <>
          <button className="btn wide" onClick={e => onWon(0, null, e.currentTarget)}>Без денег, просто взяли</button>
          <Phrase parts={PRIZE} save="Записать приз" onSave={(v, el) => onWon(Math.round(amountOf(v.sum)), new Date(`${v.due}T12:00:00+05:00`).getTime(), el)} />
        </>
      )}
      {mode && <button className="btn quiet wide" onClick={() => setMode(null)}>Назад</button>}
    </section>
  );
}

function Result({ t, update, onReview }) {
  const { won, why } = t.result;
  const review = useRef(null);
  return (
    <section className="nowstep">
      <h3 className="huge">{won ? prizeOf(t.result) : 'Не взяли'}</h3>
      {why && <p>{why}</p>}
      {!won && !why && (
        <>
          <p>Почему, по-честному?</p>
          <Reasons kind={t.kind} onPick={w => { haptic('medium'); update(t.id, x => ({ ...x, result: { won: false, why: w }, next: `Мимо: ${w.toLowerCase()}` })); }} />
        </>
      )}
      {!won && why && <button ref={review} className="btn wide" onClick={() => onReview(t, review.current)}><I.content /> Разбор проёба в канал</button>}
    </section>
  );
}

/** Одно дело, за которое браться сейчас. Она его вычёркивает (killed), и на его место встаёт следующее. */
function NowStep({ t, i, killed, isLast, now, onDone, send }) {
  const [text, , mark] = t.steps[i] ?? [], hours = stepHours(t)[i];
  const when = [hours != null && hoursWord(hours), mark?.due && dueWord(mark.due, now)].filter(Boolean).join(', ');
  return (
    <section className={`nowstep${killed ? ' killed' : ''}`}>
      <Roll at={i}>
        <h3>{text ? <Struck on={killed}>{text}</Struck> : t.steps.length ? 'Шаги закрыты. Отправляй.' : 'Шагов нет, осталось отправить'}</h3>
        {mark?.note && <p>{mark.note}</p>}
        {when && <p className={mark?.due < now ? 'late' : ''}>{when}</p>}
      </Roll>
      <Roll at={isLast ? 'send' : 'do'}>
        {isLast ? send : <button className="btn solid wide" data-deed="silent" aria-disabled={killed} onClick={() => onDone(i, true)}><Roll as="span" at={killed}>{killed ? <I.tick /> : 'Сделал'}</Roll></button>}
      </Roll>
    </section>
  );
}

function Step({ s, i, hours, isNow, now, onToggle }) {
  const [text, done, mark] = s;
  return (
    <button className={`check${done ? ' done' : ''}${isNow ? ' isnow' : ''}`} data-step={i} data-deed="silent" aria-pressed={done} onClick={() => onToggle(i)}>
      <span className="box">
        <AnimatePresence initial={false}>{done && <motion.span exit={{ scale: 0 }} transition={SPRING}><I.tick /></motion.span>}</AnimatePresence>
      </span>
      <span className="lbl"><Struck on={done}>{text}</Struck>{!done && !isNow && mark?.note && <small>{mark.note}</small>}</span>
      {hours != null ? <span className="hrs">{hoursWord(hours)}</span>
        : !done && mark?.due && <span className={`hrs${mark.due < now ? ' late' : ''}`}>{dueWord(mark.due, now)}</span>}
    </button>
  );
}

export function TrackSheet({ track: t, tracks, own, works, links, anvil, onClose, update, onSubmitted, onWon, onReview }) {
  const say = useSay();
  const fly = useFly();
  const slideRef = useRef(null), title = useRef(null);
  const [killing, setKilling] = useState(null); // шаг, по которому сейчас идёт черта
  if (!t) return null;
  const now = Date.now(), live = isLive(t, now), hours = stepHours(t), open = t.stage < 3;
  const misses = missTally(tracks.filter(x => x.id !== t.id));
  const log = isFresh(t, now) ? logOf(t).filter(e => now - e.at < FRESH_MS) : [];
  const nxt = t.steps.findIndex(s => !s[1]), done = t.steps.filter(s => s[1]).length;
  // Последний шаг это и есть отправка: вместо «Сделал» под ним сразу протяжка.
  const isLast = killing === null && t.steps.length - done <= 1;
  const plan = daysPlan({ hours: workLeft(t), dl: t.dl, marks: t.steps.filter(s => !s[1] && s[2]?.due).map(s => s[2].due) }, now);

  const toggle = async (i, onCard = false) => {
    const willDo = !t.steps[i][1], shown = i === nxt && !isLast, sheet = title.current.parentElement, row = sheet.querySelector(`[data-step="${i}"] .struck`);
    haptic(willDo ? 'light' : 'select');
    if (!willDo) await unstrike(row);
    flushSync(() => { if (willDo && shown) setKilling(i); update(t.id, x => tickStep(x, i, willDo)); });
    if (!willDo) return;
    const words = [shown && sheet.querySelector('.nowstep .struck'), row];
    await strike(...(onCard ? words : words.reverse()));
    setKilling(null);
    if (Math.random() < 0.5) say(rot('step', SAY.step), 1);
  };
  const submit = () => {
    fly(slideRef.current, '[data-seg=stats]', '+1 подача');
    onSubmitted();
    say(SAY.submitted, 3);
    setTimeout(() => update(t.id, x => ({ ...x, stage: 3, next: 'Ждём итог', submittedAt: Date.now() })), SUBMIT_SETTLE_MS);
  };
  const won = (usd, due, el) => {
    const prize = usd ? `$${num(usd)}` : '';
    fly(el, usd ? '[data-tab=money]' : '[data-seg=stats]', usd ? `+${prize}` : '+1 победа');
    tease(usd ? 'money' : 'closed');
    update(t.id, x => ({ ...x, stage: 4, result: { won: true, usd }, next: usd ? `Приз ${prize}` : 'Взяли' }));
    onWon(t, usd, due);
    say(usd ? SAY.won(prize) : SAY.taken, 3);
  };
  const lost = why => {
    haptic('medium');
    update(t.id, x => ({ ...x, stage: 4, result: { won: false, why }, next: `Мимо: ${why.toLowerCase()}` }));
    say(SAY.lost, 2);
  };

  const send = (
    <div className="send">
      {t.u && !own && <a className="btn" href={t.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть форму</a>}
      <SlideConfirm label={own ? 'Протяни, если запустил' : 'Протяни, если подал'} doneLabel={own ? 'Запущено' : 'Подано'} onConfirm={submit} btnRef={slideRef} />
    </div>
  );

  return (
    <>
      <h2 ref={title}>{t.t}</h2>
      <div className="mute">{t.o}</div>
      <Stages stage={t.stage} names />
      {open && t.dl && (
        <div className="dl"><b>{hoursLeft(t.dl, now) > 0 ? bigLeft(hoursLeft(t.dl, now)) : 'Срок вышел'}</b><span>до {fmtDl(t.dl)}</span>{(plan.work > 0 || plan.cells.includes('due')) && <Days plan={plan} legend={!!t.cat} />}</div>
      )}
      {open && <NowStep t={t} i={killing ?? nxt} killed={killing !== null} isLast={isLast} now={now} onDone={toggle} send={send} />}
      {open && <Anvil {...anvil} text={t.draft} onPut={text => update(t.id, x => ({ ...x, draft: text, stage: Math.max(x.stage, 1) }))} />}
      {t.stage === 3 && <Outcome t={t} now={now} onWon={won} onLost={lost} />}
      {t.stage === 4 && t.result && <Result t={t} update={update} onReview={onReview} />}
      {log.length > 0 && (
        <>
          <div className="sec">Клод сделал за сутки</div>
          <ol className="tlog">
            <AnimatePresence initial={false}>
              {log.map((e, i) => (
                <motion.li key={`${e.at}${e.t}`} layout className={i === 0 && live ? 'live' : ''} {...POUR} transition={SOFT}>
                  <time>{ago(e.at)}</time><span>{e.t}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </>
      )}
      {t.steps.length > 0 && <div className="sec row2"><span>Все шаги</span><span>{done} из {t.steps.length}</span></div>}
      {t.steps.map((s, i) => <Step key={i} s={s} i={i} hours={hours[i]} isNow={open && i === nxt} now={now} onToggle={toggle} />)}
      {open && !isLast && send}
      {works.length > 0 && <div className="sec">Что отправляешь</div>}
      {works.map(w => (
        <a key={w.name} className="line row" href={w.url} target="_blank" rel="noopener noreferrer">
          <span className="grow"><b>{workName(w)}</b><span className="sub">{w.summary}</span></span>{w.url && <I.link />}
        </a>
      ))}
      {links}
      <Draft t={t} misses={misses} update={update} />
      <Ask about={t.id} facts={trackFacts(t)} quick={QUICK} />
      <button className="btn quiet wide" onClick={onClose}>Закрыть</button>
    </>
  );
}
