import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useAnimate, useMotionTemplate, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { CATS, EST, SAY, STEPS, bigLeft, fmtDl, hoursLeft, num } from './data.js';
import { GLIDE, I, LilitLine, Overlay, SOFT, SPRING, Segmented, Sheet, haptic, useFly, useFold, useOpener, useSay } from './ui.jsx';
import { tease } from './creature.js';
import { opener, rot, swear } from './lines.js';
import { ARM, Verdict } from './Verdict.jsx';
import { Poster } from './Poster.jsx';
import { Pipeline, Stats, hoursWord, isLive, missTally, mkTrack, tickStep } from './Track.jsx';
import { TrackSheet } from './TrackSheet.jsx';
import { Days } from './Days.jsx';
import { daysPlan } from './days.js';
import { backAt, fit, verdict } from './fit.js';
import { Links } from './Links.jsx';
import { looseWorks } from './links.js';
import { linesOf, oddsOf } from './cardfacts.js';

const FACTS = 3; // строк на самой карте, в подробностях все
const DIR = { yes: 'right', no: 'left', later: 'later' };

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
    <div className="face">
      <Poster item={item} now={now} x={x} art={art} onLost={() => setLost(true)} />
      <div className="cut"><motion.div className={`lead${item.usd ? '' : ' w'}`} style={leadStyle}>{item.lead}</motion.div></div>
      {art && <h3>{item.t}</h3>}
      <div className="sub">{item.sub}</div>
      <Odds item={item} now={now} />
      <Lines lines={linesOf(item, tracks, now, FACTS)} />
    </div>
  );
}

function TopCard({ item, now, tracks, x, cmd, onDecide, onOpen, reveal }) {
  const [scope, animateEl] = useAnimate();
  const fly = useFly();
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-8, 0, 8]);
  const wght = useTransform(x, [-170, 0, 170], [200, 820, 1000]);
  const wdth = useTransform(x, [-170, 0, 170], [28, 66, 100]);
  const leadFvs = useMotionTemplate`'wght' ${wght}, 'wdth' ${wdth}`;
  const yes = useTransform(x, [24, ARM], [0, 1]);
  const no = useTransform(x, [-ARM, -24], [1, 0]);
  const yesScale = useTransform(yes, [0, 1], [0.72, 1]);
  const noScale = useTransform(no, [0, 1], [0.72, 1]);
  const later = useTransform(y, [24, ARM_DOWN], [0, 1]);
  const laterScale = useTransform(later, [0, 1], [0.72, 1]);
  const [inv, setInv] = useState(false);
  const busy = useRef(false);
  const moved = useRef(false);
  const armed = useRef(false);

  useMotionValueEvent(x, 'change', v => {
    reveal.set(Math.min(1, Math.abs(v) / ARM));
    const on = Math.abs(v) > ARM;
    if (on !== armed.current) { armed.current = on; if (on) haptic('select'); }
  });

  // x и y держит и жест: ждём только scale и opacity, их никто не перебьёт.
  const go = async dir => {
    if (busy.current) return;
    busy.current = true;
    tease(dir);
    const el = scope.current;
    setInv(true);
    animate(reveal, 1, { duration: 0.34 });
    if (dir === 'right') {
      haptic('medium');
      animate(x, 0, SOFT);
      await animateEl('.face', { opacity: 0 }, { duration: 0.16 });
      const squash = SPRING, away = { duration: 0.4, ease: GLIDE };
      animate(y, -140, squash);
      await animateEl(el, { scaleY: 0.12 }, squash);
      animate(y, -330, away);
      await animateEl(el, { scaleX: 0.36, opacity: 0 }, away);
    } else if (dir === 'later') {
      haptic('light');
      animate(x, 0, SOFT);
      await animateEl('.face', { opacity: 0 }, { duration: 0.16 });
      fly(el, '[data-chip=later]', 'потом');
      const drop = { duration: 0.44, ease: GLIDE };
      animate(y, Math.max(34, y.get() + 60), drop);
      await animateEl(el, { scale: 0.82, opacity: 0 }, drop);
    } else {
      haptic('light');
      await animateEl('.face', { opacity: 0 }, { duration: 0.16 });
      await animateEl(el, { scaleY: 0.006 }, { duration: 0.3, ease: GLIDE });
      const fall = { duration: 0.56, ease: [0.5, 0, 0.75, 0.6] };
      animate(y, 640, fall);
      await animateEl(el, { opacity: 0.3 }, fall);
    }
    onDecide(item, dir);
  };

  useEffect(() => { x.set(0); reveal.set(0); }, [x, reveal]);
  useEffect(() => { if (cmd) go(cmd.dir); }, [cmd]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.article ref={scope} data-hold={item.id} className={`card top${inv ? ' inv' : ''}`} style={{ x, y, rotate, zIndex: 10 }}
      initial={{ scale: 0.95 }} animate={{ scale: 1 }} transition={SOFT}
      drag dragDirectionLock dragMomentum={false} dragConstraints={{ top: 0 }} dragElastic={{ top: 0.06 }}
      onDragStart={() => { moved.current = true; }}
      onDragEnd={(_, info) => {
        const { x: dx, y: dy } = info.offset, { x: vx, y: vy } = info.velocity;
        const down = dy > Math.abs(dx);
        if (down && (dy > ARM_DOWN || (vy > FLICK_V && dy > FLICK_MIN))) go('later');
        else if (!down && (Math.abs(dx) > ARM || (Math.abs(vx) > FLICK_V && Math.abs(dx) > FLICK_MIN))) go((Math.abs(dx) > ARM ? dx : vx) > 0 ? 'right' : 'left');
        else { animate(x, 0, SPRING); animate(y, 0, SPRING); }
        setTimeout(() => { moved.current = false; }, 0);
      }}
      onClick={() => { if (!moved.current && !busy.current) onOpen(item, scope.current); }}
      aria-label={`${item.t}, ${item.lead}`}>
      <CardFace item={item} now={now} tracks={tracks} leadStyle={{ fontVariationSettings: leadFvs }} x={x} />
      <div className="stamps" aria-hidden="true">
        <motion.span className="stamp" style={{ opacity: yes, scale: yesScale }}>БЕРУ</motion.span>
        <motion.span className="stamp" style={{ opacity: no, scale: noScale }}>НАХУЙ</motion.span>
        <motion.span className="stamp" style={{ opacity: later, scale: laterScale }}>ПОТОМ</motion.span>
      </div>
    </motion.article>
  );
}

// Стопка берёт всё место, что осталось между чипами и приговором: заговорила Лилит, и карта стала ниже.
function Deck({ items, now, tracks, x, cmd, onDecide, onOpen, emptyText, onReset }) {
  const [top, ...rest] = items;
  const reveal = useMotionValue(0);
  return (
    <div className="deck">
      {!top && (
        <div className="empty">
          <div>
            <p>{emptyText}</p>
            {onReset && <button className="btn sm" style={{ marginTop: 16 }} data-deed="undo" onClick={onReset}>Вернуть стопку</button>}
          </div>
        </div>
      )}
      {rest.slice(0, 2).reverse().map((it, i, arr) => {
        const depth = arr.length - i;
        return (
          <motion.article key={it.id} className="card" aria-hidden="true"
            animate={{ scale: 1 - depth * 0.05, y: depth * 14 }} transition={SOFT}
            style={{ zIndex: 5 - depth }}>
            <motion.div className="face" style={{ opacity: depth === 1 ? reveal : 0 }}><CardFace item={it} now={now} tracks={tracks} leadStyle={{ fontVariationSettings: "'wght' 820, 'wdth' 66" }} /></motion.div>
          </motion.article>
        );
      })}
      {top && <TopCard key={top.id} item={top} now={now} tracks={tracks} x={x} cmd={cmd} onDecide={onDecide} onOpen={onOpen} reveal={reveal} />}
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
        <Odds item={item} now={now} />
        <Lines lines={linesOf(item, tracks, now)} />
        <div className="sec">Успею?</div>
        <div className="box2"><TimeLeft item={item} now={now} legend /></div>
        <div className="sec">Что сделать</div>
        {STEPS[item.cat].map((s, i) => (
          <div key={s} className="check"><span className="box" style={{ fontSize: 12, fontWeight: 600 }}>{i + 1}</span><span className="lbl">{s}</span><span className="hrs">{hoursWord(EST[item.cat].h[i])}</span></div>
        ))}
        <a className="btn" style={{ width: '100%', margin: '18px 0 22px', textDecoration: 'none' }} href={item.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть страницу</a>
        <Verdict id="detail" item={item} now={now} dragX={still} onPick={v => onDecide(item, DIR[v])} />
      </div>
      <div ref={ghost} className="detailface" aria-hidden="true"><div className="card"><CardFace item={item} now={now} tracks={tracks} leadStyle={{ fontVariationSettings: "'wght' 820, 'wdth' 66" }} /></div></div>
    </motion.div>
  );
}

const HOT_H = 48;
// Вниз карту тянут короче, чем вбок: палец у нижнего края, а под стопкой слово «потом».
const ARM_DOWN = 96;
const FLICK_V = 600;
const FLICK_MIN = 40;
const TAKEN_MS = 7000;
const FOLDED_MS = 520; // подробности сложились в карту, теперь летит сама карта

const intoView = el => el?.scrollIntoView({ block: 'nearest', inline: 'center' });

export function Opps({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const now = useNow();
  const dragX = useMotionValue(0);
  const [seg, setSeg] = useState(aim?.seg ?? 'stack');
  const [cat, setCat] = useState(aim?.cat ?? 'all');
  const [open, setOpen] = useState(null);
  const [trackId, setTrackId] = useState(null);
  const [cmd, setCmd] = useState(null);
  const [taken, setTaken] = useState(null);
  useEffect(() => {
    if (!taken) return undefined;
    const id = setTimeout(() => setTaken(null), TAKEN_MS);
    return () => clearTimeout(id);
  }, [taken]);

  const snoozed = id => (st.later[id] ?? 0) > now;
  const fresh = st.opps.filter(o => !st.decided.includes(o.id));
  const pool = fresh.filter(o => !snoozed(o.id));
  const laterPool = fresh.filter(o => snoozed(o.id));
  const pile = cat === 'later' ? laterPool : cat === 'all' ? pool : pool.filter(o => o.cat === cat);
  // Карточку, к которой его привела Лилит, видно только сверху стопки.
  const items = aim ? [...pile.filter(o => o.id === aim.id), ...pile.filter(o => o.id !== aim.id)] : pile;
  const count = id => pool.filter(o => o.cat === id).length;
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
    setCat(aim.cat ?? 'all');
    setTrackId(aim.open ? aim.id : null);
  }, [aim]);

  useEffect(() => {
    if (seg !== 'stack' || open) return undefined;
    const keys = { ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'later' };
    const key = e => {
      if (e.target.closest('input,textarea') || !keys[e.key]) return;
      e.preventDefault();
      setCmd({ dir: keys[e.key], n: Date.now() });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [seg, open]);

  const decide = (item, dir) => {
    setCmd(null);
    const pick = verdict(item, now).v;
    const against = Boolean(pick) && DIR[pick] !== dir;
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
    setTaken(dir === 'right' ? { id: item.id, step: STEPS[item.cat][0].toLowerCase(), open: () => { haptic('select'); setTaken(null); setSeg('pipe'); setTrackId(item.id); } } : null);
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
    setTimeout(() => setCmd({ dir, n: Date.now() }), FOLDED_MS);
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
  const undoName = lastH && st.opps.find(o => o.id === lastH.id)?.t;

  const emptyRaw = cat === 'later' ? 'Отложенных нет. Всё решаешь сразу, ну надо же.'
    : cat === 'job' ? SAY.job : pool.length ? 'В этой куче пусто. Глянь другие.' : SAY.clear;
  const emptyText = useMemo(() => swear(emptyRaw), [emptyRaw]);
  const chip = (id, label, n) => (
    <button key={id} data-chip={id} ref={cat === id ? intoView : null} className={`chip${cat === id ? ' on' : ''}`} onClick={() => { haptic('select'); setCat(id); }}>{label} <em>{n}</em></button>
  );

  return (
    <>
      <div className={`scroll${seg === 'stack' ? ' fits' : ''}`}>
        <LilitLine />
        <Segmented id="opps" value={seg} onChange={setSeg}
          items={[{ v: 'stack', l: 'Стопка', n: pool.length }, { v: 'pipe', l: 'Подача', n: st.tracks.length }, { v: 'stats', l: 'Итоги' }]} />
        {seg === 'stack' && (
          <>
            <div className="chips">
              {chip('all', 'Все', pool.length)}
              {CATS.map(c => chip(c.id, c.name, count(c.id)))}
              {chip('later', 'Потом', laterPool.length)}
            </div>
            <Deck items={items} now={now} tracks={st.tracks} x={dragX} cmd={cmd} onDecide={decide} onOpen={openDetail} emptyText={emptyText} onReset={null} />
            <Verdict id="deck" item={items[0]} now={now} dragX={dragX} onPick={v => setCmd({ dir: DIR[v], n: Date.now() })}
              undo={lastH ? { fn: undo, label: undoName } : null} taken={taken} />
          </>
        )}
        {seg === 'pipe' && <Pipeline tracks={st.tracks} now={now} onOpen={setTrackId} onTick={tick} />}
        {seg === 'stats' && <Stats stats={st.stats} prizesUsd={st.prizesUsd} taken={st.history.filter(h => h.dir === 'right').length} tracks={st.tracks} />}
      </div>
      <Overlay>
        <AnimatePresence>
          {open && <Detail key={open.item.id} open={open} now={now} tracks={st.tracks} onClose={() => setOpen(null)} onDecide={fromDetail} />}
        </AnimatePresence>
      </Overlay>
      <Sheet open={!!track} onClose={() => setTrackId(null)} label="Подача" tall>
        <TrackSheet key={trackId} track={track} tracks={st.tracks} own={st.ideas.some(i => i.track === trackId)} works={looseWorks(st, trackId)}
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
