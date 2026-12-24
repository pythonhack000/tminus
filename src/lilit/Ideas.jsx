import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { GAME_IDEA, SAY, dayKey, dueWord, fmtDate, plural, shortTitle as short, whenOf } from './data.js';
import { I, LilitLine, Overlay, SOFT, SPRING, Segmented, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { bounced, digest, phrase, postFrom, route } from './route.js';
import { opener, rot } from './lines.js';
import { openMic } from './mic';
import { Demand, NEED_YES } from './Demand.jsx';
import { Finds } from './Finds.jsx';
import { Links } from './Links.jsx';
import { tracksOf } from './links.js';
import { trackFacts } from './Track.jsx';
import { Ask } from './Ask.jsx';

const BARS = 34;
const DAY_MS = 864e5;
const SHELVES = ['строю', 'проверка', 'искра', 'запущено', 'на полке'];
const STATUSES = ['искра', 'проверка', 'строю', 'запущено', 'на полке'];
// Статус читается шириной слова: искра узкая и тонкая, запущено широкое и жирное.
const SHAPE = { 'искра': [300, 40], 'проверка': [520, 72], 'строю': [780, 100], 'запущено': [960, 132], 'на полке': [320, 52] };
const DONE = ['запущено', 'на полке'];
const dueIn = days => {
  const d = new Date();
  d.setHours(23, 59, 0, 0);
  return d.getTime() + days * DAY_MS;
};
const toSunday = () => (7 - new Date().getDay()) % 7 || 7;
const DUE = [['завтра', () => dueIn(1)], ['к выходным', () => dueIn(toSunday())], ['через неделю', () => dueIn(7)]];
const byTouch = (a, b) => (b.at ?? 0) - (a.at ?? 0);
const isLate = i => i.due && i.due < Date.now() && !DONE.includes(i.st);
const IDLE_DAYS = 5;
const TYPE_ICON = { voice: I.mic, photo: I.photo, text: I.text };
const TYPE_WORDS = [['voice', 'гс', 'гс', 'гс'], ['photo', 'фото', 'фото', 'фото'], ['text', 'текст', 'текста', 'текстов']];
const kinds = ns => TYPE_WORDS.map(([k, ...w]) => [ns.filter(n => n.type === k).length, w]).filter(([n]) => n).map(([n, w]) => `${n} ${plural(n, ...w)}`).join(' · ');

// Папка идеи как стопка листов: сверху последняя запись, новая падает на неё.
function Pile({ notes }) {
  const top = notes.slice(0, 3).reverse();
  return (
    <span className="pile" aria-hidden="true">
      {top.map((n, i) => {
        const depth = top.length - 1 - i;
        const Icon = TYPE_ICON[n.type];
        return (
          <motion.i key={n.id} className={depth ? '' : 'on'} style={{ '--d': depth }}
            initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={SPRING}>
            {!depth && <Icon />}
          </motion.i>
        );
      })}
    </span>
  );
}

export function StatusWord({ st, big = false }) {
  const [w, d] = SHAPE[st];
  return (
    <motion.span className={`stw${big ? ' big' : ''}${st === 'на полке' ? ' off' : ''}`}
      initial={false} animate={{ fontVariationSettings: `'wght' ${w}, 'wdth' ${d}` }} transition={SOFT}>{st}</motion.span>
  );
}

/** Одна строка о том, на чём всё стоит: просроченное обещание, преграда, следующий шаг, а у готового его состояние. */
const standing = (i, notes) => (isLate(i) ? `${i.next ?? 'Шаг'}, ${dueWord(i.due)}`
  : DONE.includes(i.st) ? i.state ?? i.pitch ?? kinds(notes)
    : i.blocker ? `Стоит: ${i.blocker}` : i.next ? `${i.next}${i.due ? `, ${dueWord(i.due)}` : ''}` : i.state ?? (kinds(notes) || i.pitch));

function Shelf({ st, ideas, notesOf, onOpen }) {
  return (
    <section className="shelf">
      <div className="row2"><StatusWord st={st} big /><span>{ideas.length}</span></div>
      {ideas.map(i => {
        const notes = notesOf(i.id);
        return (
          <motion.button layout="position" key={i.id} data-hold={i.id} className={`idea folder${isLate(i) ? ' late' : ''}`} onClick={() => onOpen(i.id)}
            initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={SOFT}>
            {notes.length > 0 && <Pile notes={notes} />}
            <span className="grow"><h4>{i.t}</h4><span className="when">{standing(i, notes)}</span></span>
            {i.at && <span className="tago">{whenOf(i.at).split(',')[0]}</span>}
          </motion.button>
        );
      })}
    </section>
  );
}
const CANCEL_AT = -90;
const HOLD_MS = 220;

const seeded = id => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: BARS }, (_, i) => 5 + ((h >> (i % 24)) % 17) + (i % 5 === 0 ? 4 : 0));
};
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function Player({ id, dur }) {
  const heights = useMemo(() => seeded(id), [id]);
  const [p, setP] = useState(0);
  const [playing, setPlaying] = useState(false);
  const ctl = useRef(null);
  const toggle = () => {
    haptic('select');
    if (playing) { ctl.current?.stop(); setPlaying(false); return; }
    const from = p >= 1 ? 0 : p;
    setPlaying(true);
    ctl.current = animate(from, 1, {
      duration: dur * (1 - from), ease: 'linear', onUpdate: setP,
      onComplete: () => { setPlaying(false); setP(0); },
    });
  };
  useEffect(() => () => ctl.current?.stop(), []);
  return (
    <div className="player">
      <button className="pbtn" onClick={toggle} aria-label={playing ? 'Пауза' : 'Слушать'}>{playing ? <I.pause /> : <I.play />}</button>
      <div className="wave" aria-hidden="true">{heights.map((h, i) => <i key={i} className={i / BARS < p ? 'on' : ''} style={{ height: h }} />)}</div>
      <span className="when" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>{mmss(playing ? p * dur : dur)}</span>
    </div>
  );
}

function NoteRow({ n, ideaName, onFile }) {
  const Icon = TYPE_ICON[n.type];
  const why = n.by === 'word' ? ` · по слову «${n.word}»` : n.by === 'thread' ? ' · следом за прошлой' : '';
  return (
    <motion.div layout className="note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={SOFT}>
      <span className="ico"><Icon /></span>
      <div className="grow">
        <div className="when">{whenOf(n.at)}{why}</div>
        <div className={n.pending ? 'mute' : ''}>{n.t}</div>
        {n.type === 'voice' && <Player id={n.id} dur={n.dur} />}
        {onFile && (
          <button className={`tofile${ideaName ? ' in' : ''}`} onClick={e => onFile(n.id, e.currentTarget)}>
            {ideaName ? <><I.ideas /><span className="in1">{ideaName}</span></> : <><I.plus /> в идею</>}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Cluster({ notes, onMerge }) {
  const [merging, setMerging] = useState(false);
  const ref = useRef(null);
  const go = () => {
    setMerging(true);
    haptic('medium');
    setTimeout(() => onMerge(ref.current), 650);
  };
  return (
    <motion.section ref={ref} className="cluster" layout exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.42 } }}>
      <motion.h3 layout key={merging ? 'b' : 'a'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
        {merging ? 'Жизнь как игра: ачивки за подачи и победы' : 'Три записи про одно и то же'}
      </motion.h3>
      <motion.div className="stack" layout style={{ gap: merging ? 0 : 8 }} transition={SPRING}>
        {notes.map((n, i) => {
          const first = i === 0, last = i === notes.length - 1;
          const r = merging ? `${first ? 18 : 0}px ${first ? 18 : 0}px ${last ? 18 : 0}px ${last ? 18 : 0}px` : '16px';
          return (
            <motion.div key={n.id} layout className="mini" animate={{ borderRadius: r }} transition={SPRING}>
              <span className="mute" style={{ fontSize: 12 }}>{n.type === 'voice' ? `голосовое · ${mmss(n.dur)}` : 'текст'} · {whenOf(n.at)}</span>
              <div>{n.t}</div>
            </motion.div>
          );
        })}
      </motion.div>
      <button className="btn solid" style={{ width: '100%', marginTop: 14 }} data-deed="save" onClick={go} disabled={merging}>Сделать идеей</button>
    </motion.section>
  );
}

function Recorder({ onDone, onCancel, onTap }) {
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [bars, setBars] = useState(() => Array(18).fill(4));
  const x = useMotionValue(0);
  const hintOpacity = useTransform(x, [CANCEL_AT, -20, 0], [1, 0.75, 0.55]);
  const hold = useRef(0);
  const start = useRef({ x: 0, t: 0 });
  const recRef = useRef(false);
  const armed = useRef(false);
  const mic = useRef(null);

  // Closing the tab mid-recording must not leave the microphone on.
  useEffect(() => () => { mic.current?.then(m => m?.cancel()); }, []);

  useEffect(() => {
    if (!rec) return undefined;
    const a = setInterval(() => setBars(b => b.map(() => 4 + Math.random() * 22)), 90);
    const b = setInterval(() => setSecs((Date.now() - start.current.t) / 1000), 200);
    return () => { clearInterval(a); clearInterval(b); };
  }, [rec]);

  const down = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current.x = e.clientX;
    hold.current = setTimeout(() => {
      recRef.current = true;
      armed.current = false;
      mic.current = openMic().catch(() => null);
      start.current.t = Date.now();
      setSecs(0);
      setRec(true);
      haptic('medium');
    }, HOLD_MS);
  };
  const move = e => {
    if (!recRef.current) return;
    const dx = Math.min(0, e.clientX - start.current.x);
    x.set(dx);
    const on = dx < CANCEL_AT;
    if (on !== armed.current) { armed.current = on; haptic('select'); }
  };
  const up = () => {
    clearTimeout(hold.current);
    if (!recRef.current) { onTap(); return; }
    recRef.current = false;
    const dur = Math.max(1, Math.round((Date.now() - start.current.t) / 1000));
    setRec(false);
    animate(x, 0, SPRING);
    const recording = mic.current;
    mic.current = null;
    if (armed.current) {
      recording?.then(m => m?.cancel());
      onCancel();
    } else onDone(dur, recording ? recording.then(m => (m ? m.stop() : null)) : Promise.resolve(null));
  };

  return (
    <motion.div className="rec" layout transition={SPRING} style={{ left: rec ? 20 : 'auto', x }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="button" aria-label="Держи, чтобы записать голосовое">
      {rec ? (
        <>
          <motion.span className="hint" style={{ opacity: hintOpacity }}>← отмена</motion.span>
          <span className="live">{bars.map((h, i) => <motion.i key={i} animate={{ height: h }} transition={{ duration: 0.09 }} />)}</span>
          <span className="tm">{mmss(secs)}</span>
        </>
      ) : <I.mic />}
    </motion.div>
  );
}

const QUICK = ['С чего начать сегодня?', 'Где я проебусь?', 'Кто за это заплатит?'];
const factsOf = (i, tracks) => [`Проект «${i.t}»${i.pitch ? `: ${i.pitch}` : ''}`, `Статус: ${i.st}`, i.state && `Сейчас: ${i.state}`, i.next && `Следующий шаг: ${i.next}`, i.blocker && `Стоит из-за: ${i.blocker}`, ...tracks.filter(t => !t.result).map(trackFacts)].filter(Boolean).join('\n');

function IdeaSheet({ idea, tracks, notes, links, onPatch, onPost, onStatus, onCount, onBuild }) {
  const postRef = useRef(null);
  if (!idea) return null;
  const linked = notes.filter(n => n.idea === idea.id);
  const heard = linked.filter(n => !n.pending);
  const sum = digest(heard);
  const first = heard[0] && phrase(heard[0].t);
  const hint = !idea.next && first && first.charAt(0).toUpperCase() + first.slice(1);
  return (
    <>
      <h2>{idea.t}</h2>
      {idea.pitch && <p className="mute">{idea.pitch}</p>}
      {idea.state && <p className="state">{idea.state}</p>}
      {idea.blocker && <p className="state stop">Стоит: {idea.blocker}</p>}
      {idea.live && <a className="btn" style={{ width: '100%', marginTop: 14, textDecoration: 'none' }} href={idea.live} target="_blank" rel="noopener noreferrer"><I.link /> Открыть</a>}
      {sum && <div className="lilit" style={{ marginTop: 14 }}><div className="slab l1"><b>Л</b><span>Из твоих же записей: {sum}.</span></div></div>}
      <div className="sec">Статус</div>
      <div className="stpick">
        {STATUSES.map(s => (
          <button key={s} className={idea.st === s ? 'on' : ''} onClick={() => onStatus(idea, s)}>
            {idea.st === s && <motion.span layoutId="stslab" className="stslab" transition={SPRING} />}
            <StatusWord st={s} big />
          </button>
        ))}
      </div>
      <div className="sec">Следующий шаг</div>
      <input className="field" value={idea.next ?? ''} onChange={e => onPatch(idea.id, { next: e.target.value })} placeholder="Что сделать, чтобы эта хрень сдвинулась" />
      {hint && <button className="suggest" data-deed="tick" onClick={() => { haptic('select'); onPatch(idea.id, { next: hint }); }}>Сделать шагом: «{hint}»</button>}
      <div className="opt" style={{ marginTop: 10 }}>
        {DUE.map(([l, at]) => {
          const v = at();
          return <button key={l} className={idea.due === v ? 'on' : ''} onClick={() => { haptic('select'); onPatch(idea.id, { due: v }); }}>{l}</button>;
        })}
      </div>
      {idea.due && <div className="mute" style={{ fontSize: 13, marginTop: 8 }}>{isLate(idea) ? `Просрочено с ${fmtDate(idea.due)}` : `До ${fmtDate(idea.due)}`}</div>}
      {!idea.track && !idea.project && <Demand idea={idea} onCount={(asked, yes) => onCount(idea.id, asked, yes)} onBuild={(launch, el) => onBuild(idea, launch, el)} />}
      <Ask about={idea.id} facts={factsOf(idea, tracks)} quick={QUICK} />
      {links}
      {heard.length > 0 && (
        <button ref={postRef} className="btn" style={{ width: '100%', marginTop: 18 }} onClick={() => onPost(idea, heard, postRef.current)}>
          <I.content /> Пост из записей
        </button>
      )}
      {linked.length > 0 && <div className="sec">{kinds(linked)}</div>}
      {linked.map(n => <NoteRow key={n.id} n={n} />)}
    </>
  );
}

function FilePick({ note, ideas, onPick }) {
  if (!note) return null;
  return (
    <>
      <h2>{note.idea ? 'Переложить в другую' : 'В какую идею'}</h2>
      <div className="mute" style={{ marginBottom: 6 }}>{note.t}</div>
      {ideas.filter(i => i.id !== note.idea).map(i => (
        <button key={i.id} className="idea" onClick={() => onPick(i.id)}>
          <h4 style={{ flex: 1 }}>{i.t}</h4><StatusWord st={i.st} />
        </button>
      ))}
      <button className="btn solid" style={{ width: '100%', marginTop: 16 }} onClick={() => onPick(null)}><I.plus /> Новая идея из этой записи</button>
    </>
  );
}

export function Ideas({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const [seg, setSeg] = useState(aim?.seg ?? (st.notes.length || !st.finds.length ? 'notes' : 'finds')); // пустую вкладку первой не показываем
  const [q, setQ] = useState('');
  const [ideaId, setIdeaId] = useState(null);
  const opened = st.ideas.find(i => i.id === ideaId);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [filing, setFiling] = useState(null);
  const rowEl = useRef(null);
  useEffect(() => {
    if (!aim) return;
    setSeg(aim.seg ?? 'notes');
    setQ('');
    setIdeaId(aim.open ? aim.id : null);
  }, [aim]);

  const match = s => !q.trim() || s.toLowerCase().includes(q.trim().toLowerCase());
  const clusterNotes = st.notes.filter(n => n.cluster);
  const notes = st.notes.filter(n => !n.cluster && match(n.t));
  const today = dayKey(Date.now());
  const fresh = notes.filter(n => n.at && dayKey(n.at) === today);
  const older = notes.filter(n => !fresh.includes(n));
  const row = n => <NoteRow key={n.id} n={n} ideaName={ideaName(n.idea)} onFile={(id, el) => { rowEl.current = el.closest('.note'); setFiling(id); }} />;
  const ideas = st.ideas.filter(i => match(`${i.t} ${i.pitch ?? ''}`));
  const ideaName = id => st.ideas.find(i => i.id === id)?.t;
  const notesOf = id => st.notes.filter(n => n.idea === id);

  useOpener('ideas', st.greeted, set.greeted, () => {
    const today = dayKey(Date.now());
    const live = st.ideas.filter(i => !DONE.includes(i.st));
    const lastAt = i => Math.max(i.at ?? 0, ...notesOf(i.id).map(n => n.at ?? 0));
    const idle = live.map(i => ({ t: i.t, d: Math.floor((Date.now() - lastAt(i)) / DAY_MS) })).filter(i => i.d < 365).sort((a, b) => b.d - a.d)[0];
    const top = st.ideas.map(i => ({ t: i.t, n: notesOf(i.id).length })).sort((a, b) => b.n - a.n)[0];
    return opener('ideas', {
      loose: st.notes.filter(n => !n.idea && !n.cluster).length,
      late: st.ideas.find(isLate)?.t,
      idle, top: top?.n ? top : null,
      today: st.notes.filter(n => n.at && dayKey(n.at) === today).length,
    });
  });

  const merge = el => {
    fly(el, '[data-seg=atlas]', '+ идея');
    set.ideas(xs => [GAME_IDEA, ...xs]);
    set.notes(ns => ns.map(n => (n.cluster ? { ...n, cluster: false, idea: GAME_IDEA.id, by: 'manual' } : n)));
    say(SAY.idea, 2);
  };
  const file = ideaId => {
    const note = st.notes.find(n => n.id === filing);
    const id = ideaId ?? `i${Date.now()}`;
    const title = note.t.length > 60 ? `${note.t.slice(0, 57)}…` : note.t;
    if (!ideaId) set.ideas(xs => [{ id, t: title, st: 'искра', asked: 0, yes: 0 }, ...xs]);
    set.notes(ns => ns.map(n => (n.id === filing ? { ...n, idea: id, by: 'manual', word: undefined } : n)));
    if (ideaId) act.fileNote(filing, ideaId); else act.newIdea(filing, title);
    setFiling(null);
    setTimeout(() => fly(rowEl.current, '[data-seg=atlas]', ideaId ? `→ ${short(ideaName(ideaId))}` : '+ идея'), 260);
    say(ideaId ? rot('file.move', ['Переложила. Хоть где-то у тебя порядок.', 'Ладно, твоя правда, туда. Запомню, куда такое класть.', 'Перекинула. Могла бы и сама догадаться, но ты мямлишь, {бля}.'])
      : 'Новая идея. Ещё одна, которую ты не доделаешь.', 1);
  };
  // Каждая запись сама ищет свою папку. Скакнул на другую тему и вернулся: всё равно ляжет к своим.
  // Папку здесь угадываем для мгновенного ответа; где запись ляжет на самом деле, решает сервер.
  const addNote = (note, el) => {
    const r = route(note.pending ? '' : note.t, st.ideas, st.notes);
    const back = r && bounced(st.notes, r.idea);
    set.notes(ns => [{ ...note, id: `${note.type[0]}${Date.now()}`, at: Date.now(), idea: r?.idea, by: r?.by, word: r?.word }, ...ns]);
    if (r) setTimeout(() => fly(el, '[data-seg=atlas]', `→ ${short(ideaName(r.idea))}`), 120);
    const name = r && ideaName(r.idea);
    const line = !r ? rot('route.none', ['Хуй пойми, про что это. Положила без папки, разберёшь сам.', 'Ни на что не похоже. Новая идея или бред? Лежит без папки, {бля}.'])
      : back ? rot('route.back', [`Опять про «${name}». Скачешь, как блоха, но я всё сложила в одну стопку.`, `Вернулся к «${name}». Я так и знала, что ты не отпустишь, {бля}.`])
        : r.by === 'thread' ? rot('route.thread', [`Следом за прошлой, в «${name}». Слов не разобрала, но ты же про то же, да?`, `Кинула в «${name}», ты пять минут назад про это пиздел.`])
          : rot('route.word', [`В «${name}», по слову «${r.word}». Хоть где-то ты последователен.`, `Узнала: «${r.word}». Это в «${name}», ясен хуй.`, `«${name}» пухнет. Ещё запись туда, {бля}.`]);
    say(line, 1);
  };
  const addVoice = async (dur, recording) => {
    const take = await recording;
    if (!take) {
      say('Микрофон молчит. Дай Телеграму доступ к нему или кинь гс боту, {бля}.', 2);
      return;
    }
    addNote({ type: 'voice', dur, pending: true, t: 'Расшифрую…' }, document.querySelector('.rec'));
    act.addVoice(take, dur);
  };
  const addText = () => {
    if (!text.trim()) return;
    setWriting(false);
    const typed = text.trim();
    act.addNote(typed);
    setTimeout(() => addNote({ type: 'text', t: typed }, document.querySelector('.searchrow .iconbtn')), 260);
    setText('');
    haptic('success');
  };
  const patch = (id, change) => { set.ideas(xs => xs.map(i => (i.id === id ? { ...i, ...change } : i))); act.patchIdea(id, change); };
  // «Строю» база даёт идее только после трёх «заплачу»: говорим это сразу, а не ошибкой сервера. Проект уже строится.
  const status = (idea, s) => {
    if (s === 'строю' && !idea.project && idea.yes < NEED_YES) {
      haptic('error');
      say(rot('idea.gate', [`Рано. Готовы платить ${idea.yes}, а надо ${NEED_YES}. Иди спроси людей, {ты}, а не меня.`, `Не-а. Сначала ${NEED_YES} живых «заплачу», потом строй, {бля}. Мы это уже проходили.`]), 2);
      return;
    }
    haptic('select');
    patch(idea.id, { st: s });
  };
  const count = (id, asked, yes) => { set.ideas(xs => xs.map(i => (i.id === id ? { ...i, asked, yes } : i))); act.demand(id, asked, yes); };
  const build = (idea, launch, el) => {
    fly(el, '[data-tab=opps]', '+ в дело');
    set.ideas(xs => xs.map(i => (i.id === idea.id ? { ...i, st: 'строю' } : i)));
    act.build(idea, launch);
    say(rot('idea.build', ['Теперь это заявка со сроком, а не фантазия. Лежит в Подаче, иди и делай, {ты}.', 'Поставила в Подачу, шаги расписала. Проебёшь срок, припомню при всех, {бля}.']), 3);
  };
  const post = (idea, heard, el) => {
    const draft = { id: crypto.randomUUID(), kind: 'Пост', st: 'Черновик', t: postFrom(idea, heard), idea: idea.id };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    fly(el, '[data-tab=content]', '+ черновик');
    say(rot('post.idea', ['Собрала пост из твоих же гс. Лежит в Контенте, поправь и не ной.', 'Черновик в Контенте. Писала твоими словами, так что если хуйня, то твоя.']), 2);
  };

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <div className="searchrow">
          <label className="search"><I.search /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Найти, что ты там нёс" /></label>
          <button className="iconbtn" onClick={() => setWriting(true)} aria-label="Записать текстом"><I.plus /></button>
        </div>
        <Segmented id="ideas" value={seg} onChange={setSeg} items={[{ v: 'notes', l: 'Записи', n: st.notes.length }, { v: 'atlas', l: 'Атлас', n: st.ideas.length }, { v: 'finds', l: 'Нашла', n: st.finds.length }]} />
        {seg === 'notes' && (
          <>
            {fresh.map(row)}
            <AnimatePresence>{clusterNotes.length >= 3 && !q && <Cluster key="cl" notes={clusterNotes} onMerge={merge} />}</AnimatePresence>
            {older.map(row)}
            {!notes.length && <p className="mute" style={{ padding: '24px 0' }}>Нихуя не нашла. Даже мусора не наговорил.</p>}
          </>
        )}
        {seg === 'atlas' && (
          <>
            {SHELVES.map(s => ({ s, list: ideas.filter(i => i.st === s).sort(byTouch) })).filter(g => g.list.length)
              .map(g => <Shelf key={g.s} st={g.s} ideas={g.list} notesOf={notesOf} onOpen={setIdeaId} />)}
            {!ideas.length && <p className="mute" style={{ padding: '24px 0' }}>Идей ноль. Голова пустая, как моя совесть, блядь.</p>}
          </>
        )}
        {seg === 'finds' && <Finds st={st} set={set} act={act} match={match} />}
      </div>
      <Overlay>
        {seg !== 'finds' && <Recorder onDone={addVoice} onCancel={() => say(SAY.voiceCancel, 2)} onTap={() => say('Держи кнопку, а не тыкай. Пишу, пока держишь.', 1)} />}
      </Overlay>
      <Sheet open={!!ideaId} onClose={() => setIdeaId(null)} label="Идея">
        <IdeaSheet idea={opened} tracks={opened ? tracksOf(st, opened) : []} notes={st.notes} onPost={post} onPatch={patch} onStatus={status} onCount={count} onBuild={build}
          links={ideaId && <Links st={st} kind="idea" id={ideaId} />} />
      </Sheet>
      <Sheet open={!!filing} onClose={() => setFiling(null)} label="В идею">
        <FilePick note={st.notes.find(n => n.id === filing)} ideas={st.ideas} onPick={file} />
      </Sheet>
      <Sheet open={writing} onClose={() => setWriting(false)} label="Новая запись">
        <h2>Запиши мысль</h2>
        <textarea className="draft" autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="Пиши как есть, хоть с ошибками. Папку я сама найду" style={{ marginTop: 12 }} />
        <div className="btnrow"><button className="btn solid" data-deed="idea" onClick={addText} disabled={!text.trim()}>Сохранить</button></div>
      </Sheet>
    </>
  );
}
