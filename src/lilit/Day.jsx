import { useState } from 'react';
import { motion } from 'motion/react';
import { fmtTime, plural } from './data.js';
import { LINES } from '../life/voice';
import { I, Num, SPRING, Sheet, haptic } from './ui.jsx';

export const FRAME = { step: I.code, work: I.code, track: I.code, pick: I.arrow, post: I.content, sent: I.arrow, won: I.cup, idea: I.ideas, body: I.body, film: I.play, biz: I.shop, money: I.money, own: I.tick, pray: I.moon };
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WORKDAYS = [0, 1, 2, 3, 4];
const HINTS = ['Компания', 'Учёба', 'Английский', 'Чтение'];
const TITLE_MAX = 80;
const HOURS = 48;

const when = days => (days.length === 7 ? 'каждый день' : days.join() === WORKDAYS.join() ? 'по будням' : days.map(d => DAYS[d].toLowerCase()).join(', '));

/** Намаз стоит в дне первым и входит в его счёт. */
export function Prayers({ prayers, onMark }) {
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

export function Day({ tasks, score, move, flying, prayers, leftOf, onMark, onTick, onOpen, onAdd }) {
  return (
    <section className="today">
      <div className="parthead"><h2 className="part">День</h2><span className="dayn"><Num value={score.done} wght={780} wdth={76} /> из {score.of}</span></div>
      <Prayers prayers={prayers} onMark={onMark} />
      <ul className="tasks">
        {tasks.map(t => (
          <Task key={t.id} t={t} left={leftOf(t)} now={move?.key === t.key} away={flying === t.id} onTick={e => onTick(t, e.currentTarget.closest('.task'))} onOpen={onOpen(t)} />
        ))}
      </ul>
      <button className="taskadd" onClick={onAdd}><I.plus />Добавить своё</button>
    </section>
  );
}

const BLANK = { id: null, title: '', days: WORKDAYS, time: null };

/** Свои дела: что и по каким дням. Без дней дело стоит, пока не сделаешь один раз. */
export function ItemSheet({ open, items, today, onSave, onDrop, onClose }) {
  const [own, setOwn] = useState(BLANK);
  const title = own.title.trim(), hints = HINTS.filter(h => !items.some(i => i.title === h));
  const close = () => { onClose(); setOwn(BLANK); };
  const save = () => {
    haptic('success');
    onSave({ id: own.id ?? crypto.randomUUID(), title, days: own.days.length ? own.days : null, on: own.days.length ? null : own.on ?? today, time: own.time || null });
    setOwn(BLANK);
  };
  const flip = d => { haptic('select'); setOwn(o => ({ ...o, days: o.days.includes(d) ? o.days.filter(x => x !== d) : [...o.days, d].sort() })); };
  return (
    <Sheet open={open} onClose={close} label="Свои дела">
      <h2>{own.id ? 'Поправить' : 'Своё дело'}</h2>
      <form onSubmit={e => { e.preventDefault(); if (title) save(); }}>
        <input className="field ownfield" value={own.title} maxLength={TITLE_MAX} placeholder="Что делать" aria-label="Что делать" enterKeyHint="done" onChange={e => setOwn(o => ({ ...o, title: e.target.value }))} />
        {!own.id && !title && hints.length > 0 && <div className="chips ownhints">{hints.map(h => <button key={h} type="button" className="chip" onClick={() => setOwn(o => ({ ...o, title: h }))}>{h}</button>)}</div>}
        <div className="weekdays" role="group" aria-label="Дни недели">
          {DAYS.map((d, i) => <button key={d} type="button" aria-pressed={own.days.includes(i)} className={own.days.includes(i) ? 'on' : ''} onClick={() => flip(i)}>{d}</button>)}
        </div>
        <p className="mute owndays">{own.days.length ? `Будет в списке ${when(own.days)}.` : 'Без дней: один раз, висит, пока не сделаешь.'}</p>
        <label className="owntime">Напомнить в <input type="time" className="field" value={own.time ?? ''} onChange={e => setOwn(o => ({ ...o, time: e.target.value }))} /></label>
        <div className="btnrow">
          {own.id && <button type="button" className="btn" data-deed="drop" onClick={() => { onDrop(own.id); setOwn(BLANK); }}>Убрать</button>}
          <button className="btn solid" data-deed="save" disabled={!title}>{own.id ? 'Сохранить' : 'В список'}</button>
        </div>
      </form>
      {items.length > 0 && !own.id && (
        <ul className="ownlist">
          {items.map(i => <li key={i.id}><button className="line row" onClick={() => setOwn(i.days ? i : { ...i, days: [] })}><span className="grow"><b>{i.title}</b><span className="sub">{i.days ? when(i.days) : LINES.tell.day(i.on, today)}{i.time ? ` в ${i.time}` : ''}</span></span><I.back style={{ transform: 'scaleX(-1)' }} /></button></li>)}
        </ul>
      )}
    </Sheet>
  );
}

export const things = n => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
