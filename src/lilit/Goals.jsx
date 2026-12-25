import { useState } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'motion/react';
import { LINES } from '../life/voice';
import { dayKey, fmtDate, plural } from './data.js';
import { when } from './Day.jsx';
import { rot } from './lines.js';
import { Phrase } from './Phrase.jsx';
import { tease } from './creature.js';
import { Struck } from './Struck.jsx';
import { strike, unstrike } from './toss.js';
import { I, SPRING, Sheet, haptic, useSay } from './ui.jsx';

const DAY_MS = 864e5, TITLE_MAX = 80, FEW = 2;
const HINTS = ['IELTS', 'Стажировка за границей', 'Первый платящий клиент'];
const TAKEN = ['Взял, {бля}. Сама не верю, что говорю это про тебя.', 'Цель взята, {ты}. Ставь следующую, пока не расслабился.'];
const SET = ['Записала. Теперь дай под неё дело, иначе это пиздёж, {ты}.', 'Стоит. Мечтать все умеют, дело под неё где, {бля}?'];

const noon = day => `${day}T12:00:00+05:00`;
const daysTo = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / DAY_MS);
const ahead = days => dayKey(Date.now() + days * DAY_MS);

/** Что к ней ведёт, словами: дела и сколько раз он их уже сделал. */
function waysOf(goal, items) {
  const own = items.filter(i => i.goal === goal.id);
  if (!own.length) return goal.done ? `Сделал ${goal.done} ${plural(goal.done, 'раз', 'раза', 'раз')}, а дальше пусто` : 'Ни одного дела под неё';
  const names = own.slice(0, FEW).map(i => (i.days ? `${i.title} ${when(i.days)}` : i.title)).join(', ');
  return `${names}${own.length > FEW ? ` и ещё ${own.length - FEW}` : ''}${goal.done ? `. Сделал ${goal.done} ${plural(goal.done, 'раз', 'раза', 'раз')}` : ''}`;
}

function Row({ goal, items, today, onTick, onOpen }) {
  const done = goal.at !== null, left = goal.by ? daysTo(goal.by, today) : null;
  return (
    <motion.li layout="position" transition={SPRING} className={`task${done ? ' done' : ''}`} data-goal={goal.id}>
      <button className="taskbox" aria-pressed={done} aria-label={`${goal.title}: ${done ? 'вернуть' : 'цель взята'}`} data-deed="silent" onClick={e => onTick(e.currentTarget.closest('.task'))}><i>{done ? <I.tick /> : <I.flag />}</i></button>
      <button className="taskname" data-deed="silent" onClick={onOpen}>
        <Struck on={done}>{goal.title}</Struck>
        <span className="sub">{done ? 'Взята' : waysOf(goal, items)}</span>
      </button>
      {!done && left !== null && <span className="taskn">{left < 0 ? 'срок вышел' : left === 0 ? 'сегодня' : `${left} ${plural(left, 'день', 'дня', 'дней')}`}</span>}
    </motion.li>
  );
}

const BLANK = { title: '', by: '' };
const PARTS = [
  'Хочу ', { id: 'title', kind: 'word', empty: 'чего', ph: 'IELTS 7.5', hints: HINTS },
  ' к ', { id: 'by', kind: 'date', empty: 'какому числу', say: v => fmtDate(noon(v)), optional: true, options: [[ahead(30), 'месяц'], [ahead(90), 'три месяца'], [ahead(365), 'год']] }, '.',
];

function GoalSheet({ open, goal, items, today, onSave, onDrop, onWay, onClose }) {
  const own = goal ? items.filter(i => i.goal === goal.id) : [];
  return (
    <Sheet open={open} onClose={onClose} label="Цель">
      <h2>{goal ? 'Цель' : 'Новая цель'}</h2>
      <Phrase key={goal?.id ?? 'new'} parts={PARTS} start={goal ? { title: goal.title, by: goal.by ?? '' } : BLANK} save={goal ? 'Сохранить' : 'Поставить'} deed="step"
        onSave={({ title, by }) => onSave({ ...goal, id: goal?.id ?? crypto.randomUUID(), title: title.trim().slice(0, TITLE_MAX), by: by || null })} />
      {goal && (
        <>
          <ul className="ownlist">
            {own.map(i => <li key={i.id}><button className="line row" onClick={() => onWay(goal, i)}><span className="grow"><b>{i.title}</b><span className="sub">{i.days ? when(i.days) : LINES.tell.day(i.on, today)}{i.time ? ` в ${i.time}` : ''}</span></span><I.back style={{ transform: 'scaleX(-1)' }} /></button></li>)}
          </ul>
          <button className="taskadd" onClick={() => onWay(goal, null)}><I.plus />Добавить дело под неё</button>
          <button className="btn owndrop" data-deed="drop" onClick={() => onDrop(goal.id)}>Убрать цель</button>
        </>
      )}
    </Sheet>
  );
}

/** Цели и то, что к ним ведёт. Деньги приходят готовой строкой в `children`: их считает сезон. */
export function Goals({ board, today, set, act, onWay, children }) {
  const say = useSay();
  const [opened, setOpened] = useState(null);
  const { goals, items } = board, goal = goals.find(g => g.id === opened) ?? null;
  const close = () => setOpened(null);
  const tick = async (g, row) => {
    const at = g.at === null ? Date.now() : null, words = () => row.querySelector('.struck');
    haptic(at ? 'success' : 'light');
    if (!at) await unstrike(words());
    flushSync(() => set.board(b => ({
      ...b, goals: b.goals.map(x => (x.id === g.id ? { ...x, at } : x)),
      scenes: at ? [...b.scenes, { kind: 'won', at, title: g.title, cat: null, item: null }] : b.scenes.filter(s => s.kind !== 'won' || s.at !== g.at),
    })));
    act.reached(g.id, at);
    if (at) { await strike(words()); tease('closed'); say(rot('goal.taken', TAKEN), 2); }
  };
  const save = g => {
    haptic('success');
    set.board(b => ({ ...b, goals: b.goals.some(x => x.id === g.id) ? b.goals.map(x => (x.id === g.id ? g : x)) : [...b.goals, { at: null, done: 0, ...g }] }));
    act.goal(g);
    if (!goals.some(x => x.id === g.id)) say(rot('goal.set', SET), 2);
    close();
  };
  const drop = id => {
    set.board(b => ({ ...b, goals: b.goals.filter(g => g.id !== id), items: b.items.map(i => (i.goal === id ? { ...i, goal: null } : i)) }));
    act.dropGoal(id);
    close();
  };
  return (
    <section>
      <div className="parthead"><h2 className="part">Цели</h2><button className="iconbtn plus" aria-label="Добавить цель" onClick={() => setOpened('new')}><I.plus /></button></div>
      {children}
      <ul className="tasks">
        {goals.map(g => <Row key={g.id} goal={g} items={items} today={today} onTick={row => tick(g, row)} onOpen={() => { haptic('select'); setOpened(g.id); }} />)}
      </ul>
      <GoalSheet open={opened !== null} goal={goal} items={items} today={today} onSave={save} onDrop={drop} onWay={(g, i) => { close(); onWay(g, i); }} onClose={close} />
    </section>
  );
}
