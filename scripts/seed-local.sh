#!/usr/bin/env bash
# Seeds the LOCAL Supabase stack with a test owner and sample data. Never run against production.
set -euo pipefail
cd "$(dirname "$0")/.."
API=http://127.0.0.1:54321
SERVICE=$(supabase status -o env 2>/dev/null | grep '^SERVICE_ROLE_KEY' | cut -d'"' -f2)
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
EMAIL=owner@test.local

psql "$DB" -qc "delete from auth.users where email = '$EMAIL'; delete from opportunities;"
OWNER=$(curl -s "$API/auth/v1/admin/users" -H "apikey: $SERVICE" -H "authorization: Bearer $SERVICE" \
  -H 'content-type: application/json' -d "{\"email\":\"$EMAIL\",\"email_confirm\":true}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')
psql "$DB" -qc "insert into profile (user_id, citizenships, is_student, grad_year) values ('$OWNER', '{TJ,RU}', true, 2029);"
sed -i '' "s/^OWNER_USER_ID=.*/OWNER_USER_ID=$OWNER/" supabase/functions/.env
echo "$OWNER"
