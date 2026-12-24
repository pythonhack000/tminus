import { Phrase } from './Phrase.jsx';

const PARTS = [
  'Хочу сделать ', { id: 'what', kind: 'word', empty: 'что', ph: 'Бота, который пишет клиентов к барберу' },
  ' для ', { id: 'who', kind: 'word', empty: 'кого', ph: 'барберов без админа', optional: true },
  ', потому что ', { id: 'pain', kind: 'word', empty: 'где болит', ph: 'им звонят, пока руки в волосах', optional: true }, '.',
];
const upper1 = s => s.charAt(0).toUpperCase() + s.slice(1);

/** Своя идея одной фразой. */
export function OwnIdea({ onSave }) {
  const save = ({ what, who, pain }, el) => onSave({
    t: upper1(what.trim()), pitch: [who?.trim() && `Для ${who.trim()}.`, pain?.trim() && `Болит: ${pain.trim()}.`].filter(Boolean).join(' '),
  }, el);
  return <><h2>Своя идея</h2><Phrase parts={PARTS} save="Записать" deed="spark" onSave={save} /></>;
}
