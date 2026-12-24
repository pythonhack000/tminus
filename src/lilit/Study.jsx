import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { plural, whenOf } from './data.js';
import { rot } from './lines.js';
import { I, SOFT, SPRING, haptic, useSay } from './ui.jsx';
import { namesOf } from './claude.js';
import { tease } from './creature.js';
import { eat } from './toss.js';
import { useMinds } from './minds.ts';

export const MOST = 5;
const WISH_MAX = 300;
const NOTHING = 'Ни одну не делай';
export const WHO = { claude: 'Клод', gemini: 'Gemini' };
const NEWS = [
  s => `${WHO[s.by]} прожевал твои идеи. Иди читай, {ты}, там без сахара.`,
  s => `Разбор готов. ${s.answer.mix ? 'Он сказал, что из этого делать, глянь.' : 'Советует не делать ничего из этого, {бля}. Почитай.'}`,
];
const PORTRAIT_NEWS = [
  s => `${WHO[s.by]} разобрал тебя по костям. Иди читай, {ты}, под победами.`,
  s => `Я теперь знаю о тебе всё, {бля}. ${s.answer.set.length ? 'И что поменять, тоже.' : 'Менять, как ни странно, нечего.'}`,
];

/** Скажет, когда ответ готов, на какой бы вкладке он ни сидел. */
function useNews(rows, name, lines) {
  const say = useSay();
  const known = useRef(null);
  useEffect(() => {
    const done = rows.filter(s => s.answer), before = known.current;
    known.current = new Set(rows.filter(s => !s.answer).map(s => s.id));
    const fresh = before && done.find(s => before.has(s.id));
    if (!fresh) return;
    haptic('success');
    tease('idea');
    say(rot(name, lines, fresh), 2);
  }, [rows, name, lines, say]);
}
export function AnswerNews({ studies, portraits }) {
  useNews(studies, 'study.done', NEWS);
  useNews(portraits, 'portrait.done', PORTRAIT_NEWS);
  return null;
}

function Mixed({ names }) {
  return <span className="mixed">{names.map((n, i) => <span key={n + i}>{i > 0 && <i>+</i>}{n}</span>)}</span>;
}

/** Разбор строкой: ждёт, готов или сдох. */
export function StudyRow({ study, st, onOpen, onAgain }) {
  const mac = useMinds();
  const names = namesOf(study, st), { answer } = study;
  if (!answer) {
    return (
      <motion.div layout className={`study${study.lost ? '' : ' wait'}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={SOFT}>
        <Mixed names={names} />
        {study.lost
          ? <div className="row2"><span className="mute">Никто не осилил.</span><button className="btn sm" data-deed="chew" onClick={() => onAgain(study)}>Ещё раз</button></div>
          : <span className="mute">{mac ? 'Клод читает и роется в сети' : 'Мак спит, поэтому думает Gemini'}</span>}
      </motion.div>
    );
  }
  return (
    <motion.button layout className="study" data-hold={study.id} onClick={() => onOpen(study.id)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -60 }} transition={SOFT}>
      <Mixed names={names} />
      <b className="studyt">{answer.mix?.title ?? NOTHING}</b>
      <span className="mute">{study.made ? 'Уже в Атласе' : answer.say}</span>
    </motion.button>
  );
}

export function StudySheet({ study, st, onTake, onDrop, onOpenIdea }) {
  const take = useRef(null);
  if (!study?.answer) return null;
  const { say, ideas, mix, seen } = study.answer, names = new Map(study.ideas.map((id, i) => [id, namesOf(study, st)[i]]));
  return (
    <>
      <Mixed names={[...names.values()]} />
      <h2>{mix?.title ?? NOTHING}</h2>
      {mix && <p>{mix.pitch}</p>}
      <div className="lilit verdictline"><div className="slab l2"><b>{WHO[study.by][0]}</b><span>{say}</span></div></div>
      {mix && [['Кому', mix.who], ['Кто платит', mix.pays], ['Первый шаг', mix.first]].map(([l, t]) => <div key={l}><div className="sec">{l}</div><p>{t}</p></div>)}
      {ideas.length > 0 && <h3 className="part">По одной</h3>}
      {ideas.map(i => (
        <div key={i.id} className="weighed">
          <h4>{names.get(i.id)}</h4>
          <p><I.plus />{i.good}</p>
          <p className="mute"><I.minus />{i.bad}</p>
        </div>
      ))}
      {seen.length > 0 && <h3 className="part">Что уже есть в мире</h3>}
      {seen.map(s => <a key={s.url} className="line row" href={s.url} target="_blank" rel="noopener noreferrer"><span className="grow">{s.name}</span><I.link /></a>)}
      <p className="sethint">{WHO[study.by]}, {whenOf(study.doneAt)}.{study.wish && ` Ты просил: ${study.wish}`}{study.by === 'gemini' && ' В сеть он не лазил, так что проверь сам.'}</p>
      <div className="btnrow">
        <button className="btn" data-deed="drop" onClick={() => onDrop(study)}>Выкинуть</button>
        {study.made
          ? <button className="btn solid" onClick={() => onOpenIdea(study.made)}>Открыть идею</button>
          : mix && <button ref={take} className="btn solid" data-deed="silent" onClick={() => onTake(study, take.current)}>Беру</button>}
      </div>
    </>
  );
}

function Pick({ idea, on, full, onTap }) {
  const title = useRef(null);
  const tap = () => {
    if (!on && full) { haptic('error'); return; }
    haptic('select');
    if (!on) eat(title.current);
    onTap();
  };
  return (
    <button className={`idea pickrow${on ? ' on' : ''}${!on && full ? ' full' : ''}`} data-deed="silent" aria-pressed={on} onClick={tap}>
      <span className="grow"><h4 ref={title}>{idea.t}</h4>{idea.pitch && <span className="when">{idea.pitch}</span>}</span>
      <span className="tickbox" aria-hidden="true"><AnimatePresence>{on && <motion.i initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING}><I.tick /></motion.i>}</AnimatePresence></span>
    </button>
  );
}

/** Он выбирает, что отдать: свои идеи и то, что ему нашли. */
export function StudyPick({ st, start, onGive }) {
  const [picked, setPicked] = useState(start), [wish, setWish] = useState('');
  const give = useRef(null);
  const full = picked.length >= MOST;
  const toggle = id => setPicked(xs => (xs.includes(id) ? xs.filter(x => x !== id) : [...xs, id]));
  const row = i => <Pick key={i.id} idea={i} on={picked.includes(i.id)} full={full} onTap={() => toggle(i.id)} />;
  const own = [...st.ideas].sort((a, b) => start.includes(b.id) - start.includes(a.id) || (b.at ?? 0) - (a.at ?? 0));
  return (
    <>
      <h2>Что отдать Клоду</h2>
      <p className="mute">Бери до пяти. Он скажет, что в них сильное, где они сдохнут и что из них можно слепить.</p>
      {own.map(row)}
      {st.finds.length > 0 && <div className="sec">Найденные</div>}
      {st.finds.map(row)}
      <div className="givebar">
        <input className="field" value={wish} maxLength={WISH_MAX} onChange={e => setWish(e.target.value)} placeholder="Что учесть: неделя времени, денег ноль" aria-label="Что учесть" />
        <button ref={give} className="btn solid" data-deed="chew" disabled={!picked.length} onClick={() => onGive(picked, wish.trim(), give.current)}>
          {picked.length ? `Отдать ${picked.length} ${plural(picked.length, 'идею', 'идеи', 'идей')}` : 'Выбери хоть одну'}
        </button>
      </div>
    </>
  );
}
