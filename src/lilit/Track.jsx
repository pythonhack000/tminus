import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EST, SAY, STAGES, STEPS, ago, dueWord, fmtDl, hoursLeft, left, num, whenOf } from './data.js';
import { rot, swear } from './lines.js';
import { I, Num, SOFT, SPRING, haptic, useFly, useSay } from './ui.jsx';
import { SlideConfirm } from './controls.jsx';
import { tease } from './creature.js';
import { Ask } from './Ask.jsx';

const WHY = ['Слабая идея', 'Сырое демо', 'Плохое видео', 'Текст не дотянул', 'Соперники сильнее', 'Хуй знает'];
const WHY_JOB = ['Мало опыта', 'Резюме не зацепило', 'Страна или виза', 'Взяли другого', 'Молча', 'Хуй знает'];
const DUE = [['2 недели', 14], ['месяц', 30], ['3 месяца', 90]];
const DAY_MS = 864e5;
const SUBMIT_SETTLE_MS = 700;
// Дальше пары строк черновик уже считается начатым.
const DRAFT_MIN = 120;
const RIBBON_MIN = 10;
// Прогресс шлют Claude-сессии: шаг, закрытый меньше получаса назад, значит, что над треком пашут прямо сейчас,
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
  id: o.id, t: o.t, o: o.o, u: o.u, dl: o.dl, cat: o.cat, kind: o.cat, stage: 0, works: [],
  steps: STEPS[o.cat].map(s => [s, false]), draft: DRAFT[o.cat],
});

/** Шаг закрыт или открыт обратно; подробность и срок остаются при нём. */
export const tickStep = (t, i, done) => ({
  ...t, next: undefined, stage: Math.max(t.stage, 1),
  steps: t.steps.map((s, j) => (j === i ? [s[0], done, { note: s[2]?.note, due: s[2]?.due }] : s)),
});

const stepHours = t => EST[t.cat]?.h ?? [];
const workLeft = t => t.steps.reduce((a, s, i) => a + (s[1] ? 0 : stepHours(t)[i] ?? 0), 0);
const nextStep = t => t.next ?? t.steps.find(s => !s[1])?.[0] ?? 'Все шаги сделаны';
const byDeadline = (a, b) => (a.dl ? +new Date(a.dl) : Infinity) - (b.dl ? +new Date(b.dl) : Infinity);
const byAnswer = (a, b) => (a.resultsAt ?? Infinity) - (b.resultsAt ?? Infinity) || (b.submittedAt ?? 0) - (a.submittedAt ?? 0);
const isOver = (t, now) => !!t.dl && hoursLeft(t.dl, now) <= 0;

const answerOf = (t, now) => {
  if (t.resultsAt) return `${t.resultsAt < now ? 'молчат с ' : ''}${whenOf(t.resultsAt)}`;
  const quiet = t.submittedAt ? Math.floor((now - t.submittedAt) / DAY_MS) : 0;
  return quiet ? `${quiet} дн тихо` : '';
};
const prizeOf = r => (r.usd ? `$${num(r.usd)}` : r.award ?? 'взяли');
/** Отправленное зовётся именем работы, а конкурс и то, через кого ушло, стоят под ним. */
const workName = w => w.name.split(':')[0];
const nameOf = t => t.works?.map(workName).join(', ') || t.t;
const underOf = t => (t.works?.length ? t.t : [t.o, t.via && !t.o.toLowerCase().includes(t.via.toLowerCase()) && `через ${t.via}`].filter(Boolean).join(', '));

// Отправленных десятки, и карточкой достойно только то, что ещё в его руках. Остальное лежит строками.
const PILES = [
  { name: 'Взял', has: t => t.result?.won, sort: () => 0, side: t => prizeOf(t.result) },
  { name: 'Ждёшь ответа', has: t => !t.result && t.stage === 3, sort: byAnswer, side: answerOf },
  { name: 'Проспал срок', has: (t, now) => !t.result && t.stage < 3 && isOver(t, now), sort: (a, b) => byDeadline(b, a), side: t => fmtDl(t.dl) },
  { name: 'Мимо', has: t => t.result && !t.result.won, sort: () => 0, side: () => '', under: t => [underOf(t), t.result.why?.toLowerCase()].filter(Boolean).join(', ') },
];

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

function TrackCard({ t, now, onOpen, onTick }) {
  const nxt = t.steps.findIndex(s => !s[1]);
  const due = t.steps[nxt]?.[2]?.due;
  const fresh = isFresh(t, now);
  return (
    <motion.div layout data-hold={t.id} className="track" initial={{ opacity: 0, scaleY: 0.4 }} animate={{ opacity: 1, scaleY: 1 }} transition={SOFT}>
      <button className="topen" onClick={() => onOpen(t.id)}>
        <div className="row2"><span>{t.o}</span><span className="left">{t.dl ? left(t.dl, now) : ''}</span></div>
        <h3 style={{ marginTop: 6 }}>{t.t}</h3>
        <Stages stage={t.stage} />
        <div className="row2 tnow">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={fresh ? t.now : nextStep(t)} className="tline" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING}>
              {fresh ? t.now : nextStep(t)}
            </motion.span>
          </AnimatePresence>
          {fresh ? <span className={`tago${isLive(t, now) ? ' live' : ''}`}>{ago(t.nowAt, now)}</span> : due && <span className={`tago${due < now ? ' late' : ''}`}>{dueWord(due, now)}</span>}
        </div>
      </button>
      {nxt >= 0 && (
        <motion.button className="tnext" whileTap={{ scale: 0.86 }} transition={SPRING} onClick={() => onTick(t.id, nxt)} aria-label={`Сделано: ${t.steps[nxt][0]}`}>
          <I.tick />
        </motion.button>
      )}
    </motion.div>
  );
}

export function Pipeline({ tracks, now, onOpen, onTick }) {
  if (!tracks.length) return <div className="empty" style={{ position: 'relative', minHeight: 220 }}><p>Подавать нечего. Свайпни хоть что-нибудь вправо, трус.</p></div>;
  const mine = tracks.filter(t => !t.result && t.stage < 3 && !isOver(t, now)).sort(byDeadline);
  return (
    <>
      {mine.map(t => <TrackCard key={t.id} t={t} now={now} onOpen={onOpen} onTick={onTick} />)}
      {!mine.length && <p className="mute">Сейчас ничего не делаешь. Вообще ничего, представляешь?</p>}
      {PILES.map(p => ({ ...p, list: tracks.filter(t => p.has(t, now)).sort(p.sort) })).filter(p => p.list.length).map(p => (
        <section key={p.name}>
          <div className="sec row2"><span>{p.name}</span><span>{p.list.length}</span></div>
          {p.list.map(t => (
            <motion.button layout="position" key={t.id} data-hold={t.id} className="line row" onClick={() => onOpen(t.id)} transition={SOFT}>
              <span className="grow"><b>{nameOf(t)}</b><span className="sub">{(p.under ?? underOf)(t)}</span></span><span className="amt">{p.side(t, now)}</span>
            </motion.button>
          ))}
        </section>
      ))}
    </>
  );
}

function Reasons({ kind, onPick }) {
  return <div className="opt">{(kind === 'job' ? WHY_JOB : WHY).map(w => <button key={w} data-deed="lost" onClick={() => onPick(w)}>{w}</button>)}</div>;
}

function Draft({ t, misses, update }) {
  const [open, setOpen] = useState(!!t.draft);
  const write = v => update(t.id, x => ({ ...x, draft: v, stage: v.length > DRAFT_MIN ? Math.max(x.stage, 2) : x.stage }));
  if (!open) {
    return t.stage < 3 && (
      <button className="btn" style={{ width: '100%', marginTop: 20 }} onClick={() => { haptic('select'); setOpen(true); update(t.id, x => ({ ...x, draft: DRAFT[x.kind] })); }}>
        <I.text /> Начать черновик
      </button>
    );
  }
  return (
    <>
      <div className="sec">Черновик заявки</div>
      {t.stage < 3 && misses.length > 0 && (
        <div className="lilit"><div className="slab l1"><b>Л</b><span>Прошлые проёбы: {misses.map(([w, n]) => `${w.toLowerCase()} ×${n}`).join(', ')}. Не повторяй.</span></div></div>
      )}
      <textarea className="draft" value={t.draft} onChange={e => write(e.target.value)} />
    </>
  );
}

function Outcome({ kind, onWon, onLost }) {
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
          <Reasons kind={kind} onPick={onLost} />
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

const QUICK = ['С чего начать сегодня?', 'Чем их зацепить?', 'Где я проебусь?'];
export const trackFacts = t => [`Подача «${t.t}», ${t.o}`, `Стадия: ${STAGES[t.stage].toLowerCase()}`, t.dl && `Срок: ${fmtDl(t.dl)}`, t.works?.length && `Работы: ${t.works.map(w => [workName(w), w.summary].filter(Boolean).join(', ')).join('; ')}`,
  t.steps.some(s => !s[1]) && `Осталось: ${t.steps.filter(s => !s[1]).map(s => s[0]).join('; ')}`].filter(Boolean).join('\n');

export function TrackSheet({ track, tracks, own, works, links, onClose, update, onSubmitted, onResult, onReview }) {
  const say = useSay();
  const fly = useFly();
  const slideRef = useRef(null);
  const reviewRef = useRef(null);
  if (!track) return null;
  const t = track;
  const hrs = stepHours(t);
  const todo = workLeft(t);
  const misses = missTally(tracks.filter(x => x.id !== t.id));
  const now = Date.now(), live = isLive(t, now);
  const log = isFresh(t, now) ? logOf(t).filter(e => now - e.at < FRESH_MS) : [];

  const toggle = i => {
    const willDo = !t.steps[i][1];
    haptic(willDo ? 'light' : 'select');
    update(t.id, x => tickStep(x, i, willDo));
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
      <div className="mute">{[t.o, t.stage === 3 && t.resultsAt ? `ответят ${whenOf(t.resultsAt)}` : t.dl && `до ${fmtDl(t.dl)}`].filter(Boolean).join(' · ')}</div>
      <Stages stage={t.stage} names />
      {t.cat && t.stage < 3 && (
        <div className="workleft"><Num value={`~${Math.round(todo)} ч`} wght={860} wdth={66} /><span className="mute">работы осталось по шагам</span></div>
      )}
      {log.length > 0 && (
        <>
          <div className="sec">Сделано за сутки</div>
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
      {works.map(w => (
        <a key={w.name} className="line row" href={w.url} target="_blank" rel="noopener noreferrer">
          <span className="grow"><b>{workName(w)}</b><span className="sub">{w.summary}</span></span>{w.url && <I.link />}
        </a>
      ))}
      <Ask about={t.id} facts={trackFacts(t)} quick={QUICK} />
      {links}
      {t.steps.length > 0 && <div className="sec">Шаги</div>}
      {t.steps.map((s, i) => (
        <motion.button key={i} className={`check${s[1] ? ' done' : ''}`} onClick={() => toggle(i)} animate={{ x: s[1] ? -4 : 0 }} transition={SPRING}>
          <span className="box">
            <AnimatePresence>{s[1] && <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={SPRING}><I.tick /></motion.span>}</AnimatePresence>
          </span>
          <span className="lbl">{s[0]}{!s[1] && s[2]?.note && <small>{s[2].note}</small>}</span>
          {hrs[i] != null ? <span className="hrs">{hrs[i] < 1 ? `${hrs[i] * 60} мин` : `${hrs[i]} ч`}</span>
            : !s[1] && s[2]?.due && <span className={`hrs${s[2].due < now ? ' late' : ''}`}>{dueWord(s[2].due, now)}</span>}
        </motion.button>
      ))}
      <Draft t={t} misses={misses} update={update} />
      {t.stage < 3 && (
        <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
          {t.u && !own && <a className="btn" style={{ textDecoration: 'none' }} href={t.u} target="_blank" rel="noopener noreferrer"><I.link /> Открыть форму</a>}
          <SlideConfirm label={own ? 'Протяни, если запустил' : 'Протяни, если подал'} doneLabel={own ? 'Запущено' : 'Подано'} onConfirm={submit} btnRef={slideRef} />
        </div>
      )}
      {t.stage === 3 && <Outcome kind={t.kind} onWon={won} onLost={lost} />}
      {t.stage === 4 && t.result && (
        <div className="box2" style={{ marginTop: 18 }}>
          <div className="num" style={{ fontSize: 44, fontVariationSettings: "'wght' 860, 'wdth' 66" }}>{t.result.won ? prizeOf(t.result) : 'Мимо'}</div>
          {t.result.why && <div className="mute" style={{ marginTop: 6 }}>{t.result.why}</div>}
          {!t.result.won && !t.result.why && (
            <>
              <p className="mute" style={{ margin: '8px 0 12px' }}>Почему, по-честному?</p>
              <Reasons kind={t.kind} onPick={why => { haptic('medium'); update(t.id, x => ({ ...x, result: { won: false, why }, next: `Мимо: ${why.toLowerCase()}` })); }} />
            </>
          )}
          {!t.result.won && t.result.why && (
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
    { t: 'Первая победа', got: stats.won >= 1, s: stats.won ? '' : 'пока ноль' },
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
