import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'motion/react';
import { GAME_IDEA, SAY, dayKey, dueWord, fmtDate, plural, shortTitle as short, whenOf } from './data.js';
import { I, LilitLine, SOFT, SPRING, Segmented, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { digest, phrase, postFrom } from './route.js';
import { opener, rot } from './lines.js';
import { useSigned } from './files.js';
import { Player } from './Player.jsx';
import { useAgain } from './Tell.jsx';
import { Demand, NEED_YES } from './Demand.jsx';
import { Claude } from './Claude.jsx';
import { OwnIdea } from './OwnIdea.jsx';
import { StudyPick, StudySheet } from './Study.jsx';
import { namesOf } from './claude.js';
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
const UNDO_MS = 5000;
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

function Photo({ path }) {
  const url = useSigned(path);
  return url && <img className="shotimg" src={url} alt="Фото из записи" loading="lazy" />;
}

function NoteRow({ n, ideaName, onFile }) {
  const again = useAgain();
  const Icon = TYPE_ICON[n.type];
  const why = n.by === 'word' ? ` · по слову «${n.word}»` : n.by === 'thread' ? ' · следом за прошлой' : '';
  return (
    <motion.div layout className="note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={SOFT}>
      <span className="ico"><Icon /></span>
      <div className="grow">
        <div className="when">{whenOf(n.at)}{why}</div>
        <div className={n.pending ? 'mute' : ''}>{n.t}</div>
        {n.type === 'voice' && <Player id={n.id} dur={n.dur} />}
        {n.deaf && <button className="tofile" data-deed="chew" onClick={() => again(n.id)}>Послушай ещё раз</button>}
        {n.photo && <Photo path={n.photo} />}
        {n.answer && <p className="noteanswer">{n.answer}</p>}
        {n.made && <div className="made"><I.tick /> {n.made.join(', ')}</div>}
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
      <button className="btn solid" style={{ width: '100%', marginTop: 14 }} data-deed="spark" onClick={go} disabled={merging}>Сделать идеей</button>
    </motion.section>
  );
}

const QUICK = ['С чего начать сегодня?', 'Где я проебусь?', 'Кто за это заплатит?'];
const factsOf = (i, tracks) => [`Проект «${i.t}»${i.pitch ? `: ${i.pitch}` : ''}`, `Статус: ${i.st}`, i.state && `Сейчас: ${i.state}`, i.next && `Следующий шаг: ${i.next}`, i.blocker && `Стоит из-за: ${i.blocker}`, ...tracks.filter(t => !t.result).map(trackFacts)].filter(Boolean).join('\n');

/** Что о ней уже сказал Клод и из чего она склеена. */
function Studied({ idea, st, onStudy, onOpen }) {
  const born = st.studies.find(s => s.made === idea.id);
  const about = st.studies.flatMap(s => { const said = s.answer?.ideas.find(i => i.id === idea.id); return said ? [{ id: s.id, ...said }] : []; })[0];
  return (
    <>
      {born && <button className="line row" onClick={() => onOpen(born.id)}><span className="grow">Склеена из: {namesOf(born, st).join(' + ')}</span><I.arrow /></button>}
      {about && <button className="line row" onClick={() => onOpen(about.id)}><span className="grow"><b>Где сдохнет</b><span className="sub">{about.bad}</span></span><I.arrow /></button>}
      <button className="btn" style={{ width: '100%', marginTop: 14 }} data-deed="silent" onClick={() => onStudy(idea.id)}>Отдать Клоду на разбор</button>
    </>
  );
}

function IdeaSheet({ idea, tracks, notes, links, studied, onPatch, onPost, onStatus, onCount, onBuild }) {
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
      {studied}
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
  const [seg, setSeg] = useState(aim?.seg ?? (st.ideas.length ? 'atlas' : 'claude')); // пустую вкладку первой не показываем
  const [q, setQ] = useState('');
  const [ideaId, setIdeaId] = useState(null);
  const opened = st.ideas.find(i => i.id === ideaId);
  const [filing, setFiling] = useState(null);
  const [own, setOwn] = useState(false);
  const [giving, setGiving] = useState(null); // что уже отмечено, когда он выбирает, что отдать Клоду
  const [studyId, setStudyId] = useState(null);
  const [gone, setGone] = useState(null);
  const goneTimer = useRef(0);
  useEffect(() => () => clearTimeout(goneTimer.current), []);
  const rowEl = useRef(null);
  useEffect(() => {
    if (!aim) return;
    setSeg(aim.seg ?? 'notes');
    setQ('');
    setIdeaId(aim.open && aim.seg !== 'claude' ? aim.id : null);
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
  const add = ({ t, pitch }, el) => {
    const idea = { id: crypto.randomUUID(), t, pitch };
    fly(el, '[data-seg=atlas]', '+ идея');
    setOwn(false);
    setSeg('atlas');
    set.ideas(xs => [{ ...idea, st: 'искра', words: [], asked: 0, yes: 0, at: Date.now() }, ...xs]);
    act.addIdea(idea);
    say(rot('idea.own', ['Записала. Теперь отдай её Клоду, пусть скажет, где ты пиздишь себе.', 'Лежит в Атласе. Мысль твоя, стыд тоже твой, {ты}.', 'О, сам придумал, {бля}. Сходи спроси трёх людей, пока не остыл.']), 2);
  };
  const give = (ideas, wish, el) => {
    const study = { id: crypto.randomUUID(), ideas, wish, at: Date.now(), lost: false };
    fly(el, '[data-seg=claude]', '+ разбор');
    setGiving(null);
    setIdeaId(null);
    setSeg('claude');
    set.studies(xs => [study, ...xs]);
    act.study(study.id, ideas, wish);
    say(rot('study.give', ['Отнесла. Он прочитает и скажет правду, готовь жопу.', 'Жуёт. Можешь закрыть, я напишу в бота, когда доест, {бля}.', 'Ушло на разбор. Пока он думает, сделай хоть что-то руками, {ты}.']), 2);
  };
  const again = s => {
    set.studies(xs => xs.filter(x => x.id !== s.id));
    act.dropStudy(s.id);
    give(s.ideas, s.wish, document.querySelector('[data-seg=claude]'));
  };
  const takeMix = (s, el) => {
    const { mix } = s.answer;
    haptic('success');
    fly(el, '[data-seg=atlas]', '+ идея');
    setStudyId(null);
    set.ideas(xs => [{ id: s.id, t: mix.title, pitch: mix.pitch, next: mix.first, st: 'искра', words: [], asked: 0, yes: 0, at: Date.now() }, ...xs]);
    set.studies(xs => xs.map(x => (x.id === s.id ? { ...x, made: s.id } : x)));
    act.takeStudy(s.id);
    say(rot('study.take', ['Взяла в Атлас вместе с первым шагом. Два дня у тебя, {ты}.', 'Слепили. Теперь это твоя головная боль, {бля}.']), 2);
  };
  const dropStudy = s => {
    haptic('medium');
    setStudyId(null);
    set.studies(xs => xs.filter(x => x.id !== s.id));
    act.dropStudy(s.id);
    setGone(s);
    clearTimeout(goneTimer.current);
    goneTimer.current = setTimeout(() => setGone(null), UNDO_MS);
  };
  const returnStudy = () => {
    haptic('select');
    act.keepStudy(gone.id);
    set.studies(xs => [gone, ...xs].sort((a, b) => b.at - a.at));
    setGone(null);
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
          <button className="btn solid sm" data-deed="silent" onClick={() => setOwn(true)}><I.plus /> Своя</button>
        </div>
        <Segmented id="ideas" value={seg} onChange={setSeg} items={[{ v: 'atlas', l: 'Атлас', n: st.ideas.length }, { v: 'claude', l: 'Клод', n: st.finds.length + st.studies.filter(s => !s.made).length }, { v: 'notes', l: 'Записи', n: st.notes.length }]} />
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
        {seg === 'claude' && <Claude st={st} set={set} act={act} match={match} gone={gone && namesOf(gone, st).join(' + ')} onBack={returnStudy} onPick={() => setGiving([])} onOpen={setStudyId} onAgain={again} />}
      </div>
      <Sheet open={!!opened} onClose={() => setIdeaId(null)} label="Идея">
        <IdeaSheet idea={opened} tracks={opened ? tracksOf(st, opened) : []} notes={st.notes} onPost={post} onPatch={patch} onStatus={status} onCount={count} onBuild={build}
          studied={opened && <Studied idea={opened} st={st} onStudy={id => { setIdeaId(null); setGiving([id]); }} onOpen={id => { setIdeaId(null); setStudyId(id); }} />}
          links={ideaId && <Links st={st} kind="idea" id={ideaId} />} />
      </Sheet>
      <Sheet open={own} onClose={() => setOwn(false)} label="Своя идея">
        <OwnIdea onSave={add} />
      </Sheet>
      <Sheet open={!!giving} onClose={() => setGiving(null)} label="Что отдать Клоду" tall>
        {giving && <StudyPick st={st} start={giving} onGive={give} />}
      </Sheet>
      <Sheet open={!!studyId} onClose={() => setStudyId(null)} label="Разбор Клода" tall>
        <StudySheet study={st.studies.find(s => s.id === studyId)} st={st} onTake={takeMix} onDrop={dropStudy} onOpenIdea={id => { setStudyId(null); setSeg('atlas'); setIdeaId(id); }} />
      </Sheet>
      <Sheet open={!!filing} onClose={() => setFiling(null)} label="В идею">
        <FilePick note={st.notes.find(n => n.id === filing)} ideas={st.ideas} onPick={file} />
      </Sheet>
    </>
  );
}
