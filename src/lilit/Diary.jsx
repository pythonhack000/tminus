import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { TZ, dayKey } from './data.js';
import { LIVE } from './acts';
import { msOfDay, toDays } from './live';
import { DayGrid, Level } from './Months.jsx';
import { buildDays, postOf, postsOn } from './week.js';
import { NEXT, STEP, hookOf } from './content.js';
import { useScenes } from './Wins.jsx';
import { Roll } from './Roll.jsx';
import { LINES } from '../life/voice';
import { things } from './Day.jsx';
import { I, SOFT, Segmented, flip, haptic } from './ui.jsx';
import { unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { spanOf } from '../../supabase/functions/_shared/moves';

const SPANS = [{ v: 'week', l: 'Неделя' }, { v: 'month', l: 'Месяц' }];
const FULL_DAY = 4, DAY_MS = 864e5;
const DEEDS = ['step', 'work', 'body', 'film', 'biz', 'own']; // остальные кадры приходят событиями
const upper1 = s => s.charAt(0).toUpperCase() + s.slice(1);
/** У шага проекта имя стоит до двоеточия: «SafeWay: демо-видео». */
const deedOf = ({ at, title, kind }) => {
  const cut = title.indexOf(': ');
  return cut > 0 ? { at, title: title.slice(0, cut), what: title.slice(cut + 2) } : { at, title, what: upper1(LINES.move.scene[kind]) };
};
const format = opts => { const f = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, ...opts }); return day => f.format(new Date(msOfDay(day))); };
export const dayName = format({ weekday: 'long' });
export const dayLong = format({ day: 'numeric', month: 'long' });
const monthName = format({ month: 'long', year: 'numeric' });

/** События месяца: неделя и так лежит на доске, остальное читается, когда он сюда зашёл. */
function useMonth(day, enabled) {
  const { from, until } = spanOf('month', day);
  const { data = [] } = useQuery({
    queryKey: [...LIVE.events, from, until], enabled,
    queryFn: () => unwrap(supabase.from('life_events').select('kind, at, title, amount, currency, ref')
      .gte('at', new Date(msOfDay(from)).toISOString()).lt('at', new Date(msOfDay(until)).toISOString()).order('at')),
  });
  return useMemo(() => toDays(data, from, Math.round((msOfDay(until) - msOfDay(from)) / DAY_MS)), [data, from, until]);
}

function Inside({ day, today, st, onTell, onOpen, onNext, onNew }) {
  const posts = postsOn(st, day.d, today);
  return (
    <>
      {posts.map(p => (
        <Roll key={p.id} at={p.st}><div className={`event post${NEXT[p.st] ? '' : ' out'}`}>
          <button className="grow" data-deed="silent" onClick={() => onOpen(p.id)}><b>{hookOf(p.t).hook || 'Первой фразы ещё нет'}</b>{p.kind}, {NEXT[p.st] ? p.st.toLowerCase() : 'вышел'}</button>
          {NEXT[p.st] && <button className="go" data-deed={NEXT[p.st] === 'Опубликовано' ? 'tick' : 'silent'} onClick={e => onNext(p, e.currentTarget)}>{STEP[p.st]}</button>}
        </div></Roll>
      ))}
      {day.e.map(([who, what, from]) => {
        const post = postOf(st, who, from);
        return (
          <div key={who + what} className="event">
            <span className="grow"><b>{who}</b>{what}</span>
            {post ? <button className="go" data-deed="silent" onClick={() => onOpen(post.id)}><I.tick /> Пост</button>
              : <button className="go" data-deed="save" onClick={() => onTell({ who, what, from, d: day.d })}>{day.d > today ? 'Анонс' : 'В пост'}</button>}
          </div>
        );
      })}
      {day.d >= today ? <button className="event new" data-deed="silent" onClick={() => onNew(day.d)}><I.plus /> Пост на этот день</button> : !day.e.length && !posts.length && <p className="event">Пусто.</p>}
    </>
  );
}

/** День листком: закрытый в одну строку, открытый с датой во всю ширину и всем, что в нём было. */
function Leaf({ day, posts, today, open, onToggle, children }) {
  return (
    <section className={`leaf${open ? ' open' : ''}`}>
      <button className="leafhead" data-deed="silent" aria-expanded={open} disabled={!onToggle} onClick={onToggle}>
        <span>{dayName(day.d)}{day.d === today && ', сегодня'}</span>
        <b>{dayLong(day.d)}</b>
        <span className="dots" aria-label={`${things(day.e.length)}, постов ${posts}`}>{Array.from({ length: posts }, (_, i) => <i key={`p${i}`} className="post" />)}{day.e.map((_, i) => <i key={i} />)}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SOFT}>{children}</motion.div>}
      </AnimatePresence>
    </section>
  );
}

/** О чём рассказывать, по дням: неделя листками, месяц сеткой. */
export function Diary({ st, now, ...on }) {
  const today = dayKey(now);
  const [span, setSpan] = useState('week');
  const [anchor, setAnchor] = useState(today);
  const [open, setOpen] = useState(today);
  const { scenes } = useScenes(st.board, today);
  const rows = useMonth(anchor, span === 'month');
  const deeds = useMemo(() => scenes.filter(s => s.title && DEEDS.includes(s.kind)).map(deedOf), [scenes]);
  const days = buildDays(st, span === 'week' ? st.week : rows, deeds);
  const shown = days.find(d => d.d === open);
  const { from, until } = spanOf('month', anchor);
  const turn = (arrow, dir, to) => {
    haptic('select');
    flip(arrow.parentElement, dir, () => { setAnchor(to); setOpen(to.slice(0, 7) === today.slice(0, 7) ? today : null); });
  };
  const leaf = (day, props) => <Leaf key={day.d} day={day} posts={postsOn(st, day.d, today).length} today={today} {...props}><Inside day={day} today={today} st={st} {...on} /></Leaf>;
  const inCell = d => { const n = days.find(x => x.d === d).e.length; return d > today ? n > 0 && <i className="level pat3" /> : <Level part={Math.min(n / FULL_DAY, 1)} />; };
  return (
    <section className="diary">
      <Segmented turns items={SPANS} value={span} onChange={v => { setSpan(v); setAnchor(today); setOpen(today); }} />
      {span === 'week'
        ? days.map(d => leaf(d, { open: open === d.d, onToggle: () => { haptic('select'); setOpen(o => (o === d.d ? null : d.d)); } }))
        : (
          <>
            <div className="spanrow">
              <button className="iconbtn" aria-label="Раньше" onClick={e => turn(e.currentTarget, -1, dayKey(msOfDay(from) - DAY_MS))}><I.back /></button>
              <b>{monthName(from).replace(' г.', '')}</b>
              <button className="iconbtn" aria-label="Позже" onClick={e => turn(e.currentTarget, 1, until)}><I.back style={{ transform: 'scaleX(-1)' }} /></button>
            </div>
            <DayGrid key={from} days={days.map(d => d.d)} today={today} day={open} label={d => things(days.find(x => x.d === d).e.length)} onDay={d => { haptic('select'); setOpen(d); }}
              cell={d => <>{inCell(d)}<b className={postsOn(st, d, today).length ? 'post' : ''}>{Number(d.slice(8))}</b></>} />
            {shown && leaf(shown, { open: true })}
          </>
        )}
    </section>
  );
}
