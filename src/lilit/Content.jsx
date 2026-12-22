import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SAY, TZ, dayKey, fmtTime, num, shortTitle as short } from './data.js';
import { I, LilitLine, SOFT, SPRING, Segmented, Sheet, haptic, useOpener, useSay } from './ui.jsx';
import { digest } from './route.js';
import { opener, rot } from './lines.js';

const TODAY = dayKey(Date.now());
const STATUS = ['Идея', 'Черновик', 'Готово', 'Опубликовано'];
const dayName = iso => new Intl.DateTimeFormat('ru-RU', { weekday: 'long', timeZone: TZ }).format(new Date(`${iso}T12:00:00+05:00`));
const dayShort = iso => new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', timeZone: TZ }).format(new Date(`${iso}T12:00:00+05:00`));
const dayLong = iso => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(`${iso}T12:00:00+05:00`));
const TEXT_MAX = 4096;
const CAPTION_MAX = 1024;
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const upper1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = s => { const t = s.trim(); return t && (/[.!?…]$/.test(t) ? t : `${t}.`); };
const UNPOSTED = ['Черновик', 'Готово'];

// Неделя собирается из всего приложения: дедлайны и подачи, обещанные выплаты, шаги идей со сроком.
const buildWeek = st => {
  const derived = [
    ...st.tracks.filter(t => t.dl && t.stage < 3 && !t.result).map(t => [t.dl, t.t, `Дедлайн подачи, ${fmtTime(t.dl)}`]),
    ...st.tracks.filter(t => t.submittedAt).map(t => [t.submittedAt, t.t, 'Подал заявку']),
    ...st.play.filter(p => p.due).map(p => [p.due, p.n, `Обещали выплатить $${num(p.usd)}`]),
    ...st.ideas.filter(i => i.due && i.next).map(i => [i.due, i.t, `Шаг: ${lower1(i.next)}`]),
  ].map(([at, who, what]) => ({ d: dayKey(new Date(at).getTime()), ev: [who, what] }));
  return st.week.map(day => {
    const all = [...day.e, ...derived.filter(x => x.d === day.d).map(x => x.ev)];
    return { ...day, e: all.filter(([w, t], i) => all.findIndex(([w2, t2]) => w2 === w && t2 === t) === i) };
  });
};

const compose = (ev, result, quote) => [
  `${ev.who}: ${lower1(ev.what)}.`, sentence(result), quote.trim() && `Запомнилось: «${quote.trim()}».`,
].filter(Boolean).join(' ');

function Day({ day, open, onOpen, onDraft }) {
  const isToday = day.d === TODAY;
  return (
    <motion.div layout className={`day${open ? ' open' : ''}`} transition={SPRING} onClick={() => { if (!open) { haptic('select'); onOpen(day.d); } }}>
      <motion.div layout="position" className="dh">
        {open ? (
          <>
            <div><div style={{ fontSize: 13, opacity: 0.7 }}>{dayName(day.d)}{isToday ? ', сегодня' : ''}</div><div className="big">{dayLong(day.d)}</div></div>
            <span style={{ fontSize: 13, opacity: 0.7 }}>{day.e.length || 'пусто'}</span>
          </>
        ) : (
          <>
            <span>{dayShort(day.d)}{isToday ? ' · сегодня' : ''}</span>
            <span className="dots">{day.e.map((_, i) => <i key={i} />)}</span>
          </>
        )}
      </motion.div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="evs" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SOFT}>
            {day.e.length ? day.e.map(([who, what]) => (
              <div key={who + what} className="ev">
                <div className="grow"><b>{who}</b>{what}</div>
                <button className="mk" onClick={e => { e.stopPropagation(); onDraft({ who, what, d: day.d }); }}>{day.d > TODAY ? 'Анонс' : 'В пост'}</button>
              </div>
            )) : <div className="ev"><div className="grow">{isToday ? 'Пусто. Сделай хоть что-нибудь, я потом про это напишу.' : 'Ничего не запланировано.'}</div></div>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Publish({ status, onChange }) {
  const i = STATUS.indexOf(status);
  const done = status === 'Опубликовано';
  return (
    <button className="pubrow" style={{ width: '100%', textAlign: 'left' }} onClick={() => onChange(STATUS[(i + 1) % STATUS.length])}>
      <motion.span key={status} className={`pubsq${done ? ' on' : ''}`}
        initial={done ? { y: -14, scale: 1.1 } : { scale: 0.85 }}
        animate={done ? { y: 0, scale: 1, x: [0, -2, 2, 0] } : { scale: 1 }}
        transition={done ? { y: { type: 'spring', stiffness: 700, damping: 40 }, x: { delay: 0.12, duration: 0.09 } } : SPRING}>
        {done ? <I.tick /> : <span style={{ fontSize: 12, fontWeight: 600 }}>{i + 1}/4</span>}
      </motion.span>
      <span>
        <motion.span key={`t${status}`} style={{ display: 'block', fontWeight: 600 }} initial={{ x: -6, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={SPRING}>{status}</motion.span>
        <span className="mute" style={{ fontSize: 13 }}>{done ? 'тапни, чтобы начать заново' : `дальше: ${STATUS[i + 1].toLowerCase()}`}</span>
      </span>
    </button>
  );
}

function Bubble({ text }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
      <div className="chan">
        <div className="bubble"><p>{text || 'Пусто. Канал такое не простит.'}</p><span className="time">сейчас</span></div>
      </div>
      <div className="meter"><motion.i initial={false} animate={{ scaleX: Math.min(1, text.length / TEXT_MAX) }} transition={SOFT} /></div>
      <div className="row2" style={{ marginTop: 6 }}>
        <span>{text.length} из {TEXT_MAX}</span>
        <span>{text.length > CAPTION_MAX ? `с картинкой не влезет, подпись до ${CAPTION_MAX}` : 'влезет и подписью к фото'}</span>
      </div>
    </motion.div>
  );
}

function CaptureSheet({ ev, onMake }) {
  const [result, setResult] = useState('');
  const [quote, setQuote] = useState('');
  if (!ev) return null;
  return (
    <>
      <h2>{ev.who}</h2>
      <div className="mute">{ev.what}, {dayShort(ev.d)}</div>
      <div className="sec">Чем кончилось</div>
      <textarea className="draft" style={{ minHeight: 90 }} autoFocus value={result} onChange={e => setResult(e.target.value)} placeholder="Прошли, слили, что решили" />
      <div className="sec">Одна фраза оттуда</div>
      <input className="field" value={quote} onChange={e => setQuote(e.target.value)} placeholder="Что сказал жюри или что запомнилось" />
      <button className="btn solid" style={{ width: '100%', marginTop: 16 }} onClick={() => onMake(compose(ev, result, quote))}>Собрать черновик</button>
    </>
  );
}

function DraftSheet({ draft, update, ideas, notes }) {
  const say = useSay();
  const [view, setView] = useState('text');
  if (!draft) return null;
  const heard = id => notes.filter(n => n.idea === id && !n.pending);
  const from = ideas.find(i => i.id === draft.idea);
  const pullable = ideas.filter(i => i.id !== draft.idea && heard(i.id).length);
  const pull = idea => {
    haptic('select');
    update(draft.id, { t: `${draft.t.trim()}${draft.t.trim() ? '\n\n' : ''}${idea.t}: ${digest(heard(idea.id))}.`, idea: draft.idea ?? idea.id });
    say(rot('pull', [`Подтянула из «${short(idea.t)}». Теперь сократи, простыни никто не читает, блядь.`, 'Вставила твои же слова. Если звучит тупо, вопросы к тебе, а не ко мне.']), 1);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft.t);
      haptic('success');
      say(SAY.copied, 1);
    } catch {
      say('Буфер не дался. Выдели текст и скопируй руками.', 1);
    }
  };
  return (
    <>
      <h2>{draft.kind}</h2>
      {from && <div className="mute">собран из папки «{from.t}»</div>}
      <div style={{ marginTop: 12 }}><Segmented id="draftview" value={view} onChange={setView} items={[{ v: 'text', l: 'Текст' }, { v: 'chan', l: 'Как в канале' }]} /></div>
      {view === 'text'
        ? (
          <>
            <textarea className="draft" style={{ minHeight: 190 }} value={draft.t} onChange={e => update(draft.id, { t: e.target.value })} placeholder="Пиши. Только не «всем привет», убью нахуй" />
            {pullable.length > 0 && (
              <>
                <div className="sec">Подтянуть из папок</div>
                <div className="opt">{pullable.map(i => <button key={i.id} onClick={() => pull(i)}><I.plus /> {short(i.t)}</button>)}</div>
              </>
            )}
          </>
        )
        : <Bubble text={draft.t} />}
      <Publish status={draft.st} onChange={s => { haptic(s === 'Опубликовано' ? 'heavy' : 'select'); update(draft.id, { st: s }); if (s === 'Опубликовано') say(SAY.posted, 2); }} />
      <div className="btnrow"><button className="btn solid" onClick={copy}><I.copy /> Скопировать</button></div>
    </>
  );
}

export function Content({ st, set, act }) {
  const say = useSay();
  const week = buildWeek(st);
  const [openDay, setOpenDay] = useState(TODAY);
  useOpener('content', st.greeted, set.greeted, () => opener('content', {
    unposted: st.drafts.filter(d => UNPOSTED.includes(d.st) && d.t.trim()).length,
    today: week.find(d => d.d === TODAY)?.e.length ?? 0,
    empty: week.filter(d => d.d >= TODAY && !d.e.length).length,
  }));
  const [draftId, setDraftId] = useState(null);
  const [capture, setCapture] = useState(null);
  const update = (id, patch) => {
    set.drafts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));
    act.patchDraft(id, patch);
  };
  const addDraft = (kind, t) => {
    const id = crypto.randomUUID();
    const draft = { id, kind, st: 'Черновик', t };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    haptic('medium');
    setDraftId(id);
  };
  const fromEvent = ev => {
    if (ev.d > TODAY) addDraft('Анонс', `${upper1(dayName(ev.d))}: ${ev.who}, ${lower1(ev.what)}.`);
    else setCapture(ev);
  };
  const blank = () => {
    const id = crypto.randomUUID();
    const draft = { id, kind: 'Пост', st: 'Идея', t: '' };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    setDraftId(id);
    say(rot('blank', ['Чистый лист. Не пиши «всем привет», убью.', 'Пустой черновик. Внизу папки, подтяни оттуда, не высасывай из пальца, блядь.']), 1);
  };

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <div className="days">
          {week.map(d => <Day key={d.d} day={d} open={openDay === d.d} onOpen={setOpenDay} onDraft={fromEvent} />)}
        </div>
        <div className="sec" style={{ marginTop: 28 }}>Черновики · {st.drafts.length}</div>
        {st.drafts.map(d => (
          <motion.button layout key={d.id} className="draftcard" onClick={() => setDraftId(d.id)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
            <div className="row2"><span style={{ color: 'var(--text)', fontWeight: 600 }}>{d.kind}</span><span className={`st${d.st === 'Опубликовано' ? ' work' : ''}`}>{d.st}</span></div>
            <p>{d.t || 'Пусто, как твой канал по выходным'}</p>
          </motion.button>
        ))}
        <button className="btn solid" style={{ width: '100%', marginTop: 8 }} onClick={blank}><I.plus /> Черновик</button>
      </div>
      <Sheet open={!!capture} onClose={() => setCapture(null)} label="Что было">
        <CaptureSheet key={capture ? capture.who + capture.what : 'none'} ev={capture} onMake={t => { setCapture(null); setTimeout(() => addDraft('Пост', t), 280); }} />
      </Sheet>
      <Sheet open={!!draftId} onClose={() => setDraftId(null)} label="Черновик" tall>
        <DraftSheet draft={st.drafts.find(d => d.id === draftId)} update={update} ideas={st.ideas} notes={st.notes} />
      </Sheet>
    </>
  );
}
