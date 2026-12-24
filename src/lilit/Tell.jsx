import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { dayKey } from './data.js';
import { GONE, Glyph, I, Overlay, SOFT, SPRING, Sheet, haptic, useFly, useSay } from './ui.jsx';
import { useGo } from './Links.jsx';
import { rot } from './lines.js';
import { hear, onHeld, tease } from './creature.js';
import { pull } from '../life/wire';
import { openMic } from './mic';
import { drop, left, put, shrink } from './outbox';
import { rowsOf } from './told';
import { LINES } from '../life/voice';

/*
 * Сказал, написал или сфоткал, а разложила она. Запись сначала ложится в телефон и только потом уходит на сервер.
 */
const TellCtx = createContext(() => {}), WriteCtx = createContext(() => {});
export const useTell = () => useContext(TellCtx);

const CANCEL_AT = -90, HOLD_MS = 260;
const LONGEST_S = 600;
const RETRY_MS = 30_000;
const CARD_MS = 14_000;
const FLIGHT_MS = 950, FLIGHTS = 4;
const TEXT_MAX = 4000;
const REFUSED = [400, 403, 413, 422];
const BARS = 18, HEAR_MS = 90;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const SLOW_MS = 9000;
const WAIT = {
  sorting: 'Раскладываю…',
  slow: 'Связь дохлая, еле ползёт. Не закрывай, я держу.',
  offline: 'Интернета нет. Запомнила сама, разложу, как только он появится.',
  waiting: 'Связь есть, а Gemini лёг. Запись у меня: дома на маке всё разложу и напишу тебе.',
};
const BUSY = ['sorting', 'slow'];
const PLAIN = 'Дел тут нет, просто мысль. Лежит в «Записях».';
const REFUSAL = ['Сервер это не принял, {бля}. Скажи ещё раз, покороче.'];

/** Что она поняла и куда положила. Каждую строку можно открыть или убрать. */
function Card({ card, rows, onOpen, onUndo, onClose }) {
  const box = useRef(null);
  return (
    <motion.section ref={box} className="told" layout role="status" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} variants={GONE} custom={box} exit="gone" transition={SOFT}
      drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 60 || i.velocity.y > 500) onClose(); }}>
      <motion.header layout="position">
        <p className={BUSY.includes(card.state) ? 'toldwait' : ''}>{WAIT[card.state] ?? card.told.text ?? 'Слов не разобрала, запись цела.'}</p>
        <button className="iconbtn" data-deed="silent" onClick={onClose} aria-label="Закрыть"><I.x width={18} height={18} /></button>
      </motion.header>
      {rows.length > 0 && (
        <ul>
          {rows.map((r, i) => (
            <motion.li key={r.key} layout="position" data-told={r.key} className={r.undone ? 'gone' : ''} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay: 0.12 + i * 0.09 }}>
              <button className="toldgo" data-deed="silent" disabled={r.undone} onClick={() => onOpen(r)}><Glyph icon={r.icon} /><span className="grow"><b>{r.name}</b><span className="sub">{r.undone ? 'убрала' : r.where}</span></span></button>
              {r.deed && !r.undone && <button className="iconbtn" data-deed="undo" onClick={() => onUndo(r)} aria-label={`Убрать: ${r.name}`}><I.undo /></button>}
            </motion.li>
          ))}
        </ul>
      )}
      {card.state === 'told' && !rows.length && card.told.text && <motion.p layout="position" className="mute">{PLAIN}</motion.p>}
    </motion.section>
  );
}

export function TellProvider({ st, act, tellRef, children }) {
  const say = useSay(), fly = useFly(), go = useGo();
  const [card, setCard] = useState(null);
  const [writing, setWriting] = useState(false);
  const [held, setHeld] = useState(false); // он трогает карточку: не убирать из-под пальца
  const sending = useRef(false);
  const latest = useRef(null);
  const tracks = useRef(st.tracks);
  tracks.current = st.tracks;
  const rows = useMemo(() => (card?.told ? rowsOf(card.told, dayKey(Date.now()), id => tracks.current.find(t => t.trackId === id)?.id) : []), [card]);

  const land = useCallback((id, told) => {
    tease('idea');
    pull({ kind: 'deed', what: 'idea' });
    if (latest.current !== id) return;
    haptic('success');
    setCard({ id, state: told.waiting ? 'waiting' : 'told', told });
  }, []);

  // Записи уходят по одной, в том порядке, в каком он говорил.
  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (const said of await left()) {
        try {
          const told = await act.tell(said);
          await drop(said.id);
          if (told) land(said.id, told);
        } catch (e) {
          if (REFUSED.includes(e?.context?.status)) {
            await drop(said.id);
            setCard(c => (c?.id === said.id ? null : c));
            say(rot('tell.refused', REFUSAL), 2);
            continue;
          }
          console.warn('note not sent yet', e instanceof Error ? e.message : e);
          setCard(c => (BUSY.includes(c?.state) ? { ...c, state: 'offline' } : c));
          break;
        }
      }
    } finally {
      sending.current = false;
    }
  }, [act, land, say]);

  useEffect(() => {
    const again = () => { void flush(); };
    const id = setInterval(again, RETRY_MS);
    addEventListener('online', again);
    again();
    return () => { clearInterval(id); removeEventListener('online', again); };
  }, [flush]);

  const tell = useCallback(async what => {
    const said = { id: crypto.randomUUID(), at: new Date().toISOString(), ...what };
    latest.current = said.id;
    setCard({ id: said.id, state: 'sorting' });
    try {
      await put(said);
    } catch (e) {
      // Телефон не дал места: отправляем сразу, без кармана.
      console.warn('note not kept on the phone', e instanceof Error ? e.message : e);
      try {
        land(said.id, await act.tell(said));
      } catch (lost) {
        console.error('note lost', lost instanceof Error ? lost.message : lost);
        setCard(null);
        say(LINES.bot.failed, 3);
      }
      return;
    }
    // Прошлая ещё едет: эту подхватит тот же проход или следующий.
    while (sending.current) await new Promise(done => { setTimeout(done, 200); });
    await flush();
  }, [act, flush, land, say]);
  tellRef.current = tell;

  // Разлетаются по вкладкам одна за другой.
  useEffect(() => {
    if (card?.state !== 'told') return undefined;
    const ids = rows.filter(r => !r.undone).slice(0, FLIGHTS).map((r, i) => setTimeout(() => {
      fly(document.querySelector(`[data-told="${CSS.escape(r.key)}"]`), `[data-tab=${r.to.tab}]`, r.name.length > 22 ? `${r.name.slice(0, 20)}…` : r.name);
    }, 700 + i * FLIGHT_MS));
    return () => ids.forEach(clearTimeout);
  }, [card?.id, card?.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (card?.state !== 'sorting') return undefined;
    const id = setTimeout(() => setCard(c => (c?.state === 'sorting' ? { ...c, state: 'slow' } : c)), SLOW_MS);
    return () => clearTimeout(id);
  }, [card?.id, card?.state]);
  useEffect(() => {
    if (!card || BUSY.includes(card.state) || held) return undefined;
    const id = setTimeout(() => setCard(null), CARD_MS);
    return () => clearTimeout(id);
  }, [card, held]);

  const undo = async row => {
    haptic('light');
    const mark = undone => setCard(c => c?.told && { ...c, told: { ...c.told, deeds: c.told.deeds.map(d => (d.id === row.deed ? { ...d, undone } : d)) } });
    mark(true);
    try {
      if (!await act.untell(row.deed)) say(LINES.tell.stuck, 2);
    } catch (e) {
      console.error('deed not taken back', e instanceof Error ? e.message : e);
      mark(false);
      say(LINES.bot.failed, 2);
    }
  };
  const write = useCallback(() => setWriting(true), []);
  return (
    <TellCtx.Provider value={tell}>
      <WriteCtx.Provider value={write}>{children}</WriteCtx.Provider>
      <TellBar />
      <Sheet open={writing} onClose={() => setWriting(false)} label="Новая запись">
        {writing && <Write onDone={what => { setWriting(false); void tell(what); }} />}
      </Sheet>
      <Overlay>
        <div className="toldplace" onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)}>
          <AnimatePresence>{card && <Card key={card.id} card={card} rows={rows} onOpen={r => { haptic('select'); setCard(null); go(r.to); }} onUndo={undo} onClose={() => setCard(null)} />}</AnimatePresence>
        </div>
      </Overlay>
    </TellCtx.Provider>
  );
}

/** Текстом или фото, когда вслух нельзя. */
export function WriteButton() {
  return <button className="iconbtn" onClick={useContext(WriteCtx)} aria-label="Написать или приложить фото"><I.plus /></button>;
}

/** Держишь кнопку или её саму и говоришь, или тыкаешь и говоришь без рук. */
function TellBar() {
  const tell = useTell(), say = useSay();
  const voice = async (duration, recording) => {
    const take = await recording;
    if (!take) return say('Микрофон молчит. Дай Телеграму доступ к нему или кинь гс боту, {бля}.', 2);
    return tell({ voice: { blob: take.blob, mime: take.mime.split(';')[0], duration } });
  };
  return (
    <Overlay>
      <div className="saybar"><Recorder onDone={voice} onCancel={() => say(rot('tell.cancel', ['Выкинула. Ты ничего не говорил, {ты}.', 'Стёрла. Соберись с мыслями и давай заново.']), 1)} /></div>
    </Overlay>
  );
}

function Write({ onDone }) {
  const say = useSay();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const url = useMemo(() => photo && URL.createObjectURL(photo), [photo]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const typed = text.trim(), ready = !!(typed || photo);
  const send = () => { if (ready) { haptic('success'); onDone({ ...(typed && { text: typed }), ...(photo && { photo }) }); } };
  const pick = async e => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    try {
      setPhoto(await shrink(file));
    } catch (err) {
      console.error('photo not read', err);
      say('Эту картинку я открыть не смогла. Дай другую или скрин с неё, {бля}.', 2);
    }
  };
  return (
    <>
      <h2>Вываливай всё подряд</h2>
      <textarea className="draft" autoFocus maxLength={TEXT_MAX} value={text} onChange={e => setText(e.target.value)} style={{ marginTop: 12 }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }}
        placeholder="Завтра в шесть тренировка, за сайт заплатили 500, и есть идея: касса для пекарни" />
      {url && <div className="sayphoto"><img src={url} alt="Выбранное фото" /><button className="iconbtn" onClick={() => setPhoto(null)} aria-label="Убрать фото"><I.x width={18} height={18} /></button></div>}
      <div className="btnrow">
        <label className="btn sayfile"><I.photo /> {photo ? 'Другое фото' : 'Фото'}<input type="file" accept="image/*" onChange={pick} /></label>
        <button className="btn solid" data-deed="idea" onClick={send} disabled={!ready}>Разложи</button>
      </div>
    </>
  );
}

function Recorder({ onDone, onCancel }) {
  const [rec, setRec] = useState(null); // null, 'held' пока держит, 'free' без рук
  const [secs, setSecs] = useState(0);
  const x = useMotionValue(0);
  const hintOpacity = useTransform(x, [CANCEL_AT, -20, 0], [1, 0.75, 0.55]);
  const bar = useRef(null), bars = useRef(null);
  const mode = useRef(null), mic = useRef(null), open = useRef(null), since = useRef(0), from = useRef(0), hold = useRef(0), armed = useRef(false);
  const turn = to => { mode.current = to; setRec(to); };

  // Ушёл с экрана посреди записи: микрофон не остаётся включённым.
  useEffect(() => () => { clearTimeout(hold.current); mic.current?.then(m => m?.cancel()); }, []);

  const start = to => {
    armed.current = false;
    open.current = null;
    const opening = openMic().catch(e => { console.warn('microphone', e?.name); return null; });
    mic.current = opening;
    // Пока он искал кнопку «Разрешить», запись ещё не шла.
    void opening.then(m => { if (mic.current === opening) { open.current = m; since.current = Date.now(); } });
    since.current = Date.now();
    setSecs(0);
    turn(to);
    haptic('medium');
  };
  const finish = keep => {
    const recording = mic.current, dur = Math.min(LONGEST_S, Math.max(1, Math.round((Date.now() - since.current) / 1000)));
    mic.current = null;
    turn(null);
    animate(x, 0, SPRING);
    if (keep) { haptic('success'); onDone(dur, recording.then(m => (m ? m.stop() : null))); return; }
    recording?.then(m => m?.cancel());
    onCancel();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (!rec) return undefined;
    const loud = Array(BARS).fill(0);
    const id = setInterval(() => {
      const s = (Date.now() - since.current) / 1000, r = bar.current.getBoundingClientRect(), now = open.current?.level() ?? 0;
      setSecs(s);
      loud.push(now);
      loud.shift();
      [...bars.current.children].forEach((b, i) => { b.style.transform = `scaleY(${0.1 + loud[i] * 0.9})`; });
      hear(now, [r.left + r.width / 2, r.top]);
      if (s >= LONGEST_S) finishRef.current(true);
    }, HEAR_MS);
    return () => clearInterval(id);
  }, [rec]);

  const down = e => {
    if (mode.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = e.clientX;
    hold.current = setTimeout(() => { hold.current = 0; start('held'); }, HOLD_MS);
  };
  const move = e => {
    if (mode.current !== 'held') return;
    const dx = Math.min(0, e.clientX - from.current);
    x.set(dx);
    const on = dx < CANCEL_AT;
    if (on !== armed.current) { armed.current = on; haptic('select'); }
  };
  const up = e => {
    if (hold.current) { // коротко ткнул: пишем без рук
      clearTimeout(hold.current);
      hold.current = 0;
      if (e.type === 'pointerup') start('free');
      return;
    }
    // Палец забрала система или окно про микрофон: дальше пишем без рук.
    if (mode.current === 'held' && (e.type === 'pointercancel' || !open.current)) { animate(x, 0, SPRING); turn('free'); return; }
    if (mode.current === 'held') finishRef.current(!armed.current);
    else if (mode.current === 'free' && e.type === 'pointerup') finishRef.current(true);
  };
  // Он зажал её саму: палец на ней, а пишет эта же кнопка.
  useEffect(() => onHeld(() => {
    if (mode.current) return;
    const off = new AbortController();
    let began = false;
    const through = e => {
      if (e.type === 'pointermove') { if (!began) from.current = e.clientX; began = true; move(e); return; }
      off.abort();
      up(e);
    };
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, through, { signal: off.signal });
    start('held');
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const key = e => {
    if (e.key === 'Escape' && mode.current) finish(false);
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) { if (mode.current) finish(true); else start('free'); }
  };
  return (
    <motion.div ref={bar} layout transition={SPRING} style={{ x }} className={`rec${rec ? ' on' : ''}`} role="button" tabIndex={0} aria-pressed={!!rec}
      aria-label={rec ? 'Отправить запись' : 'Наговорить: держи или нажми'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      {rec ? (
        <>
          {rec === 'held' ? <motion.span className="hint" style={{ opacity: hintOpacity }}>← отмена</motion.span>
            : <button className="recstop" aria-label="Выкинуть запись" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={() => finish(false)}><I.x width={18} height={18} /></button>}
          <span ref={bars} className="live" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</span>
          <span className="tm">{mmss(secs)}</span>
          {rec === 'free' && <I.arrow />}
        </>
      ) : <I.mic />}
    </motion.div>
  );
}
