import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useAnimate, useMotionTemplate, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { CATS, SAY, STEPS, fmtDl, hoursLeft, left, num } from './data.js';
import { I, LilitLine, Overlay, SOFT, SPRING, Segmented, Sheet, haptic, useFly, useLineShown, useOpener, useSay } from './ui.jsx';
import { tease } from './creature.js';
import { opener, rot, swear } from './lines.js';
import { ARM, FitBars, Verdict } from './Verdict.jsx';
import { Pipeline, Stats, TrackSheet, isLive, missTally, mkTrack } from './Track.jsx';
import { backAt, verdict } from './fit.js';
import { Links } from './Links.jsx';

const WINDOW_H = 30 * 24;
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

function TimeLeft({ dl, now }) {
  const frac = Math.max(0.03, Math.min(1, hoursLeft(dl, now) / WINDOW_H));
  return (
    <div className="dl">
      <b>{left(dl, now)}</b>
      <div className="timebar"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: frac }} transition={SOFT} /></div>
    </div>
  );
}

function CardFace({ item, now, leadStyle, kindStyle }) {
  return (
    <div className="face">
      <motion.div className="kind" style={kindStyle}><span>{item.kind}</span><span>{until(item.dl)}</span></motion.div>
      <motion.div className={`lead${item.usd ? '' : ' w'}`} style={leadStyle}>{item.lead}</motion.div>
      <div className="sub">{item.sub}</div>
      <h3>{item.t}</h3>
      <div className="org">{item.o}</div>
      <div className="meta">{item.f.map(f => <span key={f} className="tag">{f}</span>)}</div>
      <TimeLeft dl={item.dl} now={now} />
    </div>
  );
}

function TopCard({ item, now, x, cmd, onDecide, onOpen, reveal }) {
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
  const kindOpacity = useTransform(x, [-60, 0, 60], [0, 1, 0]);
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
    animate(reveal, 1, { duration: 0.2 });
    if (dir === 'right') {
      haptic('medium');
      animate(x, 0, SOFT);
      await animateEl('.face', { opacity: 0 }, { duration: 0.08 });
      const squash = { type: 'spring', stiffness: 460, damping: 36 }, away = { duration: 0.22, ease: [0.5, 0, 1, 1] };
      animate(y, -140, squash);
      await animateEl(el, { scaleY: 0.12 }, squash);
      animate(y, -330, away);
      await animateEl(el, { scaleX: 0.36, opacity: 0 }, away);
    } else if (dir === 'later') {
      haptic('light');
      animate(x, 0, SOFT);
      await animateEl('.face', { opacity: 0 }, { duration: 0.08 });
      fly(el, '[data-chip=later]', 'потом');
      const drop = { duration: 0.26, ease: [0.4, 0, 1, 1] };
      animate(y, Math.max(34, y.get() + 60), drop);
      await animateEl(el, { scale: 0.82, opacity: 0 }, drop);
    } else {
      haptic('light');
      await animateEl('.face', { opacity: 0 }, { duration: 0.06 });
      await animateEl(el, { scaleY: 0.006 }, { duration: 0.14, ease: [0.4, 0, 0.2, 1] });
      const fall = { duration: 0.36, ease: [0.55, 0, 1, 0.45] };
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
      <CardFace item={item} now={now} leadStyle={{ fontVariationSettings: leadFvs }} kindStyle={{ opacity: kindOpacity }} />
      <div className="stamps" aria-hidden="true">
        <motion.span className="stamp" style={{ opacity: yes, scale: yesScale }}>БЕРУ</motion.span>
        <motion.span className="stamp" style={{ opacity: no, scale: noScale }}>НАХУЙ</motion.span>
        <motion.span className="stamp" style={{ opacity: later, scale: laterScale }}>ПОТОМ</motion.span>
      </div>
    </motion.article>
  );
}

// Пока Лилит говорит, стопка сжимается под её реплику, а приговор остаётся над таб-баром.
function Deck({ items, now, x, cmd, onDecide, onOpen, emptyText, onReset }) {
  const [top, ...rest] = items;
  const squeezed = useLineShown();
  const reveal = useMotionValue(0);
  return (
    <div className="deck" style={{ '--lineh': squeezed ? '84px' : '0px' }}>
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
            <motion.div className="face" style={{ opacity: depth === 1 ? reveal : 0 }}><CardFace item={it} now={now} leadStyle={{ fontVariationSettings: "'wght' 820, 'wdth' 66" }} /></motion.div>
          </motion.article>
        );
      })}
      {top && <TopCard key={top.id} item={top} now={now} x={x} cmd={cmd} onDecide={onDecide} onOpen={onOpen} reveal={reveal} />}
    </div>
  );
}

function Detail({ open, now, onClose, onDecide }) {
  const { item, rect } = open;
  const still = useMotionValue(0);
  const from = `inset(${rect.top}px ${rect.right}px ${rect.bottom}px ${rect.left}px round 26px)`;
  return (
    <motion.div className="detail" role="dialog" aria-label={item.t}
      initial={{ clipPath: from }} animate={{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }}
      exit={{ clipPath: from, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } }} transition={SOFT}>
      <motion.div initial={{ y: 22, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SOFT, delay: 0.08 }}>
        <div className="row2">
          <button className="iconbtn" onClick={onClose} aria-label="Назад"><I.back /></button>
          <span>{item.kind} · {until(item.dl)}</span>
        </div>
        <div className={`lead${item.usd ? '' : ' w'}`}>{item.lead}</div>
        <div className="mute" style={{ marginTop: 8 }}>{item.sub}</div>
        <h2>{item.t}</h2>
        <div className="mute">{item.o}</div>
        <div className="meta" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>{item.f.map(f => <span key={f} className="tag">{f}</span>)}</div>
        <div className="lilit" style={{ marginTop: 18 }}><div className="slab l2"><b>Л</b><span>{item.s}</span></div></div>
        <div className="sec">Успею?</div>
        <div className="box2"><TimeLeft dl={item.dl} now={now} /><div style={{ marginTop: 14 }}><FitBars item={item} now={now} /></div></div>
        <div className="sec">Что нужно для подачи</div>
        {STEPS[item.cat].map((s, i) => (
          <div key={s} className="check"><span className="box" style={{ fontSize: 12, fontWeight: 600 }}>{i + 1}</span><span className="lbl">{s}</span></div>
        ))}
        <a className="btn" style={{ width: '100%', margin: '18px 0 22px', textDecoration: 'none' }} href={item.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть страницу</a>
        <Verdict id="detail" item={item} now={now} dragX={still} onPick={v => onDecide(item, DIR[v])} />
      </motion.div>
    </motion.div>
  );
}

const HOT_H = 48;
// Вниз карту тянут короче, чем вбок: палец у нижнего края, а под стопкой слово «потом».
const ARM_DOWN = 96;
const FLICK_V = 600;
const FLICK_MIN = 40;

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
    if (dir === 'left') act.skip(item);
    const last = pool.length === 1 && cat !== 'later' && dir !== 'later';
    const lines = { right: SAY.yes, left: SAY.no, later: SAY.later }[dir];
    say(last ? SAY.clear : rot(against ? 'against' : dir, against ? SAY.against : lines), last ? 3 : 2);
  };
  const undo = () => {
    if (!lastH) return;
    haptic('select');
    set.history(h => h.slice(0, -1));
    if (lastH.dir === 'later') set.later(m => without(m, lastH.id));
    else set.decided(d => d.filter(id => id !== lastH.id));
    if (lastH.dir === 'right') set.tracks(ts => ts.filter(t => !(t.id === lastH.id && t.stage === 0)));
    act.undo(lastH);
    say(SAY.undo, 1);
  };
  const openDetail = (item, el) => {
    const root = el.closest('.app').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setOpen({ item, rect: { top: r.top - root.top, right: root.right - r.right, bottom: root.bottom - r.bottom, left: r.left - root.left } });
  };
  const fromDetail = (item, dir) => {
    setOpen(null);
    setTimeout(() => setCmd({ dir, n: Date.now() }), 320);
  };
  const update = (id, fn) => {
    const was = st.tracks.find(t => t.id === id);
    set.tracks(ts => ts.map(t => (t.id === id ? fn(t) : t)));
    if (was) act.track(was, fn(was));
  };
  const tick = (id, i) => {
    haptic('light');
    update(id, x => ({ ...x, next: undefined, stage: Math.max(x.stage, 1), steps: x.steps.map((s, j) => (j === i ? [s[0], true] : s)) }));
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
      <div className="scroll">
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
            <Deck items={items} now={now} x={dragX} cmd={cmd} onDecide={decide} onOpen={openDetail} emptyText={emptyText} onReset={null} />
            <Verdict id="deck" item={items[0]} now={now} dragX={dragX} onPick={v => setCmd({ dir: DIR[v], n: Date.now() })}
              undo={lastH ? { fn: undo, label: undoName } : null} />
          </>
        )}
        {seg === 'pipe' && <Pipeline tracks={st.tracks} now={now} onOpen={setTrackId} onTick={tick} />}
        {seg === 'stats' && <Stats stats={st.stats} prizesUsd={st.prizesUsd} taken={st.history.filter(h => h.dir === 'right').length} tracks={st.tracks} />}
      </div>
      <Overlay>
        <AnimatePresence>
          {open && <Detail key={open.item.id} open={open} now={now} onClose={() => setOpen(null)} onDecide={fromDetail} />}
        </AnimatePresence>
      </Overlay>
      <Sheet open={!!track} onClose={() => setTrackId(null)} label="Подача" tall>
        <TrackSheet key={trackId} track={track} tracks={st.tracks} own={st.ideas.some(i => i.track === trackId)}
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
          onResult={(t, usd, due) => {
            if (!usd) return;
            set.stats(s => ({ ...s, won: s.won + 1 }));
            set.play(ps => [{ id: t.id, n: t.t, what: `Выиграл $${num(usd)}`, usd, due, track: t.id }, ...ps.filter(p => p.id !== t.id)]);
            act.win(t, usd, due);
          }} />
      </Sheet>
    </>
  );
}
