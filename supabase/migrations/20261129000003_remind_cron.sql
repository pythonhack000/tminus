-- Every 15 minutes, call the `remind` edge function.
-- The URL and the shared key live in Vault, set once per environment:
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/remind', 'remind_url');
--   select vault.create_secret('<CRON_KEY>', 'cron_key');
-- Until both exist the job does nothing.
create function call_remind() returns void
language plpgsql security definer set search_path = public as $$
declare
  url text := (select decrypted_secret from vault.decrypted_secrets where name = 'remind_url');
  cron_key text := (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key');
begin
  if url is null or cron_key is null then return; end if;
  perform net.http_post(
    url := url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', cron_key),
    body := '{}'::jsonb
  );
end $$;

revoke execute on function call_remind() from public, anon, authenticated;

select cron.schedule('tminus-remind', '*/15 * * * *', 'select public.call_remind()');
