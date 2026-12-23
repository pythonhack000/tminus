import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EST, SAY, STAGES, STEPS, ago, fmtDl, left, num } from './data.js';
import { rot, swear } from './lines.js';
import { I, Num, SOFT, SPRING, haptic, useFly, useSay } from './ui.jsx';
import { SlideConfirm } from './controls.jsx';
import { tease } from './creature.js';

const WHY = ['Слабая идея', 'Сырое демо', 'Плохое видео', 'Текст не дотянул', 'Соперники сильнее', 'Хуй знает'];
const DUE = [['2 недели', 14], ['месяц', 30], ['3 месяца', 90]];
const DAY_MS = 864e5;
const SUBMIT_SETTLE_MS = 700;
const RIBBON_MIN = 10;
// Прогресс шлют Claude-сессии в T-minus: шаг, закрытый меньше получаса назад, значит, что над треком пашут прямо сейчас,
// а старше суток уже не новость, и карточка снова показывает следующий шаг.
const LIVE_MS = 30 * 6e4;
const FRESH_MS = 24 * 36e5;
export const isLive = (t, now) => !!t.now && now - t.nowAt < LIVE_MS;
const isFresh = (t, now) => !!t.now && now - t.nowAt < FRESH_MS;
const logOf = t => (t.log?.length ? [...t.log].sort((a, b) => b.at - a.at) : t.now ? [{ at: t.nowAt, t: t.now }] : []);

const DRAFT = {
  hack: 'Идея в одну строку:\nКому больно и где именно:\nЧто покажем в демо за первые 30 секунд:\nПочему это сделаем мы:',
  intern: 'Зачем мне эта программа:\nЧто я уже сделал (ссылки):\nЧто увезу домой в Душанбе:',
  grant: 'Почему я:\nЧто уже сделал (ссылки):\nЧто изменится после программы:',
  job: 'Почему я подхожу под эту роль:\nТри проекта со ссылками:',
};

export const mkTrack = o => ({
  id: o.id, t: o.t, o: o.o, u: o.u, dl: o.dl, cat: o.cat, stage: 0,
  steps: STEPS[o.cat].map(s => [s, false]), draft: DRAFT[o.cat],
});

const stepHours = t => EST[t.cat]?.h ?? [];
const workLeft = t => t.steps.reduce((a, s, i) => a + (s[1] ? 0 : stepHours(t)[i] ?? 0), 0);
const nextStep = t => t.next ?? t.steps.find(s => !s[1])?.[0] ?? 'Все шаги сделаны';
const byUrgency = (a, b) => (!!a.result - !!b.result) || ((a.dl ? +new Date(a.dl) : Infinity) - (b.dl ? +new Date(b.dl) : Infinity));

export const missTally = tracks => Object.entries(
  tracks.reduce((m, t) => (t.result?.why ? { ...m, [t.result.why]: (m[t.result.why] ?? 0) + 1 } : m), {}),
).sort((a, b) => b[1] - a[1]);

export function Stages({ stage, names = false }) {
  return (
    <>
      <div className="stages">
        {STAGES.map((s, i) => (
          <i key={s}><motion.b initial={false} animate={{ scaleX: i <= stage ? 1 : 0 }} transition={{ ...SOFT, delay: i * 0.04 }} /></i>
        ))}
      </div>
      {names && <div className="stagenames">{STAGES.map((s, i) => <span key={s} className={i === stage ? 'on' : ''}>{s}</span>)}</div>}
    </>
  );
}

export function Pipeline({ tracks, now, onOpen, onTick }) {
  if (!tracks.length) return <div className="empty" style={{ position: 'relative', minHeight: 220 }}><p>Подавать нечего. Свайпни хоть что-нибудь вправо, трус.</p></div>;
  return [...tracks].sort(byUrgency).map(t => {
    const done = t.steps.filter(s => s[1]).length;
    const nxt = t.steps.findIndex(s => !s[1]);
    const canTick = !t.result && t.stage < 3 && nxt >= 0;
    const fresh = !t.result && isFresh(t, now);
    return (
      <motion.div layout key={t.id} data-hold={t.id} className="track" initial={{ opacity: 0, scaleY: 0.4 }} animate={{ opacity: 1, scaleY: 1 }} transition={SOFT}>
        <button className="topen" onClick={() => onOpen(t.id)}>
          <div className="row2"><span>{t.o}</span><span>{t.result ? (t.result.won ? 'выиграл' : 'не прошёл') : t.dl ? left(t.dl, now) : ''}</span></div>
          <h3 style={{ marginTop: 6 }}>{t.t}</h3>
          <Stages stage={t.stage} />
          <div className="row2 tnow">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={fresh ? t.now : nextStep(t)} className="tline" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING}>
                {fresh ? t.now : `${STAGES[t.stage]} · ${nextStep(t)}`}
              </motion.span>
            </AnimatePresence>
            {fresh ? <span className={`tago${isLive(t, now) ? ' live' : ''}`}>{ago(t.nowAt, now)}</span> : <span>{done}/{t.steps.length}</span>}
          </div>
        </button>
        {canTick && (
          <motion.button className="tnext" whileTap={{ scale: 0.86 }} transition={SPRING} onClick={() => onTick(t.id, nxt)} aria-label={`Сделано: ${t.steps[nxt][0]}`}>
            <I.tick />
          </motion.button>
        )}
      </motion.div>
    );
  });
}

function Outcome({ onWon, onLost }) {
  const [mode, setMode] = useState(null);
  const [prize, setPrize] = useState('');
  const [due, setDue] = useState(30);
  const wonRef = useRef(null);
  const usd = Math.round(Number(prize.replace(/\s/g, '')));
  if (!mode) {
    return (
      <div className="btnrow">
        <button className="btn" onClick={() => { haptic('select'); setMode('lost'); }}>Не прошёл</button>
        <button className="btn solid" onClick={() => { haptic('select'); setMode('won'); }}>Выиграл</button>
      </div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
      {mode === 'lost' ? (
        <>
          <div className="sec">Почему, по-честному</div>
          <div className="opt">{WHY.map(w => <button key={w} onClick={() => onLost(w)}>{w}</button>)}</div>
        </>
      ) : (
        <>
          <div className="sec">Сколько выиграл, в долларах</div>
          <input className="field" inputMode="numeric" autoFocus value={prize} onChange={e => setPrize(e.target.value.replace(/[^\d\s]/g, ''))} placeholder="1000" />
          <div className="sec">Когда обещали выплатить</div>
          <div className="opt">{DUE.map(([l, d]) => <button key={d} className={due === d ? 'on' : ''} onClick={() => { haptic('select'); setDue(d); }}>через {l}</button>)}</div>
          <button ref={wonRef} className="btn solid" style={{ width: '100%', marginTop: 16 }} disabled={!usd}
            onClick={() => onWon(usd, Date.now() + due * DAY_MS, wonRef.current)}>Записать приз</button>
        </>
      )}
      <button className="btn" style={{ width: '100%', marginTop: 10, border: 0 }} onClick={() => setMode(null)}>Назад</button>
    </motion.div>
  );
}

export function TrackSheet({ track, tracks, onClose, update, onSubmitted, onResult, onReview }) {
  const say = useSay();
  const fly = useFly();
  const slideRef = useRef(null);
  const reviewRef = useRef(null);
  if (!track) return null;
  const t = track;
  const hrs = stepHours(t);
  const todo = workLeft(t);
  const misses = missTally(tracks.filter(x => x.id !== t.id));
  const log = logOf(t);
  const live = isLive(t, Date.now());

  const toggle = i => {
    const willDo = !t.steps[i][1];
    haptic(willDo ? 'light' : 'select');
    update(t.id, x => ({ ...x, next: undefined, stage: Math.max(x.stage, 1), steps: x.steps.map((s, j) => (j === i ? [s[0], willDo] : s)) }));
    if (willDo && Math.random() < 0.5) say(rot('step', SAY.step), 1);
  };
  const submit = () => {
    fly(slideRef.current, '[data-seg=stats]', '+1 подача');
    onSubmitted();
    say(SAY.submitted, 3);
    setTimeout(() => update(t.id, x => ({ ...x, stage: 3, next: 'Ждём итог', submittedAt: Date.now() })), SUBMIT_SETTLE_MS);
  };
  const won = (usd, due, el) => {
    fly(el, '[data-tab=money]', `+$${num(usd)}`);
    tease('money');
    update(t.id, x => ({ ...x, stage: 4, result: { won: true, usd }, next: `Приз $${num(usd)}` }));
    onResult(t, usd, due);
    say(SAY.won(`$${num(usd)}`), 3);
  };
  const lost = why => {
    haptic('medium');
    update(t.id, x => ({ ...x, stage: 4, result: { won: false, why }, next: `Мимо: ${why.toLowerCase()}` }));
    onResult(t, 0);
    say(SAY.lost, 2);
  };

  return (
    <>
      <h2>{t.t}</h2>
      <div className="mute">{t.o}{t.dl ? ` · до ${fmtDl(t.dl)}` : ''}</div>
      <Stages stage={t.stage} names />
      {t.cat && t.stage < 3 && (
        <div className="workleft"><Num value={`~${Math.round(todo)} ч`} wght={860} wdth={66} /><span className="mute">работы осталось по шагам</span></div>
      )}
      {log.length > 0 && (
        <>
          <div className="sec">Что делается</div>
          <ol className="tlog">
            <AnimatePresence initial={false}>
              {log.map((e, i) => (
                <motion.li key={`${e.at}${e.t}`} layout className={i === 0 && live ? 'live' : ''}
                  initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={SOFT}>
                  <time>{ago(e.at)}</time><span>{e.t}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </>
      )}
      <div className="sec">Шаги</div>
      {t.steps.map((s, i) => (
        <motion.button key={s[0]} className={`check${s[1] ? ' done' : ''}`} onClick={() => toggle(i)} animate={{ x: s[1] ? -4 : 0 }} transition={SPRING}>
          <span className="box">
            <AnimatePresence>{s[1] && <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={SPRING}><I.tick /></motion.span>}</AnimatePresence>
          </span>
          <span className="lbl">{s[0]}</span>
          {hrs[i] != null && <span className="hrs">{hrs[i] < 1 ? `${hrs[i] * 60} мин` : `${hrs[i]} ч`}</span>}
        </motion.button>
      ))}
      {t.draft != null && (
        <>
          <div className="sec">Черновик заявки</div>
          {t.stage < 3 && misses.length > 0 && (
            <div className="lilit"><div className="slab l1"><b>Л</b><span>Прошлые проёбы: {misses.map(([w, n]) => `${w.toLowerCase()} ×${n}`).join(', ')}. Не повторяй.</span></div></div>
          )}
          <textarea className="draft" value={t.draft}
            onChange={e => { const v = e.target.value; update(t.id, x => ({ ...x, draft: v, stage: v.length > 120 ? Math.max(x.stage, 2) : x.stage })); }} />
        </>
      )}
      {t.stage < 3 && (
        <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
          {t.u && <a className="btn" style={{ textDecoration: 'none' }} href={t.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть форму</a>}
          <SlideConfirm label="Протяни, если подал" doneLabel="Подано" onConfirm={submit} btnRef={slideRef} />
        </div>
      )}
      {t.stage === 3 && <Outcome onWon={won} onLost={lost} />}
      {t.stage === 4 && t.result && (
        <div className="box2" style={{ marginTop: 18 }}>
          <div className="mute">Итог</div>
          <div className="num" style={{ fontSize: 44, fontVariationSettings: "'wght' 860, 'wdth' 66", marginTop: 6 }}>{t.result.won ? `$${num(t.result.usd)}` : 'Мимо'}</div>
          {t.result.why && <div className="mute" style={{ marginTop: 4 }}>{t.result.why}</div>}
          {!t.result.won && (
            <button ref={reviewRef} className="btn" style={{ width: '100%', marginTop: 14 }} onClick={() => onReview(t, reviewRef.current)}>
              <I.content /> Разбор проёба в канал
            </button>
          )}
        </div>
      )}
      <button className="btn" style={{ width: '100%', marginTop: 12, border: 0 }} onClick={onClose}>Закрыть</button>
    </>
  );
}

function Ribbon({ submitted, won }) {
  const slots = Math.max(RIBBON_MIN, submitted + 1);
  return (
    <div className="ribbon" aria-label={`${submitted} подач, ${won} побед`}>
      {Array.from({ length: slots }, (_, i) => (
        <motion.i key={i} className={i < won ? 'w' : i < submitted ? 's' : ''}
          initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...SPRING, delay: i * 0.025 }} />
      ))}
    </div>
  );
}

function Bars({ rows, empty }) {
  if (!rows.length) return <p className="mute">{empty}</p>;
  const most = rows[0][1];
  return rows.map(([w, n]) => (
    <div key={w} className="miss">
      <span>{w}</span>
      <i><motion.b initial={{ scaleX: 0 }} animate={{ scaleX: n / most }} transition={SOFT} /></i>
      <em>{n}</em>
    </div>
  ));
}

// Воронку считает база из треков, как бот в /stats; пока её нет, экран считает сам по тому, что видит.
export function Stats({ stats, prizesUsd: localPrizes, taken: localTaken, tracks }) {
  const misses = stats.misses ?? missTally(tracks);
  const taken = stats.taken ?? localTaken;
  const prizesUsd = stats.prizesUsd ?? localPrizes;
  const funnel = [['взял', taken], ['подал', stats.submitted], ['ждут', stats.waiting], ['взяли', stats.won]].filter(([, n]) => n != null);
  const tiles = [
    { t: 'Первая подача', got: stats.submitted >= 1 },
    { t: 'Пять подач', got: stats.submitted >= 5 },
    { t: 'Десять подач', got: stats.submitted >= 10, p: stats.submitted / 10, s: `${stats.submitted} из 10` },
    { t: 'Первая победа', got: stats.won >= 1, s: 'пока ноль' },
    { t: 'Первые $1000 призами', got: prizesUsd >= 1000, p: prizesUsd / 1000, s: `$${num(prizesUsd)} из 1 000` },
    { t: 'Взял карточку из стопки', got: taken > 0, s: taken ? `${taken} шт` : 'свайпни вправо' },
  ];
  // Реплика меняется, только когда меняются цифры.
  const line = useMemo(() => swear(rot(stats.won ? 'stats.won' : 'stats.zero', stats.won ? [
    `${stats.won} из ${stats.submitted}. Не зазнавайся, {ты}, это ещё не тенденция.`,
    `Победы есть: ${stats.won}. Можешь пару минут не считать себя лохом, {бля}.`,
  ] : [
    `${stats.submitted} подач, ноль побед. Статистика как у лотереи, только билеты ты клепаешь ночами, {ты}.`,
    `Подал ${stats.submitted} раз и ни разу не взяли. Смотри ниже, где сливаешься, {бля}.`,
  ])), [stats.won, stats.submitted]);
  return (
    <>
      <div className="funnel">
        {funnel.map(([l, n], i) => (
          <div key={l} className={i === funnel.length - 1 ? 'last' : ''}><Num value={n} /><span>{l}</span></div>
        ))}
      </div>
      <Ribbon submitted={stats.submitted} won={stats.won} />
      {prizesUsd > 0 && (
        <div className="row2" style={{ marginTop: 12 }}>
          <span>Призами ${num(prizesUsd)}</span>
          <span>{stats.paidUsd == null ? '' : stats.paidUsd >= prizesUsd ? 'всё дошло' : `дошло $${num(stats.paidUsd)}`}</span>
        </div>
      )}
      <div className="lilit" style={{ marginTop: 12 }}><div className="slab l2"><b>Л</b><span>{line}</span></div></div>
      <div className="sec">Почему мимо</div>
      <Bars rows={misses} empty="Прошлые подачи никто не разбирал. Отмечай, почему не прошёл, и тут станет видно, где ты сливаешься." />
      {stats.stalls?.length > 0 && (
        <>
          <div className="sec">Где бросаешь</div>
          <Bars rows={stats.stalls} />
        </>
      )}
      <div className="sec">Ачивки</div>
      <div className="ach">
        {tiles.map(a => (
          <motion.div key={`${a.t}${a.got}`} className={a.got ? 'got' : ''} initial={{ rotateY: a.got ? 90 : 0 }} animate={{ rotateY: 0 }} transition={SOFT}>
            <span>{a.got ? <I.tick /> : <I.lock />}</span>
            <div>
              <b>{a.t}</b>
              {a.s && <small style={{ display: 'block', marginTop: 4 }}>{a.s}</small>}
              {!a.got && a.p != null && <div className="prog"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, a.p) }} transition={SOFT} /></div>}
            </div>
          </motion.div>
        ))}
      </div>
    </>
  );
}
