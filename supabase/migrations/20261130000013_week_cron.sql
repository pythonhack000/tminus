-- Monday 04:00 UTC = 09:00 Dushanbe: the week's load in Telegram.
select cron.schedule('tminus-week', '0 4 * * 1', $$select public.call_edge('telegram?run=week')$$);

-- Re-register the bot commands so /week shows up in the Telegram menu.
select public.call_edge('telegram?setup=1');
