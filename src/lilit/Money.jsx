import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { GOAL, RATE, SAY, STREAMS, TZ, dayKey, fmtDate, num } from './data.js';
import { Glyph, I, LilitLine, Mix, Num, SOFT, SPRING, Segmented, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { SwipeRow } from './controls.jsx';
import { LinkChips } from './Links.jsx';
import { thisMonth } from './live';
import { HoldingSheet, Invest, ValueSheet, isStuck, toTjs, valueOf } from './Invest.jsx';
import { lossLine, opener, rot } from './lines.js';
import { tease } from './creature.js';

const WEEK_MS = 6048e5;
const STREAM_ICON = { Swarm: 'code', 'Призы': 'cup', 'Работа': 'briefcase', 'Вложения': 'growth' };
const ADD_LINES = {
  'Крипта': ['Крипта. Всё, ты инвестор из телеграм-канала, поздравляю, {бля}.', 'Записала монеты. Цену вбивай сам, я на биржу не хожу.'],
  'Золото': ['Золото. Как бабушка, только без серёг. Уважаю, {бля}.', 'Граммы записала. Цену грамма обновляй, когда мимо ювелирки идёшь.'],
  'Акции': ['Акции. Теперь ты владелец кусочка корпорации, буржуй хуев.'],
  'Депозит': ['Депозит. Скучно, зато проценты капают сами, без твоего участия, слава богу.'],
  'Бизнес': ['Бизнес записала. Цену ставь честно, а не как в мечтах, {ты}.'],
  'Зависло': ['Зависшие записала отдельно, чтоб ты не считал их своими. Пинай, кого надо.', 'Застряло. Пока не вывел, этих денег нет, запомни, {бля}.'],
};
const DAY_MS = 864e5;
const UNDO_MS = 5000;
const SETTLE_MS = 80;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
const monthTitle = ms => {
  const m = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: TZ }).format(new Date(ms));
  return m[0].toUpperCase() + m.slice(1);
};
const plus = i => (i.tjs === null ? `+${i.raw} без курса` : `+${num(i.tjs)}`);
const fmtDay = ms => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(ms));
const spaced = d => (d ? Number(d).toLocaleString('ru-RU') : '0');


function Pace({ rest }) {
  const end = new Date(GOAL.by).getTime();
  const weeks = Math.max(1, Math.ceil((end - Date.now()) / WEEK_MS));
  const [k, setK] = useState(weeks);
  const pos = useMotionValue(1);
  const ref = useRef(null);
  const frac = n => (weeks === 1 ? 1 : (n - 1) / (weeks - 1));
  const place = (clientX, snap) => {
    const r = ref.current.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const n = Math.round(f * (weeks - 1)) + 1;
    if (n !== k) { setK(n); haptic('select'); }
    if (snap) animate(pos, frac(n), SPRING); else pos.set(f);
  };
  const knobLeft = useTransform(pos, v => `${v * 100}%`);
  return (
    <>
      <div ref={ref} className="pace"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); place(e.clientX, false); }}
        onPointerMove={e => { if (e.buttons) place(e.clientX, false); }}
        onPointerUp={e => place(e.clientX, true)}
        role="slider" aria-label="Срок цели в неделях" aria-valuemin={1} aria-valuemax={weeks} aria-valuenow={k} tabIndex={0}
        onKeyDown={e => {
          const n = e.key === 'ArrowLeft' ? Math.max(1, k - 1) : e.key === 'ArrowRight' ? Math.min(weeks, k + 1) : k;
          if (n !== k) { setK(n); animate(pos, frac(n), SPRING); }
        }}>
        <div className="rail" />
        {Array.from({ length: weeks }, (_, i) => <span key={i} className="tick" style={{ left: `${frac(i + 1) * 100}%` }} />)}
        <motion.div className="knob" style={{ left: knobLeft }} />
      </div>
      <div className="paceread">
        К {fmtDay(Math.min(Date.now() + k * WEEK_MS, end))}: по <Num value={num(rest / k)} wght={800} wdth={78} /> в неделю
      </div>
    </>
  );
}

function IncomeSheet({ preset, onSave }) {
  const [digits, setDigits] = useState(preset?.digits ?? '');
  const [cur, setCur] = useState(preset?.cur ?? 'tjs');
  const [stream, setStream] = useState(preset?.stream ?? 'Swarm');
  const [note, setNote] = useState(preset?.note ?? '');
  const saveRef = useRef(null);
  const press = k => {
    haptic('select');
    if (k === '⌫') setDigits(d => d.slice(0, -1));
    else setDigits(d => (d + k).replace(/^0+/, '').slice(0, 9));
  };
  const amount = Number(digits || 0);
  return (
    <>
      <h2>{preset?.title ?? 'Новый доход'}</h2>
      <motion.div className="amtshow" key={cur} initial={{ opacity: 0.4, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>
        {cur === 'usd' ? '$' : ''}{spaced(digits)}{cur === 'tjs' ? ' сом' : ''}
      </motion.div>
      <div className="opt">
        <button className={cur === 'tjs' ? 'on' : ''} onClick={() => setCur('tjs')}>Сомони</button>
        <button className={cur === 'usd' ? 'on' : ''} onClick={() => setCur('usd')}>Доллары</button>
      </div>
      <div className="sec">Откуда</div>
      <div className="opt">{STREAMS.map(s => <button key={s} className={stream === s ? 'on' : ''} onClick={() => { haptic('select'); setStream(s); }}>{s}</button>)}</div>
      <input className="field" style={{ marginTop: 12 }} value={note} onChange={e => setNote(e.target.value)} placeholder="За что, коротко" />
      <div className="keypad">
        {KEYS.map(k => <motion.button key={k} className="key" whileTap={{ scale: 0.9 }} transition={SPRING} onClick={() => press(k)} aria-label={k === '⌫' ? 'Стереть' : k}>{k}</motion.button>)}
      </div>
      <button ref={saveRef} className="btn solid" style={{ width: '100%', marginTop: 12 }} disabled={!amount}
        onClick={() => onSave({ stream, note: note.trim(), tjs: cur === 'usd' ? amount * RATE : amount, amount, cur }, saveRef.current, cur === 'usd' ? `+$${num(amount)}` : `+${num(amount)}`)}>
        Записать
      </button>
    </>
  );
}

export function Money({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const [seg, setSeg] = useState('income');
  const [cur, setCur] = useState('tjs');
  const [sheet, setSheet] = useState(null);
  const [adding, setAdding] = useState(null);
  const [valuing, setValuing] = useState(null);
  const [gone, setGone] = useState(null);
  const goneTimer = useRef(0);
  useEffect(() => {
    if (!aim) return undefined;
    setSeg(aim.seg);
    const id = setTimeout(() => aim.id && document.querySelector(`[data-hold="${CSS.escape(aim.id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), SETTLE_MS);
    return () => clearTimeout(id);
  }, [aim]);

  const month = thisMonth(st.incomes, Date.now());
  const total = month.rated.reduce((a, i) => a + i.tjs, 0);
  const shown = cur === 'tjs' ? num(total) : `$${num(total / RATE)}`;
  const byStream = STREAMS.map((s, i) => ({ k: s, pat: i, icon: STREAM_ICON[s], v: month.rated.filter(x => x.stream === s).reduce((a, x) => a + x.tjs, 0) }));
  // The cushion fills from every month, the header counts only this one.
  const saved = st.incomes.reduce((a, i) => a + (i.tjs ?? 0), 0);
  const pct = Math.min(100, (saved / GOAL.tjs) * 100);
  const rest = Math.max(0, GOAL.tjs - saved);
  const sample = st.incomes.some(i => i.id === 'i1' || i.id === 'i2');
  const overdue = st.play.filter(p => p.due && p.due < Date.now());

  useOpener('money', st.greeted, set.greeted, () => {
    const weeks = Math.max(1, Math.ceil((new Date(GOAL.by).getTime() - Date.now()) / WEEK_MS));
    const stuck = st.holdings.filter(isStuck).reduce((a, h) => a + toTjs(h, h.cost) / RATE, 0) + overdue.reduce((a, p) => a + (p.usd ?? 0), 0);
    return opener('money', { stuck: Math.round(stuck), holdings: st.holdings.filter(h => !isStuck(h)).length, weeks, perWeek: rest / weeks, pct: Math.round(pct) });
  });

  const save = (entry, el, label) => {
    if (sheet?.stuck) set.holdings(xs => xs.filter(h => h.id !== sheet.stuck));
    const prize = sheet?.play && st.play.find(p => p.id === sheet.play);
    if (sheet?.stuck) act.cashOut(sheet.stuck, entry);
    else if (prize) act.prizePaid(prize.id, entry);
    else act.addIncome(entry);
    const got = entry.tjs / RATE;
    const rest = (prize?.usd ?? 0) - got;
    setSheet(null);
    setTimeout(() => {
      fly(el, '[data-total]', label);
      tease('money');
      set.incomes(xs => [{ id: `i${Date.now()}`, date: dayKey(Date.now()), ...entry }, ...xs]);
      if (prize) {
        set.play(ps => (rest >= 1
          ? ps.map(p => (p.id === prize.id ? { ...p, usd: Math.round(rest), what: `Пришло $${num(got)}, ждём ещё $${num(rest)}` } : p))
          : ps.filter(p => p.id !== prize.id)));
      }
    }, 260);
    setTimeout(() => say(prize && rest >= 1 ? 'Пришло не всё. Комиссия или кидалово, разберись.' : SAY.income(label.replace('+', '')), 2), 1050);
  };
  const remove = entry => {
    set.incomes(xs => xs.filter(x => x.id !== entry.id));
    act.dropIncome(entry.id);
    setGone(entry);
    clearTimeout(goneTimer.current);
    goneTimer.current = setTimeout(() => setGone(null), UNDO_MS);
  };
  const restore = () => {
    haptic('select');
    act.keepIncome(gone.id);
    set.incomes(xs => [...xs, gone].sort((a, b) => b.date.localeCompare(a.date)));
    setGone(null);
  };

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <Segmented id="money" value={seg} onChange={setSeg} items={[{ v: 'income', l: 'Доходы' }, { v: 'invest', l: 'Вложения', n: st.holdings.length }]} />
        {seg === 'income' && (
          <>
            <div className="total">
              <div className="row2" style={{ marginBottom: 10 }}>
                <span>{monthTitle(Date.now())}, всего</span>
                <button className="cur" onClick={() => { haptic('select'); setCur(c => (c === 'tjs' ? 'usd' : 'tjs')); }}>
                  {cur === 'tjs' ? 'сомони' : 'доллары'} <I.swap />
                </button>
              </div>
              <div data-total><Num value={shown} /></div>
              <div className="sample">{cur === 'tjs' ? `≈ $${num(total / RATE)}` : `≈ ${num(total)} сомони`} · курс {String(RATE).replace('.', ',')}{sample ? ' · Swarm и приз джема для примера' : ''}</div>
              {month.unrated.length > 0 && <div className="sample">+ {month.unrated.map(i => i.raw).join(', ')} без курса</div>}
            </div>
            {total > 0 && <Mix parts={byStream} />}
            {byStream.filter(s => s.v > 0).map(s => (
              <div key={s.k} className="line">
                <Glyph icon={s.icon} />
                <span className="grow">{s.k}</span>
                <span className="mute" style={{ fontSize: 13 }}>{total ? Math.round((s.v / total) * 100) : 0}%</span>
                <span className="amt">{num(s.v)}</span>
              </div>
            ))}
            <section className="goal">
              <div className="row2"><span style={{ color: 'var(--text)', fontWeight: 600 }}>{GOAL.n}</span><span>{num(GOAL.tjs)}</span></div>
              <div className="bar"><motion.i initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={SOFT} /></div>
              <div className="row2"><span>Есть {Math.round(pct)}%</span><span>осталось {num(rest)}</span></div>
              <Pace rest={rest} />
            </section>
            {st.play.length > 0 && <div className="sec">В игре</div>}
            {st.play.map(p => {
              const late = p.due && p.due < Date.now();
              const sub = late ? `Просрочили на ${Math.ceil((Date.now() - p.due) / DAY_MS)} дн. Пинай организаторов.`
                : p.due ? `${p.what} · обещали до ${fmtDate(p.due)}` : p.what;
              return (
                <motion.div layout key={p.id} data-hold={p.id} className={`line playrow${late ? ' late' : ''}`} transition={SOFT}>
                  <div className="grow"><div style={{ fontWeight: 600 }}>{p.n}</div><div className="sub">{sub}</div><LinkChips st={st} kind="owed" id={p.id} /></div>
                  <button className="btn sm" onClick={() => setSheet({ title: `Пришли деньги: ${p.n}`, stream: 'Призы', note: p.n, cur: 'usd', play: p.id, digits: p.usd ? String(p.usd) : '' })}>Пришли</button>
                </motion.div>
              );
            })}
            {(st.incomes.length > 0 || gone) && <div className="sec row2"><span>История</span><span>влево, чтобы удалить</span></div>}
            <AnimatePresence initial={false}>
              {gone && (
                <motion.div key="gone" className="line gone" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SOFT}>
                  <span className="grow">Удалила: {gone.stream} {plus(gone)}</span>
                  <button className="btn sm" data-deed="undo" onClick={restore}>Вернуть</button>
                </motion.div>
              )}
              {st.incomes.map(i => (
                <SwipeRow key={i.id} onDelete={() => remove(i)}>
                  <div className="line" data-hold={i.id}>
                    <div className="grow"><div>{i.stream}{i.note ? `, ${i.note}` : ''}</div><div className="mute" style={{ fontSize: 13 }}>{fmtDate(i.date)}</div><LinkChips st={st} kind="income" id={i.id} /></div>
                    <span className="amt">{plus(i)}</span>
                  </div>
                </SwipeRow>
              ))}
            </AnimatePresence>
            <button className="btn solid" style={{ width: '100%', marginTop: 18 }} onClick={() => setSheet({})}><I.plus /> Доход</button>
          </>
        )}
        {seg === 'invest' && (
          <Invest holdings={st.holdings} overdue={overdue} onAdd={k => setAdding(k)} onOpen={setValuing}
            onRemove={h => { set.holdings(xs => xs.filter(x => x.id !== h.id)); act.dropHolding(h.id); say(rot('invest.gone', [`${h.name} вычеркнула. Продал или проебал, не моё дело.`, `Нет больше «${h.name}». Надеюсь, хоть в плюс, {бля}.`]), 1); }} />
        )}
      </div>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} label="Доход" tall>
        <IncomeSheet key={JSON.stringify(sheet)} preset={sheet} onSave={save} />
      </Sheet>
      <Sheet open={!!valuing} onClose={() => setValuing(null)} label="Вложение">
        <ValueSheet key={valuing} h={st.holdings.find(h => h.id === valuing)}
          onRelease={h => { setValuing(null); setTimeout(() => setSheet({ title: `Вывел: ${h.name}`, stream: 'Призы', note: h.name, cur: h.cur, digits: String(Math.round(h.cost)), stuck: h.id }), 280); }}
          onPrice={price => {
            const h = st.holdings.find(x => x.id === valuing);
            const at = new Date().toISOString();
            const next = { ...h, price, checked: at, marks: [...h.marks, { at, price }] };
            const loss = toTjs(h, h.cost - valueOf(next));
            setValuing(null);
            set.holdings(xs => xs.map(x => (x.id === h.id ? next : x)));
            act.priceHolding(h.id, price);
            say(loss > 0 ? lossLine(Math.round(loss), st.incomes)
              : rot('invest.up', ['Плюс. Не зазнавайся, это бумажные деньги, пока не продал.', 'В плюсе. Не пизди об этом в канале, сглазишь, {бля}.', 'Растёт. Ты тут ни при чём, это рынок, но ладно, гордись.']), 2);
          }} />
      </Sheet>
      <Sheet open={!!adding} onClose={() => setAdding(null)} label="Вложение" tall>
        <HoldingSheet key={adding} kind={adding} onSave={h => {
          setAdding(null);
          set.holdings(xs => [h, ...xs]);
          act.addHolding(h);
          haptic('success');
          say(rot(`invest.add.${h.kind}`, ADD_LINES[h.kind] ?? [SAY.invest]), 2);
        }} />
      </Sheet>
    </>
  );
}
