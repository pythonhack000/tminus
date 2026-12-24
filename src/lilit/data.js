export const TZ = 'Asia/Dushanbe';
// Сомони за доллар, оценка Sravni на 12.12.2026. Курс и цель из его настроек в базе приходят через configure.
import { SEASON, USD_RATE } from '../../supabase/functions/_shared/moves.ts';

export let RATE = USD_RATE;

export const num = n => Math.round(n).toLocaleString('ru-RU');
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  return m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

const fmt = opts => new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, ...opts });
export const fmtDl = iso => fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace('.', '');
const yearOf = at => fmt({ year: 'numeric' }).format(new Date(at));
export const fmtDate = iso => {
  const other = yearOf(iso) !== yearOf(Date.now());
  return fmt({ day: 'numeric', month: 'short', ...(other && { year: 'numeric' }) }).format(new Date(iso)).replace('.', '').replace(' г.', '');
};
export const dayKey = ms => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms));
// Короткое имя папки для чипов: до запятой, если это слово-два, иначе обрезка.
export const shortTitle = t => {
  const head = t.split(',')[0];
  return head.length >= 4 && head.length <= 22 ? head : t.length > 22 ? `${t.slice(0, 21)}…` : t;
};
export const fmtTime = at => fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(at));
export const whenOf = at => {
  const hm = fmtTime(at);
  if (dayKey(at) === dayKey(Date.now())) return `сегодня, ${hm}`;
  if (dayKey(at) === dayKey(Date.now() - 864e5)) return `вчера, ${hm}`;
  return fmtDate(at);
};
/** Срок словом: вышедший так и называется, ближние дни зовутся по имени. */
export const dueWord = (at, now = Date.now()) => {
  const days = Math.round((Date.parse(dayKey(at)) - Date.parse(dayKey(now))) / 864e5);
  return at < now ? 'просрочено' : days === 0 ? 'сегодня' : days === 1 ? 'завтра' : `до ${fmtDate(at)}`;
};
const MIN_MS = 6e4;
export const ago = (at, now = Date.now()) => {
  const m = Math.floor((now - at) / MIN_MS);
  if (m < 1) return 'только что';
  if (m < 60) return `${m} мин назад`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} ч назад`;
  return whenOf(at);
};

// Без дедлайна (работы часто без срока) времени не убывает.
export const hoursLeft = (iso, now = Date.now()) => (iso ? (new Date(iso) - now) / 36e5 : Infinity);
export const left = (iso, now) => {
  if (!iso) return 'без срока';
  const h = hoursLeft(iso, now);
  if (h <= 0) return 'закрыто';
  if (h < 48) return `${Math.floor(h)} ч ${String(Math.floor(h * 60) % 60).padStart(2, '0')} м`;
  return `${Math.round(h / 24)} дн`;
};

// Крупная цифра на первом экране пишется словом целиком: «8 дней», «5 часов».
export const bigLeft = h => {
  if (h < 1) return 'меньше часа';
  const [n, forms] = h < 48 ? [Math.floor(h), ['час', 'часа', 'часов']] : [Math.round(h / 24), ['день', 'дня', 'дней']];
  return `${n} ${plural(n, ...forms)}`;
};

export const dushanbeHour = () => +fmt({ hour: 'numeric', hourCycle: 'h23' }).format(new Date());

export const CATS = [
  { id: 'hack', name: 'Хакатоны' },
  { id: 'job', name: 'Работа' },
  { id: 'intern', name: 'Стажировки' },
  { id: 'grant', name: 'Гранты' },
];

const opp = (o) => ({ ...o, lead: o.usd ? '$' + num(o.usd) : o.lead, sub: o.usd ? '≈ ' + num(o.usd * RATE) + ' сомони' : o.sub });

export const OPPS = [
  opp({ id: 'codegeist', cat: 'hack', kind: 'Хакатон', t: 'Codegeist 2026', o: 'Atlassian', usd: 15000, f: ['Онлайн', 'AI, Enterprise'], dl: '2026-12-22T20:00:00Z', u: 'https://codegeist2026.devpost.com', s: 'Пятнадцать штук баксов, а ты всё пишешь «мейби». Горит же, блядь.' }),
  opp({ id: 'cern', cat: 'intern', kind: 'Стажировка', t: 'CERN Summer Student Programme 2027', o: 'CERN, для стран не из ЦЕРН', lead: 'Всё оплачено', sub: 'Женева, лето 2027', f: ['На месте', 'Физика, код'], dl: '2027-01-21T22:59:00Z', u: 'https://careers.cern/summer', s: 'Таджикистан не член ЦЕРН, это ровно твоя программа. Коллайдер, сука, ждёт.' }),
  opp({ id: 'ugrad', cat: 'grant', kind: 'Обмен', t: 'Global UGRAD 2027–2028', o: 'Посольство США в Душанбе', lead: 'Всё оплачено', sub: 'Семестр в США', f: ['Студентам из Таджикистана'], dl: '2027-01-11T18:59:00Z', u: 'https://tj.usembassy.gov/global-undergraduate-exchange-program-2027-2028', s: 'Семестр в Штатах для таджикских студентов. Это про тебя, дурень, не тупи.' }),
  opp({ id: 'forgehacks', cat: 'hack', kind: 'Хакатон', t: 'ForgeHacks December 2026', o: 'ForgeHacks', usd: 11808, f: ['Онлайн', 'Тема любая'], dl: '2026-12-27T05:00:00Z', u: 'https://forgehacks-december-2026.devpost.com', s: 'Одиннадцать восемьсот восемь. Кто-то считал до доллара, уважаю этих задротов.' }),
  opp({ id: 'rctrust', cat: 'intern', kind: 'Стажировка', t: 'RC Trust Summer Internship 2027', o: 'Research Center Trustworthy Data Science and Security', lead: 'Всё оплачено', sub: 'Германия, лето 2027', f: ['На месте', 'Безопасность, данные'], dl: '2026-12-31T22:59:00Z', u: 'https://rc-trust.ai/career/internship-program', s: 'Закрывается в новогоднюю ночь. Подай до салюта, бухой первого числа ты нихуя не подашь.' }),
  opp({ id: 'mlh', cat: 'grant', kind: 'Фелловшип', t: 'MLH Fellowship, весна 2027', o: 'Major League Hacking', lead: 'Со стипендией', sub: 'Удалённо', f: ['Опенсорс', 'Инженерия'], dl: '2027-01-04T23:59:00Z', u: 'https://fellowship.mlh.io', s: 'Удалёнка и опенсорс. Штаны можно не надевать, идеально для тебя.' }),
  opp({ id: 'kaggle', cat: 'hack', kind: 'Соревнование', t: 'Agent Harness on Physical-Engineering’s Last Exam', o: 'Kaggle и Google', usd: 400000, f: ['Онлайн', 'AI-агенты'], dl: '2027-01-05T23:59:59Z', u: 'https://kaggle.com/competitions/physical-engineerings-last-exam', s: 'Четыреста тысяч. Там Google, а у тебя восемь проёбов подряд. Но вдруг, блядь.' }),
  opp({ id: 'tbank', cat: 'intern', kind: 'Стажировка', t: 'Стажировки Т-Банка, весна 2027', o: 'Т-Банк', lead: 'Гибрид', sub: 'Россия', f: ['Бэкенд', 'Финтех'], dl: '2027-01-31T20:59:00Z', u: 'https://education.tbank.ru', s: 'Бэкенд в банке. Хоть посмотришь, как выглядят деньги, раз своих нет.' }),
  opp({ id: 'hungaricum', cat: 'grant', kind: 'Стипендия', t: 'Stipendium Hungaricum 2027/28', o: 'Tempus Public Foundation', lead: 'Всё оплачено', sub: 'Учёба в Венгрии', f: ['Полная стипендия'], dl: '2027-01-15T13:00:00Z', u: 'https://stipendiumhungaricum.hu', s: 'Венгрия платит за весь диплом. Паприка, Дунай и ни сомони из кармана.' }),
];

export const STEPS = {
  hack: ['Прочитать правила и критерии', 'Идея, которую не сделают другие', 'Репозиторий и рабочее демо', 'Видео до трёх минут', 'Текст заявки', 'Отправить'],
  intern: ['Резюме на английском', 'Мотивационное письмо', 'Рекомендация', 'Сканы документов', 'Отправить'],
  grant: ['Проверить требования', 'Эссе', 'Рекомендации', 'Документы и перевод', 'Отправить'],
  job: ['Резюме под вакансию', 'Сопроводительное', 'Отправить'],
};

// Прикидка Лилит на каждый шаг из STEPS: часы его работы и дни ожидания чужих людей (рекомендации).
export const EST = {
  hack: { h: [1, 2, 18, 3, 2, 0.5], wait: [0, 0, 0, 0, 0, 0] },
  intern: { h: [3, 4, 1, 1, 0.5], wait: [0, 0, 7, 0, 0] },
  grant: { h: [1, 6, 1, 3, 0.5], wait: [0, 0, 7, 2, 0] },
  job: { h: [2, 1, 0.5], wait: [0, 0, 0] },
};

export const STAGES = ['Взял', 'Делаю', 'Черновик', 'Подал', 'Ответ'];
export const NEEDS = {
  hack: 'идея, рабочее демо, видео и текст заявки',
  intern: 'резюме, письмо, рекомендация и сканы',
  grant: 'эссе, рекомендации и документы с переводом',
  job: 'резюме под вакансию и письмо',
};

export const SEED_TRACKS = [
  { id: 'safeway', t: 'SafeWay', o: 'МОМ, проектная защита', kind: 'hack', stage: 4, folder: 'safeway', next: '2 место, наушники', result: { won: true, usd: 0, award: '2 место, наушники' }, works: [{ name: 'SafeWay', summary: 'Проверяет объявления о работе за границей', url: 'https://safeway-vert.vercel.app' }], steps: [['Код заморожен', true], ['Презентация на трёх языках', true], ['Выступить на защите', true]] },
  { id: 'ooaw', t: 'Open Agentic Web Challenge', o: 'Devpost', kind: 'hack', stage: 2, folder: 'one-of-me', dl: '2027-01-11T16:00:00Z', works: [], steps: [['Подними сайт', true], ['Запиши видео своим голосом', false, { note: 'Две минуты: сайт, чат и вопрос от чужого агента', due: Date.parse('2026-12-28T13:00:00Z') }], ['Нажми Submit', false, { due: Date.parse('2027-01-10T13:00:00Z') }]] },
  { id: 'reddit', t: 'Reddit Game of the Day', o: 'Reddit', kind: 'hack', stage: 3, folder: 'reddit-daily', submittedAt: Date.parse('2026-11-26T10:00:00Z'), works: [{ name: 'Crumple', summary: 'Один бросок в день', url: 'https://devpost.com/software/crumple-jt0oi9' }, { name: 'Feudlands', summary: 'Война за рисованные острова', url: 'https://devpost.com/software/feudlands' }], steps: [['Отправь обе игры', true]] },
];

export const SAY = {
  yes: ['Взяла. Черновик к утру, а ты не съёбывай.', 'Ладно, подаю. Убери телефон и держи кулаки.', 'Беру. Проебём, припомню до пенсии.', 'Записала. Девятая попытка, сука, давай уже.', 'В подачу. Шаги видишь? Вот и иди по ним, {бля}.', 'Беру. Теперь это твоя проблема, хотя кого я наёбываю, моя.'],
  no: ['Нахуй. Следующий.', 'В помойку, там ей и место.', 'Мимо. Не трать мои нервы.', 'Отбой. Я и не хотела.', 'Пропускаем. Ты бы всё равно не успел, {ты}.', 'Нахер. Мне за тебя не стыдно, мне с тобой скучно.'],
  undo: 'Передумал? Ладно, верну, {ты}.',
  later: ['Отложила. Вернётся, когда будет пора.', 'Потом так потом. Я напомню, не ссы.', 'Отложила. Не думай, что забуду, я злопамятная, {бля}.'],
  against: ['Против меня? Ладно, твои похороны.', 'Я сказала другое. Запомню.', 'Споришь с цифрами. Смело и тупо.', 'Наперекор мне? Посмотрим, кто будет реветь в дедлайн, {бля}.'],
  clear: 'Стопку разгрёб. Теперь иди пиши заявки, а не листай, {ты}.',
  job: 'Работы сегодня ноль. Дело не в тебе, база пустая, {бля}.',
  step: ['Галочка. Ещё пару, и я тебя зауважаю.', 'Сделал? Не пизди мне.', 'Плюс шаг. Видишь, можешь, когда не ноешь.', 'Ещё шаг. Так, глядишь, и подашь, {бля}.'],
  submitted: 'Подал. Наконец-то, {бля}. Теперь молись.',
  won: (s) => `Выиграл ${s}? Иди сюда, я тебя поцелую. В щёку, не мечтай.`,
  taken: 'Взяли! Тебя, {ты}, взяли. Сядь и прочитай это ещё раз, {бля}.',
  lost: 'Не прошёл. Похуй, {ты}, девятый раз тоже не последний.',
  income: (s) => `Плюс ${s}. Не трать на шаурму, {ты}, у нас цель.`,
  invest: 'Вложил. Посмотрим, кто из нас умнее, ты или рынок, {бля}.',
  noInvest: 'Вложений ноль. Деньги лежат и тупеют, как ты на парах.',
  idea: 'Три записи про одно и то же. Всё, это идея, {ты}, хватит срать голосовыми.',
  copied: 'Скопировала. Вставляй и не правь, {ты}, я лучше пишу.',
  posted: 'Опубликовал. Посмотрим, кто кроме мамы лайкнет, {бля}.',
};

const at = iso => new Date(`${iso}+05:00`).getTime();
export const NOTES = [
  { id: 'n1', type: 'voice', dur: 41, at: at('2026-12-21T02:14:00'), t: 'Бот в телеге: кидаю гс, фотки, текст, а он сам раскладывает по идеям.', idea: 'lilit' },
  { id: 'n2', type: 'text', at: at('2026-12-21T02:20:00'), t: 'Подача хакатонов с телефона, чтоб за комп не садиться.', idea: 'phone' },
  { id: 'n3', type: 'voice', dur: 23, at: at('2026-12-20T23:40:00'), t: 'Жизнь как игра. Ачивки по жизни.', cluster: true },
  { id: 'n4', type: 'voice', dur: 37, at: at('2026-12-19T01:10:00'), t: 'Достижения: подал, прошёл, первая зарплата. Чтоб было видно, что двигаюсь.', cluster: true },
  { id: 'n5', type: 'text', at: at('2026-12-18T22:05:00'), t: 'Ачивка за каждую подачу, даже если проебал.', cluster: true },
  { id: 'n6', type: 'photo', at: at('2026-12-17T19:30:00'), t: 'Блог и видео про то, как строим Swarm.', idea: 'swarm' },
];

// words: слова, по которым запись узнаёт свою папку, кроме слов из названия и прошлых записей.
export const IDEAS = [
  { id: 'lilit', t: 'Лилит, приложение для всей жизни', st: 'строю', asked: 4, yes: 3, words: ['лилит', 'бот', 'телега', 'папка', 'раскладывать', 'материться', 'вкладка', 'атлас', 'приложуха'] },
  { id: 'phone', t: 'Подача хакатонов с телефона', st: 'строю', asked: 4, yes: 3, words: ['подача', 'телефон', 'форма', 'заявка', 'девпост', 'хакатон'] },
  { id: 'one', t: 'One of Me', st: 'строю', asked: 0, yes: 0, project: 'one-of-me', pitch: 'Сайт с чатом, который отвечает от твоего имени чужим ИИ-агентам.', state: 'Сайт работает, репозиторий открыт.', next: 'Запиши видео своим голосом', blocker: 'нет видео с твоим голосом', at: at('2026-12-23T21:35:00'), words: ['агент'] },
  { id: 'crumple', t: 'Crumple', st: 'запущено', asked: 0, yes: 0, project: 'reddit-daily.crumple', pitch: 'Один бросок в день, нарисованный шариковой ручкой.', state: 'Подан на Reddit Game of the Day.', live: 'https://devpost.com/software/crumple-jt0oi9', at: at('2026-11-26T15:00:00'), words: ['бросок'] },
  { id: 'swarm', t: 'Блог о том, как строим Swarm', st: 'искра', asked: 0, yes: 0, words: ['swarm', 'блог', 'видео', 'снять', 'канал', 'рилсы'] },
];
export const GAME_IDEA = { id: 'game', t: 'Жизнь как игра: ачивки за подачи и победы', st: 'искра', asked: 0, yes: 0, words: ['ачивка', 'игра', 'достижение', 'уровень', 'награда'] };

export const WEEK = [
  { d: '2026-12-21', e: [['water-hack', 'Бот здоровается на трёх языках, жителям уходят автоответы'], ['SafeWay', 'Код заморожен до защиты, Алиф Банку ушёл ответ по пилоту'], ['safeway-pitch', 'Презентация на трёх языках, видео без рывков']] },
  { d: '2026-12-22', e: [] },
  { d: '2026-12-23', e: [['SafeWay', 'Защита перед жюри МОМ']] },
  { d: '2026-12-24', e: [] },
  { d: '2026-12-25', e: [] },
  { d: '2026-12-26', e: [] },
  { d: '2026-12-27', e: [['ForgeHacks', 'Дедлайн подачи, 10:00 по Душанбе']] },
];

export const DRAFTS = [
  { id: 'post', kind: 'Пост', st: 'Черновик', t: 'Понедельник: бот на трёх языках, питч на трёх языках, код SafeWay заморожен. Побед пока ноль, в среду защищаю SafeWay перед жюри МОМ.' },
  { id: 'video', kind: 'Видео', st: 'Идея', t: 'Минута из кровати: как я довожу хакатон в час ночи.' },
];

export const STREAMS = ['Swarm', 'Призы', 'Работа', 'Вложения'];

// Пример: настоящие доходы придут из базы, пока таких записей нет.
export const SEED_INCOMES = [
  { id: 'i1', stream: 'Swarm', tjs: 1500, date: '2026-12-08', note: 'сайт для кофейни' },
  { id: 'i2', stream: 'Призы', tjs: 300 * RATE, date: '2026-12-14', note: 'приз джема, $300' },
];

export let GOAL = { tjs: SEASON.tjs, by: `${SEASON.by}T00:00:00+05:00` };

export function configure({ rate, goal }) {
  RATE = rate;
  GOAL = goal;
}

export const STATS = { submitted: 8, won: 0 };
