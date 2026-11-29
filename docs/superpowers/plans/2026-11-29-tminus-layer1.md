# T-minus Layer 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the first usable T-minus: private sign-in, the opportunity catalogue with eligibility verdicts, the Mission board with live countdowns, the Radar triage feed, the Timeline, Telegram deadline reminders, and the two ingest endpoints that routines feed.

**Architecture:** Vite + React SPA on GitHub Pages talks to a new Supabase project through supabase-js under RLS. Writes from routines go through two edge functions (`ingest`, `ingest-track`) guarded by secret headers. `pg_cron` calls `remind`, which sends Telegram messages. All non-trivial logic lives in plain TypeScript modules under `supabase/functions/_shared/` and `src/lib/`, so Vitest tests it without Deno.

**Tech Stack:** Vite, React 19, TypeScript, Tailwind CSS 4, TanStack Query 5, supabase-js 2, zustand, motion, zod, vite-plugin-pwa, Vitest + Testing Library, Playwright, Supabase CLI 2.113 (local stack on Colima), pgTAP.

**Spec:** `docs/superpowers/specs/2026-11-29-tminus-design.md`

Layer 2 (drafts, `/apply`, CV variants, `extract-link`) and Layer 3 (polish) get their own plans after this one ships.

## Global Constraints

- Free tiers only: Supabase free project, GitHub Pages, free LLM tier.
- No secrets in the repo; the Pages bundle holds only the publishable (anon) key. `.env.local` is gitignored.
- Sign-in: magic link to his email only; sign-up disabled in Supabase auth settings.
- Every user-owned table has `user_id uuid not null references auth.users on delete cascade` and RLS `user_id = auth.uid()`.
- `opportunities` is readable by any signed-in user, writable only by the service role.
- Ineligible items (`verdict = 'no'`) hidden by default, shown behind a filter.
- Look: near-black background, off-white text, one accent signal orange `#FF5A1F`, used only for items under 72 hours. Monospace for every number and countdown. No gradients, no emoji, no card soup.
- Reminder thresholds: 7d, 3d, 1d, 6h before a deadline or milestone due date.
- Deadlines stored as `timestamptz` (UTC); displayed in `Asia/Dushanbe`.
- Commits under his git identity (pythonhack000 noreply), no Claude co-author lines. Conventional commit messages.
- Creating the GitHub repo and enabling Pages is publishing: ask him first (Task 11).

## Review Focus

1. **Deadline missing ("rolling" or unknown)** — no countdown, label `ROLLING`, sorted after dated items, never reminded. Test in Task 1 and Task 9.
2. **Deadline already passed** — the board shows `CLOSED` and moves the item to a collapsed "past" group; never a negative countdown. Test in Task 1 and Task 6.
3. **Same opportunity from two sources** (`?utm_source=`, trailing slash, `http` vs `https`, `www.`) — one row. Test in Task 3 (`normalizeUrl`).
4. **Timezone edge** — a deadline of `2026-12-05T03:00+05:00` shows as 5 Dec 03:00 and fires the 6h reminder at 4 Dec 21:00 Dushanbe. Test in Task 9.
5. **Magic link on a GitHub Pages subpath** — the redirect lands on `/tminus/` and keeps the session after reload. Test in Task 11 (Playwright against the preview build).

---

### Task 1: Scaffold and the countdown core

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `.gitignore`, `.env.example`
- Create: `src/lib/countdown.ts`
- Test: `src/lib/countdown.test.ts`

**Interfaces:**
- Produces: `type TMinus = { state: 'open' | 'closed' | 'rolling'; days: number; hours: number; minutes: number; seconds: number; urgent: boolean }`
- Produces: `tMinus(deadline: string | null, now: Date): TMinus` — `urgent` is true when open and under 72 h.
- Produces: `formatDushanbe(iso: string): string` → e.g. `05 DEC 03:00`.

- [ ] **Step 1:** `git init`, scaffold Vite React-TS, add Tailwind 4, Vitest, Testing Library. `.gitignore` covers `node_modules`, `dist`, `.env.local`, `supabase/.temp`. Set git author to his pythonhack000 noreply identity (copy from `~/Projects/visitka` `git config user.email`).
- [ ] **Step 2: Write failing tests** in `countdown.test.ts`:
  - `returns rolling when deadline is null` → `state === 'rolling'`, `urgent === false`
  - `returns closed when deadline has passed` → `tMinus('2026-11-01T00:00:00Z', new Date('2026-11-29T00:00:00Z')).state === 'closed'`
  - `splits remaining time` → deadline `2026-12-05T03:00:00+05:00`, now `2026-11-29T12:00:00+05:00` → `{days:5, hours:15, minutes:0, seconds:0, urgent:false}`
  - `flags urgent under 72 hours` → 71h59m left → `urgent === true`; exactly 72h → `false`
  - `formats in Dushanbe time` → `formatDushanbe('2026-12-04T22:00:00Z') === '05 DEC 03:00'`
- [ ] **Step 3:** Run `npx vitest run src/lib/countdown.test.ts` — expect FAIL (module missing).
- [ ] **Step 4:** Implement `src/lib/countdown.ts` (use `Intl.DateTimeFormat` with `timeZone: 'Asia/Dushanbe'`, no date library).
- [ ] **Step 5:** Run the tests — expect PASS. `npm run build` succeeds.
- [ ] **Step 6:** Commit `chore: scaffold tminus with countdown core`.

### Task 2: Database schema, RLS and eligibility

**Files:**
- Create: `supabase/config.toml` (via `supabase init`), `supabase/migrations/20261129000001_core.sql`, `supabase/migrations/20261129000002_eligibility.sql`
- Test: `supabase/tests/rls.test.sql`, `supabase/tests/eligibility.test.sql`

**Interfaces:**
- Produces tables: `opportunities`, `opportunity_overrides`, `profile`, `eligibility`, `tracks`, `milestones`, `reminders_sent` with columns exactly as in the spec's data model (drafts and cv_variants come in Layer 2).
- Produces enums: `opp_kind`, `opp_mode`, `opp_funding`, `opp_status`, `track_status` (values verbatim from the spec), `verdict` (`yes|maybe|no`).
- Produces: `eligibility.stale boolean default false`, `eligibility.source text check (source in ('rules','llm'))`.
- Produces view `my_opportunities` (security_invoker): every `opportunities` column with `coalesce(override, catalogue)` per field, plus `verdict`, `reason`, `track_status`, `track_id` for `auth.uid()`.
- Produces SQL function `compute_eligibility(p_user uuid, p_opp uuid) returns table(verdict verdict, reason text)`; trigger on `profile` update recomputes rows with `source = 'rules'` and sets `stale = true` on `source = 'llm'` rows.

- [ ] **Step 1:** Check disk (`df -h /`, need ≥ 6 GB), `colima start`, `supabase init`, `supabase start`.
- [ ] **Step 2: Write failing pgTAP tests.**
  - `rls.test.sql`: as user A, `select count(*) from tracks` sees only A's rows; as anon, `opportunities` returns 0 rows; as user A, insert into `opportunities` is denied; user B cannot read A's `opportunity_overrides`.
  - `eligibility.test.sql` (profile: citizenships `{TJ,RU}`, student, grad_year 2029, no English cert):
    - `citizenships_allowed = {US}` → `no`, reason mentions citizenship
    - `citizenships_allowed = {RU}` → `yes`
    - `citizenships_excluded = {RU,TJ}` → `no`
    - `students_only = true` → `yes`
    - `english_cert_required = true` → `maybe`, reason `needs IELTS/TOEFL`
    - `max_year = 2027` (graduation year cap) → `no`
    - empty requirements → `maybe`, reason `requirements not verified`
- [ ] **Step 3:** `supabase test db` — expect FAIL.
- [ ] **Step 4:** Write both migrations. Enable `pg_cron` and `pg_net` in the core migration.
- [ ] **Step 5:** `supabase db reset && supabase test db` — expect PASS.
- [ ] **Step 6:** Commit `feat: schema, rls and eligibility`.

### Task 3: `ingest` edge function

**Files:**
- Create: `supabase/functions/_shared/opportunity.ts`, `supabase/functions/ingest/index.ts`
- Test: `supabase/functions/_shared/opportunity.test.ts`

**Interfaces:**
- Consumes: tables from Task 2.
- Produces: `normalizeUrl(url: string): string`
- Produces: `opportunityInput` (zod schema) and `type OpportunityInput` — fields of `opportunities` minus ids/timestamps, plus optional `verdict` and `reason` (LLM-written for prose-only rules).
- Produces: HTTP `POST /functions/v1/ingest`, header `x-ingest-key: <INGEST_KEY secret>`, body `{ items: OpportunityInput[] }` → `{ success: true, data: { inserted: number, updated: number }, error: null }` or `{ success: false, data: null, error: string }` with 400 / 401.

- [ ] **Step 1: Write failing tests:**
  - `normalizeUrl` strips `utm_*`, `ref`, the hash and the trailing slash, lowercases the host, drops `www.`, forces `https` — `normalizeUrl('http://www.Devpost.com/x/?utm_source=a#top') === 'https://devpost.com/x'`
  - `opportunityInput` rejects a missing `title`, a bad `kind`, a non-ISO `apply_deadline`; accepts `apply_deadline: null`
  - a `verdict` given without `reason` fails validation
- [ ] **Step 2:** Run `npx vitest run supabase/functions/_shared` — expect FAIL.
- [ ] **Step 3:** Implement `opportunity.ts` (plain TS + zod, no Deno APIs) and `ingest/index.ts` (compare the key in constant time, upsert on `url`, `last_checked_at = now()`; LLM verdicts are written to `eligibility` with `source='llm'` for the owner, `stale=false`; otherwise call `compute_eligibility`).
- [ ] **Step 4:** Tests PASS. `supabase functions serve` + `curl` with a wrong key → 401; a valid two-item body twice → `inserted: 2`, then `updated: 2`.
- [ ] **Step 5:** Commit `feat: ingest endpoint`.

### Task 4: `ingest-track` edge function

**Files:**
- Create: `supabase/functions/_shared/track.ts`, `supabase/functions/ingest-track/index.ts`
- Test: `supabase/functions/_shared/track.test.ts`

**Interfaces:**
- Consumes: `opportunityInput`, `normalizeUrl` (Task 3).
- Produces: `STATUS_ORDER: track_status[]` = `new, skip, want, drafting, ready, submitted, in_progress, accepted, rejected, done`
- Produces: `mergeTrack(existing: Track | null, incoming: TrackInput): { status: TrackStatus; milestonesToAdd: MilestoneInput[] }`
- Produces: HTTP `POST /functions/v1/ingest-track`, header `x-ingest-key`, body `{ opportunity: OpportunityInput, status: TrackStatus, milestones: MilestoneInput[] }`. The owner's user id comes from the `OWNER_USER_ID` secret, never from the body.

- [ ] **Step 1: Write failing tests:**
  - `creates a track when none exists` → status = incoming
  - `never moves status backwards` → existing `drafting`, incoming `new` → stays `drafting`; existing `in_progress`, incoming `submitted` → stays `in_progress`
  - `moves forward` → existing `want`, incoming `submitted` → `submitted`
  - `adds only new milestones` → dedupes by lowercased `title` + `due_at`
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS; curl smoke test as in Task 3.
- [ ] **Step 5:** Commit `feat: ingest-track endpoint`.

### Task 5: Auth and the data layer

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/queries.ts`, `src/auth/SignIn.tsx`, `src/auth/useSession.ts`
- Test: `src/lib/queries.test.ts`

**Interfaces:**
- Produces: `supabase` client from `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Produces hooks: `useMyOpportunities(filter: { kinds?: OppKind[]; showIneligible?: boolean })`, `useTracks()`, `useMilestones(trackId)`, `useSetTrackStatus()` → `mutate({ opportunityId, status })` (upserts the track), `useToggleMilestone()`.
- Produces: `sortByDeadline(items)` — dated ascending, then rolling, then closed.

- [ ] **Step 1: Write failing tests** for `sortByDeadline` (dated before rolling before closed) and for the filter: `showIneligible: false` drops `verdict === 'no'`.
- [ ] **Step 2:** FAIL → **Step 3:** implement; `SignIn` sends `signInWithOtp` with `emailRedirectTo = window.location.origin + import.meta.env.BASE_URL`, `shouldCreateUser: false`. → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: auth and data hooks`.

### Task 6: Mission board

**Files:**
- Create: `src/board/MissionBoard.tsx`, `src/board/TMinusClock.tsx`, `src/board/MilestoneLine.tsx`, `src/ui/tokens.css`
- Test: `src/board/MissionBoard.test.tsx`

**Interfaces:**
- Consumes: `tMinus`, `formatDushanbe` (Task 1); `useTracks`, `useMilestones`, `useToggleMilestone` (Task 5).
- Produces: `<TMinusClock deadline={string|null} />`, ticking once a second via one shared interval; split-flap flip on the seconds digit with `motion`; respects `prefers-reduced-motion`.

- [ ] **Step 1: Write failing tests:**
  - shows tracks with status in `want, drafting, ready, submitted, in_progress`
  - a track under 72h has the `data-urgent="true"` attribute (accent is applied only through that attribute)
  - a closed track renders `CLOSED` inside the collapsed "Past" group
  - the milestone line shows `2/5` when 2 of 5 milestones are done
  - empty state text `Nothing on the pad. Open Radar.`
- [ ] **Step 2:** FAIL → **Step 3:** implement with the `frontend-design` skill, following Global Constraints for the look → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: mission board`.

### Task 7: Radar triage

**Files:**
- Create: `src/radar/Radar.tsx`, `src/radar/useTriageKeys.ts`, `src/radar/OpportunityCard.tsx`
- Test: `src/radar/Radar.test.tsx`

**Interfaces:**
- Consumes: `useMyOpportunities`, `useSetTrackStatus` (Task 5); `TMinusClock` (Task 6).
- Produces: keyboard map `J` next, `K` previous, `W` want, `S` skip, `O` open source in a new tab; horizontal swipe on touch (right = want, left = skip).

- [ ] **Step 1: Write failing tests:**
  - lists only opportunities with no track (status `new`), ineligible hidden unless the "Show ineligible" toggle is on
  - pressing `W` calls `setTrackStatus({ status: 'want' })` and focuses the next item
  - pressing `S` marks `skip`; keys are ignored while typing in an input
  - the card shows verdict and reason, money line (prize / funded / cost) and the countdown
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: radar triage`.

### Task 8: Timeline and the app shell

**Files:**
- Create: `src/timeline/Timeline.tsx`, `src/shell/Shell.tsx` (nav: Board · Radar · Timeline, `1/2/3` keys), `src/opportunity/OpportunityView.tsx` (rules link, eligibility reason, milestones; drafts placeholder for Layer 2)
- Modify: `src/App.tsx` (hash router so GitHub Pages needs no 404 trick)
- Test: `src/timeline/Timeline.test.tsx`

- [ ] **Step 1: Write failing tests:** items placed by `apply_deadline` on a month axis starting today; rolling items listed in a separate "No date" strip; clicking an item opens `#/o/<id>`; in `OpportunityView`, editing the title or deadline inline upserts `opportunity_overrides` (never `opportunities`) and the view shows the edited value.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: timeline and shell`.

### Task 9: Telegram reminders

**Files:**
- Create: `supabase/functions/_shared/reminders.ts`, `supabase/functions/remind/index.ts`, `supabase/migrations/20261129000003_remind_cron.sql`
- Test: `supabase/functions/_shared/reminders.test.ts`

**Interfaces:**
- Consumes: `tracks`, `milestones`, `reminders_sent` (Task 2).
- Produces: `THRESHOLDS_H = [168, 72, 24, 6]`
- Produces: `dueReminders(items: { key: string; title: string; dueAt: string | null }[], now: Date, sent: Set<string>): { key: string; threshold: number; text: string }[]` — an item is due for the smallest crossed threshold not yet in `sent` (`sent` holds `${key}:${threshold}`); only one message per item per run.
- Produces: cron every 15 minutes → `net.http_post` to `remind` with header `x-cron-key`. Secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (reuse his TRADEBOARD bot — read the names from `~/Projects/tradevision/supabase/migrations/20261128190000_telegram_alerts.sql`; values are set by him with `supabase secrets set`, never pasted into chat).

- [ ] **Step 1: Write failing tests:**
  - `null` due date → nothing
  - 5 days left, nothing sent → threshold 168
  - 5 days left, `key:168` sent → nothing
  - 2 h left, nothing sent (Mac was asleep) → only threshold 6, not three messages
  - deadline `2026-12-05T03:00+05:00`, now `2026-12-04T21:00+05:00` → threshold 6
  - text contains the title and `formatDushanbe` of the deadline
- [ ] **Step 2:** FAIL → **Step 3:** implement; `remind` only covers tracks in open statuses (`want, drafting, ready, submitted, in_progress`) and their open milestones → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: telegram deadline reminders`.

### Task 10: Remote project and the data feeds

**Files:**
- Create: `scripts/seed-tracks.json` (Kiroween 2026: Page 100 + Answering Machine, deadline `2026-12-05T03:00:00+05:00`, milestones from `~/Projects/kiroween-submission/STRATEGY.md`; Cloud9 x JetBrains, deadline `2027-01-13T00:00:00+05:00`, status `want`; Codegeist 2026, status `submitted`), `docs/routines.md` (the exact prompt additions)

- [ ] **Step 1:** Ask him to create the Supabase project `tminus` in his dashboard (or via the Supabase MCP after he re-authorises it), then `supabase link`, `supabase db push --dry-run`, show the output, then `supabase db push`, deploy the three functions, set `INGEST_KEY`, `CRON_KEY`, `OWNER_USER_ID` (after his first sign-in), disable sign-ups.
- [ ] **Step 2:** POST `seed-tracks.json` to `ingest-track` → expect three tracks in `tracks`.
- [ ] **Step 3:** Update the Sunday routine `trig_018A3z…` (dii.tj account) with one step: POST each listed hackathon to `ingest`. Create the twice-weekly opportunities routine (Wed, Sun) and its Gmail step for both inboxes, posting to `ingest-track`. Both prompts go in `docs/routines.md`; the key is stored in the routine environment, not in the prompt.
- [ ] **Step 4:** Trigger each routine once; verify new rows in `opportunities` and verdicts in `eligibility`.
- [ ] **Step 5:** Commit `chore: seed tracks and routine prompts`.

### Task 11: Deploy, PWA and end-to-end

**Files:**
- Create: `.github/workflows/pages.yml`, `e2e/triage.spec.ts`, `e2e/board.spec.ts`, `playwright.config.ts`
- Modify: `vite.config.ts` (`base: '/tminus/'`, vite-plugin-pwa with name `T-minus`, theme `#0B0B0C`)

- [ ] **Step 1: Write the Playwright tests** against `vite preview` with the local Supabase stack and a seeded test user: sign-in via the local Inbucket magic link lands on `/tminus/` and survives a reload; triage `W` on the first Radar item makes it appear on the board with a ticking clock.
- [ ] **Step 2:** Run `npx playwright test` — PASS.
- [ ] **Step 3:** Ask him before creating the public repo `pythonhack000/tminus` and enabling Pages. On his yes: `gh repo create`, push with `-u`, Pages from Actions, repo secrets `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- [ ] **Step 4:** Open the live URL, sign in, check the board and that the PWA installs.
- [ ] **Step 5:** Commit `ci: pages deploy and e2e`.
