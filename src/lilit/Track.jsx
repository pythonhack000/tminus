import { motion } from 'motion/react';
import { EST, STAGES, STEPS, ago, dueWord, fmtDl, hoursLeft, left } from './data.js';
import { nameOf, workName } from './answers.js';
import { I, SOFT, SPRING } from './ui.jsx';
import { Thumb } from './Poster.jsx';
import { Roll } from './Roll.jsx';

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
  id: o.id, t: o.t, o: o.o, u: o.u, dl: o.dl, cat: o.cat, kind: o.cat, heap: o.heap, stage: 0, works: [],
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
const isOver = (t, now) => !!t.dl && hoursLeft(t.dl, now) <= 0;

const underOf = t => (t.works?.length ? t.t : [t.o, t.via && !t.o.toLowerCase().includes(t.via.toLowerCase()) && `через ${t.via}`].filter(Boolean).join(', '));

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
function TrackCard({ t, forged, now, onOpen, onTick }) {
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
          <Roll as="span" at={nextStep(t)}><span className="tline">{nextStep(t)}</span></Roll>
          {due && <span className={`tago${due < now ? ' late' : ''}`}>{dueWord(due, now)}</span>}
        </div>
        {t.steps.length > 0 && (
          <div className="tsteps" role="img" aria-label={`Сделано ${done} из ${t.steps.length}`}>
            {t.steps.map((s, i) => <i key={i} className={s[1] ? 'did' : i === nxt ? 'next' : ''} />)}<em>{done} из {t.steps.length}</em>
          </div>
        )}
        {forged ? <p className="tclaude"><b>Кузня</b> {forged}</p>
          : isFresh(t, now) && <p className="tclaude"><b className={isLive(t, now) ? 'live' : ''}>Клод</b> {t.now}, {ago(t.nowAt, now)}</p>}
      </button>
      {nxt >= 0 && (
        <motion.button className="tnext" data-deed="step" whileTap={{ scale: 0.86 }} transition={SPRING} onClick={() => onTick(t.id, nxt)} aria-label={`Сделано: ${t.steps[nxt][0]}`}>
          <I.tick />
        </motion.button>
      )}
    </motion.div>
  );
}

/** То, что ещё в его руках, карточками, и сроки, которые он проспал, строками. Отправленное живёт в «Ответах». */
export function Pipeline({ tracks, forged, now, onOpen, onTick }) {
  const held = tracks.filter(t => !t.result && t.stage < 3);
  const mine = held.filter(t => !isOver(t, now)).sort(byDeadline), slept = held.filter(t => isOver(t, now)).sort((a, b) => byDeadline(b, a));
  return (
    <>
      {mine.map(t => <TrackCard key={t.id} t={t} forged={forged(t)} now={now} onOpen={onOpen} onTick={onTick} />)}
      {!mine.length && <p className="mute">Тут в руках пусто. Возьми карточку в стопке, трус.</p>}
      {slept.length > 0 && <div className="sec row2"><span>Проспал срок</span><span>{slept.length}</span></div>}
      {slept.map(t => (
        <motion.button layout="position" key={t.id} data-hold={t.id} className="line row" onClick={() => onOpen(t.id)} transition={SOFT}>
          <Thumb src={t.cover} />
          <span className="grow"><b>{nameOf(t)}</b><span className="sub">{underOf(t)}</span></span><span className="amt">{fmtDl(t.dl)}</span>
        </motion.button>
      ))}
    </>
  );
}

export const trackFacts = t => [`Подача «${t.t}», ${t.o}`, `Стадия: ${STAGES[t.stage].toLowerCase()}`, t.dl && `Срок: ${fmtDl(t.dl)}`, t.works?.length && `Работы: ${t.works.map(w => [workName(w), w.summary].filter(Boolean).join(', ')).join('; ')}`,
  t.steps.some(s => !s[1]) && `Осталось: ${t.steps.filter(s => !s[1]).map(s => s[0]).join('; ')}`].filter(Boolean).join('\n');
