import { useEffect, useState } from 'react';
import { TZ, SAY, dayKey } from './data.js';
import { I, LilitLine, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { opener, rot } from './lines.js';
import { buildWeek } from './week.js';
import { NEXT, storiesOf } from './content.js';
import { Desk } from './Desk.jsx';
import { DraftSheet } from './DraftSheet.jsx';
import { Links } from './Links.jsx';
import { Phrase } from './Phrase.jsx';
import { Reel } from './Reel.jsx';
import { tease } from './creature.js';
import { useNow } from '../life/useNow';

const dayName = iso => new Intl.DateTimeFormat('ru-RU', { weekday: 'long', timeZone: TZ }).format(new Date(`${iso}T12:00:00+05:00`));
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const upper1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = s => { const t = s.trim(); return t && upper1(/[.!?…]$/.test(t) ? t : `${t}.`); };
const UNPOSTED = ['Черновик', 'Готово'];
const SHOWN = 5;
const KINDS = [['Пост', 'пост'], ['Видео', 'видео'], ['Разбор', 'разбор'], ['Анонс', 'анонс']];

const BLANK = [
  'Сделаю ', { id: 'kind', kind: 'pick', empty: 'что', options: KINDS, say: v => v.toLowerCase() },
  ' про ', { id: 'about', kind: 'word', empty: 'что именно', ph: 'как я взял ноутбук на хакатоне' },
  '. Первая фраза: ', { id: 'hook', kind: 'word', empty: 'чем зацепить', ph: 'Мне сказали, что SMS никому не нужны', optional: true }, '.',
];
const storyOf = ev => [
  `${ev.who}: ${lower1(ev.what)}. Кончилось тем, что `, { id: 'result', kind: 'word', empty: 'чем', ph: 'взяли второе место и наушники', optional: true },
  '. Запомнилось: ', { id: 'quote', kind: 'word', empty: 'одна фраза оттуда', ph: 'а почему именно SMS?', optional: true }, '.',
];
const compose = (ev, { result, quote }) => [`${ev.who}: ${lower1(ev.what)}.`, result && sentence(result), quote?.trim() && `Запомнилось: «${quote.trim()}».`].filter(Boolean).join('\n');

function Stories({ list, go, onPick }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {(all ? list : list.slice(0, SHOWN)).map(ev => (
        <div key={ev.d + ev.who + ev.what} className="line">
          <span className="grow"><b>{ev.who}</b><span className="sub">{ev.what}, {dayName(ev.d)}</span></span>
          <button className="btn sm" data-deed="save" onClick={() => onPick(ev)}>{go}</button>
        </div>
      ))}
      {!all && list.length > SHOWN && <button className="btn quiet" style={{ width: '100%' }} onClick={() => { haptic('select'); setAll(true); }}>Ещё {list.length - SHOWN}</button>}
    </>
  );
}

export function Content({ st, set, act, aim }) {
  const say = useSay();
  const fly = useFly();
  const now = useNow().getTime(), today = dayKey(now);
  useOpener('content', st.greeted, set.greeted, () => {
    const week = buildWeek(st);
    return opener('content', {
      unposted: st.drafts.filter(d => UNPOSTED.includes(d.st) && d.t.trim()).length,
      today: week.find(d => d.d === today)?.e.length ?? 0,
      empty: week.filter(d => d.d >= today && !d.e.length).length,
    });
  });
  const [draftId, setDraftId] = useState(null);
  const [capture, setCapture] = useState(null);
  const [blank, setBlank] = useState(false);
  useEffect(() => { if (aim?.open) setDraftId(aim.id); }, [aim]);
  const { past, ahead } = storiesOf(st, now);

  const update = (id, patch) => {
    set.drafts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));
    act.patchDraft(id, patch);
  };
  const stage = (draft, to) => {
    haptic(to === 'Опубликовано' ? 'heavy' : 'select');
    update(draft.id, { st: to });
    if (to === 'Опубликовано') say(SAY.posted, 2);
  };
  const addDraft = (kind, t, from, st = 'Черновик') => {
    const draft = { id: crypto.randomUUID(), kind, st, t, ...from };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    haptic('medium');
    return draft.id;
  };
  const start = ({ kind, about, hook }) => {
    setBlank(false);
    const id = addDraft(kind, `${sentence(hook?.trim() ? hook : about)}\n\n`, null, 'Идея');
    setTimeout(() => setDraftId(id), 420); // пусть первая шторка сперва сложится
    say(rot('blank', ['Начало есть. Дальше пиши, как другу рассказываешь, а не как в деканат.', 'Крючок записала. Теперь мясо, {бля}, и без «всем привет».']), 1);
  };
  const tell = values => {
    const ev = capture;
    setCapture(null);
    const id = addDraft('Пост', compose(ev, values), ev.from);
    setTimeout(() => setDraftId(id), 420);
  };
  const scene = (kind, done) => {
    set.board(b => ({ ...b, scenes: [...b.scenes, { kind, at: Date.now(), title: null, cat: null }] }));
    act.did(kind, null);
    done();
  };
  const shot = () => scene('film', () => { haptic('success'); say(rot('film.shot', ['Кадр есть. Рожа твоя, искусство тоже, {бля}.', 'Снял. Ещё чуть-чуть, и это будет похоже на блог, {ты}.', 'Есть кадр. Смотреть страшно, но честно.']), 1); });
  const post = () => scene('post', () => { haptic('success'); tease('idea'); say(SAY.posted, 2); });
  const announce = ev => setDraftId(addDraft('Анонс', `${upper1(dayName(ev.d))}: ${ev.who}, ${lower1(ev.what)}.`, ev.from));

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <Reel board={st.board} now={now} onShot={shot} onPost={post} />
        <h2 className="part">Есть о чём рассказать</h2>
        <Stories list={past} go="В пост" onPick={setCapture} />
        {!past.length && <p className="mute">Всё, что было на неделе, уже в постах. Или на неделе нихуя не было.</p>}
        {ahead.length > 0 && <div className="sec">Впереди</div>}
        <Stories list={ahead} go="Анонс" onPick={announce} />
        <div className="parthead"><h2 className="part">На столе</h2><button className="btn sm" data-deed="silent" onClick={() => setBlank(true)}><I.plus /> Новый</button></div>
        <Desk drafts={st.drafts} onOpen={setDraftId} onNext={(d, el) => { if (NEXT[d.st] === 'Опубликовано') fly(el, '[data-tab=content]', 'вышел'); stage(d, NEXT[d.st]); }} />
        {!st.drafts.length && <p className="mute">Пусто, как твой канал по выходным.</p>}
      </div>
      <Sheet open={!!capture} onClose={() => setCapture(null)} label="Что было">
        {capture && <><h2>Как это было</h2><Phrase key={capture.who + capture.what} parts={storyOf(capture)} save="Собрать черновик" deed="save" onSave={tell} /></>}
      </Sheet>
      <Sheet open={blank} onClose={() => setBlank(false)} label="Новый пост">
        <h2>Новый</h2><Phrase parts={BLANK} start={{ kind: 'Пост' }} save="Начать" deed="spark" onSave={start} />
      </Sheet>
      <Sheet open={!!draftId} onClose={() => setDraftId(null)} label="Черновик" tall>
        <DraftSheet draft={st.drafts.find(d => d.id === draftId)} update={update} onStage={stage} ideas={st.ideas} notes={st.notes} links={draftId && <Links st={st} kind="draft" id={draftId} />} />
      </Sheet>
    </>
  );
}
