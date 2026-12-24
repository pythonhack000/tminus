import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { z } from 'zod';
import { PRAYERS_A_DAY, distinct, dayAt, sceneRow, share, spanOf, tally, STARTED, WEEK_PLAN } from '../../supabase/functions/_shared/moves';
import { unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { LINES } from '../life/voice';
import { LIVE } from './acts';
import { num, plural } from './data.js';
import { FRAME, things } from './Day.jsx';
import { GLIDE, I, SOFT, SPRING, Segmented, haptic } from './ui.jsx';

const SPANS = [{ v: 'week', l: 'Неделя' }, { v: 'month', l: 'Месяц' }, { v: 'year', l: 'Год' }];
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const NAMES = { week: 'Неделя', month: 'Месяц', year: 'Год' };
const SHOWN = 4; // столько кадров влезает в день, остальные числом
const FULL_DAY = 4; // с четырёх дел клетка месяца залита целиком
const DAY_MS = 864e5;

const utc = day => new Date(`${day}T00:00:00Z`);
const shift = (day, n) => new Date(utc(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const daysOf = (from, until) => Array.from({ length: Math.round((utc(until) - utc(from)) / DAY_MS) }, (_, i) => shift(from, i));
const weekday = day => (utc(day).getUTCDay() + 6) % 7;
const format = opts => { const f = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', ...opts }); return day => f.format(utc(day)); };
const dayMonth = format({ day: 'numeric', month: 'long' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const nameOf = { // словами, а не датами: «21–27 декабря», «Декабрь», «2026»
  week: ({ from, until }) => { const last = shift(until, -1); return from.slice(0, 7) === last.slice(0, 7) ? `${Number(from.slice(8))}–${dayMonth(last)}` : `${dayMonth(from)} – ${dayMonth(last)}`; },
  month: ({ from }) => `${cap(MONTHS[Number(from.slice(5, 7)) - 1])} ${from.slice(0, 4)}`,
  year: ({ from }) => from.slice(0, 4),
};

/** Всё, что было раньше прошлого понедельника: свежие недели и так лежат на доске. */
function useScenes(board, today) {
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

/** Сколько намазов в какой день. Сегодняшние берёт с доски: там отметка стоит сразу. */
function usePrayed(board, today) {
  const from = `${Number(today.slice(0, 4)) - 1}-01-01`;
  const { data = [] } = useQuery({
    queryKey: [...LIVE.history, 'prayed', from],
    queryFn: () => unwrap(supabase.from('day_marks').select('day').gte('day', from).lt('day', today)),
  });
  return useMemo(() => data.reduce((m, { day }) => m.set(day, (m.get(day) ?? 0) + 1), new Map([[today, board.prayed]])), [data, board.prayed, today]);
}

function Week({ days, by, today, day, onDay }) {
  return (
    <div className="reel" role="group" aria-label="Дела по дням">
      {days.map((d, i) => {
        const all = by.get(d) ?? [];
        return (
          <button key={d} className={`${d === day ? 'on' : ''}${d > today ? ' ahead' : ''}`} aria-pressed={d === day} disabled={d > today} aria-label={`${DAYS[i]}: ${things(all.length)}`} onClick={() => onDay(d)}>
            <span className="frames">
              {all.length > SHOWN && <em>+{all.length - SHOWN}</em>}
              {all.slice(-SHOWN).reverse().map(s => {
                const Icon = FRAME[s.kind];
                return <motion.i key={s.kind + s.at} layout initial={{ scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING}><Icon /></motion.i>;
              })}
            </span>
            <span className="reelday">{DAYS[i]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Строка месяца это неделя. Взятая неделя слипается в один брусок. */
function Month({ days, by, today, day, taken, onDay }) {
  return (
    <div className="month" role="group" aria-label="Дни месяца">
      {DAYS.map(d => <span key={d} className="monthday">{d}</span>)}
      {days.map((d, i) => {
        const n = by.get(d)?.length ?? 0;
        return (
          <button key={d} style={{ gridColumn: i ? undefined : weekday(d) + 1, '--fill': `${(Math.min(n, FULL_DAY) / FULL_DAY) * 100}%` }} data-n={Math.min(n, FULL_DAY)} data-day={weekday(d)}
            className={`${d === day ? 'on' : ''}${taken(d) ? ' taken' : ''}${d === today ? ' now' : ''}`} aria-pressed={d === day} disabled={d > today} aria-label={`${dayMonth(d)}: ${things(n)}`} onClick={() => onDay(d)}>{Number(d.slice(8))}</button>
        );
      })}
    </div>
  );
}

/** Год: в месяце столбик на неделю, высота это доля сделанного от плана. */
function Year({ year, weeks, today, onMonth }) {
  return (
    <div className="year">
      {MONTHS.map((m, i) => {
        const id = `${year}-${String(i + 1).padStart(2, '0')}`, own = weeks.filter(w => w.month === id);
        return (
          <button key={m} disabled={id > today.slice(0, 7) || !own.some(w => w.part > 0)} aria-label={`${m}: взято недель ${own.filter(w => w.part >= 1).length}`} onClick={() => onMonth(`${id}-01`)}>
            <span className="yearweeks" aria-hidden="true">{own.map(w => <i key={w.from} className={w.part >= 1 ? 'full' : ''} style={{ '--part': w.part }} />)}</span>
            <span>{m.slice(0, 3)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Tally({ t }) {
  const part = t.of ? Math.min(t.done / t.of, 1) : 0;
  return (
    <li className={t.of ? (t.done >= t.of ? 'full' : '') : 'free'}>
      <span>{LINES.move.spheres[t.id]}</span>
      <i><motion.b initial={false} animate={{ scaleX: part }} transition={SOFT} /></i>
      <em>{t.of ? `${t.done} из ${t.of}` : t.done}</em>
    </li>
  );
}

/** Победы за неделю, месяц и год: одни и те же сделанные дела, только шаг назад крупнее. */
export function Wins({ board, today }) {
  const [span, setSpan] = useState('week');
  const [anchor, setAnchor] = useState(today);
  const [picked, setPicked] = useState(null);
  const { scenes: lived, error } = useScenes(board, today);
  const prayed = usePrayed(board, today);
  // День, где все пять, получает свой кадр.
  const scenes = useMemo(() => [...lived, ...[...prayed].filter(([, n]) => n >= PRAYERS_A_DAY).map(([day]) => ({ kind: 'pray', at: utc(day).getTime(), title: null, cat: null, item: null, day }))], [lived, prayed]);
  const { from, until } = spanOf(span, anchor);
  // План появился в декабре: что было раньше, считается без него.
  const plan = board.plan ?? WEEK_PLAN, planned = from >= STARTED;
  const by = useMemo(() => Map.groupBy ? Map.groupBy(scenes, s => s.day) : scenes.reduce((m, s) => m.set(s.day, [...(m.get(s.day) ?? []), s]), new Map()), [scenes]);
  const prayedIn = useCallback((a, b) => [...prayed].reduce((n, [d, k]) => (d >= a && d < b ? n + k : n), 0), [prayed]);
  const rows = useMemo(() => tally(scenes, planned ? plan : null, from, until, prayedIn(from, until)), [scenes, planned, plan, from, until, prayedIn]);
  const { done, of } = share(rows);
  const partOf = useMemo(() => {
    const known = new Map();
    return day => {
      const week = spanOf('week', day);
      if (!known.has(week.from)) { const s = share(tally(scenes, plan, week.from, week.until, prayedIn(week.from, week.until))); known.set(week.from, s.of ? s.done / s.of : 0); }
      return known.get(week.from);
    };
  }, [scenes, plan, prayedIn]);

  const days = daysOf(from, until);
  // Неделя принадлежит месяцу своего четверга, как в календаре.
  const weeks = span === 'year' ? days.filter(d => weekday(d) === 3).map(d => ({ from: d, month: d.slice(0, 7), part: partOf(d) })) : [];
  const day = picked ?? (span === 'week' && from <= today && today < until ? today : null);
  const own = day ? by.get(day) ?? [] : [];
  const trophies = span === 'week' ? [] : scenes.filter(s => s.day >= from && s.day < until && (s.kind === 'won' || (s.kind === 'money' && s.title)));
  const first = scenes[0]?.day ?? STARTED;
  const move = to => { haptic('select'); setAnchor(to); setPicked(null); };
  const pick = d => { haptic('select'); setPicked(d); };

  return (
    <section className="wins">
      <div className="parthead"><h2 className="part">Победы</h2><span>{!of ? things(rows.reduce((a, t) => a + t.done, 0)) : done >= of ? `${NAMES[span]} ${span === 'week' ? 'взята' : 'взят'}` : `${Math.round((done / of) * 100)}% плана`}</span></div>
      <Segmented id="wins" items={SPANS} value={span} onChange={v => { setSpan(v); setPicked(null); }} />
      <div className="spanrow">
        <button className="iconbtn" aria-label="Раньше" disabled={from <= first} onClick={() => move(shift(from, -1))}><I.back /></button>
        <b>{nameOf[span]({ from, until })}</b>
        <button className="iconbtn" aria-label="Позже" disabled={until > today} onClick={() => move(until)}><I.back style={{ transform: 'scaleX(-1)' }} /></button>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={span + from} initial={{ opacity: 0, scaleX: 0.97 }} animate={{ opacity: 1, scaleX: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.26, ease: GLIDE }}>
          {span === 'week' && <Week days={days} by={by} today={today} day={day} onDay={pick} />}
          {span === 'month' && <Month days={days} by={by} today={today} day={day} taken={d => partOf(d) >= 1} onDay={pick} />}
          {span === 'year' && <Year year={from.slice(0, 4)} weeks={weeks} today={today} onMonth={d => { setSpan('month'); move(d); }} />}
        </motion.div>
      </AnimatePresence>
      {day && <ul className="takes">{own.length ? own.map(s => <li key={s.kind + s.at}><b>{LINES.move.scene[s.kind]}</b>{s.title && ` ${s.title}`}</li>) : <li>{day === today ? 'Сегодня пока пусто.' : `${cap(dayMonth(day))}: пусто.`}</li>}</ul>}
      {trophies.length > 0 && <ul className="takes trophies">{trophies.map(s => <li key={s.kind + s.at}><I.cup /><b>{s.title}</b></li>)}</ul>}
      <ul className="tallies">{rows.map(t => <Tally key={t.id} t={t} />)}</ul>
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
