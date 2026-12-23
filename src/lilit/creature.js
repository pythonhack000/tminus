// Жижа грузится позже приложения, а на слабом телефоне может не появиться вовсе. Остальные зовут её отсюда и не ждут.
let being = null;
export const settle = next => { being = next; };
export const hush = muted => { being?.mute(muted); };
// what: right, left, later, money, tab
export const tease = what => { being?.tease(what); };
// Показать, где горит: сама откроет вкладку и сожмёт карточку. false: её нет или она молчит, открывай без неё.
export const show = what => being?.show(what) ?? false;
export const mouth = (text, level) => { being?.say(text, level); };
