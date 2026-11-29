# T-minus

Launch control for opportunities: hackathons, internships, summer schools, fellowships, jobs and trips.
Every deadline is a launch with a live countdown.

- **Board** shows what you're in, with split-flap clocks and the steps left.
- **Radar** brings new finds one at a time, with a verdict on whether you can enter. `W` want, `S` skip.
- **Timeline** lays every deadline out by month.
- Telegram reminders 7 days, 3 days, 1 day and 6 hours before each deadline.

Live: https://pythonhack000.github.io/tminus/ (private, invite only)

## Stack

React 19, TypeScript, Vite, TanStack Query, Supabase (Postgres with row-level security, edge functions, pg_cron).

## Develop

```bash
npm install
supabase start
supabase functions serve --env-file supabase/functions/.env
./scripts/seed-local.sh
npm run dev
```

Tests: `npm test` (unit), `npm run test:db` (pgTAP), `npm run test:e2e` (Playwright).
