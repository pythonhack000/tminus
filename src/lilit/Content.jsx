import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SAY, TZ, dayKey, shortTitle as short } from './data.js';
import { I, LilitLine, SOFT, SPRING, Segmented, Sheet, haptic, useOpener, useSay } from './ui.jsx';
import { digest } from './route.js';
import { opener, rot } from './lines.js';
import { buildWeek } from './week.js';
import { Links } from './Links.jsx';
import { useNow } from '../life/useNow';
import { launchData } from '../life/telegram';
import { episode, posted, season } from '../../supabase/functions/_shared/moves';
import { LINES } from '../life/voice';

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
            {day.e.length ? day.e.map(([who, what, from]) => (
              <div key={who + what} className="ev">
                <div className="grow"><b>{who}</b>{what}</div>
                <button className="mk" data-deed="save" onClick={e => { e.stopPropagation(); onDraft({ who, what, from, d: day.d }); }}>{day.d > TODAY ? 'Анонс' : 'В пост'}</button>
              </div>
            )) : <div className="ev"><div className="grow">{isToday ? 'Пусто. Сделай хоть что-нибудь, я потом про это напишу.' : 'Ничего не запланировано.'}</div></div>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const CLIPS = 3, SUNDAY = 6;

/** Серия этой недели: три куска, которые надо снять. Кружок закрывает кусок сам, бот пишет его сценой. */
function Script({ board, now, onPost }) {
  const ep = episode(board, now), run = season(board, now);
  const shot = Math.min(ep.scenes.filter(s => s.kind === 'film').length, CLIPS);
  const sunday = (new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7 === SUNDAY;
  const due = sunday ? ep.n : ep.n - 1;
  const waits = (sunday ? ep.scenes.length : due > 0 && ep.before) && !posted(board, now);
  const chat = launchData() && window.Telegram?.WebApp;
  return (
    <section className="script">
      <div className="parthead"><h2 className="part">Серия {ep.n}</h2><span>снято {shot} из {CLIPS}</span></div>
      <ol className="cuts">
        {LINES.move.shots(ep, run).map((text, i) => <li key={text} className={i < shot ? 'done' : ''}><i>{i < shot ? <I.tick /> : i + 1}</i><span>{text}</span></li>)}
      </ol>
      <div className="btnrow">
        {chat && <button className="btn" onClick={() => chat.close()}>Снять кружок</button>}
        {waits && <button className="btn solid" data-deed="tick" onClick={onPost}>Выложил серию {due}</button>}
      </div>
    </section>
  );
}

function Publish({ status, onChange }) {
  const i = STATUS.indexOf(status);
  const done = status === 'Опубликовано';
  return (
    <button className="pubrow" data-deed="tick" style={{ width: '100%', textAlign: 'left' }} onClick={() => onChange(STATUS[(i + 1) % STATUS.length])}>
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
      <button className="btn solid" style={{ width: '100%', marginTop: 16 }} data-deed="save" onClick={() => onMake(compose(ev, result, quote))}>Собрать черновик</button>
    </>
  );
}

function DraftSheet({ draft, update, ideas, notes, links }) {
  const say = useSay();
  const [view, setView] = useState('text');
  if (!draft) return null;
  const heard = id => notes.filter(n => n.idea === id && !n.pending);
  const pullable = ideas.filter(i => i.id !== draft.idea && heard(i.id).length);
  const pull = idea => {
    haptic('select');
    update(draft.id, { t: `${draft.t.trim()}${draft.t.trim() ? '\n\n' : ''}${idea.t}: ${digest(heard(idea.id))}.`, idea: draft.idea ?? idea.id });
    say(rot('pull', [`Подтянула из «${short(idea.t)}». Теперь сократи, простыни никто не читает, {бля}.`, 'Вставила твои же слова. Если звучит тупо, вопросы к тебе, а не ко мне.']), 1);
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
      <div className="btnrow"><button className="btn solid" data-deed="copy" onClick={copy}><I.copy /> Скопировать</button></div>
      {links}
    </>
  );
}

export function Content({ st, set, act, aim }) {
  const say = useSay();
  const week = buildWeek(st);
  const now = useNow().getTime();
  const [openDay, setOpenDay] = useState(TODAY);
  useOpener('content', st.greeted, set.greeted, () => opener('content', {
    unposted: st.drafts.filter(d => UNPOSTED.includes(d.st) && d.t.trim()).length,
    today: week.find(d => d.d === TODAY)?.e.length ?? 0,
    empty: week.filter(d => d.d >= TODAY && !d.e.length).length,
  }));
  const [draftId, setDraftId] = useState(null);
  const [capture, setCapture] = useState(null);
  useEffect(() => { if (aim?.open) setDraftId(aim.id); }, [aim]);
  const update = (id, patch) => {
    set.drafts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));
    act.patchDraft(id, patch);
  };
  const addDraft = (kind, t, from) => {
    const id = crypto.randomUUID();
    const draft = { id, kind, st: 'Черновик', t, ...from };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    haptic('medium');
    setDraftId(id);
  };
  const fromEvent = ev => {
    if (ev.d > TODAY) addDraft('Анонс', `${upper1(dayName(ev.d))}: ${ev.who}, ${lower1(ev.what)}.`, ev.from);
    else setCapture(ev);
  };
  const post = () => {
    haptic('success');
    set.board(b => ({ ...b, scenes: [...b.scenes, { kind: 'post', at: Date.now(), title: null, cat: null }] }));
    act.did('post', null);
    say(SAY.posted, 2);
  };
  const blank = () => {
    const id = crypto.randomUUID();
    const draft = { id, kind: 'Пост', st: 'Идея', t: '' };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    setDraftId(id);
    say(rot('blank', ['Чистый лист. Не пиши «всем привет», убью.', 'Пустой черновик. Внизу папки, подтяни оттуда, не высасывай из пальца, {бля}.']), 1);
  };

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <Script board={st.board} now={now} onPost={post} />
        <h2 className="part">Неделя</h2>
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
        <CaptureSheet key={capture ? capture.who + capture.what : 'none'} ev={capture} onMake={t => { setCapture(null); setTimeout(() => addDraft('Пост', t, capture.from), 280); }} />
      </Sheet>
      <Sheet open={!!draftId} onClose={() => setDraftId(null)} label="Черновик" tall>
        <DraftSheet draft={st.drafts.find(d => d.id === draftId)} update={update} ideas={st.ideas} notes={st.notes} links={draftId && <Links st={st} kind="draft" id={draftId} />} />
      </Sheet>
    </>
  );
}
