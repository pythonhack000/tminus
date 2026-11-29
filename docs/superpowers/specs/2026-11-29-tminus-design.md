# T-minus — design

Date: 2026-11-29 · Status: approved by owner ("прямо сейчас"), build starts 2026-11-29.
Gmail scan covers both inboxes (personal gmail and dii.tj) — Claude's call, owner did not object.
Build in layers: (1) Mission board + Radar + Telegram reminders, (2) drafts and /apply, (3) polish.

## Intent

T-minus is Bekha's personal mission control for opportunities: hackathons, jobs, internships, summer
schools, fellowships, conferences and trips abroad (free or paid) in programming. Today these arrive
scattered: a weekly hackathon digest email, registration emails, random links. He loses track of
deadlines and never sees most programs he could enter.

T-minus puts everything in one place, tells him which ones he can actually enter, counts down to every
deadline, tracks what is left to do, and has Claude draft each application. He chooses; Claude prepares;
nothing is submitted without his explicit yes.

It is built for one user first. Once it is great, other people may be let in, so the data model is
multi-user from day one but no sign-up exists in v1.

## The owner (what drives eligibility)

Stored as a `profile` row, editable in the app, not hard-coded:
- Citizenship: Tajikistan and Russia (two passports; eligibility is checked against both).
- 2nd-year Computer Science student at DII, Dushanbe; graduates 2029; student email on dii.tj.
- English good; no IELTS/TOEFL yet.
- Paid programs are fine; budget is decided per case, so cost is shown, never used to hide.
- Any country. The goal is strong experience.
- Stack and portfolio: React/TS/Next, React Native/Expo, Supabase, Python, three.js; NASA Space Apps 2026,
  Reddit Devvit games, Page 100, etc. Portfolio pythonhack000.github.io, resume data in
  `~/Projects/visitka/resume.js`.

## Goals

1. One feed of opportunities across all types, each with deadline, cost/funding, location, and an
   eligibility verdict (yes / maybe / no) with a one-line reason.
2. A "Mission board" of everything he is in: T-minus countdown, checklist of what is left, next step.
3. A one-key triage: Want / Skip on each new item.
4. On "Want", Claude drafts the application (answers, motivation letter, the right CV variant) into the app,
   where he reviews and edits it.
5. Deadline reminders in Telegram (7, 3, 1 days and 6 hours before).
6. Looks and feels like nothing else he uses: a premium mission-control instrument, not a dashboard template.

## Non-goals (v1)

- Sign-up, other users, sharing, monetization.
- Fully automatic submission. Ever, in v1.
- Scraping behind logins, solving CAPTCHAs.
- A native mobile app (the site is responsive and installable as a PWA).

## Anti-goals (a failure even if it works)

- Submitting anything without his yes on that specific application.
- A feed full of things he cannot enter (US-citizens-only internships, closed regions). Ineligible items
  are hidden by default, shown only behind a filter.
- Generic AI-slop look: purple gradients, card soup, emoji labels.
- His application statuses, drafts or personal data readable by anyone else.
- A second hackathon scanner duplicating the existing Sunday routine.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Static GitHub Pages site + JSON file committed by a routine | Free and fast, but the repo is public so his statuses leak, and multi-user later means a rewrite. |
| **B (picked)** | **React site + Supabase (auth, Postgres, RLS, edge functions, pg_cron)** | **A bit more setup; private by RLS, writable by routines over the API, reachable from the phone, and turns into a multi-user product by enabling sign-up.** |
| C | A Claude artifact page with built-in storage | Zero hosting, but lives inside Claude, awkward for routines to write to, can never become a product. |

Owner picked B and asked for the most impressive version of it.

## Architecture

```
 Sources                          Supabase (new project "tminus")                Site (GitHub Pages)
 ─────────                        ───────────────────────────────                ───────────────────
 Sunday hackathon routine ──┐     opportunities  (shared catalogue)              Mission board
 Opportunities routine ─────┼──►  tracks         (per-user status, notes)  ◄──►  Radar (triage feed)
 Gmail scan (in routine) ───┤     milestones     (per-track checklist)           Timeline
 "Paste a link" box ────────┘     drafts         (per-track answers)             Opportunity view
       │                          profile, cv_variants                           Profile & CVs
       ▼                          edge fn: ingest, extract-link, remind
   edge fn `ingest` (service key, validates + upserts)  pg_cron → `remind` → Telegram bot
```

### Data model (every user-owned table has `user_id uuid references auth.users`, RLS `user_id = auth.uid()`)

- `opportunities` — shared catalogue, not per user. `id, kind (hackathon|job|internship|summer_school|
  fellowship|conference|course|other), title, org, url (unique), summary, location_country, mode
  (online|onsite|hybrid), apply_deadline timestamptz, starts_at, ends_at, funding (fully_funded|partial|
  free|paid), cost_estimate_usd, prize_usd, requirements jsonb {citizenships_allowed[], citizenships_excluded[],
  students_only, min_year, max_year, english_cert_required, age_min, age_max, team_size}, source, discovered_at,
  last_checked_at, status (open|closed|unknown)`. Read for any signed-in user; written only by the service role.
- `eligibility` — `(user_id, opportunity_id) → verdict (yes|maybe|no), reason text, checked_at`. Computed by
  a Postgres function from `requirements` × `profile`; LLM-written reason when requirements are prose only.
- `tracks` — his relationship to an opportunity: `status (new|want|skip|drafting|ready|submitted|in_progress|
  accepted|rejected|done)`, `next_step`, `next_step_due`, `notes`, `outcome`.
- `milestones` — checklist per track: `title, due_at, done_at, sort`. Seeded by Claude from the rules
  (e.g. Kiroween: video, Devpost text, blog post, social post).
- `drafts` — per track: `question, answer, cv_variant_id, version, updated_at`.
- `profile` — one row per user (fields above, plus links, bio).
- `cv_variants` — `name (product fullstack | mobile | science/space | security), body markdown, pdf_url`.

### Ingestion

1. **Hackathons:** the existing Sunday cloud routine (`trig_018A3z…`, dii.tj account) gets one more step:
   POST each hackathon it already emails to the `ingest` edge function. No new scanner.
2. **Everything else:** a new cloud routine, twice a week (Wed, Sun), searches for internships, summer
   schools, fellowships, conferences and jobs matching the profile (including Russia-only programs such as
   Yandex, T-Bank, Sber, ShAD, Sirius, and programs for Central Asia / under-represented regions), and posts
   them to `ingest` with `requirements` filled from the real rules page. Unverified requirements → verdict
   `maybe`, never `yes`.
3. **Already-in detection:** the routine also reads Gmail for registration confirmations and organiser
   emails, and creates `tracks` with status `in_progress` plus milestones and deadlines.
4. **Paste a link:** a box in the app calls the `extract-link` edge function: fetch the page, LLM extracts
   the fields (reuse the free LLM chain approach from TRADEBOARD, keys in Supabase secrets), shows a preview,
   he confirms, it is saved.

`ingest` authenticates with a dedicated secret header, validates the payload with a schema, dedupes on
`url`, and never overwrites a field he edited by hand.

### Applying

- On **Want**, the track becomes `drafting`. Drafts are written by Claude in a Claude Code session via a
  project command (`/apply <opportunity>`): it reads the opportunity, the rules page, the profile and CV
  variants, picks the variant, and writes `drafts` rows. The site shows them side by side with the
  questions; he edits inline; status → `ready`.
- Submission: he either copies the answers himself, or tells Claude in a session to fill the form in the
  browser; Claude stops before the final submit and asks. After submitting, status → `submitted`.

### Reminders

`pg_cron` every 15 minutes calls `remind`: for each open track with a deadline or due milestone at
7d / 3d / 1d / 6h, send one Telegram message to his bot chat (dedup table `reminders_sent`).

## The look

One metaphor: **launch control**. Every opportunity is a launch; the deadline is T-0.

- Near-black background, off-white text, **one accent: signal orange**, used only for things on fire
  (under 72 hours).
- Monospace for every number and countdown; a clean grotesk for text.
- **Mission board** (home): the big T-minus clocks of what he is in, ticking live to the second, with a
  thin progress line of milestones done. One glance shows what is burning.
- **Radar**: new items one at a time, keyboard-first (`J/K` move, `W` want, `S` skip, `O` open source),
  swipe on the phone. Each item shows the verdict and reason, money (prize / funded / cost) and T-minus.
- **Timeline**: every deadline on a horizontal time axis, months ahead.
- **Opportunity view**: rules summary, eligibility reasoning, milestones, drafts.
- Motion: a split-flap tick on the clocks, a "launch" moment when he marks something submitted. Nothing
  decorative beyond that.
- Built with the `frontend-design` / `unslop` skills; follows his preference of one accent colour and few cards.

## Stack (Claude's call)

Vite + React 19 + TypeScript, TanStack Query + supabase-js, zustand for UI state, Tailwind, Motion for
animation, vite-plugin-pwa. Supabase CLI migrations in `supabase/migrations`, edge functions in Deno.
Hosted on GitHub Pages under his account. Tests: Vitest for logic (eligibility, countdown, ingest
validation), pgTAP or SQL tests for RLS, Playwright for the triage and mission-board flows.

## Constraints

- Free tiers only (Supabase free project, GitHub Pages, free LLM tier).
- No secrets in the repo; the Pages bundle holds only the publishable key.
- Sign-in: magic link to his email only; sign-up disabled in Supabase auth settings.
- Commits under his git identity, no Claude co-author lines.
- Mac has little free disk; keep dependencies lean.

## Decisions after the builder check (Claude's calls, owner may override)

- **Hand edits:** `opportunities` stays service-written. His edits go to `opportunity_overrides (user_id,
  opportunity_id, fields jsonb)` and the app reads the view `my_opportunities` (catalogue ⊕ overrides).
  `ingest` never touches overrides, so "never overwrite a hand edit" holds by construction and other
  users later never see his edits.
- **Two write contracts:** `ingest` (catalogue: opportunities + requirements + prose reason) and
  `ingest-track` (his tracks + milestones from Gmail). `ingest-track` resolves the owner's user_id
  server-side from a config secret; it only creates a track or adds milestones, and never moves a status
  backwards (an existing `want`/`drafting`/`submitted` is left alone, only deadlines/milestones are added).
- **`/apply` auth:** the local command signs in as him (one-time magic link, refresh token kept in a
  gitignored `.env.local`), so RLS still applies. No service key on the Mac.
- **Application questions:** read from the public rules page or a public form when possible; otherwise he
  pastes them into the track; otherwise a default set (motivation, relevant project, why this program).
- **Eligibility reasons:** the structured part is a Postgres function, recomputed instantly when the
  profile changes. Prose-only requirements get their verdict and reason written by the routine at ingest
  (the routine is an LLM); on profile change those rows are marked `stale` and re-reasoned on the next run.
- **CV variants:** four markdown variants generated once from `visitka/resume.js`, editable in the app.
  PDF = the browser's print of a CV page in the site (print stylesheet), no PDF pipeline.

## Left to the builder

Exact library versions, component structure, migration split, the LLM provider order for `extract-link`,
the precise source list and search queries for the opportunities routine, PWA icon set.
