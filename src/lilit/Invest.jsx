import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RATE, SAY, dayKey, fmtDate, num, plural } from './data.js';
import { Glyph, Mix, Num, SOFT, haptic } from './ui.jsx';
import { SwipeRow } from './controls.jsx';

const DAY_MS = 864e5;
const YEAR_DAYS = 365;
// Тип решает, что спрашивать: у крипты, золота и акций штуки и цена за штуку, у депозита ставка и срок.
export const KINDS = [
  { k: 'Крипта', icon: 'crypto', cur: 'usd', unit: ['монета', 'монеты', 'монет'], per: 'монету', name: 'Какая монета', ph: 'BTC, USDT, TON' },
  { k: 'Золото', icon: 'gold', cur: 'tjs', unit: ['грамм', 'грамма', 'грамм'], per: 'грамм', name: 'Что за золото', ph: 'слиток, кольцо, металлический счёт' },
  { k: 'Акции', icon: 'stocks', cur: 'usd', unit: ['акция', 'акции', 'акций'], per: 'акцию', name: 'Тикер', ph: 'AAPL, NVDA' },
  { k: 'Депозит', icon: 'vault', cur: 'tjs', name: 'Банк', ph: 'Алиф, Эсхата, Душанбе Сити', deposit: true },
  { k: 'Бизнес', icon: 'shop', cur: 'tjs', name: 'Что за дело', ph: 'сайты, кофейня друга' },
  // В базе вид так и зовётся «Зависло»; на экране «Не вывел»: деньги вроде твои, но лежат на Payoneer, карте или у организаторов.
  { k: 'Зависло', l: 'Не вывел', icon: 'stuck', cur: 'usd', name: 'Где лежат', ph: 'Payoneer, карта, призовые', stuck: true },
];
const kindOf = k => KINDS.find(x => x.k === k);
const patOf = k => KINDS.findIndex(x => x.k === k) % 5;
// Узор остаётся легендой полосы долей, а в списках вид узнают по предмету.
const label = kd => kd.l ?? kd.k;
function KindIcon({ kind }) {
  const kd = kindOf(kind);
  return <Glyph icon={kd?.icon} dashed={!!kd?.stuck} />;
}
const parse = v => Number(String(v).replace(/\s/g, '').replace(',', '.')) || 0;
const clean = v => v.replace(/[^\d\s.,]/g, '');
const qtyStr = q => q.toLocaleString('ru-RU', { maximumFractionDigits: 6 });
const units = (kd, q) => `${qtyStr(q)} ${Number.isInteger(q) ? plural(q, ...kd.unit) : kd.unit[1]}`;
/** Чьи деньги вложены: из того, что тут заработал, или свои. */
const SOURCES = [['income', 'Из доходов'], ['own', 'Свои']];
/** Сколько из доходов ушло во вложения с этого дня, в сомони. */
export const takenSince = (holdings, day) => holdings.filter(h => h.source === 'income' && !isStuck(h) && dayKey(h.opened) >= day).reduce((a, h) => a + toTjs(h, h.cost), 0);
const inYear = () => dayKey(Date.now() + YEAR_DAYS * DAY_MS);

export const valueOf = (h, now = Date.now()) => {
  const kd = kindOf(h.kind);
  if (kd.deposit) return h.cost * (1 + (h.rate / 100) * (Math.max(0, Math.min(now, h.till) - h.opened) / DAY_MS / YEAR_DAYS));
  if (kd.unit) return h.qty * h.price;
  return kd.stuck ? h.cost : h.price;
};
export const toTjs = (h, v) => (h.cur === 'usd' ? v * RATE : v);
export const isStuck = h => kindOf(h.kind).stuck;
const pnl = h => (valueOf(h) - h.cost) / h.cost;
const delta = f => `${f > 0 ? '+' : f < 0 ? '−' : ''}${Math.abs(Math.round(f * 100))}%`;
const money = (cur, v) => (cur === 'usd' ? `$${num(v)}` : `${num(v)} сом`);
// Минус худеет до скелета, плюс жиреет: P&L видно раньше, чем прочитаешь цифру.
const pnlW = f => Math.round(Math.min(1000, Math.max(220, 700 + f * 2200)));

function Field({ label, children }) {
  return <><div className="sec">{label}</div>{children}</>;
}

function Source({ value, onPick }) {
  return <div className="opt">{SOURCES.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => { haptic('select'); onPick(k); }}>{l}</button>)}</div>;
}

export function HoldingSheet({ kind: start, onSave }) {
  const [kind, setKind] = useState(start ?? 'Крипта');
  const kd = kindOf(kind);
  const [cur, setCur] = useState(kd.cur);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [rate, setRate] = useState('');
  const [till, setTill] = useState(inYear);
  const [source, setSource] = useState('own');
  const pick = k => { haptic('select'); setKind(k); setCur(kindOf(k).cur); };
  const n = { qty: parse(qty), cost: parse(cost), price: parse(price), rate: parse(rate), till: new Date(till).getTime() };
  const ok = name.trim() && n.cost > 0 && (!kd.unit || n.qty > 0) && (!kd.deposit || (n.rate > 0 && n.till > Date.now()));
  const sign = cur === 'usd' ? 'в долларах' : 'в сомони';

  const save = () => {
    const at = new Date().toISOString();
    const base = { id: `h${Date.now()}`, kind, name: name.trim(), cur, cost: n.cost, checked: at, opened: Date.now(), source: kd.stuck ? 'own' : source };
    if (kd.deposit) return onSave({ ...base, rate: n.rate, till: n.till });
    if (kd.stuck) return onSave(base);
    const p = n.price || (kd.unit ? n.cost / n.qty : n.cost);
    return onSave({ ...base, ...(kd.unit ? { qty: n.qty } : {}), price: p, marks: [{ at, price: p }] });
  };

  return (
    <>
      <h2>Новое вложение</h2>
      <div className="opt" style={{ marginTop: 14 }}>{KINDS.map(x => <button key={x.k} className={kind === x.k ? 'on' : ''} onClick={() => pick(x.k)}>{label(x)}</button>)}</div>
      <Field label={kd.name}><input className="field" value={name} onChange={e => setName(e.target.value)} placeholder={kd.ph} /></Field>
      {kd.unit && <Field label={`Сколько, ${kd.unit[2]}`}><input className="field" inputMode="decimal" value={qty} onChange={e => setQty(clean(e.target.value))} placeholder="0,015" /></Field>}
      <Field label={kd.stuck ? `Сколько застряло, ${sign}` : kd.deposit ? `Сколько положил, ${sign}` : `Сколько заплатил всего, ${sign}`}>
        <input className="field" inputMode="decimal" value={cost} onChange={e => setCost(clean(e.target.value))} placeholder="0" />
      </Field>
      <div className="opt" style={{ marginTop: 10 }}>
        <button className={cur === 'usd' ? 'on' : ''} onClick={() => setCur('usd')}>Доллары</button>
        <button className={cur === 'tjs' ? 'on' : ''} onClick={() => setCur('tjs')}>Сомони</button>
      </div>
      {!kd.stuck && <Field label="Откуда деньги"><Source value={source} onPick={setSource} /></Field>}
      {kd.unit && <Field label={`Цена за 1 ${kd.per} сейчас, если знаешь`}><input className="field" inputMode="decimal" value={price} onChange={e => setPrice(clean(e.target.value))} placeholder={n.qty && n.cost ? num(n.cost / n.qty) : 'посчитаю из того, что заплатил'} /></Field>}
      {kind === 'Бизнес' && <Field label="Сколько стоит сейчас, если продать"><input className="field" inputMode="decimal" value={price} onChange={e => setPrice(clean(e.target.value))} placeholder="столько же, сколько вложил" /></Field>}
      {kd.deposit && (
        <>
          <Field label="Ставка, % годовых"><input className="field" inputMode="decimal" value={rate} onChange={e => setRate(clean(e.target.value))} placeholder="12" /></Field>
          <Field label="До какого числа"><input className="field" type="date" value={till} onChange={e => setTill(e.target.value)} /></Field>
        </>
      )}
      <button className="btn solid" style={{ width: '100%', marginTop: 18 }} data-deed="invest" disabled={!ok} onClick={save}>Сохранить</button>
    </>
  );
}

export function ValueSheet({ h, onPrice, onRelease, onSource }) {
  const [v, setV] = useState('');
  if (!h) return null;
  const kd = kindOf(h.kind);
  const now = valueOf(h);
  const pricey = kd.unit || h.kind === 'Бизнес';
  const sub = [h.kind, kd.unit && units(kd, h.qty), `${kd.stuck ? 'застряло' : 'вложил'} ${money(h.cur, h.cost)}`].filter(Boolean).join(' · ');
  return (
    <>
      <h2>{h.name}</h2>
      <div className="mute">{sub}</div>
      <div className="stat2" style={{ marginTop: 16 }}>
        <div className="box2"><div className="mute">Сейчас</div><Num value={money(h.cur, now)} /></div>
        <div className="box2"><div className="mute">{kd.stuck ? 'Висит' : 'Итог'}</div>
          {kd.stuck ? <Num value={`${Math.max(1, Math.floor((Date.now() - new Date(h.checked)) / DAY_MS))} дн`} /> : <Num value={delta(pnl(h))} wght={pnlW(pnl(h))} />}
        </div>
      </div>
      {!kd.stuck && <Field label="Откуда деньги"><Source value={h.source} onPick={s => onSource(h.id, s)} /></Field>}
      {kd.deposit && (
        <div className="box2" style={{ marginTop: 10 }}>
          <div className="row2"><span>Ставка {String(h.rate).replace('.', ',')}%</span><span>до {fmtDate(h.till)}</span></div>
          <div style={{ marginTop: 8, fontWeight: 600 }}>К концу срока будет {money(h.cur, valueOf(h, h.till))}</div>
          <div className="mute" style={{ fontSize: 13, marginTop: 4 }}>Без потери процентов снимешь через {Math.max(0, Math.ceil((h.till - Date.now()) / DAY_MS))} дн</div>
        </div>
      )}
      {pricey && (
        <>
          <div className="sec">Как менялась цена{kd.unit ? ` за 1 ${kd.per}` : ''}</div>
          {[...h.marks].reverse().map((m, i) => (
            <div key={m.at + i} className="line"><span className="grow">{fmtDate(m.at)}</span><span className="amt">{money(h.cur, m.price)}</span></div>
          ))}
          <div className="sec">{kd.unit ? `Цена за 1 ${kd.per} сегодня` : 'Сколько стоит сегодня'}, {h.cur === 'usd' ? 'в долларах' : 'в сомони'}</div>
          <input className="field" inputMode="decimal" autoFocus value={v} onChange={e => setV(clean(e.target.value))} placeholder={num(h.price)} />
          <button className="btn solid" style={{ width: '100%', marginTop: 14 }} disabled={!parse(v)} onClick={() => onPrice(parse(v))}>Обновить цену</button>
        </>
      )}
      {kd.stuck && <button className="btn solid" data-deed="money" style={{ width: '100%', marginTop: 18 }} onClick={() => onRelease(h)}>Вывел, деньги пришли</button>}
    </>
  );
}

function KindGrid({ onAdd }) {
  return (
    <div className="kinds">
      {KINDS.map((kd, i) => (
        <motion.button key={kd.k} className="kindbtn" onClick={() => { haptic('select'); onAdd(kd.k); }}
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay: i * 0.03 }}>
          <KindIcon kind={kd.k} /><span>{label(kd)}</span>
        </motion.button>
      ))}
    </div>
  );
}

/** Два кошелька: сколько вложил из заработанного и сколько своих, и что с каждым стало. */
function Purses({ holdings }) {
  return (
    <div className="purses">
      {SOURCES.map(([k, l]) => {
        const mine = holdings.filter(h => h.source === k), paid = mine.reduce((a, h) => a + toTjs(h, h.cost), 0), worth = mine.reduce((a, h) => a + toTjs(h, valueOf(h)), 0);
        return <div key={k} className={paid ? '' : 'none'}><span>{l}</span><Num value={num(paid)} /><span>{paid ? `${delta((worth - paid) / paid) || 'ровно'}` : 'пусто'}</span></div>;
      })}
    </div>
  );
}

export function Invest({ holdings, overdue, onAdd, onOpen, onRemove }) {
  const live = holdings.filter(h => !isStuck(h));
  const stuck = holdings.filter(isStuck);
  const worth = live.reduce((a, h) => a + toTjs(h, valueOf(h)), 0);
  const paid = live.reduce((a, h) => a + toTjs(h, h.cost), 0);
  const byKind = KINDS.filter(kd => !kd.stuck).map(kd => ({ k: kd.k, pat: patOf(kd.k), icon: kd.icon, v: live.filter(h => h.kind === kd.k).reduce((a, h) => a + toTjs(h, valueOf(h)), 0) })).filter(x => x.v > 0);
  const stuckUsd = stuck.reduce((a, h) => a + toTjs(h, h.cost) / RATE, 0) + overdue.reduce((a, p) => a + (p.usd ?? 0), 0);

  if (!holdings.length && !overdue.length) {
    return (
      <>
        <div className="lilit" style={{ marginTop: 4 }}><div className="slab l2"><b>Л</b><span>{SAY.noInvest}</span></div></div>
        <div className="sec">Что записать</div>
        <KindGrid onAdd={onAdd} />
      </>
    );
  }
  return (
    <>
      {live.length > 0 && (
        <>
          <div className="total">
            <div className="row2" style={{ marginBottom: 10 }}><span>Стоит сейчас, сомони</span><span>вложил {num(paid)} · {delta((worth - paid) / paid)}</span></div>
            <Num value={num(worth)} wght={pnlW((worth - paid) / paid)} />
          </div>
          <Purses holdings={live} />
          <Mix parts={byKind} />
          {byKind.map(p => (
            <div key={p.k} className="line">
              <KindIcon kind={p.k} /><span className="grow">{p.k}</span>
              <span className="mute" style={{ fontSize: 13 }}>{Math.round((p.v / worth) * 100)}%</span><span className="amt">{num(p.v)}</span>
            </div>
          ))}
          <div className="sec row2"><span>Что лежит</span><span>влево, и нахуй</span></div>
          <AnimatePresence initial={false}>
            {live.map(h => {
              const kd = kindOf(h.kind);
              const f = pnl(h);
              const what = kd.unit ? units(kd, h.qty) : kd.deposit ? `${String(h.rate).replace('.', ',')}% до ${fmtDate(h.till)}` : h.kind;
              return (
                <SwipeRow key={h.id} onDelete={() => onRemove(h)}>
                  <button className="line" style={{ width: '100%', textAlign: 'left' }} onClick={() => onOpen(h.id)}>
                    <KindIcon kind={h.kind} />
                    <div className="grow"><div>{h.name}</div><div className="mute" style={{ fontSize: 13 }}>{what} · {h.source === 'income' ? 'из доходов' : 'свои'} · {delta(f)}</div></div>
                    <span className="amt" style={{ fontVariationSettings: `'wght' ${pnlW(f)}, 'wdth' 80` }}>{money(h.cur, valueOf(h))}</span>
                  </button>
                </SwipeRow>
              );
            })}
          </AnimatePresence>
        </>
      )}
      {stuckUsd > 0 && (
        <>
          <div className="sec row2"><span>Не вывел, не считаю твоим</span><span>${num(stuckUsd)}</span></div>
          {stuck.map(h => (
            <SwipeRow key={h.id} onDelete={() => onRemove(h)}>
              <button className="line stuckrow" style={{ width: '100%', textAlign: 'left' }} onClick={() => onOpen(h.id)}>
                <KindIcon kind="Зависло" />
                <div className="grow"><div>{h.name}</div><div className="sub">висит с {fmtDate(h.checked)}</div></div>
                <span className="amt">{money(h.cur, h.cost)}</span>
              </button>
            </SwipeRow>
          ))}
          {overdue.map(p => (
            <div key={p.id} className="line stuckrow">
              <KindIcon kind="Зависло" />
              <div className="grow"><div>{p.n}</div><div className="sub">приз, обещали до {fmtDate(p.due)}</div></div>
              <span className="amt">${num(p.usd)}</span>
            </div>
          ))}
        </>
      )}
      <div className="sec">Добавить</div>
      <KindGrid onAdd={onAdd} />
    </>
  );
}
