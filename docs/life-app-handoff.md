# Life app handoff

Last commit: 518a892 (branch claude/life-app-v0-6ce7fc, local only). Tests in src/life green, browser check done at 375 px and 1280 px, light and dark.

New scope from the owner, not started yet. Order: backend and logic first, then the whole look.

1. Read all of T-minus before writing anything: src/ (radar, board, hacks, ideas atlas, record, timeline), supabase/migrations 024 to 029 (ideas, idea_sources, idea_scout, idea_tracks, take_starter, idea_ru), functions ideas-scout and _shared/ideas, progress, docs/routines.md, scripts/tminus-report.py, ~/Projects/applications, student-opportunities/data/opportunities.json.
2. Ideas tab sits on the atlas: inbox_notes gets a nullable idea_id to ideas. A weekly batch groups notes about one thing into a new spark idea or attaches them to an existing idea. Reuse ideas-scout where it already does the work.
3. Opportunities become a daily portion: each morning (Asia/Dushanbe) up to three per category (hackathons, jobs, internships, grants and scholarships, other). Home shows one pile per category with counts, tap opens the swipe for that pile. Rank in one pure function shared by app and bot: can he apply at all, then days to deadline, then value, then likeness to past right swipes. Empty category stays empty. Left swipe never returns, unreviewed items roll over until the deadline. Store the day's picks in a table so the portion is fixed for the day. Each type gets its own card layout, one accent, no badge rainbow. Bot sends one line with counts and a Mini App button.
4. All app and bot text in one dictionary (Lilith voice, uncensored, jokes from his real data), swappable for a clean voice later.
5. Money: money in play (prizes of submitted hackathons with result dates, salaries of applications waiting for an answer), streams by source (Swarm, prizes, work, investments), a goal with progress, somoni next to dollars. Link opportunity, idea (idea_tracks), money and week events.
6. Telegram layer: fullscreen, vertical swipes off, add to home screen; check Context7 first. Keep everything Telegram in src/life/telegram.ts. No new bot token: the T-minus bot is reused.
7. Look: the current style is rejected (red accent and anything copied from T-minus DESIGN.md). Run forge style mode from scratch, starting from the material in /private/tmp/claude-501/s/534694498666/scratchpad/forge-style/ (brief, two directions, Venice lines; write Lilith's lines by hand). Live previews of all four tabs with a real swipe on motion, render loop, Slop Cop. Logo, bot name and avatar from the same direction.
8. Report: hard stops (live database, live bots, deploy, push to main, keys) and BotFather steps with ready texts for name, about and description.

## Data the screens get (for the layout)

Split since 22 Dec: the look (life.css, markup, motion, gestures, logo) belongs to the design session; data, queries, schema, bot and the line dictionary belong to the logic session. The shapes below are built by plain functions with tests: `src/life/today.ts` (`buildToday`), `src/life/moneyModel.ts` (`buildMoney`), `src/life/atlas.ts` (`buildIdeas`). Screens get them from hooks in `src/life/queries.ts`. Every visible string comes from `src/life/voice.ts` (`LINES`), never typed into a component.

Hooks for the screens (each returns `{ data, isLoading, error }` with `data` undefined until everything is loaded):

| Hook | Gives | Notes |
|---|---|---|
| `useToday(now)` | `Today` | The first call of the day fixes the portion on the server (`claim_today`); later calls and the morning message read the same cards. Swipes keep using `useSetTrackStatus` and `useUndoDecision`. |
| `useMoney(now)` | `Money` | Incomes with their opportunity and idea, settings, submitted tracks. |
| `useSaveSettings()` | mutation | `mutate({ usd_rate })`, `mutate({ goal_title, goal_amount, goal_currency })`. Goal amount and currency go together or both null. |
| `useIdeasScreen(now)` | `IdeasScreen` | |
| `useAttachNote()` | mutation | `mutate({ noteId, ideaId })`; `ideaId: null` sends the note back to the inbox. |

Pass `now` from `useNow()` (`src/life/useNow.ts`): it ticks once a minute and on return to the screen, so the portion rolls over at midnight in Dushanbe while the app stays open. `LifeApp.tsx:58` still freezes `now` with `useState`; swap it when you are in that file. A fresh `new Date()` on every render would rebuild every shape each time.

Known limit: `useNotes` reads the latest 200 notes, so per-idea note counts and the inbox cover roughly the last month of voice notes.

Telegram layer (`src/life/telegram.ts`, logic only): `startTelegram` now also calls `requestFullscreen` on iOS and Android (Bot API 8.0+). In full screen Telegram draws its close and menu buttons over the page; the layout should pad with `var(--tg-safe-area-inset-top)` plus `var(--tg-content-safe-area-inset-top)` (and the same for bottom). `homeScreen.status()` resolves to `unsupported | unknown | added | missed`; offer `homeScreen.add()` only on `missed`.

Facts found in T-minus that decide the shapes:
- Categories are the bot's five (`categoryOf` in `_shared/bot.ts`): hack, job, intern, school (summer schools and courses), grant (fellowships, conferences, other). App, bot and Radar use the same split.
- A right swipe is status `want`. T-minus routes it by kind already: a hackathon goes to the plan (`tminus-report.py plan`), anything else without `applied_at` lands in the application queue (`tminus-report.py batch`).
- Idea to opportunity is `ideas.opportunity_id`; money to opportunity is `incomes.track_id`. Notes get `inbox_notes.idea_id`.
- Prize amounts exist only for hackathons (`prize_usd`); jobs and internships have no salary field, so their amount in play is null.

```ts
type Pile = 'hack' | 'job' | 'intern' | 'school' | 'grant';

// One card of today's portion. The face differs by pile: `headline` is the main figure,
// `facts` the 2 to 4 lines under it, already worded for that type.
type TodayCard = {
  id: string;                    // opportunity id
  pile: Pile;
  kind: string;                  // hackathon, job, internship, summer_school, course, fellowship, conference, other
  title: string;
  org: string | null;
  url: string | null;            // http(s) only
  deadline: string | null;       // ISO
  headline: string | null;       // "$50 000", "всё оплачено", "онлайн" ...
  facts: { label: string; value: string }[];
  tier: 'S' | 'A' | 'B' | 'C';
  why: string[];                 // short reasons from the ranking
  hot: boolean;                  // deadline under 72 hours
  decision: 'new' | 'want' | 'skip';
  route: 'plan' | 'queue';       // where a right swipe sends it
};

type TodayPile = {
  pile: Pile;
  cards: TodayCard[];            // up to 3, never padded
  left: number;                  // cards still undecided today
  line: string;                  // Lilith's line for this pile (empty pile, done, burning deadline)
};

type Today = {
  day: string;                   // YYYY-MM-DD in Dushanbe
  piles: TodayPile[];            // always five, in the order above
  done: boolean;                 // every card decided
  line: string;                  // headline line for the home screen
  score: { submitted: number; replied: number; won: number };
};

type Stream = 'swarm' | 'prize' | 'job' | 'investment' | 'other';

type Money = {
  totals: { currency: 'TJS' | 'USD' | 'RUB' | 'EUR'; amount: number }[];
  rate: number | null;           // somoni per dollar, typed by him; null until set
  inTjs: number | null;          // everything in somoni when the rate is known
  inUsd: number | null;
  streams: { stream: Stream; totals: Money['totals']; share: number | null }[]; // share of inTjs, 0..1
  goal: { title: string; amount: number; currency: 'TJS' | 'USD'; reached: number | null } | null; // reached 0..1
  inPlay: {
    trackId: string;
    title: string;
    pile: Pile;
    stage: 'submitted' | 'replied' | 'interview' | 'offer';
    amountUsd: number | null;    // hackathon prize pool; null for jobs
    resultsAt: string | null;    // when the answer is due
    ideaId: string | null;
  }[];
  incomes: (Income & { trackTitle: string | null; ideaTitle: string | null })[];
  line: string;                  // goal progress, or what is missing (no rate, no goal, nothing yet)
  inPlayLine: string;            // results due within a week, or how much is in play
};

type AtlasIdea = {
  id: string;
  title: string;
  pitch: string;
  status: 'new' | 'spark' | 'research' | 'building' | 'launched' | 'shelved';
  origin: 'owner' | 'starter' | 'auto';
  notes: number;                 // inbox notes attached
  lastNoteAt: string | null;
  ownersAsked: number;
  ownersYes: number;
  opportunityId: string | null;
};

type IdeasScreen = {
  inbox: Note[];                 // notes not yet attached to an idea
  ideas: AtlasIdea[];            // his atlas, newest activity first
  found: AtlasIdea[];            // scout finds waiting for a yes or no (status new, origin auto)
  line: string;
};
```
