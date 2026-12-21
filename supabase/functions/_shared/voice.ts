// Every line the life app and its bot say to him. Lilith's voice: his secretary, rude, uncensored, and
// every jab built from his own numbers. A cleaner voice for other people is another object of the same
// type passed in place of LILITH; nothing else in the code holds user-facing text.
import type { Pile } from './today.ts';

const ru = new Intl.PluralRules('ru');
/** Russian plural: one, few, many (1 заметка, 2 заметки, 5 заметок). */
export function plural(n: number, one: string, few: string, many: string): string {
  const form = ru.select(n);
  return form === 'one' ? one : form === 'few' ? few : many;
}

/** Same line all day, a different one tomorrow: picked by the day, not by chance on every render. */
export function pickBy(seed: string, variants: readonly string[]): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return variants[Math.abs(h) % variants.length];
}

export type Score = { submitted: number; replied: number; won: number };

export const LILITH = {
  piles: {
    names: { hack: 'Хакатоны', job: 'Работа', intern: 'Стажировки', school: 'Школы и курсы', grant: 'Гранты' } as Record<Pile, string>,
    empty: {
      hack: 'Хакатонов, куда тебя реально пустят, сегодня нет. Не реви, завтра подвезут.',
      job: 'Годной работы нет. Фронтенд-хуйню я выкинула сама, не благодари.',
      intern: 'Стажировок нет. Все хотят опыт, никто не хочет его давать, классика, блядь.',
      school: 'Школ и курсов нет. Учись пока на своих ошибках, их у тебя дохуя.',
      grant: 'Грантов нет. Деньги сегодня раздают кому-то другому, пидорасы.',
    } as Record<Pile, string>,
    done: ['Эту добил. Дальше.', 'Стопка пустая. Не верю, но ладно.', 'Разобрал. Можешь гордиться секунды три.'],
    route: { plan: 'в план', queue: 'в очередь заявок' },
  },

  today: {
    nothing: 'Сегодня свайпать нечего. Редкий день, когда мир от тебя нихуя не хочет. Иди код пиши.',
    count: (n: number) =>
      `${n} ${plural(n, 'штука', 'штуки', 'штук')} на сегодня. Разгреби утром, а не как обычно, в полночь с красными глазами.`,
    burning: (title: string, hours: number) =>
      `«${title}» сгорает через ${hours} ч. Ты, конечно, опять всё сделаешь в последний момент, но хоть глянь, блядь.`,
    done: 'Всё разобрал. Охуеть. Запишу в календарь как чудо.',
  },

  score: (s: Score) => {
    if (s.submitted === 0) return 'Подач ноль. Радар не для того, чтобы на него дрочить.';
    if (s.won === 0) {
      return `${s.submitted} ${plural(s.submitted, 'подача', 'подачи', 'подач')}, побед ноль. `
        + (s.replied ? `Ответили ${s.replied}, уже не совсем в пустоту орёшь.` : 'Статистика как у лотереи, только билеты ты клепаешь ночами.');
    }
    return `${s.won} ${plural(s.won, 'победа', 'победы', 'побед')} из ${s.submitted}. Не расслабляйся, это ещё не тенденция.`;
  },

  swipe: {
    took: { plan: (t: string) => `«${t}» в план. Шаги распишу, а ты не забудь, что они существуют.`,
            queue: (t: string) => `«${t}» в очередь заявок. В воскресенье спрошу, отправил или опять «завтра».` },
    skipped: ['Нахуй.', 'Мимо, и правильно.', 'Выкинула. Не вернётся, даже не проси.', 'В пизду, следующая.'],
    undone: (t: string) => `Ладно, «${t}» вернула. Определись уже, сука.`,
    undo: 'Вернуть',
    take: 'Беру',
    skip: 'Мимо',
    lost: 'Решение не сохранилось, карточку вернула. То ли интернет говно, то ли база прилегла.',
  },

  card: {
    prize: 'Приз', format: 'Формат', themes: 'Темы', crowd: 'Участников', company: 'Компания', stack: 'Стек',
    where: 'Где', when: 'Когда', needs: 'Нужно', funding: 'Оплата', who: 'Кто может', type: 'Тип',
    online: 'онлайн', onsite: 'офлайн', hybrid: 'гибрид', remote: 'удалёнка',
    fullyFunded: 'всё оплачено', partFunded: 'частично оплачено', free: 'бесплатно', noPrize: 'без приза',
    noDeadline: 'без даты', closed: 'закрыто',
  },

  money: {
    empty: 'Тут пусто. Денег ноль, зато идей полная голова, ага.',
    noRate: 'Курс сомони к доллару не задан, в одну кучу не сложу. Впиши курс, я тебе не Нацбанк.',
    noGoal: 'Цели нет. Без цели деньги просто проёбываются. Поставь цифру.',
    goal: (pct: number) =>
      pct >= 100 ? 'Цель взята. Ставь новую, пока не расслабился и не просрал.'
        : pct >= 50 ? `${pct}% до цели. Финишная прямая, не обосрись.`
        : pct >= 10 ? `${pct}% до цели. Уже не стыдно, но хвастаться рано.`
        : `${pct}% до цели. Это не прогресс, это погрешность.`,
    inPlayNone: 'В игре ни копейки. Подай уже куда-нибудь, деньги сами не прилетят.',
    inPlay: (n: number, usd: number) =>
      `${n} ${plural(n, 'заявка', 'заявки', 'заявок')} в игре${usd ? `, до $${usd.toLocaleString('ru-RU')} на кону` : ''}. Ждём, грызём ногти.`,
    resultsSoon: (t: string, days: number) => `Через ${days} ${plural(days, 'день', 'дня', 'дней')} итоги «${t}». Готовь лицо.`,
    streams: { swarm: 'Swarm', prize: 'Призы', job: 'Работа', investment: 'Вложения', other: 'Прочее' },
    add: 'Записать доход',
    save: 'Записать',
    cancel: 'Отмена',
    badAmount: 'Это не сумма. Цифрами, без поэзии.',
    noTitle: 'За что деньги? Напиши, а то через неделю сам не вспомнишь.',
    notSaved: 'Не сохранилось. Жми ещё раз, деньги-то настоящие.',
    remove: (t: string, sum: string) => `Убрать «${t}», ${sum}? Обратно не верну.`,
  },

  ideas: {
    inboxEmpty: 'Инбокс пустой. Наговори в бота, что опять придумал в три часа ночи.',
    atlasEmpty: 'В атласе пусто. Идей нет или ты их просто не записываешь?',
    night: (n: number) =>
      `${n} ${plural(n, 'голосовое', 'голосовых', 'голосовых')} после полуночи за неделю. Сон у тебя, видимо, опция.`,
    repeat: (t: string, n: number) => `${n}-й раз про «${t}». Либо делай, либо отпусти, заебал.`,
    found: (n: number) => `Разведчик нарыл ${n} ${plural(n, 'идею', 'идеи', 'идей')}. Глянь, пока не протухли.`,
    status: { new: 'новое', spark: 'искра', research: 'проверка', building: 'строю', launched: 'запущено', shelved: 'на полке' },
    voicePending: (sec: number) => `Голосовое ${sec} с, ещё не расшифровано`,
    photoPending: 'Фото без подписи, ещё не разобрано',
  },

  week: {
    empty: 'За неделю нихуя. Ни подачи, ни денег, ни идей. Отпуск, что ли?',
    copy: 'Скопировать для поста',
    copied: 'Скопировала. Иди хвастайся.',
    copyFailed: 'Не скопировалось. Выдели руками, не развалишься.',
  },

  gate: {
    loading: 'Секунду, вхожу через Telegram.',
    outside: 'Это открывается из бота в Telegram. В браузере я тебе нихуя не покажу.',
    failed: 'Войти не вышло. Закрой и открой заново, Telegram иногда тупит.',
  },

  bot: {
    filed: (project: string, text: string) => `Записала в «${project}»: ${text}`,
    tooBig: 'Файл жирный для расшифровки, сохранила как есть. Лежит в «Идеях».',
    notUnderstood: 'Сохранила, но разобрать не вышло. Файл цел, заметка в «Идеях».',
    morning: (counts: { pile: Pile; n: number }[], burning: string | null) => {
      const parts = counts.filter((c) => c.n > 0).map((c) => `${LILITH.piles.names[c.pile].toLowerCase()} ${c.n}`);
      if (!parts.length) return 'Сегодня свайпать нечего. Отдыхай, пока можно.';
      return `Утро. Сегодня: ${parts.join(', ')}.` + (burning ? ` И «${burning}» горит, не проспи, как в прошлый раз.` : '');
    },
    open: 'Разгрести',
    weekIdeas: (fresh: number, attached: number) => {
      const born = fresh ? `из твоих голосовых вылупилось ${fresh} ${plural(fresh, 'новая идея', 'новые идеи', 'новых идей')}` : '';
      const stuck = attached ? `${attached} ${plural(attached, 'заметка прилипла', 'заметки прилипли', 'заметок прилипло')} к старым идеям` : '';
      return `За неделю ${[born, stuck].filter(Boolean).join(', а ещё ')}. Глянь атлас, пока не забыл, о чём бубнил.`;
    },
  },
};

export type Voice = typeof LILITH;
export const LINES: Voice = LILITH;
