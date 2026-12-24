import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GOAL, RATE, SAY, STREAMS, TZ, dayKey, fmtDate, num } from './data.js';
import { I, LilitLine, SOFT, Segmented, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { SwipeRow } from './controls.jsx';
import { LinkChips } from './Links.jsx';
import { River, Months } from './River.jsx';
import { flowOf, monthsOf } from './river.js';
import { HoldingSheet, Invest, ValueSheet, isStuck, takenIn, toTjs, valueOf } from './Invest.jsx';
import { Phrase } from './Phrase.jsx';
import { amountOf, spaced } from './phrase.js';
import { lossLine, opener, rot } from './lines.js';
import { tease } from './creature.js';
import { Tank } from './Tank.jsx';
import { mondayOf } from '../../supabase/functions/_shared/moves';

const WEEK_MS = 6048e5;
const STREAM_ICON = { Swarm: 'code', 'Призы': 'cup', 'Работа': 'briefcase', 'Вложения': 'growth', 'Прочее': 'spark' };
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
const NOTES_SHOWN = 4;
const monthTitle = month => new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: TZ }).format(new Date(`${month}-15T12:00:00+05:00`));
const plus = i => (i.tjs === null ? `+${i.raw} без курса` : `+${num(i.tjs)}`);

const sumSay = cur => v => (cur === 'usd' ? `$${spaced(v)}` : `${spaced(v)} сомони`);
const FROM = { Swarm: 'Swarm', 'Призы': 'приз', 'Работа': 'работа', 'Вложения': 'вложения' };

function IncomeSheet({ preset, notes, onSave }) {
  const [start] = useState(() => ({ sum: preset?.digits ?? '', cur: preset?.cur ?? 'tjs', stream: preset?.stream ?? '', note: preset?.note ?? '' }));
  const parts = [
    'Пришло ', {
      id: 'sum', kind: 'num', empty: 'сколько', say: (v, all) => sumSay(all.cur)(v), units: [['tjs', 'Сомони'], ['usd', 'Доллары']], unit: 'cur',
      hint: v => { const n = amountOf(v.sum); return !n ? '' : v.cur === 'usd' ? `≈ ${num(n * RATE)} сомони` : `≈ $${num(n / RATE)}`; },
    },
    ', это ', { id: 'stream', kind: 'pick', empty: 'откуда', say: v => FROM[v] ?? v, options: STREAMS.map(s => [s, s]) },
    ', за ', { id: 'note', kind: 'word', empty: 'что', ph: 'сайт для кофейни', optional: true, hints: notes }, '.',
  ];
  return (
    <>
      <h2>{preset?.title ?? 'Новый доход'}</h2>
      <Phrase parts={parts} start={start} save="Записать" deed="silent" onSave={(v, el) => {
        const amount = amountOf(v.sum), usd = v.cur === 'usd';
        onSave({ stream: v.stream, note: v.note.trim(), tjs: usd ? amount * RATE : amount, amount, cur: v.cur }, el, usd ? `+$${num(amount)}` : `+${num(amount)}`);
      }} />
    </>
  );
}

export function Money({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const [seg, setSeg] = useState('income');
  const [cur, setCur] = useState('tjs');
  const [month, setMonth] = useState(() => dayKey(Date.now()).slice(0, 7));
  const [only, setOnly] = useState(null);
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

  const months = monthsOf(st.incomes, dayKey(Date.now()));
  const flow = flowOf(st.incomes, month, STREAMS, takenIn(st.holdings, month));
  const shown = cur === 'tjs' ? num(flow.total) : `$${num(flow.total / RATE)}`;
  // The cushion fills from every month, the header counts only this one.
  const saved = st.incomes.reduce((a, i) => a + (i.tjs ?? 0), 0);
  const pct = Math.min(100, (saved / GOAL.tjs) * 100);
  const rest = Math.max(0, GOAL.tjs - saved);
  const monday = mondayOf(dayKey(Date.now()));
  const week = st.incomes.reduce((a, i) => (dayKey(i.date) >= monday ? a + (i.tjs ?? 0) : a), 0);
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
    setMonth(dayKey(Date.now()).slice(0, 7));
    setOnly(null);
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
            <River month={month} flow={flow} name={monthTitle(month)} shown={shown} unit={cur === 'tjs' ? 'сомони' : 'долларов'} icons={STREAM_ICON} only={only} onOnly={setOnly}
              onUnit={() => { haptic('select'); setCur(c => (c === 'tjs' ? 'usd' : 'tjs')); }} onOutlet={id => (id === 'invest' ? setSeg('invest') : document.querySelector('.goal')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))} />
            {flow.unrated.length > 0 && <p className="rate">И ещё {flow.unrated.map(i => i.raw).join(', ')}: курса не знаю, поставь в настройках.</p>}
            <button className="btn solid wide" onClick={() => setSheet({})}><I.plus /> Пришли деньги</button>
            {months.length > 1 && <Months months={months} value={month} onPick={m => { setMonth(m); setOnly(null); }} />}
            <Tank saved={saved} week={week} />
            {st.play.length > 0 && <div className="sec">Тебе должны</div>}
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
            {(st.incomes.length > 0 || gone) && <div className="sec row2"><span>{only ?? 'Что приходило'}</span><span>влево, чтобы удалить</span></div>}
            <AnimatePresence initial={false}>
              {gone && (
                <motion.div key="gone" className="line gone" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SOFT}>
                  <span className="grow">Удалила: {gone.stream} {plus(gone)}</span>
                  <button className="btn sm" data-deed="undo" onClick={restore}>Вернуть</button>
                </motion.div>
              )}
              {st.incomes.filter(i => !only || (i.stream === only && i.date.startsWith(month))).map(i => (
                <SwipeRow key={i.id} onDelete={() => remove(i)}>
                  <div className="line" data-hold={i.id}>
                    <div className="grow"><div>{i.stream}{i.note ? `, ${i.note}` : ''}</div><div className="mute" style={{ fontSize: 13 }}>{fmtDate(i.date)}</div><LinkChips st={st} kind="income" id={i.id} /></div>
                    <span className="amt">{plus(i)}</span>
                  </div>
                </SwipeRow>
              ))}
            </AnimatePresence>
          </>
        )}
        {seg === 'invest' && (
          <Invest holdings={st.holdings} overdue={overdue} onAdd={k => setAdding(k)} onOpen={setValuing}
            onRemove={h => { set.holdings(xs => xs.filter(x => x.id !== h.id)); act.dropHolding(h.id); say(rot('invest.gone', [`${h.name} вычеркнула. Продал или проебал, не моё дело.`, `Нет больше «${h.name}». Надеюсь, хоть в плюс, {бля}.`]), 1); }} />
        )}
      </div>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} label="Доход" tall>
        <IncomeSheet key={JSON.stringify(sheet)} preset={sheet} onSave={save} notes={[...new Set(st.incomes.map(i => i.note).filter(Boolean))].slice(0, NOTES_SHOWN)} />
      </Sheet>
      <Sheet open={!!valuing} onClose={() => setValuing(null)} label="Вложение">
        <ValueSheet key={valuing} h={st.holdings.find(h => h.id === valuing)}
          onSource={(id, source) => { set.holdings(xs => xs.map(x => (x.id === id ? { ...x, source } : x))); act.sourceHolding(id, source); }}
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
