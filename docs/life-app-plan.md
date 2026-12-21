# Life app: plan for the first milestone

Branch `claude/life-app-v0-6ce7fc`, inside the T-minus repo. Nothing here touches the live Supabase project,
the live bots or `main`. Questions that only he can answer are in `docs/life-app-questions.md`; the defaults
taken for them are reversible.

## What is already there and what it means

- Radar's `W`/`S` upsert a row in `tracks` (`status` want or skip) and call `seed_steps`
  (`useSetTrackStatus` in `src/lib/queries.ts`). The stack calls the same hook, so a swipe is a `W`.
- The T-minus bot is a webhook into the `telegram` edge function (`TELEGRAM_BOT_TOKEN`, one owner chat).
  voice-inbox is a second bot (`VOICE_INBOX_TOKEN`) that polls from the Mac. They cannot be one bot: Telegram
  refuses `getUpdates` while a webhook is set. Tokens were not opened.
- Prizes are stored on the track: `tracks.prize_won_usd` and `award`, written by `close_track` when
  `tminus-report.py close <track> won <usd>` runs. The forge `ledger.jsonl` records the same event on the Mac;
  today it holds 8 submitted, 1 lost and no wins.
- `ideas` already exists (the atlas), with the owner's own ideas next to starters.

## Pieces

1. Migration `20261221000030_life.sql`
   - `inbox_notes`: what the bot received (voice, photo, text), transcript, project label, Telegram message id
     unique per owner so a retried webhook does not file twice, file id kept so nothing is lost when the
     transcription fails.
   - `incomes`: every income, kind (business, prize, job, investment, other), amount, currency, date.
     A prize row is written by a trigger when a track is won with a prize, one row per track.
   - `life_events`: the record the Content tab and the score read. Triggers on `tracks` (took, submitted,
     replied, interview, offer, won, lost), `incomes` (money that is not a prize) and `ideas` (new idea).
     One event per kind per source row. Backfilled from current state.
   - RLS: owner reads own rows; incomes are writable by the owner; notes and events are written only by
     the service role and the triggers.
   - pgTAP test `supabase/tests/life.test.sql`.
2. Edge functions
   - `_shared/inbox.ts`: turn a Telegram message into a note, ask Gemini Flash to transcribe and route it,
     store it, answer in the chat. Dependencies are passed in, so vitest covers it without the network.
   - `telegram/index.ts`: voice, audio, photo and plain text go to the inbox; commands stay as they are.
   - `_shared/initdata.ts` and `miniapp-auth`: check the Mini App's `initData` signature and age, check it is
     the owner, answer with a one-time token hash; the page exchanges it with `verifyOtp` for a session.
3. Mini App: second Vite entry `life.html`, code in `src/life/`. Reuses the Supabase client, `my_opportunities`,
   `useSetTrackStatus` and the Radar's ranking (moved into `src/lib/opportunities.ts` so both use one function).
4. Local seed `scripts/seed-life.sh`: open items from `student-opportunities/data/opportunities.json`, a few notes,
   one test prize. Refuses to run against anything but 127.0.0.1.

## Changed after the killer run (`docs/forge/killer.md`) and the security review

- The bot stores a note before it answers Telegram and transcribes it afterwards in `EdgeRuntime.waitUntil`,
  so a slow Gemini call never makes Telegram resend the update. If storing fails the bot answers 503 and
  Telegram delivers the update again.
- Swipes and undos go through one mutation queue (`scope: tracks`) with three retries, so a bad signal on a
  bus neither loses a decision nor lets an undo overtake the swipe it takes back.
- Undo: a track the swipe created is deleted, a track that already existed goes back to `new`; the trigger
  removes the `took` event in both cases.
- Launch data signs in once: `miniapp_logins` keeps the hash of every launch traded for a session for a day,
  and launch data older than five minutes is refused.
- Telegram file URLs carry the bot token, so errors are logged with the token cut out.
- Marking a hackathon result from the phone is the next step after this milestone (question 6).

## Order

Migration and pgTAP first, then the shared function modules with tests, then the page, then the seed and a
check in the browser at phone width inside a faked Telegram launch (the real `telegram-web-app.js` reads
`#tgWebAppData` from the URL, signed with a local test token).

## Waits for his yes

- `supabase db push` of the migration to the live project.
- Deploy of `telegram` and `miniapp-auth`, and the secret `GEMINI_API_KEY` on the live project.
- The Mini App button on the T-minus bot (BotFather or `setChatMenuButton`) and the Pages deploy of `life.html`.
- Switching voice-inbox off on the Mac once the bot takes voice notes.
