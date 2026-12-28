// Tier list: a quick read of how worth it an opportunity is. Shared by the site and the bot.

export type Tier = 'S' | 'A' | 'B' | 'C';
export type Lang = 'ru' | 'en';

export type TierInput = {
  kind: string;
  title?: string | null;
  org?: string | null;
  prize_usd: number | null;
  participants: number | null;
  verdict: string | null;
  apply_deadline: string | null;
  themes: string[] | null;
  funding: string | null;
};

type ReasonCode = 'prize' | 'per_head' | 'small_field' | 'crowded' | 'grand' | 'eligible' | 'rush' | 'short' | 'stack' | 'focus' | 'funded' | 'part_funded' | 'at_once';
export type Reason = { code: ReasonCode; value?: number | string };

const TIER_AT: [Tier, number][] = [['S', 6], ['A', 4], ['B', 2]];
const STACK = /machine learning|\bai\b|web|mobile|gaming|games|open ended|productivity|education|social good|design|security|cyber|ctf|hack quest|jeopardy|trading|fintech|finance|quant|blockchain|crypto|web3/i;
/** What he wants most: security (ethical hacking, CTF) and trading. Matched in the title and the themes. */
const FOCUS = /secur|cyber|\bctf\b|pentest|penetration|infosec|ethical hack|red team|blue team|\bsoc\b|appsec|trading|trader|\bquant|fintech/i;
const FOCUS_POINTS = 2;
/** Names worth a look whatever the prize. After a dot it is where a page is hosted: anybody has something.vercel.app. */
const GRAND = /(?<!\.)\b(google|deepmind|nasa|esa|cern|openai|anthropic|claude|nvidia|microsoft|imagine cup|aws|amazon|meta|apple|ibm|nfl|sans|ethglobal|solana|colosseum|xprize|hult prize|red bull|cloudflare|github|vercel|elevenlabs|stripe|y combinator|techstars|500 global|linux foundation|jane street|spacex|netflix|jetbrains|atlassian|hugging face|mistral|xai|eth zurich|epfl|stanford|unesco|world bank|samsung|huawei|qualcomm|intel|sony|tesla|cisco|oracle|adobe|spotify|tiktok|bytedance|roblox|epic games|nebius|twilio|visa|mastercard|binance|yandex|sber|vk|l['’]or[eé]al|novartis)\b/i;
/** A student club that carries the name of a big company is still a student club. */
const CLUB = /\b(student builder group|gdg|club|chapter|campus group|build ?on)\b/i;
export const isGrand = ({ title, org }: Pick<TierInput, 'title' | 'org'>): boolean => {
  const name = `${title ?? ''} ${org ?? ''}`;
  return GRAND.test(name) && !CLUB.test(name);
};
const HUGE = 100_000, BIG = 40_000, FAIR = 10_000, CROWD = 5000;
/** How big a hackathon is, 0 to 3. Zero is a school club with a hundred dollars. */
export function scaleOf({ title, org, prize_usd, participants }: Pick<TierInput, 'title' | 'org' | 'prize_usd' | 'participants'>): number {
  const prize = prize_usd ?? 0;
  if (prize >= HUGE || isGrand({ title, org })) return 3;
  return prize >= BIG || (participants ?? 0) >= CROWD ? 2 : prize >= FAIR ? 1 : 0;
}

/** The theme of a free thing that takes an account and no application. */
export const AT_ONCE = 'instant';
const PROGRAMS = new Set(['internship', 'fellowship', 'summer_school', 'conference', 'course', 'other']);
const HOUR = 3600 * 1000;
const SMALL_FIELD = 300;
const CROWDED = 5000;

export function tierOf(o: TierInput, now: Date): { tier: Tier; score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  let score = 0;
  const add = (points: number, reason: Reason) => {
    score += points;
    reasons.push(reason);
  };

  const prize = o.prize_usd ?? 0;
  if (prize >= 50000) add(3, { code: 'prize', value: prize });
  else if (prize >= 10000) add(2, { code: 'prize', value: prize });
  else if (prize >= 2000) add(1, { code: 'prize', value: prize });

  if (prize > 0 && o.participants) {
    const perHead = prize / o.participants;
    if (perHead >= 20) add(2, { code: 'per_head', value: Math.round(perHead) });
    else if (perHead >= 5) add(1, { code: 'per_head', value: Math.round(perHead) });
  }
  if (o.participants !== null && o.participants > 0 && o.participants < SMALL_FIELD) add(1, { code: 'small_field', value: o.participants });
  if (o.participants !== null && o.participants >= CROWDED) add(0, { code: 'crowded', value: o.participants });

  if (isGrand(o)) add(2, { code: 'grand' });
  if (o.verdict === 'yes') add(2, { code: 'eligible' });

  if (o.apply_deadline) {
    const hoursLeft = (Date.parse(o.apply_deadline) - now.getTime()) / HOUR;
    if (hoursLeft < 72) add(-2, { code: 'rush', value: Math.max(0, Math.floor(hoursLeft)) });
    else if (hoursLeft < 7 * 24) add(-1, { code: 'short', value: Math.floor(hoursLeft / 24) });
  }

  const fit = (o.themes ?? []).filter((t) => STACK.test(t));
  if (fit.length) add(1, { code: 'stack', value: fit.slice(0, 2).join(', ') });

  const focus = [o.title ?? '', ...(o.themes ?? [])].find((t) => FOCUS.test(t));
  if (focus) add(FOCUS_POINTS, { code: 'focus', value: focus });

  if (PROGRAMS.has(o.kind)) {
    if (o.funding === 'fully_funded') add(4, { code: 'funded' });
    else if (o.funding === 'partial') add(1, { code: 'part_funded' });
  }
  // Credits for companies carry big sums and an application; a free server is his the same evening.
  if (o.kind === 'credits' && o.themes?.includes(AT_ONCE)) add(4, { code: 'at_once' });

  const tier = TIER_AT.find(([, min]) => score >= min)?.[0] ?? 'C';
  return { tier, score, reasons };
}

const k = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.0k', 'k') : String(n));

const LABELS: Record<ReasonCode, Record<Lang, (v: Reason['value']) => string>> = {
  prize: { ru: (v) => `приз $${k(Number(v))}`, en: (v) => `$${k(Number(v))} prize` },
  per_head: { ru: (v) => `$${v} на участника`, en: (v) => `$${v} per entrant` },
  small_field: { ru: (v) => `всего ${v} участников`, en: (v) => `only ${v} entrants` },
  crowded: { ru: (v) => `${k(Number(v))} участников, тесно`, en: (v) => `${k(Number(v))} entrants, crowded` },
  grand: { ru: () => 'громкое имя', en: () => 'a big name' },
  eligible: { ru: () => 'допуск подтверждён', en: () => 'eligibility confirmed' },
  rush: { ru: (v) => `всего ${v}ч, не успеть нормально`, en: (v) => `${v}h left, a rush` },
  short: { ru: (v) => `${v} дн., впритык`, en: (v) => `${v} days, tight` },
  stack: { ru: (v) => `твой стек: ${v}`, en: (v) => `your stack: ${v}` },
  focus: { ru: () => 'кибер или трейдинг, твой приоритет', en: () => 'security or trading, a priority' },
  funded: { ru: () => 'всё оплачено', en: () => 'fully funded' },
  part_funded: { ru: () => 'частично оплачено', en: () => 'partly funded' },
  at_once: { ru: () => 'бесплатно и сразу', en: () => 'free, no application' },
};

export function reasonLabel(r: Reason, lang: Lang): string {
  return LABELS[r.code][lang](r.value);
}

type Requirements = Record<string, unknown>;

/** Requirements as plain lines; an empty object means nobody has read the rules yet. */
export function requirementLines(req: Requirements | null, lang: Lang): string[] {
  const r = req ?? {};
  const ru = lang === 'ru';
  const list = (key: string) => (Array.isArray(r[key]) ? (r[key] as string[]) : []);
  const lines = [
    list('citizenships_allowed').length ? `${ru ? 'Только граждане' : 'Only citizens of'}: ${list('citizenships_allowed').join(', ')}` : null,
    list('citizenships_excluded').length ? `${ru ? 'Кроме' : 'Not open to'}: ${list('citizenships_excluded').join(', ')}` : null,
    r.students_only ? (ru ? 'Только студенты' : 'Students only') : null,
    typeof r.age_min === 'number' ? (ru ? `Возраст ${r.age_min}+` : `Age ${r.age_min}+`) : null,
    typeof r.age_max === 'number' ? (ru ? `Возраст до ${r.age_max}` : `Age up to ${r.age_max}`) : null,
    typeof r.min_year === 'number' ? (ru ? `Выпуск не раньше ${r.min_year}` : `Graduating ${r.min_year} or later`) : null,
    typeof r.max_year === 'number' ? (ru ? `Выпуск не позже ${r.max_year}` : `Graduating by ${r.max_year}`) : null,
    r.english_cert_required ? (ru ? 'Нужен IELTS/TOEFL' : 'IELTS/TOEFL required') : null,
    typeof r.team_size === 'string' && r.team_size ? `${ru ? 'Команда' : 'Team'}: ${r.team_size}` : null,
  ].filter((l): l is string => Boolean(l));
  return lines.length ? lines : [ru ? 'Требования ещё не проверены' : 'Requirements not checked yet'];
}
