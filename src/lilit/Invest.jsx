import { AnimatePresence, motion } from 'motion/react';
import { RATE, SAY, dayKey, fmtDate, num, plural } from './data.js';
import { Glyph, Mix, Num, SOFT, haptic } from './ui.jsx';
import { SwipeRow } from './controls.jsx';
import { Phrase } from './Phrase.jsx';
import { amountOf, spaced } from './phrase.js';

const DAY_MS = 864e5;
const YEAR_DAYS = 365;
// Тип решает, что спрашивать: у крипты, золота и акций штуки и цена за штуку, у депозита ставка и срок.
export const KINDS = [
  { k: 'Крипта', icon: 'crypto', cur: 'usd', unit: ['монета', 'монеты', 'монет'], per: 'монету', ask: 'чего', ph: 'BTC, USDT, TON', hints: ['BTC', 'ETH', 'TON', 'USDT'], why: 'монеты, цена скачет каждый день' },
  { k: 'Золото', icon: 'gold', cur: 'tjs', unit: ['грамм', 'грамма', 'грамм'], per: 'грамм', ask: 'чего', ph: 'слиток, кольцо', hints: ['золота в слитке', 'золота в украшении'], why: 'растёт медленно, не сгорает' },
  { k: 'Акции', icon: 'stocks', cur: 'usd', unit: ['акция', 'акции', 'акций'], per: 'акцию', ask: 'чьих', ph: 'AAPL, NVDA', why: 'кусочек чужой компании' },
  { k: 'Депозит', icon: 'vault', cur: 'tjs', ask: 'какой банк', ph: 'Алиф, Эсхата, Душанбе Сити', deposit: true, why: 'лежат в банке, проценты капают' },
  { k: 'Бизнес', icon: 'shop', cur: 'tjs', ask: 'какое дело', ph: 'кофейня друга', why: 'твоя доля в деле' },
  // В базе вид так и зовётся «Зависло»; на экране «Не вывел»: деньги вроде твои, но лежат на Payoneer, карте или у организаторов.
  { k: 'Зависло', l: 'Не вывел', icon: 'stuck', cur: 'usd', ask: 'где', ph: 'Payoneer, карта, призовые', hints: ['Payoneer', 'карта', 'у организаторов'], stuck: true, why: 'твои, но ещё не у тебя' },
];
const kindOf = k => KINDS.find(x => x.k === k);
const patOf = k => KINDS.findIndex(x => x.k === k) % 5;
// Узор остаётся легендой полосы долей, а в списках вид узнают по предмету.
const label = kd => kd.l ?? kd.k;
function KindIcon({ kind }) {
  const kd = kindOf(kind);
  return <Glyph icon={kd?.icon} dashed={!!kd?.stuck} />;
}
const qtyStr = q => q.toLocaleString('ru-RU', { maximumFractionDigits: 6 });
const units = (kd, q) => `${qtyStr(q)} ${Number.isInteger(q) ? plural(q, ...kd.unit) : kd.unit[1]}`;
/** Чьи деньги вложены: из того, что тут заработал, или свои. */
const SOURCES = [['income', 'Из доходов'], ['own', 'Свои']];
/** Сколько из доходов ушло во вложения за месяц, в сомони. */
export const takenIn = (holdings, month) => holdings.filter(h => h.source === 'income' && !isStuck(h) && dayKey(h.opened).startsWith(month)).reduce((a, h) => a + toTjs(h, h.cost), 0);
const inDaysKey = days => dayKey(Date.now() + days * DAY_MS);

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

const SUM_UNITS = [['usd', 'Доллары'], ['tjs', 'Сомони']];
const sumSay = (v, { cur }) => (cur === 'usd' ? `$${spaced(v)}` : `${spaced(v)} сомони`);
const converted = v => { const n = amountOf(v.cost); return !n ? '' : v.cur === 'usd' ? `≈ ${num(n * RATE)} сомони` : `≈ $${num(n / RATE)}`; };

/** Каждый вид вложения это своя фраза: в ней только то, что про него надо знать. */
function wordsOf(kd) {
  const cost = { id: 'cost', kind: 'num', empty: 'сколько', say: sumSay, units: SUM_UNITS, unit: 'cur', hint: converted };
  const name = { id: 'name', kind: 'word', empty: kd.ask, ph: kd.ph, hints: kd.hints };
  const source = { id: 'source', kind: 'pick', empty: 'чьи', say: v => (v === 'income' ? 'из доходов' : 'свои'), options: SOURCES };
  const price = { id: 'price', kind: 'num', optional: true, empty: 'посчитаю сама', say: sumSay };
  if (kd.stuck) return ['Мои ', cost, ' застряли: ', name, '.'];
  if (kd.deposit) return ['Положил ', cost, ' в ', name, ' под ', { id: 'rate', kind: 'num', empty: 'сколько', say: v => `${v}%` }, ' годовых до ', { id: 'till', kind: 'date', empty: 'какого числа', say: v => fmtDate(`${v}T12:00:00+05:00`), options: [[inDaysKey(182), 'полгода'], [inDaysKey(YEAR_DAYS), 'год'], [inDaysKey(YEAR_DAYS * 2), 'два года']] }, '. Деньги ', source, '.'];
  if (!kd.unit) return ['Вложил ', cost, ' в ', name, '. Деньги ', source, '. Продать сейчас можно за ', { ...price, empty: 'столько же' }, '.'];
  return ['Купил ', { id: 'qty', kind: 'num', empty: 'сколько', say: v => units(kd, amountOf(v)) }, ' ', name, ' за ', cost, '. Деньги ', source, `. Сейчас ${kd.unit[0]} стоит `, price, '.'];
}

export function HoldingSheet({ kind, onSave }) {
  const kd = kindOf(kind ?? 'Крипта');
  const save = v => {
    const at = new Date().toISOString(), cost = amountOf(v.cost), qty = amountOf(v.qty);
    const base = { id: `h${Date.now()}`, kind: kd.k, name: v.name.trim(), cur: v.cur, cost, checked: at, opened: Date.now(), source: kd.stuck ? 'own' : v.source };
    if (kd.deposit) return onSave({ ...base, rate: amountOf(v.rate), till: new Date(v.till).getTime() });
    if (kd.stuck) return onSave(base);
    const price = amountOf(v.price) || (kd.unit ? cost / qty : cost);
    return onSave({ ...base, ...(kd.unit ? { qty } : {}), price, marks: [{ at, price }] });
  };
  return (
    <>
      <h2>{label(kd)}</h2>
      <Phrase parts={wordsOf(kd)} start={{ cur: kd.cur }} save="Записать" deed="invest" onSave={save} />
    </>
  );
}

/** Что новая цена сделает со всем вложением, пока он её ещё набирает. */
function priceNews(h, kd, price) {
  if (!price) return `Было ${money(h.cur, h.price)}`;
  const worth = kd.unit ? h.qty * price : price;
  return `Всего ${money(h.cur, worth)}, ${delta((worth - h.cost) / h.cost) || 'ровно'}`;
}

export function ValueSheet({ h, onPrice, onRelease, onSource }) {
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
          <Phrase parts={[kd.unit ? `Сегодня 1 ${kd.unit[0]} стоит ` : 'Сегодня это стоит ', { id: 'price', kind: 'num', empty: 'сколько', say: sumSay, hint: v => priceNews(h, kd, amountOf(v.price)) }, '.']} start={{ cur: h.cur }} save="Обновить цену" onSave={v => onPrice(amountOf(v.price))} />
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
          <KindIcon kind={kd.k} /><span><b>{label(kd)}</b>{kd.why}</span>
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

/** Засечка это сколько отдал, заливка это сколько стоит сейчас. */
function Worth({ paid, now }) {
  const most = Math.max(paid, now) * 1.02;
  return <span className="worth" aria-hidden="true" style={{ '--paid': paid / most }}><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: now / most }} transition={SOFT} /></span>;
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
                  <button className="line own" onClick={() => onOpen(h.id)}>
                    <KindIcon kind={h.kind} />
                    <div className="grow"><div>{h.name}</div><div className="mute" style={{ fontSize: 13 }}>{what} · {h.source === 'income' ? 'из доходов' : 'свои'} · {delta(f)}</div></div>
                    <span className="amt" style={{ fontVariationSettings: `'wght' ${pnlW(f)}, 'wdth' 80` }}>{money(h.cur, valueOf(h))}</span>
                    <Worth paid={h.cost} now={valueOf(h)} />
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
