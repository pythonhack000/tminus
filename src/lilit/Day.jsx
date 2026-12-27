import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { fmtTime, plural } from './data.js';
import { Phrase } from './Phrase.jsx';
import { LINES } from '../life/voice';
import { dayPlay } from './told';
import { Struck } from './Struck.jsx';
import { wipe } from './turn.js';
import { byParts, gather, shortDay } from './day.js';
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

const POURS = 0.06; // строки подач выходят одна за другой

/** Одно дело дня. Кадр слева закрывает его, слова ведут туда, где его делают. nth: какая это строка среди подач. */
function Task({ t, nth, left, now, away, onTick, onOpen }) {
  const inside = nth !== undefined, { name, sub } = inside ? LINES.move.inside(t) : LINES.move.row(t), done = t.at !== null;
  const ticks = t.kind !== 'pick' && t.kind !== 'track' && !(done && t.kind === 'step'), Icon = inside && ticks ? I.tick : FRAME[t.kind];
  const press = ticks ? onTick : onOpen;
  const side = done ? t.week && `${t.week.done} из ${t.week.of}`
    : t.time ?? (left < HOURS ? `до сдачи ${Math.max(Math.floor(left), 1)} ч` : t.min ? LINES.move.took(t.min) : t.week && `${t.week.done} из ${t.week.of}`);
  return (
    <motion.li layout="position" {...LAID} transition={inside ? { ...SOFT, delay: nth * POURS } : SOFT} className={`task${inside ? ' inside' : ''}${done ? ' done' : ''}${t.skipped ? ' waved' : ''}${now ? ' now' : ''}`} data-task={t.id}>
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

/** Все подачи одним делом. Закрыто: виден следующий шаг. Нажал, и строки вышли из-под него. */
function Sends({ t, open, now, onTurn }) {
  const done = t.at !== null, next = t.lines.find(l => l.at === null && !l.skipped), counted = t.lines.filter(l => !l.skipped);
  const { name, sub } = next ? LINES.move.row(next) : {};
  return (
    <motion.li layout="position" {...LAID} transition={SOFT} className={`task sends${open ? ' open' : ''}${done ? ' done' : ''}${t.skipped ? ' waved' : ''}${now ? ' now' : ''}`}>
      <button className="taskbox" tabIndex={-1} aria-hidden="true" data-deed="silent" onClick={onTurn}><i>{done ? <I.tick /> : <I.arrow />}</i></button>
      <button className="taskname" aria-expanded={open} data-deed="silent" onClick={onTurn}>
        <Struck on={done}>Подачи</Struck>
        <AnimatePresence initial={false}>{!open && next && <motion.span key="next" className="sub" {...LAID} transition={SOFT}>{name}: {sub}</motion.span>}</AnimatePresence>
      </button>
      <span className="taskn">{counted.filter(l => l.at !== null).length} из {counted.length}<I.back /></span>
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

/** День свёрнут до первых несделанных дел. Нажал, и он весь тут, по частям. start: когда началась та, что идёт сейчас. */
export function Day({ tasks, score, start, move, flying, held, leftOf, onTick, onOpen, onAdd }) {
  const [all, setAll] = useState(false), [sends, setSends] = useState(false), box = useRef(null);
  const turn = () => {
    haptic('select');
    const wiped = wipe(box.current);
    flushSync(() => setAll(a => !a));
    wiped();
  };
  const day = gather(tasks), short = shortDay(day, held), hidden = day.length - short.length, left = LINES.move.took(minutesLeft(tasks));
  const line = (t, nth) => <Task key={t.id} t={t} nth={nth} left={leftOf(t)} now={move?.key === t.key} away={flying === t.id} onTick={e => onTick(t, e.currentTarget.closest('.task'))} onOpen={onOpen(t)} />;
  return (
    <section className="today">
      <div className="parthead"><h2 className="part">День</h2><span className="dayn"><Num value={score.done} wght={780} wdth={76} /> из {score.of}</span><button className="iconbtn plus" aria-label="Добавить своё дело" onClick={onAdd}><I.plus /></button></div>
      <div className="dayline" aria-hidden="true">{Array.from({ length: score.of }, (_, i) => <i key={i} className={i < score.done ? 'on' : ''} />)}</div>
      <div ref={box} className="daybox"><ul className="tasks">
        <AnimatePresence key={all ? 'all' : 'short'} initial={false}>
          {byParts(all ? day : short).flatMap(t => {
            if (t.head) return [<Part key={t.id} id={t.head} name={LINES.move.place(t.head)} at={t.from} now={t.from === start} />];
            if (!t.lines) return [line(t)];
            const seen = t.lines.filter(l => sends || held.includes(l.id));
            return [<Sends key={t.id} t={t} open={sends} now={!seen.length && t.lines.some(l => l.key === move?.key)} onTurn={() => { haptic('select'); setSends(o => !o); }} />, ...seen.map(line)];
          })}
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
