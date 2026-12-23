# Going live

Steps that need the owner, in order. Nothing here is automated on purpose.

1. **Supabase project.** Create a free project named `tminus` (region close to Dushanbe, e.g. Frankfurt).
2. **Link and push the schema.**
   ```bash
   supabase link --project-ref <ref>
   supabase db push --dry-run
   supabase db push
   ```
3. **Auth settings** (Dashboard → Authentication):
   - Sign In / Providers → Email: enabled. "Allow new users to sign up": **off** (Settings → General).
   - URL Configuration: Site URL `https://pythonhack000.github.io/tminus/`, redirect URLs the same.
   - Users → "Invite user" with his own email, then sign in once from the site.
4. **Profile row** (SQL editor, with his user id from Authentication → Users):
   ```sql
   insert into profile (user_id, citizenships, is_student, grad_year)
   values ('<user id>', '{TJ,RU}', true, 2029);
   ```
5. **Functions and secrets.** Generate two random keys (`openssl rand -hex 32`), then:
   ```bash
   supabase functions deploy ingest --no-verify-jwt
   supabase functions deploy ingest-track --no-verify-jwt
   supabase functions deploy remind --no-verify-jwt
   supabase secrets set INGEST_KEY=<key1> CRON_KEY=<key2> OWNER_USER_ID=<user id> TELEGRAM_BOT_TOKEN=<token> TELEGRAM_CHAT_ID=<chat id>
   ```
   He types the token and chat id himself; they never go into chat.
   Without Docker, bundle on their side: add `--use-api --import-map supabase/functions/deno.json`, or the
   deploy stops at `@supabase/supabase-js`. After a new bot token call `telegram?setup=1` with the cron key (webhook,
   commands, app button). `telegram?setup=face` sets the name, texts and avatar; Telegram allows a few renames a day.
6. **Cron** (SQL editor):
   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/remind', 'remind_url');
   select vault.create_secret('<key2>', 'cron_key');
   ```
7. **Seed what he's in:** POST each object of `scripts/seed-tracks.json` to `ingest-track` (check the
   Cloud9 URL first, see `scripts/SEED-NOTES.md`).
8. **Routines:** apply `docs/routines.md`; put `<key1>` into the routine environment as `TMINUS_INGEST_KEY`.
9. **Site:** create the repo, add repo secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (publishable key), enable Pages from GitHub Actions, push.
