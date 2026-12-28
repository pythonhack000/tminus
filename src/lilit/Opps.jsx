import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { EST, HEAPS, SAY, STEPS, bigLeft, fmtDl, hoursLeft, num } from './data.js';
import { I, LilitLine, Overlay, Segmented, Sheet, flip, haptic, useFly, useFold, useOpener, useSay } from './ui.jsx';
import { opener, rot, swear } from './lines.js';
import { Deck, useCommand } from './Deck.jsx';
import { DIR, Verdict, useTaken } from './Verdict.jsx';
import { Poster } from './Poster.jsx';
import { Answers } from './Answers.jsx';
import { useAnvil } from './Anvil.jsx';
import { isSent } from './answers.js';
import { studyAbout } from './forge.js';
import { Pipeline, hoursWord, isLive, missTally, mkTrack, tickStep } from './Track.jsx';
import { TrackSheet } from './TrackSheet.jsx';
import { Days } from './Days.jsx';
import { daysPlan } from './days.js';
import { backAt, fit, verdict } from './fit.js';
import { Links } from './Links.jsx';
import { looseWorks } from './links.js';
import { linesOf, oddsOf } from './cardfacts.js';

const FACTS = 3; // строк на самой карте, в подробностях все
const WAYS = { right: { stamp: 'БЕРУ' }, left: { stamp: 'НАХУЙ' }, down: { stamp: 'ПОТОМ', to: '[data-chip=later]', say: 'потом' } };

export function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const without = (m, id) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== id));
const until = dl => (dl ? `до ${fmtDl(dl)}` : 'без срока');

const planOf = (item, now) => { const f = fit(item, now); return daysPlan({ hours: f.need, wait: f.wait, dl: item.dl }, now); };

function TimeLeft({ item, now, legend }) {
  const h = hoursLeft(item.dl, now);
  return (
    <div className="dl">
      <b>{!item.dl ? 'Без срока' : h <= 0 ? 'Закрыто' : bigLeft(h)}</b>{item.dl && <span>{until(item.dl)}</span>}
      <Days plan={planOf(item, now)} legend={legend} />
    </div>
  );
}

const Odds = ({ item, now }) => <dl className="odds">{oddsOf(item, now).map(([v, of]) => <div key={of}><dd>{v}</dd><dt>{of}</dt></div>)}</dl>;
const Lines = ({ lines }) => <dl className="facts">{lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

// Приз врезан в плакат своим куском карты: тянешь её, цифра толстеет, и вырез едет за ней.
function CardFace({ item, now, tracks, leadStyle, x }) {
  const [lost, setLost] = useState(false), art = Boolean(item.cover) && !lost;
  return (
    <div className={`face${item.brief ? ' rich' : ''}`}>
      <Poster item={item} now={now} x={x} art={art} onLost={() => setLost(true)} />
      <div className="cut"><motion.div className={`lead${item.usd ? '' : ' w'}`} style={leadStyle}>{item.lead}</motion.div></div>
      {art && <h3>{item.t}</h3>}
      <div className="sub">{item.sub}</div>
      {item.brief && <p className="about">{item.brief.about}</p>}
      <Odds item={item} now={now} />
      <Lines lines={linesOf(item, tracks, now, FACTS)} />
    </div>
  );
}

function Detail({ open, now, tracks, onClose, onDecide }) {
  const { item, card } = open;
  const [lost, setLost] = useState(false), art = Boolean(item.cover) && !lost;
  const still = useMotionValue(0), x = useMotionValue(0), y = useMotionValue(0);
  const box = useRef(null), inside = useRef(null), ghost = useRef(null);
  const clipPath = useFold({ box, inside, ghost, x, y, home: card });
  return (
    <motion.div ref={box} className="detail" role="dialog" aria-label={item.t} style={{ x, y, clipPath }}>
      <div ref={inside} className="detailbody">
        {art && <Poster item={item} now={now} art onLost={() => setLost(true)} />}
        <div className="row2">
          <button className="iconbtn" onClick={onClose} aria-label="Назад"><I.back /></button>
          {!art && <span>{item.kind}</span>}
        </div>
        <div className={art ? 'cut' : ''}><div className={`lead${item.usd ? '' : ' w'}`}>{item.lead}</div></div>
        <div className="mute" style={{ marginTop: 8 }}>{item.sub}</div>
        <h2>{item.t}</h2>
        {item.brief && <p className="about">{item.brief.about}</p>}
        <Odds item={item} now={now} />
        <Lines lines={linesOf(item, tracks, now)} />
        <div className="sec">Успею?</div>
        <div className="box2"><TimeLeft item={item} now={now} legend /></div>
        <div className="sec">Что сделать</div>
        {STEPS[item.cat].map((s, i) => (
          <div key={s} className="check"><span className="box" style={{ fontSize: 12, fontWeight: 600 }}>{i + 1}</span><span className="lbl">{s}</span><span className="hrs">{hoursWord(EST[item.cat].h[i])}</span></div>
        ))}
        <a className="btn" style={{ width: '100%', margin: '18px 0 22px', textDecoration: 'none' }} href={item.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть страницу</a>
        <Verdict item={item} now={now} dragX={still} onPick={dir => onDecide(item, dir)} />
      </div>
      <div ref={ghost} className="detailface" aria-hidden="true"><div className="card"><CardFace item={item} now={now} tracks={tracks} leadStyle={{ fontVariationSettings: "'wght' 820, 'wdth' 66" }} /></div></div>
    </motion.div>
  );
}

const HOT_H = 48;
const FOLDED_MS = 520; // подробности сложились в карту, теперь летит сама карта

const PILES = ['all', ...HEAPS.map(h => h.id), 'later'];
const ANVIL = { hack: 'Выковать идею', chance: 'Выковать угол', job: 'Выковать угол', free: 'Выковать угол' };
const onTop = (mix, text) => `${mix.title}\n${mix.pitch}\nНачать с этого: ${mix.first}\n\n${text}`;
const intoView = el => el?.scrollIntoView({ block: 'nearest', inline: 'center' });

export function Opps({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const now = useNow();
  const dragX = useMotionValue(0);
  const [seg, setSeg] = useState(aim?.seg ?? 'stack');
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const [trackId, setTrackId] = useState(null);
  const [cmd, order, done] = useCommand(seg === 'stack' && !open);
  const [taken, setTaken] = useTaken();

  const snoozed = id => (st.later[id] ?? 0) > now;
  const fresh = st.opps.filter(o => !st.decided.includes(o.id));
  const pool = fresh.filter(o => !snoozed(o.id));
  const laterPool = fresh.filter(o => snoozed(o.id));
  const heap = cat === 'later' && seg !== 'stack' ? 'all' : cat;
  const among = xs => (heap === 'all' ? xs : xs.filter(x => x.heap === heap));
  const held = st.tracks.filter(t => !isSent(t)), sent = st.tracks.filter(isSent), here = { stack: pool, pipe: held, stats: sent }[seg];
  const pile = heap === 'later' ? laterPool : among(pool);
  // Карточку, к которой его привела Лилит, видно только сверху стопки.
  const items = aim ? [...pile.filter(o => o.id === aim.id), ...pile.filter(o => o.id !== aim.id)] : pile;
  const lastH = st.history[st.history.length - 1];

  useOpener('opps', st.greeted, set.greeted, () => {
    const hot = st.tracks.filter(t => t.dl && t.stage < 3 && !t.result)
      .map(t => ({ t: t.t, h: Math.floor(hoursLeft(t.dl, now)) })).filter(t => t.h >= 0 && t.h < HOT_H).sort((a, b) => a.h - b.h)[0];
    const [why, n] = missTally(st.tracks)[0] ?? [];
    const working = st.tracks.filter(t => !t.result && isLive(t, now)).sort((a, b) => b.nowAt - a.nowAt)[0];
    return opener('opps', { pool: pool.length, hot, working, miss: why ? { why, n } : null, submitted: st.stats.submitted, won: st.stats.won });
  });

  useEffect(() => {
    if (!aim) return;
    setSeg(aim.seg);
    setCat('all');
    setTrackId(aim.open ? aim.id : null);
  }, [aim]);

  const face = (item, look) => <CardFace item={item} now={now} tracks={st.tracks} {...look} />;
  const decide = (item, side) => {
    done();
    const pick = verdict(item, now).v, dir = side === 'down' ? 'later' : side;
    const against = Boolean(pick) && DIR[pick] !== side;
    if (dir === 'later') {
      const back = backAt(item, now);
      set.later(m => ({ ...m, [item.id]: back }));
      act.snooze(item, back);
    } else {
      set.decided(d => [...d, item.id]);
      set.later(m => without(m, item.id));
    }
    set.history(h => [...h, { id: item.id, dir }]);
    if (dir === 'right') {
      const plan = mkTrack(item);
      set.tracks(ts => (ts.some(t => t.id === item.id) ? ts : [plan, ...ts]));
      act.take(item, plan);
    }
    setTaken(dir === 'right' ? { id: item.id, said: 'Взял. Первый шаг:', step: STEPS[item.cat][0].toLowerCase(), open: () => { haptic('select'); setTaken(null); setSeg('pipe'); setTrackId(item.id); } } : null);
    if (dir === 'left') act.skip(item);
    const last = pool.length === 1 && cat !== 'later' && dir !== 'later';
    const lines = { right: SAY.yes, left: SAY.no, later: SAY.later }[dir];
    say(last ? SAY.clear : rot(against ? 'against' : dir, against ? SAY.against : lines), last ? 3 : 2);
  };
  const undo = () => {
    if (!lastH) return;
    haptic('select');
    setTaken(null);
    set.history(h => h.slice(0, -1));
    if (lastH.dir === 'later') set.later(m => without(m, lastH.id));
    else set.decided(d => d.filter(id => id !== lastH.id));
    if (lastH.dir === 'right') set.tracks(ts => ts.filter(t => !(t.id === lastH.id && t.stage === 0)));
    act.undo(lastH);
    say(SAY.undo, 1);
  };
  const openDetail = (item, card) => setOpen({ item, card });
  const fromDetail = (item, dir) => {
    setOpen(null);
    setTimeout(() => order(dir), FOLDED_MS);
  };
  const update = (id, fn) => {
    const was = st.tracks.find(t => t.id === id);
    set.tracks(ts => ts.map(t => (t.id === id ? fn(t) : t)));
    if (was) act.track(was, fn(was));
  };
  const tick = (id, i) => {
    haptic('light');
    update(id, x => tickStep(x, i, true));
    if (Math.random() < 0.4) say(rot('step', SAY.step), 1);
  };
  const track = st.tracks.find(t => t.id === trackId);
  const anvil = useAnvil({ st, set, act }, track?.trackId && { track: track.trackId });
  const forged = t => {
    const mix = t.trackId && studyAbout(st.studies, { track: t.trackId })?.answer?.mix;
    return mix && !t.draft.includes(mix.title) ? mix.title : null;
  };
  const undoName = lastH && st.opps.find(o => o.id === lastH.id)?.t;

  const emptyRaw = cat === 'later' ? 'Отложенных нет. Всё решаешь сразу, ну надо же.'
    : cat === 'job' ? SAY.job : pool.length ? 'В этой куче пусто. Глянь другие.' : SAY.clear;
  const emptyText = useMemo(() => swear(emptyRaw), [emptyRaw]);
  const toPile = (id, bar) => {
    if (id === heap) return;
    haptic('select');
    flip(bar, Math.sign(PILES.indexOf(id) - PILES.indexOf(heap)), () => setCat(id));
  };
  const chip = (id, label, n) => (
    <button key={id} data-chip={id} ref={heap === id ? intoView : null} className={`chip${heap === id ? ' on' : ''}`} onClick={e => toPile(id, e.currentTarget.parentElement)}>{label} <em>{n}</em></button>
  );

  return (
    <>
      <div className={`scroll${seg === 'stack' ? ' fits' : ''}`}>
        <LilitLine />
        <Segmented turns value={seg} onChange={setSeg}
          items={[{ v: 'stack', l: 'Стопка', n: pool.length }, { v: 'pipe', l: 'Подача', n: held.length }, { v: 'stats', l: 'Ответы', n: sent.length }]} />
        <div className="chips">
          {chip('all', 'Все', here.length)}
          {HEAPS.map(h => chip(h.id, h.name, here.filter(x => x.heap === h.id).length))}
          {seg === 'stack' && chip('later', 'Потом', laterPool.length)}
        </div>
        {seg === 'stack' && (
          <>
            <Deck items={items} face={face} ways={WAYS} x={dragX} cmd={cmd} onDecide={decide} onOpen={openDetail} emptyText={emptyText} />
            <Verdict item={items[0]} now={now} dragX={dragX} onPick={order}
              undo={lastH ? { fn: undo, label: undoName } : null} taken={taken} />
          </>
        )}
        {seg === 'pipe' && <Pipeline tracks={among(held)} forged={forged} now={now} onOpen={setTrackId} onTick={tick} />}
        {seg === 'stats' && <Answers key={heap} tracks={among(sent)} all={heap === 'all'} stats={st.stats} now={now} covered={!!track} onOpen={setTrackId} />}
      </div>
      <Overlay>
        <AnimatePresence>
          {open && <Detail key={open.item.id} open={open} now={now} tracks={st.tracks} onClose={() => setOpen(null)} onDecide={fromDetail} />}
        </AnimatePresence>
      </Overlay>
      <Sheet open={!!track} onClose={() => setTrackId(null)} label="Подача" tall>
        <TrackSheet key={trackId} track={track} tracks={st.tracks} own={st.ideas.some(i => i.track === trackId)} works={looseWorks(st, trackId)} anvil={{ ...anvil, name: ANVIL[track?.heap], compose: onTop }}
          links={track && <Links st={st} kind="track" id={trackId} />} onClose={() => setTrackId(null)} update={update}
          onSubmitted={() => set.stats(s => ({ ...s, submitted: s.submitted + 1 }))}
          onReview={(t, el) => {
            const done = t.steps.filter(s => s[1]).map(s => s[0].toLowerCase());
            const text = `${t.t}: не прошёл. Где проебался: ${t.result.why.toLowerCase()}.${done.length ? ` Что успел: ${done.join(', ')}.` : ''} Что сделаю иначе: `;
            const draft = { id: crypto.randomUUID(), kind: 'Разбор', st: 'Черновик', t: text, track: t.id };
            set.drafts(ds => [draft, ...ds]);
            act.addDraft(draft);
            fly(el, '[data-tab=content]', '+ разбор');
            say(rot('review', ['Разбор в Контенте. Честный пост про слив заходит лучше хвастовства, проверено, {бля}.', 'Закинула черновик разбора. Допиши «что сделаю иначе», а не «мне не повезло», {ты}.']), 2);
          }}
          onWon={(t, usd, due) => {
            set.stats(s => ({ ...s, won: s.won + 1 }));
            act.win(t, usd, due);
            if (!usd) return;
            set.play(ps => [{ id: t.id, n: t.t, what: `Выиграл $${num(usd)}`, usd, due, track: t.id }, ...ps.filter(p => p.id !== t.id)]);
          }} />
      </Sheet>
    </>
  );
}
