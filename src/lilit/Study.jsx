import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { plural, whenOf } from './data.js';
import { rot } from './lines.js';
import { I, SOFT, SPRING, haptic, useSay } from './ui.jsx';
import { namesOf, tallyOf } from './forge.js';
import { payOf } from './live';
import { tease } from './creature.js';
import { Struck } from './Struck.jsx';
import { eat } from './toss.js';
import { useMinds } from './minds.ts';

export const MOST = 5;
const WISH_MAX = 300;
const NOTHING = 'Ни одну не делай';
export const WHO = { claude: 'Клод', gemini: 'Gemini' };
const NEWS = [
  s => (s.answer.mix ? `Выковала: «${s.answer.mix.title}». Иди смотри, {ты}.` : 'Кузня остыла. Из этого не выжило нихуя, глянь почему.'),
  s => (s.answer.dead.length ? `Кузня закончила. ${s.answer.dead.length} ${plural(s.answer.dead.length, 'мысль сдохла', 'мысли сдохли', 'мыслей сдохло')}, {бля}. Иди глянь, что осталось.` : 'Кузня закончила. Там без сахара, {ты}, читай.'),
];

/** Скажет, когда из кузни вышло готовое, на какой бы вкладке он ни сидел. */
export function ForgeNews({ studies }) {
  const say = useSay();
  const known = useRef(null);
  useEffect(() => {
    const done = studies.filter(s => s.answer), before = known.current;
    known.current = new Set(studies.filter(s => !s.answer).map(s => s.id));
    const fresh = before && done.find(s => before.has(s.id));
    if (!fresh) return;
    haptic('success');
    tease('idea');
    say(rot('study.done', NEWS, fresh), 2);
  }, [studies, say]);
  return null;
}

// Оценка читается весом слова: чем твёрже, тем жирнее. Ноль едва виден.
const MARKS = { who: 'клиент', pain: 'боль', now: 'момент', can: 'по силам', sticks: 'помнят' };
const HEFT = [[220, 44], [400, 62], [680, 82], [960, 108]];
function Marks({ marks }) {
  return (
    <span className="marks">
      {Object.entries(MARKS).map(([id, name]) => {
        const n = marks[id], [wght, wdth] = HEFT[n];
        return <span key={id} className={`m${n}`} aria-label={`${name}: ${n} из 3`} style={{ fontVariationSettings: `'wght' ${wght}, 'wdth' ${wdth}` }}>{name}</span>;
      })}
    </span>
  );
}

function Mixed({ names }) {
  return <span className="mixed">{names.map((n, i) => <span key={n + i}>{i > 0 && <i>+</i>}{n}</span>)}</span>;
}

const waits = (study, mac) => (study.taken ? 'Клод, Codex и DeepSeek лупят по ней' : mac ? 'Мак разжигает горн' : study.ideas.length ? 'Мак спит, поэтому думает Gemini' : 'Начну, как проснётся Мак');

/** Заготовка строкой: ждёт, готова или сдохла. */
export function StudyRow({ study, st, onOpen, onAgain }) {
  const mac = useMinds();
  const names = namesOf(study, st), { answer } = study;
  if (!answer) {
    return (
      <motion.div layout className={`study${study.lost ? '' : ' wait'}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={SOFT}>
        {names.length ? <Mixed names={names} /> : <span className="mixed">Новая идея</span>}
        {study.lost
          ? <div className="row2"><span className="mute">Никто не осилил.</span><button className="btn sm" data-deed="chew" onClick={() => onAgain(study)}>Ещё раз</button></div>
          : <span className="mute">{waits(study, mac)}</span>}
      </motion.div>
    );
  }
  const { mix } = answer, pay = mix && payOf(mix.pays), tally = tallyOf(answer);
  return (
    <motion.button layout className="study" data-hold={study.id} onClick={() => onOpen(study.id)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -60 }} transition={SOFT}>
      <b className="studyt">{mix?.title ?? NOTHING}</b>
      {(pay || tally) && <span className="studyrow">{pay && <span className="findpay">{pay}</span>}{tally && <span className="mute">{tally}</span>}</span>}
      {mix?.marks ? <Marks marks={mix.marks} /> : <span className="mute">{answer.say}</span>}
    </motion.button>
  );
}

const FATE = { go: 'делай', fix: 'чини', dead: 'брось' };
const DIED = { average: 'придумают все', taken: 'уже есть', weak: 'слабая' };
const VOICE = { claude: 'Клод', codex: 'Codex', deepseek: 'DeepSeek', grok: 'Grok' };
const Facts = ({ rows }) => <dl className="facts wide">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

export function StudySheet({ study, st, onTake, onDrop, onOpenIdea }) {
  const take = useRef(null);
  if (!study?.answer) return null;
  const { say, ideas, mix, voices, dead, seen } = study.answer, names = new Map(study.ideas.map((id, i) => [id, namesOf(study, st)[i]]));
  return (
    <>
      {names.size > 0 && <Mixed names={[...names.values()]} />}
      <h2 className="bladet">{mix?.title ?? NOTHING}</h2>
      {mix && <p>{mix.pitch}</p>}
      <div className="lilit verdictline"><div className="slab l2"><b>{WHO[study.by][0]}</b><span>{say}</span></div></div>
      {mix?.marks && <Marks marks={mix.marks} />}
      {mix && <Facts rows={[['Кому', mix.who], ['Платит', mix.pays], ['Чем бьёт', mix.edge], ['Сдохнет', mix.risk?.why], ['Спасёт', mix.risk?.fix], ['Начни', mix.first]]} />}
      {voices.length > 0 && <h3 className="part">Кто что сказал</h3>}
      {voices.map(v => <div key={v.by} className={`voice${v.yes ? '' : ' no'}`}><b>{v.yes ? 'за' : 'против'}</b><p>{v.said}<span>{VOICE[v.by]}</span></p></div>)}
      {ideas.length > 1 && <h3 className="part">По одной</h3>}
      {ideas.length > 1 && ideas.map(i => (
        <div key={i.id} className="weighed">
          <div className="row2"><h4>{names.get(i.id)}</h4><b>{FATE[i.fate]}</b></div>
          <p><I.plus />{i.good}</p>
          <p className="mute"><I.minus />{i.bad}</p>
        </div>
      ))}
      {dead.length > 0 && <h3 className="part">Умерло в кузне</h3>}
      {dead.length > 0 && <ul className="slain">{dead.map(d => <li key={d.what}><Struck on>{d.what}</Struck>{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer">{DIED[d.why]}</a> : <em>{DIED[d.why]}</em>}</li>)}</ul>}
      {seen.length > 0 && <h3 className="part">Похожее в мире</h3>}
      {seen.map(s => <a key={s.url} className="line row" href={s.url} target="_blank" rel="noopener noreferrer"><span className="grow">{s.name}</span><I.link /></a>)}
      <p className="sethint">{WHO[study.by]}, {whenOf(study.doneAt)}.{study.wish && ` Ты просил: ${study.wish}`}{study.by === 'gemini' && ' Мак спал, в сеть никто не лазил. Проснётся, перекуёт.'}</p>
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

/** Он выбирает, что пойдёт в кузню: свои идеи и то, что ему нашли. */
export function StudyPick({ st, start, onGive }) {
  const [picked, setPicked] = useState(start), [wish, setWish] = useState('');
  const give = useRef(null);
  const full = picked.length >= MOST;
  const toggle = id => setPicked(xs => (xs.includes(id) ? xs.filter(x => x !== id) : [...xs, id]));
  const row = i => <Pick key={i.id} idea={i} on={picked.includes(i.id)} full={full} onTap={() => toggle(i.id)} />;
  const own = [...st.ideas].sort((a, b) => start.includes(b.id) - start.includes(a.id) || (b.at ?? 0) - (a.at ?? 0));
  return (
    <>
      <h2>Что в кузню</h2>
      <p className="mute">До пяти.</p>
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
