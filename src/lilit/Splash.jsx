// Первый кадр рисует life.html, пока скрипт едет, и этот занимает его место. Слово растягивается по мере того, как приходят данные.
const NARROW = 25, WIDE = 100;

export function Splash({ loaded = 0, children }) {
  return (
    <main className="splash" aria-busy={!children}>
      <img src={`${import.meta.env.BASE_URL}ebatoria.png`} alt="" width="148" height="148" />
      <b aria-label="Ебатория" style={{ fontVariationSettings: `'wght' 900, 'wdth' ${NARROW + (WIDE - NARROW) * loaded}` }}>Ебатория</b>
      {children && <p>{children}</p>}
    </main>
  );
}
