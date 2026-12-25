import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { plural } from './data.js';
import { Phrase } from './Phrase.jsx';
import { LINES } from '../life/voice';
import { dayPlay } from './told';
import { Struck } from './Struck.jsx';
import { shortDay } from './day.js';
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

/** Одно дело дня. Кадр слева закрывает его, слова ведут туда, где его делают. */
function Task({ t, left, now, away, onTick, onOpen }) {
  const { name, sub } = LINES.move.row(t), done = t.at !== null;
  const Icon = FRAME[t.kind], ticks = t.kind !== 'pick' && t.kind !== 'track' && !(done && t.kind === 'step');
  const press = ticks ? onTick : onOpen;
  return (
    <motion.li layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SOFT} className={`task${done ? ' done' : ''}${t.skipped ? ' waved' : ''}${now ? ' now' : ''}`} data-task={t.id}>
      <button className="taskbox" aria-pressed={ticks ? done : undefined} aria-label={ticks ? `${name}: ${done ? 'вернуть' : 'сделал'}` : `${name}: открыть`} data-deed="silent" onClick={press}>
        <i className={away ? 'away' : ''} data-slot={away || undefined}>{done && t.kind !== 'pick' ? <I.tick /> : <Icon />}</i>
      </button>
      <button className="taskname" data-deed="silent" onClick={onOpen ?? press}>
        <Struck on={done}>{name}</Struck>
        {sub && <span className="sub">{sub}</span>}
      </button>
      {t.time && !done ? <span className="taskn">{t.time}</span> : t.week ? <span className="taskn">{t.week.done} из {t.week.of}</span> : !done && left < HOURS && <span className="taskn">{Math.max(Math.floor(left), 1)} ч</span>}
    </motion.li>
  );
}

/** День свёрнут до ближайших дел. Нажал, и он весь тут. */
export function Day({ tasks, score, move, flying, held, leftOf, onTick, onOpen, onAdd }) {
  const [all, setAll] = useState(false);
  const short = shortDay(tasks, held), hidden = tasks.length - short.length;
  return (
    <section className="today">
      <div className="parthead"><h2 className="part">День</h2><span className="dayn"><Num value={score.done} wght={780} wdth={76} /> из {score.of}</span><button className="iconbtn plus" aria-label="Добавить своё дело" onClick={onAdd}><I.plus /></button></div>
      <div className="dayline" aria-hidden="true">{Array.from({ length: score.of }, (_, i) => <i key={i} className={i < score.done ? 'on' : ''} />)}</div>
      <ul className="tasks">
        <AnimatePresence initial={false}>
          {(all ? tasks : short).map(t => (
            <Task key={t.id} t={t} left={leftOf(t)} now={move?.key === t.key} away={flying === t.id} onTick={e => onTick(t, e.currentTarget.closest('.task'))} onOpen={onOpen(t)} />
          ))}
        </AnimatePresence>
      </ul>
      {hidden > 0 && <button className="unfold" data-deed="silent" aria-expanded={all} onClick={() => { haptic('select'); setAll(a => !a); }}>{all ? 'Свернуть' : `Весь день, ещё ${hidden}`}<I.back style={{ rotate: all ? '90deg' : '-90deg' }} /></button>}
    </section>
  );
}

const BLANK = { id: null, title: '', days: WORKDAYS, time: '', goal: '' };
const formOf = item => ({ ...item, days: item.days ?? [], time: item.time ?? '', goal: item.goal ?? '' });
const OFTEN = [[WORKDAYS.join(), 'по будням'], ['0,1,2,3,4,5,6', 'каждый день'], ['', 'один раз']];
const CALLS = [['', 'не надо'], ['09:00', 'в 09:00'], ['18:00', 'в 18:00'], ['21:00', 'в 21:00']];

/** Свои дела: что и по каким дням. Без дней дело стоит, пока не сделаешь один раз. `seed`: с чего начать, дело из списка или новое под цель. */
export function ItemSheet({ open, items, goals, seed, today, onSave, onDrop, onClose }) {
  const [picked, setPicked] = useState(null);
  const own = picked ?? (seed?.id ? formOf(seed) : { ...BLANK, ...seed });
  const close = () => { onClose(); setPicked(null); };
  const save = ({ title, days, time, goal }) => {
    haptic('success');
    onSave({ id: own.id ?? crypto.randomUUID(), title: title.trim().slice(0, TITLE_MAX), days: days.length ? days : null, on: days.length ? null : own.on ?? today, time: time || null, goal: goal || null });
    setPicked(null);
  };
  const parts = [
    { id: 'title', kind: 'word', empty: 'Что делать', ph: 'Английский, полчаса', hints: HINTS.filter(h => !items.some(i => i.title === h)) }, ' ',
    { id: 'days', kind: 'days', names: DAYS, options: OFTEN, empty: 'один раз', say: when, optional: true }, '. Напомнить ',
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
          {items.map(i => <li key={i.id}><button className="line row" onClick={() => setPicked(formOf(i))}><span className="grow"><b>{i.title}</b><span className="sub">{i.days ? when(i.days) : LINES.tell.day(i.on, today)}{i.time ? ` в ${i.time}` : ''}</span></span><I.back style={{ transform: 'scaleX(-1)' }} /></button></li>)}
        </ul>
      )}
    </Sheet>
  );
}

export const things = n => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
