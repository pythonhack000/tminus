import { useState } from 'react';
import { motion } from 'motion/react';
import { plural } from './data.js';
import { Phrase } from './Phrase.jsx';
import { LINES } from '../life/voice';
import { dayPlay } from './told';
import { I, Num, SPRING, Sheet, haptic } from './ui.jsx';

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
    <motion.li layout="position" transition={SPRING} className={`task${done ? ' done' : ''}${t.skipped ? ' waved' : ''}${now ? ' now' : ''}`} data-task={t.id}>
      <button className="taskbox" aria-pressed={ticks ? done : undefined} aria-label={ticks ? `${name}: ${done ? 'вернуть' : 'сделал'}` : `${name}: открыть`} data-deed="silent" onClick={press}>
        <i className={away ? 'away' : ''} data-slot={away || undefined}>{done && t.kind !== 'pick' ? <I.tick /> : <Icon />}</i>
      </button>
      <button className="taskname" data-deed="silent" onClick={onOpen ?? press}>
        <b><span className="cut">{name}</span></b>
        {sub && <span className="sub">{sub}</span>}
      </button>
      {t.time && !done ? <span className="taskn">{t.time}</span> : t.week ? <span className="taskn">{t.week.done} из {t.week.of}</span> : !done && left < HOURS && <span className="taskn">{Math.max(Math.floor(left), 1)} ч</span>}
    </motion.li>
  );
}

export function Day({ tasks, score, move, flying, leftOf, onTick, onOpen, onAdd }) {
  return (
    <section className="today">
      <div className="parthead"><h2 className="part">День</h2><span className="dayn"><Num value={score.done} wght={780} wdth={76} /> из {score.of}</span></div>
      <div className="dayline" aria-hidden="true">{Array.from({ length: score.of }, (_, i) => <i key={i} className={i < score.done ? 'on' : ''} />)}</div>
      <ul className="tasks">
        {tasks.map(t => (
          <Task key={t.id} t={t} left={leftOf(t)} now={move?.key === t.key} away={flying === t.id} onTick={e => onTick(t, e.currentTarget.closest('.task'))} onOpen={onOpen(t)} />
        ))}
      </ul>
      <button className="taskadd" onClick={onAdd}><I.plus />Добавить своё</button>
    </section>
  );
}

const BLANK = { id: null, title: '', days: WORKDAYS, time: '' };
const OFTEN = [[WORKDAYS.join(), 'по будням'], ['0,1,2,3,4,5,6', 'каждый день'], ['', 'один раз']];
const CALLS = [['', 'не надо'], ['09:00', 'в 09:00'], ['18:00', 'в 18:00'], ['21:00', 'в 21:00']];

/** Свои дела: что и по каким дням. Без дней дело стоит, пока не сделаешь один раз. */
export function ItemSheet({ open, items, today, onSave, onDrop, onClose }) {
  const [own, setOwn] = useState(BLANK);
  const close = () => { onClose(); setOwn(BLANK); };
  const save = ({ title, days, time }) => {
    haptic('success');
    onSave({ id: own.id ?? crypto.randomUUID(), title: title.trim().slice(0, TITLE_MAX), days: days.length ? days : null, on: days.length ? null : own.on ?? today, time: time || null });
    setOwn(BLANK);
  };
  const parts = [
    { id: 'title', kind: 'word', empty: 'Что делать', ph: 'Английский, полчаса', hints: HINTS.filter(h => !items.some(i => i.title === h)) }, ' ',
    { id: 'days', kind: 'days', names: DAYS, options: OFTEN, empty: 'один раз', say: when, optional: true }, '. Напомнить ',
    { id: 'time', kind: 'time', options: CALLS, empty: 'не надо', say: at => `в ${at}`, optional: true }, '.',
  ];
  return (
    <Sheet open={open} onClose={close} label="Свои дела">
      <h2>{own.id ? 'Поправить' : 'Своё дело'}</h2>
      <Phrase key={own.id ?? 'new'} parts={parts} start={own} save={own.id ? 'Сохранить' : 'В список'} onSave={save}
        deed={({ title, time }) => ({ name: dayPlay(title.trim(), time) ?? 'save', about: time || undefined })} />
      {own.id && <button className="btn owndrop" data-deed="drop" onClick={() => { onDrop(own.id); setOwn(BLANK); }}>Убрать из списка</button>}
      {items.length > 0 && !own.id && (
        <ul className="ownlist">
          {items.map(i => <li key={i.id}><button className="line row" onClick={() => setOwn({ ...i, days: i.days ?? [], time: i.time ?? '' })}><span className="grow"><b>{i.title}</b><span className="sub">{i.days ? when(i.days) : LINES.tell.day(i.on, today)}{i.time ? ` в ${i.time}` : ''}</span></span><I.back style={{ transform: 'scaleX(-1)' }} /></button></li>)}
        </ul>
      )}
    </Sheet>
  );
}

export const things = n => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
