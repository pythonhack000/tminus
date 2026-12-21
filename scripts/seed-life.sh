#!/usr/bin/env bash
# Sample notes and incomes for the life app on the LOCAL stack. The owner comes from scripts/seed-local.sh.
# The database address is fixed to 127.0.0.1, so this cannot reach the live project.
set -euo pipefail
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
OWNER=$(psql "$DB" -Atc "select id from auth.users where email = 'owner@test.local'")
[ -n "$OWNER" ] || { echo "no local owner: run scripts/seed-local.sh first" >&2; exit 1; }

# Telegram message ids 900000+ and the "Пример:" prefix mark seed rows, so a rerun replaces only them.
psql "$DB" -v ON_ERROR_STOP=1 -q <<SQL
delete from inbox_notes where user_id = '$OWNER' and tg_message_id >= 900000;
delete from incomes where user_id = '$OWNER' and title like 'Пример:%';

insert into inbox_notes (user_id, kind, body, project, transcribed, tg_message_id, tg_file_id, duration_s, created_at) values
  ('$OWNER', 'voice', 'Пример: бот записи к барберу, очередь в Telegram и напоминание за час до стрижки.', 'Swarm', true, 900001, 'seed-voice-1', 38, now() - interval '2 hours'),
  ('$OWNER', 'text', 'Пример: кнопка «Не прошёл» прямо в боте, чтобы не открывать мак.', 'T-minus', true, 900002, null, null, now() - interval '1 day'),
  ('$OWNER', 'photo', 'Пример: у кофейни меню только на одном языке, предложить сайт с QR.', 'Swarm', true, 900003, 'seed-photo-1', null, now() - interval '2 days'),
  ('$OWNER', 'voice', 'Голосовое 51 с, ещё не расшифровано', 'общее', false, 900004, 'seed-voice-2', 51, now() - interval '3 days');

insert into incomes (user_id, kind, title, amount, currency, received_on) values
  ('$OWNER', 'business', 'Пример: сайт для кофейни', 1500, 'TJS', current_date - 3),
  ('$OWNER', 'prize', 'Пример: приз городского джема', 300, 'USD', current_date - 6);
SQL
echo "seeded life app samples for $OWNER"
