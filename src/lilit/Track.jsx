import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EST, STAGES, STEPS, ago, dueWord, fmtDl, hoursLeft, left, num, whenOf } from './data.js';
import { rot, swear } from './lines.js';
import { I, Num, SOFT, SPRING } from './ui.jsx';
import { Thumb } from './Poster.jsx';

const DAY_MS = 864e5;
const RIBBON_MIN = 10;
// Прогресс шлют Claude-сессии: шаг, закрытый меньше получаса назад, значит, что над треком пашут прямо сейчас,
// а старше суток уже не новость, и карточка снова показывает следующий шаг.
const LIVE_MS = 30 * 6e4;
export const FRESH_MS = 24 * 36e5;
export const isLive = (t, now) => !!t.now && now - t.nowAt < LIVE_MS;
export const isFresh = (t, now) => !!t.now && now - t.nowAt < FRESH_MS;
export const logOf = t => (t.log?.length ? [...t.log].sort((a, b) => b.at - a.at) : t.now ? [{ at: t.nowAt, t: t.now }] : []);

const WHY_ME = 'Почему я:\nЧто уже сделал (ссылки):\nЧто изменится после программы:';
export const DRAFT = {
  hack: 'Идея в одну строку:\nКому больно и где именно:\nЧто покажем в демо за первые 30 секунд:\nПочему это сделаем мы:',
  intern: 'Зачем мне эта программа:\nЧто я уже сделал (ссылки):\nЧто увезу домой в Душанбе:',
  school: WHY_ME,
  trip: 'Зачем мне туда:\nЧто уже сделал (ссылки):\nЧто привезу домой в Душанбе:',
  grant: WHY_ME,
  credit: 'Что строю (ссылка):\nСколько уходит сейчас и на что:\nЧто сделаю, когда дадут:',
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

export const hoursWord = h => (h < 1 ? `${h * 60} мин` : `${h} ч`);
export const stepHours = t => EST[t.cat]?.h ?? [];
export const workLeft = t => t.steps.reduce((a, s, i) => a + (s[1] ? 0 : stepHours(t)[i] ?? 0), 0);
const nextStep = t => t.next ?? t.steps.find(s => !s[1])?.[0] ?? 'Все шаги сделаны';
const byDeadline = (a, b) => (a.dl ? +new Date(a.dl) : Infinity) - (b.dl ? +new Date(b.dl) : Infinity);
const byAnswer = (a, b) => (a.resultsAt ?? Infinity) - (b.resultsAt ?? Infinity) || (b.submittedAt ?? 0) - (a.submittedAt ?? 0);
const isOver = (t, now) => !!t.dl && hoursLeft(t.dl, now) <= 0;

const answerOf = (t, now) => {
  if (t.resultsAt) return `${t.resultsAt < now ? 'молчат с ' : ''}${whenOf(t.resultsAt)}`;
  const quiet = t.submittedAt ? Math.floor((now - t.submittedAt) / DAY_MS) : 0;
  return quiet ? `${quiet} дн тихо` : '';
};
export const prizeOf = r => (r.usd ? `$${num(r.usd)}` : r.award ?? 'взяли');
/** Отправленное зовётся именем работы, а конкурс и то, через кого ушло, стоят под ним. */
export const workName = w => w.name.split(':')[0];
const nameOf = t => t.works?.map(workName).join(', ') || t.t;
const underOf = t => (t.works?.length ? t.t : [t.o, t.via && !t.o.toLowerCase().includes(t.via.toLowerCase()) && `через ${t.via}`].filter(Boolean).join(', '));

// Отправленных десятки, и карточкой достойно только то, что ещё в его руках. Остальное лежит строками.
const PILES = [
  { name: 'Взял', has: t => t.result?.won, sort: () => 0, side: t => prizeOf(t.result) },
  { name: 'Ждёшь ответа', has: t => !t.result && t.stage === 3, sort: byAnswer, side: answerOf },
  { name: 'Проспал срок', has: (t, now) => !t.result && t.stage < 3 && isOver(t, now), sort: (a, b) => byDeadline(b, a), side: t => fmtDl(t.dl) },
  { name: 'Не взяли', has: t => t.result && !t.result.won, sort: () => 0, side: () => '', under: t => [underOf(t), t.result.why?.toLowerCase()].filter(Boolean).join(', ') },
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

const HOT_H = 72;
/** Карточка отвечает на три вопроса: сколько осталось, что делать сейчас и сколько шагов позади. */
function TrackCard({ t, now, onOpen, onTick }) {
  const nxt = t.steps.findIndex(s => !s[1]), done = t.steps.filter(s => s[1]).length;
  const due = t.steps[nxt]?.[2]?.due, hot = t.dl && hoursLeft(t.dl, now) < HOT_H;
  return (
    <motion.div layout data-hold={t.id} className={`track${hot ? ' hot' : ''}`} initial={{ opacity: 0, scaleY: 0.4 }} animate={{ opacity: 1, scaleY: 1 }} transition={SOFT}>
      <button className="topen" onClick={() => onOpen(t.id)}>
        <div className="thead">
          <Thumb src={t.cover} />
          <div className="grow">
            <div className="row2"><span className="torg">{t.o}</span><b className="tleft">{t.dl ? left(t.dl, now) : 'без срока'}</b></div>
            <h3>{t.t}</h3>
          </div>
        </div>
        <div className="tnow">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={nextStep(t)} className="tline" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={SPRING}>{nextStep(t)}</motion.span>
          </AnimatePresence>
          {due && <span className={`tago${due < now ? ' late' : ''}`}>{dueWord(due, now)}</span>}
        </div>
        {t.steps.length > 0 && (
          <div className="tsteps" role="img" aria-label={`Сделано ${done} из ${t.steps.length}`}>
            {t.steps.map((s, i) => <i key={i} className={s[1] ? 'did' : i === nxt ? 'next' : ''} />)}<em>{done} из {t.steps.length}</em>
          </div>
        )}
        {isFresh(t, now) && <p className="tclaude"><b className={isLive(t, now) ? 'live' : ''}>Клод</b> {t.now}, {ago(t.nowAt, now)}</p>}
      </button>
      {nxt >= 0 && (
        <motion.button className="tnext" data-deed="step" whileTap={{ scale: 0.86 }} transition={SPRING} onClick={() => onTick(t.id, nxt)} aria-label={`Сделано: ${t.steps[nxt][0]}`}>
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
      {!mine.length && <p className="mute">Сейчас ничего не делаешь. Вообще ничего, представляешь? Возьми карточку в стопке.</p>}
      {PILES.map(p => ({ ...p, list: tracks.filter(t => p.has(t, now)).sort(p.sort) })).filter(p => p.list.length).map(p => (
        <section key={p.name}>
          <div className="sec row2"><span>{p.name}</span><span>{p.list.length}</span></div>
          {p.list.map(t => (
            <motion.button layout="position" key={t.id} data-hold={t.id} className="line row" onClick={() => onOpen(t.id)} transition={SOFT}>
              <Thumb src={t.cover} />
              <span className="grow"><b>{nameOf(t)}</b><span className="sub">{(p.under ?? underOf)(t)}</span></span><span className="amt">{p.side(t, now)}</span>
            </motion.button>
          ))}
        </section>
      ))}
    </>
  );
}

export const trackFacts = t => [`Подача «${t.t}», ${t.o}`, `Стадия: ${STAGES[t.stage].toLowerCase()}`, t.dl && `Срок: ${fmtDl(t.dl)}`, t.works?.length && `Работы: ${t.works.map(w => [workName(w), w.summary].filter(Boolean).join(', ')).join('; ')}`,
  t.steps.some(s => !s[1]) && `Осталось: ${t.steps.filter(s => !s[1]).map(s => s[0]).join('; ')}`].filter(Boolean).join('\n');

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
