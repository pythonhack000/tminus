import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { LOOK_MS, habits } from '../../supabase/functions/_shared/portrait';
import { unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { LIVE } from './acts';
import { plural, whenOf } from './data.js';
import { things, when } from './Day.jsx';
import { useScenes } from './Wins.jsx';
import { WHO } from './Study.jsx';
import { useMinds } from './minds.ts';
import { rot } from './lines.js';
import { I, SOFT, SPRING, Sheet, haptic, useSay } from './ui.jsx';

const AGAIN_MS = 20 * 36e5;
const PUT_MIN = 2;
// В винительном: «откладываешь клиентов».
const PUT = { work: 'проекты', sent: 'подачи', body: 'тренировки', film: 'съёмки', biz: 'клиентов', money: 'подсчёт денег', own: 'свои дела', post: 'посты', idea: 'мысли' };
const PLAN = { hack: 'Хакатоны', intern: 'Стажировки', job: 'Работа', grant: 'Школы и гранты', body: 'Тренировки', film: 'Съёмки', biz: 'Клиенты', money: 'Подсчёт денег' };
const GONE = ['Ушло. Сейчас тебя разберут по костям, {ты}.', 'Отдала всю твою подноготную. Молись, {бля}.'];
const SET = ['Поставила. Теперь не отвертишься, {ты}.', 'Стоит. Я прослежу, {бля}.'];

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const hh = h => String(h).padStart(2, '0');

/** Сутки полосками. Палец ведёт по ним и слышит час. */
function Hours({ hours, peak, onHour }) {
  const top = Math.max(...hours), inPeak = h => (h - peak.from + 24) % 24 < 3;
  const at = e => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    onHour(Math.min(Math.max(Math.floor(((e.clientX - left) / width) * 24), 0), 23));
  };
  return (
    <div className="clock" role="img" aria-label={`Дела по часам, больше всего с ${peak.from} до ${peak.to}`} onPointerDown={at} onPointerMove={at} onPointerLeave={() => onHour(null)}>
      {hours.map((n, h) => <i key={h} className={inPeak(h) ? 'on' : ''}><motion.b initial={{ scaleY: 0 }} whileInView={{ scaleY: n ? Math.max(n / top, 0.06) : 0.02 }} viewport={{ once: true }} transition={{ ...SOFT, delay: h * 0.015 }} /></i>)}
      {[0, 6, 12, 18].map(h => <span key={h} style={{ left: `${(h / 24) * 100}%` }}>{hh(h)}</span>)}
    </div>
  );
}

const headOf = c => (c.do === 'plan' ? `${PLAN[c.area]}: ${c.n} в неделю` : c.do === 'item' ? c.title : `Отпусти «${c.title}»`);
const subOf = c => (c.do === 'item' ? `${c.days ? cap(when(c.days)) : 'Один раз'}${c.time ? ` в ${c.time}` : ''}${c.goal ? `, к цели «${c.goal}»` : ''}. ` : '') + c.why;

function Change({ c, taken, onTake }) {
  const button = useRef(null);
  return (
    <li className={taken ? 'taken' : ''}>
      <span className="grow"><b>{headOf(c)}</b><span className="sub">{subOf(c)}</span></span>
      {taken
        ? <motion.i initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRING}><I.tick /></motion.i>
        : <button ref={button} className="btn sm" data-deed={c.do === 'item' && c.time ? 'remind' : c.do === 'drop' ? 'visit' : 'save'} data-about={c.time || undefined} onClick={onTake}>{c.do === 'drop' ? 'Открыть' : 'Поставить'}</button>}
    </li>
  );
}

function PortraitSheet({ seen, old, onTake, onAgain }) {
  if (!seen?.answer) return null;
  const { say, see, set } = seen.answer;
  return (
    <>
      <h2 className="knownsay">{say}</h2>
      <ul className="seen">{see.map(s => <li key={s}>{s}</li>)}</ul>
      {set.length > 0 && <h3 className="part">Что поменять</h3>}
      <ul className="changes">{set.map((c, i) => <Change key={i} c={c} taken={seen.used.includes(i)} onTake={() => onTake(c, i)} />)}</ul>
      <p className="sethint">{WHO[seen.by]}, {whenOf(seen.doneAt)}. Смотрел последние четыре недели: дела, план, записи и деньги к цели.</p>
      {old && <button className="btn knownagain" data-deed="chew" onClick={onAgain}>Разобрать заново</button>}
    </>
  );
}

/** Что она о нём знает: в какие часы он живой, что откладывает, и разбор, из которого правку берут одним тапом. */
export function Known({ st, set, act, today, now, onOpen }) {
  const say = useSay(), mac = useMinds();
  const [hour, setHour] = useState(null), [open, setOpen] = useState(false);
  const { scenes } = useScenes(st.board, today);
  const { data: skips = [] } = useQuery({
    queryKey: [...LIVE.history, 'skips', today],
    queryFn: () => unwrap(supabase.from('move_skips').select('key').gte('at', new Date(now - LOOK_MS).toISOString())),
  });
  const h = useMemo(() => habits(scenes, skips.map(s => s.key), st.board.plan, now), [scenes, skips, st.board.plan, now]);
  const [last] = st.portraits, waits = last && !last.answer && !last.lost, seen = st.portraits.find(p => p.answer);
  const old = !waits && (!seen || now - seen.doneAt > AGAIN_MS);
  const put = h.put.find(p => p.n >= PUT_MIN);

  const ask = () => {
    const id = crypto.randomUUID();
    set.portraits(xs => [{ id, at: Date.now(), lost: false, used: [] }, ...xs]);
    act.portrait(id);
    setOpen(false);
    say(rot('portrait.give', GONE), 2);
  };
  const take = (c, i) => {
    if (c.do === 'drop') {
      const opp = st.board.tracks.find(t => t.id === c.track)?.opp;
      setOpen(false);
      if (opp) onOpen({ tab: 'opps', seg: 'pipe', id: opp, open: true });
      return;
    }
    haptic('success');
    if (c.do === 'plan') {
      const weekPlan = { ...st.settings.weekPlan, [c.area]: c.n };
      set.settings({ weekPlan });
      set.board(b => ({ ...b, plan: weekPlan }));
    } else {
      const item = { id: crypto.randomUUID(), title: c.title, days: c.days, on: c.days ? null : today, time: c.time, goal: st.board.goals.find(g => g.title === c.goal)?.id ?? null };
      set.board(b => ({ ...b, items: [...b.items, item] }));
      act.item(item);
    }
    const used = [...seen.used, i];
    set.portraits(xs => xs.map(p => (p.id === seen.id ? { ...p, used } : p)));
    act.usePortrait(seen.id, used);
    say(rot('portrait.set', SET), 1);
  };

  if (!h.deeds) return null;
  const left = seen ? seen.answer.set.length - seen.used.length : 0;
  return (
    <section className="known">
      <h2 className="part">Что я о тебе знаю</h2>
      {!h.enough
        ? <p className="mute">Пока {things(h.deeds)} за {h.of} {plural(h.of, 'день', 'дня', 'дней')}. Поживи ещё, и я скажу, во сколько ты живой.</p>
        : <>
          <p className="alive">Живой с {h.peak.from} до {h.peak.to}</p>
          <p className="mute">{hour === null ? `Там ${Math.round(h.peak.share * 100)}% всех дел за ${h.of} ${plural(h.of, 'день', 'дня', 'дней')}.` : `С ${hh(hour)} до ${hh((hour + 1) % 24)}: ${things(h.hours[hour])}.`}{hour === null && put && ` Чаще всего откладываешь ${PUT[put.id] ?? put.id}, уже ${put.n} ${plural(put.n, 'раз', 'раза', 'раз')}.`}</p>
          <Hours hours={h.hours} peak={h.peak} onHour={setHour} />
        </>}
      <AnimatePresence mode="popLayout" initial={false}>
        {waits
          ? <motion.div key="waits" className="study wait" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SOFT}><span className="mixed">Разбирает тебя</span><span className="mute">{mac ? 'Клод читает твой месяц' : 'Мак спит, поэтому думает Gemini'}</span></motion.div>
          : seen && <motion.button key={seen.id} className="verdict" onClick={() => { haptic('select'); setOpen(true); }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SOFT}><b>{seen.answer.say}</b><span>{left ? `${left} ${plural(left, 'правка ждёт', 'правки ждут', 'правок ждут')}` : 'Читать целиком'}<I.arrow /></span></motion.button>}
      </AnimatePresence>
      {!waits && !seen && <button className="btn knownask" data-deed="chew" onClick={ask}>{last?.lost ? 'Никто не осилил. Ещё раз' : 'Разбери меня'}</button>}
      <Sheet open={open} onClose={() => setOpen(false)} label="Разбор тебя">
        <PortraitSheet seen={seen} old={old} onTake={take} onAgain={ask} />
      </Sheet>
    </section>
  );
}
