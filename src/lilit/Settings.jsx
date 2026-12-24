import { useState } from 'react';
import { motion } from 'motion/react';
import { I, SPRING, haptic, useSay } from './ui.jsx';
import { rot } from './lines.js';
import { num } from './data.js';

const THEMES = [['auto', 'как в телеге'], ['light', 'светлая'], ['dark', 'тёмная']];
const ACCENTS = [['none', 'без цвета', 'var(--text)'], ['nude', 'нюд', '#E2AD94']];
// Громкость Лилит видна по самому слову: орёт жирно и широко, молчит тонко и узко.
const VOICES = [
  ['loud', 'орёт', [960, 120], 'Лезет с каждой хуйнёй. По-другому ты не шевелишься.'],
  ['quiet', 'шепчет', [380, 70], 'Один ход вечером и то, что горит. Днём не трогаю.'],
  ['mute', 'молчит', [200, 40], 'Ходы не шлю, пишу только про сроки. Вернёшь, когда соскучишься.'],
];
const RATES = [['usd', '1 $'], ['rub', '1 ₽'], ['eur', '1 €']];
// Те же пределы, что у life_settings: больше база не примет.
const PLANS = [
  ['Подать за неделю', [['hack', 'Хакатоны'], ['intern', 'Стажировки'], ['job', 'Работа'], ['grant', 'Школы и гранты']]],
  ['Сделать за неделю', [['body', 'Тело'], ['film', 'Съёмка'], ['biz', 'Клиенты'], ['money', 'Подсчёт денег']]],
];
const PLAN_MAX = 20;
const RATE_MAX = 999;
const GOAL_MAX = 1e11;
const VOICE_LINES = {
  loud: ['Наконец-то. Буду орать, пока не сделаешь, блядь.', 'Громкость на максимум. Готовь уши, засранец.'],
  quiet: ['Ладно, шепчу. Но если загорится, всё равно заору нахуй.', 'Тихий режим. Не радуйся, я всё вижу.'],
};

const parse = v => Number(String(v).replace(/\s/g, '').replace(',', '.'));
const shown = n => (!Number.isFinite(n) || n <= 0 ? '' : Number.isInteger(n) && n >= 1000 ? num(n) : String(n).replace('.', ','));

function Pick({ id, items, value, onPick, big, deed }) {
  return (
    <div className="stpick">
      {items.map(([v, label, shape]) => (
        <button key={v} className={value === v ? 'on' : ''} data-deed={deed} onClick={e => onPick(v, e)}>
          {value === v && <motion.span layoutId={`set-${id}`} className="stslab" transition={SPRING} />}
          <span className="stw" style={big && shape ? { fontVariationSettings: `'wght' ${shape[0]}, 'wdth' ${shape[1]}` } : undefined}>{label}</span>
        </button>
      ))}
    </div>
  );
}

// Число правится строкой, а в настройки уходит, когда палец ушёл из поля: без мусора на каждую цифру.
function NumField({ label, value, onCommit, suffix, max }) {
  const say = useSay();
  const [draft, setDraft] = useState(null);
  const commit = () => {
    if (draft == null) return;
    const n = parse(draft);
    setDraft(null);
    if (!Number.isFinite(n) || n <= 0 || n === value) return;
    if (n > max) { say(rot('set.max', [`${num(n)}? Ты охуел, {ты}. Тут максимум ${num(max)}.`, `Больше ${num(max)} не влезет, {бля}. Проверь, что вбил.`]), 2); return; }
    onCommit(n);
  };
  return (
    <label className="setfield">
      <span>{label}</span>
      <input className="field" inputMode="decimal" value={draft ?? shown(value)} onChange={e => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      {suffix && <i>{suffix}</i>}
    </label>
  );
}

function PerWeek({ label, value, onChange }) {
  const step = d => () => { haptic('select'); onChange(value + d); };
  return (
    <div className="line perweek">
      <span className="grow">{label}</span>
      <button className="vundo" aria-label={`${label}: меньше`} disabled={value === 0} onClick={step(-1)}><I.minus /></button>
      <span className="num">{value}</span>
      <button className="vundo" aria-label={`${label}: больше`} disabled={value === PLAN_MAX} onClick={step(1)}><I.plus /></button>
    </div>
  );
}

export function Settings({ settings, onChange }) {
  const say = useSay();
  const voice = VOICES.find(v => v[0] === settings.voice) ?? VOICES[0];
  const pickVoice = v => {
    haptic('select');
    onChange({ voice: v });
    if (VOICE_LINES[v]) say(rot(`voice.${v}`, VOICE_LINES[v]), 2);
  };
  return (
    <>
      <h2>Настройки</h2>
      {PLANS.map(([name, rows]) => (
        <div key={name}>
          <div className="sec">{name}</div>
          {rows.map(([id, label]) => (
            <PerWeek key={id} label={label} value={settings.weekPlan[id]} onChange={n => onChange({ weekPlan: { ...settings.weekPlan, [id]: n } })} />
          ))}
        </div>
      ))}

      <div className="sec">Лилит</div>
      <Pick id="voice" items={VOICES} value={voice[0]} onPick={pickVoice} big />
      <p className="sethint">{voice[3]}</p>

      <div className="sec">Тема</div>
      <Pick id="theme" deed="paint" items={THEMES} value={settings.theme} onPick={(v, e) => onChange({ theme: v }, e)} />
      <div className="opt" style={{ marginTop: 10 }}>
        {ACCENTS.map(([v, label, c]) => (
          <button key={v} className={settings.accent === v ? 'on' : ''} data-deed="paint" onClick={() => { haptic('select'); onChange({ accent: v }); }}>
            <span className="dot" style={{ background: c }} />{label}
          </button>
        ))}
      </div>

      <div className="sec">Цель по деньгам</div>
      <div className="setrow">
        <NumField label="Сколько" value={settings.goalTjs} suffix="сомони" max={GOAL_MAX} onCommit={n => onChange({ goalTjs: n })} />
        <label className="setfield">
          <span>К какому числу</span>
          <input className="field" type="date" value={settings.goalBy} onChange={e => e.target.value && onChange({ goalBy: e.target.value })} />
        </label>
      </div>

      <div className="sec">Курс к сомони</div>
      <div className="setrow three">
        {RATES.map(([k, label]) => (
          <NumField key={k} label={label} value={settings.rates?.[k]} max={RATE_MAX} onCommit={n => onChange({ rates: { [k]: n } })} />
        ))}
      </div>
      <p className="sethint">Курс сама не тяну, банки врут по-разному. Вбей, по какому реально меняешь.</p>
    </>
  );
}
