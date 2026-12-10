import { setLang, useLang, useT } from './index';

/** EN | RU: the interface language; titles from the bot stay as written. */
export function LangSwitch() {
  const lang = useLang();
  const t = useT();
  return (
    <div className="lang" role="group" aria-label={t.langSwitch}>
      {(['en', 'ru'] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}
