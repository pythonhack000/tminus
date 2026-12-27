import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { fmtTime, plural } from './data.js';
import { Phrase } from './Phrase.jsx';
import { LINES } from '../life/voice';
import { dayPlay } from './told';
import { Struck } from './Struck.jsx';
import { wipe } from './turn.js';
import { byParts, shortDay } from './day.js';
import { minutesLeft } from '../../supabase/functions/_shared/moves';
import { PARTS } from '../../supabase/functions/_shared/rhythm';
import { I, Num, SOFT, Sheet, haptic } from './ui.jsx';

export const FRAME = { step: I.code, work: I.code, track: I.code, pick: I.arrow, post: I.content, sent: I.arrow, won: I.cup, idea: I.ideas, body: I.body, film: I.play, biz: I.shop, money: I.money, own: I.tick, pray: I.moon };
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WORKDAYS = [0, 1, 2, 3, 4];
const HINTS = ['Компания', 'Учёба', 'Английский', 'Чтение'];
const TITLE_MAX = 80;
const HOURS = 48;

export const when = days => {
  if (days.length === 7) return 'каждый день';
  if (days.length === 6) return `каждый день кроме ${DAYS[DAYS.findIndex((_, i) => !days.includes(i))].toLowerCase()}`;
  return days.join() === WORKDAYS.join() ? 'по будням' : days.map(d => DAYS[d].toLowerCase()).join(', ');
};

const LAID = { initial: { opacity: 0, height: 0 }, animate: { opacity: 1, height: 'auto' }, exit: { opacity: 0, height: 0 } };

/** Одно дело дня. Кадр слева закрывает его, слова ведут туда, где его делают. */
function Task({ t, left, now, away, onTick, onOpen }) {
  const { name, sub } = LINES.move.row(t), done = t.at !== null;
  const Icon = FRAME[t.kind], ticks = t.kind !== 'pick' && t.kind !== 'track' && !(done && t.kind === 'step');
  const press = ticks ? onTick : onOpen;
  const side = done ? t.week && `${t.week.done} из ${t.week.of}`
    : t.time ?? (left < HOURS ? `до сдачи ${Math.max(Math.floor(left), 1)} ч` : t.min ? LINES.move.took(t.min) : t.week && `${t.week.done} из ${t.week.of}`);
  return (
    <motion.li layout="position" {...LAID} transition={SOFT} className={`task${done ? ' done' : ''}${t.skipped ? ' waved' : ''}${now ? ' now' : ''}`} data-task={t.id}>
      <button className="taskbox" aria-pressed={ticks ? done : undefined} aria-label={ticks ? `${name}: ${done ? 'вернуть' : 'сделал'}` : `${name}: открыть`} data-deed="silent" onClick={press}>
        <i className={away ? 'away' : ''} data-slot={away || undefined}>{done && t.kind !== 'pick' ? <I.tick /> : <Icon />}</i>
      </button>
      <button className="taskname" data-deed="silent" onClick={onOpen ?? press}>
        <Struck on={done}>{name}</Struck>
        {sub && <span className="sub">{sub}</span>}
      </button>
      {side && <span className="taskn">{side}</span>}
    </motion.li>
  );
}

/** Имя части дня и когда она начинается. Та, что идёт сейчас, светлее. */
function Part({ id, name, at, now }) {
  return (
    <motion.li layout="position" {...LAID} transition={SOFT} className={`daypart${now ? ' now' : ''}`} data-part={id}>
      <b>{name}</b><span>{fmtTime(at)}</span>
    </motion.li>
  );
}

/** День свёрнут до ближайших дел. Нажал, и он весь тут, по частям. start: когда началась та, что идёт сейчас. dawn: ещё не аср, и утро не отпущено. */
export function Day({ tasks, score, start, dawn, free, move, flying, held, leftOf, onTick, onOpen, onAdd }) {
  const [all, setAll] = useState(false), box = useRef(null);
  const turn = () => {
    haptic('select');
    const wiped = wipe(box.current);
    flushSync(() => setAll(a => !a));
    wiped();
  };
  const short = shortDay(tasks, held, start, dawn), hidden = tasks.length - short.length, left = LINES.move.took(minutesLeft(tasks));
  return (
    <section className="today">
      <div className="parthead"><h2 className="part">День</h2><span className="dayn"><Num value={score.done} wght={780} wdth={76} /> из {score.of}</span><button className="iconbtn plus" aria-label="Добавить своё дело" onClick={onAdd}><I.plus /></button></div>
      <div className="dayline" aria-hidden="true">{Array.from({ length: score.of }, (_, i) => <i key={i} className={i < score.done ? 'on' : ''} />)}</div>
      <div ref={box} className="daybox"><ul className="tasks">
        <AnimatePresence key={all ? 'all' : 'short'} initial={false}>
          {byParts(all ? tasks : short).map(t => (t.head
            ? <Part key={t.id} id={t.head} name={LINES.move.place(t.head, free)} at={t.from} now={t.from === start} />
            : <Task key={t.id} t={t} left={leftOf(t)} now={move?.key === t.key} away={flying === t.id} onTick={e => onTick(t, e.currentTarget.closest('.task'))} onOpen={onOpen(t)} />
          ))}
        </AnimatePresence>
      </ul></div>
      {hidden > 0 && <button className="unfold" data-deed="silent" aria-expanded={all} onClick={turn}>{all ? 'Свернуть' : `Весь день, ещё ${hidden}${left ? `, на ${left}` : ''}`}<I.back style={{ rotate: all ? '90deg' : '-90deg' }} /></button>}
    </section>
  );
}

const BLANK = { id: null, title: '', days: WORKDAYS, part: '', min: '', time: '', goal: '' };
const formOf = item => ({ ...item, days: item.days ?? [], part: item.part ?? '', min: item.min ? String(item.min) : '', time: item.time ?? '', goal: item.goal ?? '' });
const WHERE = [['', 'когда смогу'], ...PARTS.map(p => [p, LINES.move.part[p]])];
const LONG = [['', 'сколько выйдет'], ...[5, 10, 15, 20, 30, 45, 60, 90].map(m => [String(m), LINES.move.took(m)])];
/** Когда дело стоит: по каким дням, в какой части дня, во сколько. */
export const standsAt = (i, today) => [i.days ? when(i.days) : LINES.tell.day(i.on, today), i.part && LINES.move.part[i.part], i.time && `в ${i.time}`].filter(Boolean).join(' ');
const OFTEN = [[WORKDAYS.join(), 'по будням'], ['0,1,2,3,4,5,6', 'каждый день'], ['', 'один раз']];
const CALLS = [['', 'не надо'], ['09:00', 'в 09:00'], ['18:00', 'в 18:00'], ['21:00', 'в 21:00']];

/** Свои дела: что и по каким дням. Без дней дело стоит, пока не сделаешь один раз. `seed`: с чего начать, дело из списка или новое под цель. */
export function ItemSheet({ open, items, goals, seed, today, onSave, onDrop, onClose }) {
  const [picked, setPicked] = useState(null);
  const own = picked ?? (seed?.id ? formOf(seed) : { ...BLANK, ...seed });
  const close = () => { onClose(); setPicked(null); };
  const save = ({ title, days, part, min, time, goal }) => {
    haptic('success');
    onSave({ id: own.id ?? crypto.randomUUID(), title: title.trim().slice(0, TITLE_MAX), days: days.length ? days : null, on: days.length ? null : own.on ?? today, part: part || null, min: Number(min) || null, time: time || null, goal: goal || null });
    setPicked(null);
  };
  const parts = [
    { id: 'title', kind: 'word', empty: 'Что делать', ph: 'Английский, полчаса', hints: HINTS.filter(h => !items.some(i => i.title === h)) }, ' ',
    { id: 'days', kind: 'days', names: DAYS, options: OFTEN, empty: 'один раз', say: when, optional: true }, ' ',
    { id: 'part', kind: 'pick', options: WHERE, empty: 'когда смогу', say: p => LINES.move.part[p], optional: true }, ', на ',
    { id: 'min', kind: 'pick', options: LONG, empty: 'сколько выйдет', say: m => LINES.move.took(Number(m)), optional: true }, '. Напомнить ',
    { id: 'time', kind: 'time', options: CALLS, empty: 'не надо', say: at => `в ${at}`, optional: true }, '.',
    ...(goals.length ? [' Ведёт ', { id: 'goal', kind: 'pick', options: [['', 'ни к какой цели'], ...goals.map(g => [g.id, g.title])], empty: 'ни к какой цели', say: id => `к цели «${goals.find(g => g.id === id)?.title}»`, optional: true }] : []),
  ];
  return (
    <Sheet open={open} onClose={close} label="Свои дела">
      <h2>{own.id ? 'Поправить' : 'Своё дело'}</h2>
      <Phrase key={own.id ?? `new${own.goal}`} parts={parts} start={own} save={own.id ? 'Сохранить' : 'В список'} onSave={save}
        deed={({ title, time }) => ({ name: dayPlay(title.trim(), time) ?? 'save', about: time || undefined })} />
      {own.id && <button className="btn owndrop" data-deed="drop" onClick={() => { onDrop(own.id); setPicked(null); }}>Убрать из списка</button>}
      {items.length > 0 && !own.id && !own.goal && (
        <ul className="ownlist">
          {items.map(i => <li key={i.id}><button className="line row" onClick={() => setPicked(formOf(i))}><span className="grow"><b>{i.title}</b><span className="sub">{standsAt(i, today)}</span></span><I.back style={{ transform: 'scaleX(-1)' }} /></button></li>)}
        </ul>
      )}
    </Sheet>
  );
}

export const things = n => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
