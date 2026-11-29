# Data feeds for T-minus

Two cloud routines feed T-minus. Both POST to edge functions with the `x-ingest-key` header.
The key is stored in the routine's environment as `TMINUS_INGEST_KEY`, never in the prompt text.
`TMINUS_API` = `https://<project-ref>.supabase.co/functions/v1`.

## 1. Sunday hackathon digest (existing routine, add one step)

Routine `trig_018A3z1qePKYG6rmXg4Prd83` on the dii.tj account. Append to its prompt:

> After the digest email is sent, POST every hackathon you listed to `$TMINUS_API/ingest`
> with header `x-ingest-key: $TMINUS_INGEST_KEY` and body `{"items": [...]}`. One item per hackathon:
> `kind: "hackathon"`, `title`, `org`, `url` (the official page), `mode`, `apply_deadline` (ISO 8601 with
> offset, from the rules page), `prize_usd` (top prize, number), `source: "digest"`, and `requirements`
> from the rules text: `citizenships_allowed` / `citizenships_excluded` as ISO 3166 alpha-2 codes,
> `students_only`, `age_min`, `age_max`, `team_size`. If the rules are prose that doesn't map cleanly, add
> `verdict` (`yes`/`maybe`/`no`) and a one-line `reason` for a Tajik and Russian citizen, 2nd-year CS student
> graduating 2029, no IELTS/TOEFL. Never invent a deadline: use `null` when the page doesn't state one.
> A non-2xx answer goes into the email footer as one line.

## 2. Opportunities scan (new routine, Wed and Sun 09:00 Dushanbe)

Cron `0 4 * * 0,3` (UTC). Connectors: Gmail (personal and dii.tj inboxes). Prompt:

> You fill T-minus, a personal opportunity tracker. The owner: citizen of Tajikistan and Russia,
> 2nd-year Computer Science student at DII (Dushanbe), graduates 2029, good English but no IELTS/TOEFL,
> full-stack developer (React, React Native/Expo, Supabase, Python, three.js), open to any country,
> paid programs fine.
>
> **Part A, find new opportunities.** Search the web for internships, summer and winter schools,
> fellowships, conferences with travel grants, and remote junior jobs that he could join in the next
> 6 months. Include programs open to Russian citizens (Yandex, T-Bank, Sber, ShAD, Sirius, VK, Avito,
> Kaspersky), programs for Central Asia and under-represented regions, and international ones
> (Google, MLH Fellowship, GSoC, Outreachy, CERN, EPFL, ETH, Erasmus, DAAD, JetBrains, etc.).
> For each, read the official page and POST to `$TMINUS_API/ingest` (body `{"items": [...]}`, header
> `x-ingest-key: $TMINUS_INGEST_KEY`) with `kind`, `title`, `org`, `url`, `summary` (one sentence),
> `location_country`, `mode`, `apply_deadline` (ISO with offset or `null`), `funding`
> (`fully_funded|partial|free|paid`), `cost_estimate_usd`, `source: "scan"`, and `requirements`
> (`citizenships_allowed`, `citizenships_excluded`, `students_only`, `min_year`, `max_year` as graduation
> years, `english_cert_required`, `age_min`, `age_max`). When the rules are prose, add `verdict` and a
> one-line `reason`. Never mark `yes` unless the page confirms it. Skip anything already closed.
>
> **Part B, things he is already in.** Search both Gmail inboxes for the last 14 days: registration
> confirmations, "you're in", submission receipts, interview invites, acceptance or rejection letters.
> For each, POST to `$TMINUS_API/ingest-track` with `{"opportunity": {...same fields...},
> "status": "in_progress" | "submitted" | "accepted" | "rejected", "milestones": [{"title", "due_at"}]}`
> where milestones are the concrete next steps and their dates from the email. The endpoint never moves a
> status backwards, so sending again is safe.
>
> End with a short summary of what you posted and any non-2xx answers.
