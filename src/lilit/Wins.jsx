import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { z } from 'zod';
import { PRAYERS_A_DAY, countsFor, distinct, dayAt, sceneRow, share, spanOf, tally, STARTED, WEEK_PLAN } from '../../supabase/functions/_shared/moves';
import { unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { LINES } from '../life/voice';
import { LIVE } from './acts';
import { num, plural } from './data.js';
import { FRAME, things } from './Day.jsx';
import { Lived, Month, WEEKDAYS, Year } from './Months.jsx';
import { bestDay, weights } from './months.js';
import { stir } from './creature.js';
import { Suns } from './Suns.jsx';
import { GLIDE, I, SOFT, SPRING, Segmented, haptic } from './ui.jsx';

const SPANS = [{ v: 'week', l: 'Неделя' }, { v: 'month', l: 'Месяц' }, { v: 'year', l: 'Год' }];
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const NAMES = { week: 'Неделя', month: 'Месяц', year: 'Год' };
const SHOWN = 4; // столько кадров влезает в день, остальные числом
const DAY_MS = 864e5;

const utc = day => new Date(`${day}T00:00:00Z`);
const shift = (day, n) => new Date(utc(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const daysOf = (from, until) => Array.from({ length: Math.round((utc(until) - utc(from)) / DAY_MS) }, (_, i) => shift(from, i));
const format = opts => { const f = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', ...opts }); return day => f.format(utc(day)); };
const dayMonth = format({ day: 'numeric', month: 'long' });
const weekdayOf = format({ weekday: 'short' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const nameOf = { // словами, а не датами: «21–27 декабря», «Декабрь», «2026»
  week: ({ from, until }) => { const last = shift(until, -1); return from.slice(0, 7) === last.slice(0, 7) ? `${Number(from.slice(8))}–${dayMonth(last)}` : `${dayMonth(from)} – ${dayMonth(last)}`; },
  month: ({ from }) => `${cap(MONTHS[Number(from.slice(5, 7)) - 1])} ${from.slice(0, 4)}`,
  year: ({ from }) => from.slice(0, 4),
};

/** Всё, что было раньше прошлого понедельника: свежие недели и так лежат на доске. */
export function useScenes(board, today) {
  const from = `${Number(today.slice(0, 4)) - 1}-01-01`;
  const { data = [], error } = useQuery({
    queryKey: [...LIVE.history, from],
    queryFn: async () => z.array(sceneRow).parse(await unwrap(supabase.rpc('life_history', { p_from: from }))),
  });
  const scenes = useMemo(() => {
    const fresh = shift(spanOf('week', today).from, -7);
    return distinct([...data.filter(s => dayAt(s.at) < fresh), ...board.scenes]).map(s => ({ ...s, day: dayAt(s.at) }));
  }, [data, board.scenes, today]);
  return { scenes, error };
}

const PRAYED = z.array(z.object({ day: z.string(), whats: z.array(z.string()) }));
/** Какие намазы в какой день. Сегодняшние отметки приходят с экрана: там они стоят сразу. put: отметка за прошлый день, тоже сразу. */
function usePrayed(marks, today) {
  const client = useQueryClient(), from = `${Number(today.slice(0, 4)) - 1}-01-01`, queryKey = [...LIVE.history, 'prayed', from];
  const { data = [] } = useQuery({ queryKey, queryFn: async () => PRAYED.parse(await unwrap(supabase.rpc('prayed_days', { p_from: from }))) });
  const prayed = useMemo(() => new Map([...data.map(d => [d.day, d.whats]), [today, marks]]), [data, marks, today]);
  const put = (day, what, on) => client.setQueryData(queryKey, (rows = []) => {
    const own = rows.find(r => r.day === day)?.whats.filter(w => w !== what) ?? [];
    return [...rows.filter(r => r.day !== day), { day, whats: on ? [...own, what] : own }];
  });
  return { prayed, put };
}

function Week({ days, by, today, day, onDay }) {
  return (
    <div className="reel" role="group" aria-label="Дела по дням">
      {days.map((d, i) => {
        const all = by.get(d) ?? [];
        return (
          <button key={d} className={`${d === day ? 'on' : ''}${d > today ? ' ahead' : ''}`} aria-pressed={d === day} disabled={d > today} aria-label={`${WEEKDAYS[i]}: ${things(all.length)}`} onClick={() => onDay(d)}>
            <span className="frames">
              {all.length > SHOWN && <em>+{all.length - SHOWN}</em>}
              {all.slice(-SHOWN).reverse().map(s => {
                const Icon = FRAME[s.kind];
                return <motion.i key={s.kind + s.at} layout initial={{ scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING}><Icon /></motion.i>;
              })}
            </span>
            <span className="reelday">{WEEKDAYS[i]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Строка недели: сколько из скольких, а по тапу поимённо, что сделано и когда. */
function Tally({ t, scenes, open, onOpen }) {
  const part = t.of ? Math.min(t.done / t.of, 1) : 0;
  return (
    <li className={t.of ? (t.done >= t.of ? 'full' : '') : 'free'}>
      <button className="tallyrow" data-deed="silent" aria-expanded={open} onClick={onOpen}>
        <span>{LINES.move.spheres[t.id]}</span>
        <i><motion.b initial={false} animate={{ scaleX: part }} transition={SOFT} /></i>
        <em>{t.of ? `${t.done} из ${t.of}` : t.done}</em>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul className="takes" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SOFT}>
            {scenes.length ? scenes.map(s => <li key={s.kind + s.at}><b>{s.title ?? cap(LINES.move.scene[s.kind])}</b><time>{weekdayOf(s.day)}</time></li>) : <li>Ноль. Пока ни хуя.</li>}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  );
}

const SIZE = { week: 0, month: 1, year: 2 };
const NEAR = 2.1, FAR = 0.36;
// Шаг назад: картинка мельчает и уходит на своё место среди других. Шаг вперёд: разрастается из того, на что нажал.
const ZOOM = {
  enter: ({ step, x }) => ({ opacity: 0, scale: step > 0 ? NEAR : step < 0 ? FAR : 1, originX: x, originY: 0.8 }),
  here: { opacity: 1, scale: 1 },
  leave: ({ step, x }) => ({ opacity: 0, scale: step > 0 ? FAR : step < 0 ? NEAR : 1, originX: x, originY: 0.8 }),
};
const ZOOMS = { duration: 0.5, ease: [0.3, 0, 0.1, 1] };
/** Чем кадр группы отзовётся в ней самой. */
const ACTS = { work: 'step', send: 'step', won: 'money', biz: 'strike', body: 'workout', film: 'draft', idea: 'spark', money: 'income', own: 'strike', pray: 'strike' };
const middleOf = el => { const r = el.getBoundingClientRect(), box = el.parentElement.getBoundingClientRect(); return (r.left + r.width / 2 - box.left) / box.width; };

/** Победы за неделю, месяц и год: одни и те же сделанные дела, только шаг назад крупнее. */
export function Wins({ board, today, marks, soon, onMark }) {
  const [span, setSpan] = useState('week');
  const [anchor, setAnchor] = useState(today);
  const [picked, setPicked] = useState(null);
  const [only, setOnly] = useState(null);
  const [told, setTold] = useState(null);
  const [zoom, setZoom] = useState({ step: 0, x: 0.5 });
  const { scenes: lived, error } = useScenes(board, today);
  const { prayed, put } = usePrayed(marks, today);
  // День, где все пять, получает свой кадр.
  const scenes = useMemo(() => [...lived, ...[...prayed].filter(([, whats]) => whats.length >= PRAYERS_A_DAY).map(([day]) => ({ kind: 'pray', at: utc(day).getTime(), title: null, cat: null, item: null, day }))], [lived, prayed]);
  const { from, until } = spanOf(span, anchor);
  // План появился в декабре: что было раньше, считается без него.
  const plan = board.plan ?? WEEK_PLAN, planned = from >= STARTED;
  const by = useMemo(() => Map.groupBy ? Map.groupBy(scenes, s => s.day) : scenes.reduce((m, s) => m.set(s.day, [...(m.get(s.day) ?? []), s]), new Map()), [scenes]);
  const prayedIn = useCallback((a, b) => [...prayed].reduce((n, [d, whats]) => (d >= a && d < b ? n + whats.length : n), 0), [prayed]);
  const rows = useMemo(() => tally(scenes, planned ? plan : null, from, until, prayedIn(from, until)), [scenes, planned, plan, from, until, prayedIn]);
  const { done, of } = share(rows);

  const days = daysOf(from, until);
  const inside = useMemo(() => scenes.filter(s => s.day >= from && s.day < until), [scenes, from, until]);
  const best = span === 'week' ? null : bestDay(inside);
  const day = picked ?? (span !== 'year' && from <= today && today < until ? today : null);
  const own = day ? by.get(day) ?? [] : [];
  const trophies = span === 'week' ? [] : inside.filter(s => s.kind === 'won' || (s.kind === 'money' && s.title)).sort((a, b) => b.at - a.at);
  const first = scenes[0]?.day ?? STARTED;
  const move = to => { haptic('select'); setZoom({ step: 0, x: 0.5 }); setAnchor(to); setPicked(null); setOnly(null); };
  // На шаг назад прежняя картинка съёживается туда, где её неделя или месяц стоит среди других.
  const look = (to, day, x) => {
    const place = to === 'year' ? (Number(day.slice(5, 7)) - 0.5) / 12 : Math.min((Number(day.slice(8)) - 0.5) / 31, 1);
    setZoom({ step: SIZE[to] - SIZE[span], x: x ?? place });
    setSpan(to);
    setAnchor(day);
    setPicked(null);
    setOnly(null);
  };
  const into = (day, el) => { haptic('select'); look('month', day, middleOf(el)); };
  const choose = id => { haptic('select'); setOnly(id); if (id) stir(ACTS[id]); };
  const pick = d => { haptic('select'); setPicked(d); };
  const pray = (d, what, on) => { if (d !== today) put(d, what, on); onMark(d, what, on); };

  return (
    <section className="wins">
      <div className="parthead"><h2 className="part">Победы</h2><span>{!of ? things(rows.reduce((a, t) => a + t.done, 0)) : done >= of ? `${NAMES[span]} ${span === 'week' ? 'взята' : 'взят'}` : `${Math.round((done / of) * 100)}% плана`}</span></div>
      <Segmented id="wins" items={SPANS} value={span} onChange={v => look(v, anchor)} />
      <div className="spanrow">
        <button className="iconbtn" aria-label="Раньше" disabled={from <= first} onClick={() => move(shift(from, -1))}><I.back /></button>
        <b>{nameOf[span]({ from, until })}</b>
        <button className="iconbtn" aria-label="Позже" disabled={until > today} onClick={() => move(until)}><I.back style={{ transform: 'scaleX(-1)' }} /></button>
      </div>
      <div className="spanbox">
        <AnimatePresence mode="popLayout" initial={false} custom={zoom}>
          <motion.div key={span + from} custom={zoom} variants={ZOOM} initial="enter" animate="here" exit="leave" transition={{ ...ZOOMS, opacity: { duration: 0.26, ease: GLIDE } }}>
            {span === 'week' && <><Week days={days} by={by} today={today} day={day} onDay={pick} /><Suns days={days} prayed={prayed} today={today} soon={soon} onMark={pray} /></>}
            {span === 'month' && <Month days={days} by={by} prayed={prayed} today={today} day={day} only={only} onDay={pick} />}
            {span === 'year' && <Year year={from.slice(0, 4)} today={today} scenes={inside} prayedIn={prayedIn} only={only} onMonth={into} />}
          </motion.div>
        </AnimatePresence>
      </div>
      {day && <ul className="takes">{own.length ? own.map(s => <li key={s.kind + s.at}><b>{LINES.move.scene[s.kind]}</b>{s.title && ` ${s.title}`}</li>) : <li>{day === today ? 'Сегодня пока пусто.' : `${cap(dayMonth(day))}: пусто.`}</li>}</ul>}
      {span === 'week' ? <ul className="tallies">{rows.filter(t => t.id !== 'pray').map(t => <Tally key={t.id} t={t} scenes={inside.filter(s => countsFor(s, t.id))} open={told === t.id} onOpen={() => { haptic('select'); setTold(told === t.id ? null : t.id); }} />)}</ul>
        : <Lived groups={weights(inside, prayedIn(from, until))} only={only} onOnly={choose} />}
      {trophies.length > 0 && <ul className="takes trophies">{trophies.map(s => <li key={s.kind + s.at}><I.cup /><b>{s.title}</b><time>{dayMonth(s.day)}</time></li>)}</ul>}
      {best && <button className="line row best" data-deed="silent" onClick={() => { haptic('select'); if (span === 'year') look('month', best.day); setPicked(best.day); }}><span className="grow">Лучший день: {dayMonth(best.day)}</span><b>{things(best.n)}</b></button>}
      {error && <p className="toend">Старые недели не загрузились, показываю последние две.</p>}
    </section>
  );
}

/** Ради чего всё: сколько осталось до суммы сезона. */
export function Goal({ s, onOpen }) {
  const weeks = s.total - s.n + 1;
  if (s.over) return <button className="season" onClick={onOpen}><b>Срок вышел: {num(s.got)} из {num(s.tjs)} сомони</b><span>Новую цель поставь в настройках.</span></button>;
  return (
    <button className="season" onClick={onOpen}>
      <b>{s.rest ? `До цели ${num(s.rest)} сомони` : `Цель взята: ${num(s.got)} сомони`}</b>
      <span>{weeks} {plural(weeks, 'неделя', 'недели', 'недель')} до {dayMonth(s.by)}</span>
    </button>
  );
}
