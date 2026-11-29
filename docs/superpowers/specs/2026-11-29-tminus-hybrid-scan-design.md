# T-minus — hybrid discovery

Date: 2026-11-29 · Status: draft, awaiting owner approval

## Intent

Today new opportunities arrive as a weekly email from a routine on another Claude account, separate from
the site. The owner wants T-minus itself to find things, and to know on its own what he is already in, so
Radar never offers something he has entered and the board fills itself.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| A | Built-in scanner only | Free and daily, but only hackathons have structured feeds; prose rules for internships and schools need reading, a parser would mark `yes` where he can't enter. |
| B | Claude routine only, posting to the site | Best judgment, but weekly, on another account. |
| **C (picked)** | **Hybrid** | Scanner does the structured, daily part; the routine does the parts that need reading, and the inbox. |

## Design

1. **Daily hackathon scanner** — new edge function `scan`, called by pg_cron at 06:00 Dushanbe.
   Sources with structured data: Devpost JSON API, Devfolio search API, MLH events page (schema.org
   microdata), Kaggle competitions API. Each source is one small adapter returning `OpportunityInput[]`;
   results go through the same merge-safe `upsert_opportunities`. A failing source is logged and skipped,
   never fails the run. No LLM: requirements stay empty, so the verdict is honestly `maybe, requirements
   not verified` until the routine or the owner fills them.
2. **The routine thinks** — the Sunday routine on the dii.tj account is rewritten: no digest email. Wed and
   Sun it (a) searches internships, schools, fellowships, trips and remote jobs and posts them to `ingest`
   with requirements and verdicts, (b) fills requirements for scanner hackathons still `not verified`,
   (c) reads both inboxes for registrations, receipts, invites, acceptances and posts them to
   `ingest-track`. The duplicate routine on the pythonhack000 account is deleted.
3. **Knows what he is in** — three layers:
   - Inbox: registration and submission emails create or advance tracks (`ingest-track`, never backwards).
   - Catalogue: one row per normalized URL, so a hackathon found by the scanner and later confirmed by email
     is the same row; once it has a track it leaves Radar for the board.
   - Radar only shows rows with no track; anything he skipped stays skipped.
4. **Telegram** — the morning scan adds one line to the bot: `Radar: 6 new since yesterday`, only when there
   is something new. Deadline digests stay as they are.

## Non-goals

LLM calls inside the scanner, scraping behind logins, Devpost account sync (no public API for a user's
registrations; the inbox covers it).

## Risks

Devpost answers 403 to some datacenter IPs; the adapter sends a browser user agent and, if blocked, the
routine still covers Devpost. Source page changes break an adapter; each adapter has a fixture test, and a
source with zero results three days running is reported in the Telegram line.

## Left to the builder

Exact query parameters per source, fixture capture, the cron minute.
