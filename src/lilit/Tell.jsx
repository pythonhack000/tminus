import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { dayKey } from './data.js';
import { BORN, GONE, Glyph, I, Overlay, SOFT, SPRING, Sheet, haptic, useBorn, useSay } from './ui.jsx';
import { useGo } from './Links.jsx';
import { rot } from './lines.js';
import { enact, hear, listen, mount, onListen, tease } from './creature.js';
import { hurl } from './toss.js';
import { openMic } from './mic';
import { drop, left, put, shrink } from './outbox';
import { inTime, troubleOf } from './sending';
import { rowsOf } from './told';
import { LINES } from '../life/voice';

/*
 * Сказал, написал или сфоткал, а разложила она. Запись сначала ложится в телефон и только потом уходит на сервер.
 */
const TellCtx = createContext(() => {}), WriteCtx = createContext(() => {}), AgainCtx = createContext(() => {});
export const useTell = () => useContext(TellCtx);
export const useAgain = () => useContext(AgainCtx);

const CANCEL_AT = -90;
const LONGEST_S = 600;
const SLIP_MS = 700;
const RETRY_MS = 30_000;
const CARD_MS = 14_000, ROW_MS = 1500; // длинный список он читает дольше
const THROWS = 6, PLAYS = 3, FIRST_MS = 900; // дальше шести она не кидает, а играет только первые три, и так ясно
const CHEW_MS = 3200;
const TEXT_MAX = 4000;
const BARS = 18, HEAR_MS = 90;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const SLOW_MS = 9000;
const WAIT = {
  sorting: 'Раскладываю…',
  slow: 'Связь дохлая, еле ползёт. Не закрывай, я держу.',
  offline: 'Интернета нет, запись у меня в телефоне. Появится сеть, отправлю сама. Закроешь меня, тогда открой потом ещё раз.',
  server: 'Интернет есть, а сервер лёг. Запись в телефоне, отправлю сама, как он встанет.',
  door: 'Сервер тебя не узнал. Закрой меня и открой заново, запись цела.',
  waiting: 'Запись дошла, но Gemini лёг. Попробую ещё, а нет, так разложу на маке и напишу тебе.',
};
const UNSENT = ['offline', 'server', 'door'];
const BUSY = ['sorting', 'slow'];
const PLAIN = 'Дел тут нет, просто мысль. Лежит в «Записях».';
const REFUSAL = ['Сервер это не принял, {бля}. Скажи ещё раз, покороче.'];

/** Что она поняла и куда положила. Каждую строку можно открыть или убрать. */
function Card({ card, rows, onOpen, onUndo, onClose }) {
  const box = useRef(null);
  useBorn(box);
  return (
    <motion.section ref={box} className="told" layout role="status" {...BORN} variants={GONE} custom={box} exit="gone" transition={SOFT}
      drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 60 || i.velocity.y > 500) onClose(); }}>
      <motion.header layout="position">
        <p className={BUSY.includes(card.state) ? 'toldwait' : ''}>{WAIT[card.state] ?? card.told.text ?? 'Слов не разобрала, запись цела.'}</p>
        <button className="iconbtn" data-deed="silent" onClick={onClose} aria-label="Закрыть"><I.x width={18} height={18} /></button>
      </motion.header>
      {rows.length > 0 && (
        <ul>
          {rows.map((r, i) => (
            <motion.li key={r.key} layout="position" data-told={r.key} className={r.undone ? 'gone' : r.key === card.now ? 'now' : ''} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay: 0.12 + Math.min(i, THROWS) * 0.09, layout: SOFT }}>
              <button className="toldgo" data-deed="silent" disabled={r.undone} onClick={() => onOpen(r)}><Glyph icon={r.icon} /><span className="grow"><b>{r.name}</b><span className="sub">{r.where}</span></span></button>
              {r.deed && !r.undone && <button className="iconbtn" data-deed="undo" onClick={() => onUndo(r)} aria-label={LINES.tell.undo(r.kind, r.name)}><I.undo /></button>}
            </motion.li>
          ))}
        </ul>
      )}
      {card.told?.answer && <motion.p layout="position" className="toldanswer" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>{card.told.answer}</motion.p>}
      {card.state === 'told' && !rows.length && card.told.text && !card.told.answer && <motion.p layout="position" className="mute">{PLAIN}</motion.p>}
    </motion.section>
  );
}

export function TellProvider({ st, act, tellRef, children }) {
  const say = useSay(), go = useGo();
  const [card, setCard] = useState(null);
  const [writing, setWriting] = useState(false);
  const [held, setHeld] = useState(false); // он трогает карточку: не убирать из-под пальца
  const sending = useRef(false);
  const latest = useRef(null);
  const tracks = useRef(st.tracks);
  tracks.current = st.tracks;
  const rows = useMemo(() => (card?.told ? rowsOf(card.told, dayKey(Date.now()), id => tracks.current.find(t => t.trackId === id)?.id) : []), [card]);

  const land = useCallback((id, told) => {
    if (latest.current !== id) { tease('idea'); return; }
    haptic('success');
    setCard({ id, state: told.waiting ? 'waiting' : 'told', told });
  }, []);

  // Записи уходят по одной, в том порядке, в каком он говорил.
  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      const waiting = await left();
      // С прошлого раза что-то осталось в телефоне: он видит, что оно ушло.
      if (waiting.length && !latest.current) {
        latest.current = waiting.at(-1).id;
        setCard({ id: latest.current, state: 'sorting' });
      }
      for (const said of waiting) {
        try {
          const told = await inTime(act.tell(said));
          await drop(said.id);
          if (told) land(said.id, told);
        } catch (e) {
          const trouble = troubleOf(e);
          if (trouble === 'refused') {
            await drop(said.id);
            setCard(c => (c?.id === said.id ? null : c));
            say(rot('tell.refused', REFUSAL), 2);
            continue;
          }
          console.warn('note not sent yet', e instanceof Error ? e.message : e);
          setCard(c => (BUSY.includes(c?.state) || UNSENT.includes(c?.state) ? { ...c, state: trouble } : c));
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
        land(said.id, await inTime(act.tell(said)));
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
  const again = useCallback(async id => {
    latest.current = id;
    setCard({ id, state: 'sorting' });
    try {
      land(id, await inTime(act.again(id)));
    } catch (e) {
      console.error('note not heard again', e instanceof Error ? e.message : e);
      setCard(null);
      say(LINES.bot.failed, 3);
    }
  }, [act, land, say]);

  // Пока сервер думает, она жуёт.
  const busy = BUSY.includes(card?.state);
  useEffect(() => {
    if (!busy) return undefined;
    tease('chew');
    const id = setInterval(() => tease('chew'), CHEW_MS);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => { if (UNSENT.includes(card?.state)) tease('unsent'); else if (card?.state === 'waiting') tease('fainted'); }, [card?.state]);
  // Потом лезет на карточку, каждое дело сначала играет собой и только тогда швыряет в его вкладку.
  useEffect(() => {
    if (card?.state !== 'told') return undefined;
    let gone = false;
    void (async () => {
      const played = new Set();
      if (!rows.length) { tease('idea'); return; }
      mount(document.querySelector('.told'));
      await new Promise(done => { setTimeout(done, FIRST_MS); });
      for (const r of rows.slice(0, THROWS)) {
        const row = document.querySelector(`[data-told="${CSS.escape(r.key)}"] b`);
        if (gone || !row) return;
        setCard(c => c && { ...c, now: r.key });
        if (r.plays && !played.has(r.plays) && played.size < PLAYS) {
          played.add(r.plays);
          await enact(r.plays, r.about);
        }
        if (gone) return;
        await hurl(row, document.querySelector(`[data-tab=${r.to.tab}]`), r.name.length > 22 ? `${r.name.slice(0, 20)}…` : r.name);
        haptic('light');
      }
      setCard(c => c && { ...c, now: null });
    })();
    return () => { gone = true; };
  }, [card?.id, card?.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (card?.state !== 'sorting') return undefined;
    const id = setTimeout(() => setCard(c => (c?.state === 'sorting' ? { ...c, state: 'slow' } : c)), SLOW_MS);
    return () => clearTimeout(id);
  }, [card?.id, card?.state]);
  useEffect(() => {
    if (!card || BUSY.includes(card.state) || UNSENT.includes(card.state) || held) return undefined;
    const id = setTimeout(() => setCard(null), CARD_MS + Math.max(rows.length - THROWS, 0) * ROW_MS);
    return () => clearTimeout(id);
  }, [card, rows, held]);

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
      <WriteCtx.Provider value={write}><AgainCtx.Provider value={again}>{children}</AgainCtx.Provider></WriteCtx.Provider>
      <TellBar />
      <Sheet open={writing} onClose={() => setWriting(false)} label="Новая запись">
        {writing && <Write onDone={what => { setWriting(false); void tell(what); }} onTalk={() => { setWriting(false); listen('free'); }} />}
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

/** Слушает она: держишь её и говоришь, или ткнул и говоришь без рук. Полоса внизу только на время записи. */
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

// Каждый раз другой пример: так он узнаёт, что ещё можно сказать.
const EXAMPLES = [
  'К марту хочу 50 тысяч, к лету IELTS 7.5. Английский каждый день в семь, заявок пять в неделю',
  'Встречу перенеси на понедельник в четыре, чтение убери, английский теперь в восемь',
  'Завтра в шесть тренировка, за сайт заплатили 500, и есть идея: касса для пекарни',
];

function Write({ onDone, onTalk }) {
  const [example] = useState(() => rot('write.example', EXAMPLES));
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
        placeholder={example} />
      {url && <div className="sayphoto"><img src={url} alt="Выбранное фото" /><button className="iconbtn" onClick={() => setPhoto(null)} aria-label="Убрать фото"><I.x width={18} height={18} /></button></div>}
      <div className="btnrow">
        <button className="btn round" data-deed="speak" onClick={onTalk} aria-label="Сказать голосом"><I.mic /></button>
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
  const mode = useRef(null), mic = useRef(null), open = useRef(null), since = useRef(0), began = useRef(0), from = useRef(0), armed = useRef(false);
  const turn = to => { mode.current = to; setRec(to); };

  // Ушёл с экрана посреди записи: микрофон не остаётся включённым.
  useEffect(() => () => { mic.current?.then(m => m?.cancel()); }, []);

  const start = to => {
    armed.current = false;
    open.current = null;
    const opening = openMic().catch(e => { console.warn('microphone', e?.name); return null; });
    mic.current = opening;
    // Пока он искал кнопку «Разрешить», запись ещё не шла.
    void opening.then(m => { if (mic.current === opening) { open.current = m; since.current = Date.now(); } });
    since.current = began.current = Date.now();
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

  // Позвонили или свернул посреди записи: сказанное уходит, а не пропадает.
  useEffect(() => {
    if (!rec) return undefined;
    const away = () => { if (document.hidden && open.current) finishRef.current(true); };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, [rec]);

  const move = e => {
    const dx = Math.min(0, e.clientX - from.current);
    x.set(dx);
    const on = dx < CANCEL_AT;
    if (on !== armed.current) { armed.current = on; haptic('select'); }
  };
  const up = e => {
    // Палец забрала система или окно про микрофон: дальше пишем без рук.
    if (e.type === 'pointercancel' || !open.current) { animate(x, 0, SPRING); turn('free'); return; }
    finishRef.current(!armed.current);
  };
  useEffect(() => onListen(how => {
    if (how === 'drop') {
      // Второй тычок подряд: совета просит, если запись только пошла, а если говорил долго, то договорил.
      const talked = !!mode.current && Date.now() - began.current > SLIP_MS;
      if (mode.current) finishRef.current(talked);
      return talked;
    }
    if (mode.current) { finishRef.current(true); return true; }
    if (how === 'held') {
      const off = new AbortController();
      from.current = null;
      const through = e => {
        if (mode.current !== 'held') { off.abort(); return; }
        if (e.type === 'pointermove') { from.current ??= e.clientX; move(e); return; }
        off.abort();
        up(e);
      };
      for (const type of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, through, { signal: off.signal });
    }
    start(how);
    return true;
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!rec) return undefined;
    const key = e => {
      if (e.key === 'Escape') finishRef.current(false);
      if (e.key === 'Enter') finishRef.current(true);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [rec]);
  return <AnimatePresence>{rec && <Ear key="ear" ref={bar} bars={bars} x={x} held={rec === 'held'} hint={hintOpacity} secs={secs} onSend={() => finish(true)} onDrop={() => finish(false)} />}</AnimatePresence>;
}

function Ear({ ref, bars, x, held, hint, secs, onSend, onDrop }) {
  useBorn(ref);
  return (
    <motion.div ref={ref} className="rec" style={{ x }} role="group" aria-label="Идёт запись" {...BORN} variants={GONE} custom={ref} exit="gone" transition={SOFT}>
      {held ? <motion.span className="hint" style={{ opacity: hint }}>← отмена</motion.span>
        : <button className="recstop" data-deed="silent" aria-label="Выкинуть запись" onClick={onDrop}><I.x width={20} height={20} /></button>}
      <span ref={bars} className="live" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</span>
      <span className="tm">{mmss(secs)}</span>
      {!held && <button className="recgo" data-deed="silent" aria-label="Отправить запись" onClick={onSend}><I.arrow /></button>}
    </motion.div>
  );
}
