#!/usr/bin/env bash
# Connects the T-minus reminder bot. Run it yourself; the token is read hidden and never echoed or saved.
# Before running: send any message (e.g. /start) to your bot so it can see your chat id.
set -euo pipefail
cd "$(dirname "$0")/.."
REF=zrfysbconahvqxlonauo

read -rsp "Bot token from @BotFather: " TOKEN
echo
UPDATES=$(curl -fsS "https://api.telegram.org/bot${TOKEN}/getUpdates") || { echo "Telegram rejected the token. Check it and try again."; exit 1; }
CHAT_ID=$(printf '%s' "$UPDATES" | python3 -c 'import json,sys; r=json.load(sys.stdin)["result"]; print(r[-1]["message"]["chat"]["id"] if r else "")')
if [ -z "$CHAT_ID" ]; then
  echo "No messages yet. Send /start to your bot in Telegram, then run this again."
  exit 1
fi

supabase secrets set --project-ref "$REF" TELEGRAM_BOT_TOKEN="$TOKEN" TELEGRAM_CHAT_ID="$CHAT_ID" > /dev/null
curl -fsS -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" -H 'content-type: application/json' \
  -d "{\"chat_id\": ${CHAT_ID}, \"text\": \"T-minus is connected. Deadline reminders arrive here.\"}" > /dev/null
echo "Done: secrets set for chat ${CHAT_ID}, test message sent. First digest within 15 minutes."
