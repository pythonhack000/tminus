// Жижа грузится позже приложения, а на слабом телефоне может не появиться вовсе. Остальные зовут её отсюда и не ждут.
let being = null;
export const settle = next => { being = next; };
export const hush = muted => { being?.mute(muted); };
// what: имя из goo/deeds.js. Кнопки она видит сама, сюда идёт то, что по кнопке не узнать.
export const tease = what => { being?.tease(what); being?.onDeed?.(what); };
// То же, но не по его кнопке, а с другого экрана: дальше не передаётся.
export const stir = what => { being?.tease(what); };
// Вернулась с другого экрана.
export const home = () => { being?.home?.(); };
// Показать, где горит: сама откроет вкладку и сожмёт карточку. false: её нет или она молчит, открывай без неё.
export const show = what => being?.show(what) ?? false;
export const mouth = (text, level) => { being?.say(text, level); };
// Где она сейчас на экране, или null, когда её не видно.
export const where = () => being?.where() ?? null;
// Залезть на карточку: следующее она сделает на ней.
export const mount = el => { being?.mount?.(el); };
// Сыграть то, о чём он попросил, до конца. about: час для напоминания. Не может, так и ждать нечего.
const ACTS_MS = 9000;
export const enact = (what, about) => new Promise(done => {
  const lost = setTimeout(done, ACTS_MS), over = () => { clearTimeout(lost); done(); };
  if (!being?.enact?.(what, about, over)) over();
});
// Швырнуть кадр: { from, to, put, landed }, точки экрана. false: руки заняты или её нет, кидай сам.
export const carry = what => being?.carry(what) ?? false;
// Вычеркнуть строку: at(доля) точка на ней, put(доля) рисует черту. false: проводи черту сам.
export const cross = what => being?.cross(what) ?? false;
// Дёрнуть за вещь: at(сила) где держит, put(сила) двигает её. false: не до того, тогда и не надо.
export const tug = what => being?.tug(what) ?? false;
export const swallow = () => { being?.swallow(); };
// Окно сложилось обратно: сидит на этом месте, так её тряхнёт.
export const nudge = el => { being?.nudge?.(el); };
// Он говорит в приложение, вот так громко (0..1): она дрожит от голоса и тянется туда, где он говорит.
export const hear = (level, at) => { being?.hear?.(level, at); };
// Слушает она: how это held, пока он держит её пальцем, free после тычка и drop, если передумал. Кто пишет звук, тот и подписывается.
let ears = null;
export const onListen = start => { ears = start; return () => { if (ears === start) ears = null; }; };
export const listen = how => ears?.(how) ?? false;
