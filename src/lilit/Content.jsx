import { useEffect, useState } from 'react';
import { SAY, dayKey } from './data.js';
import { I, LilitLine, Sheet, haptic, useFly, useOpener, useSay } from './ui.jsx';
import { opener, rot } from './lines.js';
import { buildWeek } from './week.js';
import { NEXT } from './content.js';
import { Desk } from './Desk.jsx';
import { Diary, dayLong, dayName } from './Diary.jsx';
import { DraftSheet } from './DraftSheet.jsx';
import { useAnvil } from './Anvil.jsx';
import { Links } from './Links.jsx';
import { Phrase } from './Phrase.jsx';
import { Reel } from './Reel.jsx';
import { tease } from './creature.js';
import { useNow } from '../life/useNow';

const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
const upper1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = s => { const t = s.trim(); return t && upper1(/[.!?…]$/.test(t) ? t : `${t}.`); };
const UNPOSTED = ['Черновик', 'Готово'];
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
  const [blank, setBlank] = useState(null); // день нового поста, пустая строка: без дня
  useEffect(() => { if (aim?.open) setDraftId(aim.id); }, [aim]);
  const soon = st.week.at(-1)?.d;
  const anvil = useAnvil({ st, set, act }, draftId && { post: draftId });

  const update = (id, patch) => {
    set.drafts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));
    act.patchDraft(id, patch);
  };
  const stage = (draft, to) => {
    haptic(to === 'Опубликовано' ? 'heavy' : 'select');
    update(draft.id, to === 'Опубликовано' ? { st: to, day: today } : { st: to });
    if (to === 'Опубликовано') say(SAY.posted, 2);
  };
  const next = (draft, el) => {
    if (NEXT[draft.st] === 'Опубликовано') fly(el, '[data-tab=content]', 'вышел');
    stage(draft, NEXT[draft.st]);
  };
  const addDraft = (kind, t, from, st = 'Черновик') => {
    const draft = { id: crypto.randomUUID(), kind, st, t, ...from };
    set.drafts(ds => [draft, ...ds]);
    act.addDraft(draft);
    haptic('medium');
    return draft.id;
  };
  const start = ({ kind, about, hook }) => {
    const id = addDraft(kind, `${sentence(hook?.trim() ? hook : about)}\n\n`, blank ? { day: blank } : null, 'Идея');
    setBlank(null);
    setTimeout(() => setDraftId(id), 420); // пусть первая шторка сперва сложится
    say(rot('blank', ['Начало есть. Дальше пиши, как другу рассказываешь, а не как в деканат.', 'Крючок записала. Теперь мясо, {бля}, и без «всем привет».']), 1);
  };
  const tell = values => {
    const ev = capture;
    setCapture(null);
    const id = addDraft('Пост', compose(ev, values), { ...ev.from, day: today });
    setTimeout(() => setDraftId(id), 420);
  };
  const scene = (kind, done) => {
    set.board(b => ({ ...b, scenes: [...b.scenes, { kind, at: Date.now(), title: null, cat: null }] }));
    act.did(kind, null);
    done();
  };
  const shot = () => scene('film', () => { haptic('success'); say(rot('film.shot', ['Кадр есть. Рожа твоя, искусство тоже, {бля}.', 'Снял. Ещё чуть-чуть, и это будет похоже на блог, {ты}.', 'Есть кадр. Смотреть страшно, но честно.']), 1); });
  const post = () => scene('post', () => { haptic('success'); tease('idea'); say(SAY.posted, 2); });
  const announce = ev => setDraftId(addDraft('Анонс', `${ev.d <= soon ? upper1(dayName(ev.d)) : dayLong(ev.d)}: ${ev.who}, ${lower1(ev.what)}.`, { ...ev.from, day: today }));

  return (
    <>
      <div className="scroll">
        <LilitLine />
        <Diary st={st} now={now} onTell={ev => (ev.d > today ? announce(ev) : setCapture(ev))} onOpen={setDraftId} onNext={next} onNew={setBlank} />
        <Reel board={st.board} now={now} onShot={shot} onPost={post} />
        <div className="parthead"><h2 className="part">Посты</h2><button className="btn sm" data-deed="silent" onClick={() => setBlank('')}><I.plus /> Новый</button></div>
        <Desk drafts={st.drafts} onOpen={setDraftId} onNext={next} />
        {!st.drafts.length && <p className="mute">Пусто, как твой канал по выходным.</p>}
      </div>
      <Sheet open={!!capture} onClose={() => setCapture(null)} label="Что было">
        {capture && <><h2>Как это было</h2><Phrase key={capture.who + capture.what} parts={storyOf(capture)} save="Собрать черновик" deed="save" onSave={tell} /></>}
      </Sheet>
      <Sheet open={blank !== null} onClose={() => setBlank(null)} label="Новый пост">
        <h2>{blank ? `На ${dayLong(blank)}` : 'Новый'}</h2><Phrase parts={BLANK} start={{ kind: 'Пост' }} save="Начать" deed="spark" onSave={start} />
      </Sheet>
      <Sheet open={!!draftId} onClose={() => setDraftId(null)} label="Черновик" tall>
        <DraftSheet draft={st.drafts.find(d => d.id === draftId)} today={today} update={update} onStage={stage} anvil={anvil} ideas={st.ideas} notes={st.notes} links={draftId && <Links st={st} kind="draft" id={draftId} />} />
      </Sheet>
    </>
  );
}
