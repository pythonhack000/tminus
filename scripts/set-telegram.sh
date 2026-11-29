#!/usr/bin/env bash
# Connects the T-minus reminder bot. Run it yourself; the token is read hidden and never echoed or saved.
# Before running: send any message (e.g. /start) to your bot so it can see your chat id.
set -euo pipefail
cd "$(dirname "$0")/.."
REF=zrfysbconahvqxlonauo

tg() { curl -sS "https://api.telegram.org/bot${TOKEN}/$1"; }
field() { python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

read -rsp "Bot token from @BotFather: " TOKEN
echo

ME=$(tg getMe)
if [ "$(printf '%s' "$ME" | field 'd.get("ok")')" != "True" ]; then
  echo "Telegram rejected the token: $(printf '%s' "$ME" | field 'd.get("description")'). Copy it again from @BotFather."
  exit 1
fi
echo "Token ok: @$(printf '%s' "$ME" | field 'd["result"]["username"]')"

UPDATES=$(tg getUpdates)
CHAT_ID=""
if [ "$(printf '%s' "$UPDATES" | field 'd.get("ok")')" = "True" ]; then
  CHAT_ID=$(printf '%s' "$UPDATES" | field '(d["result"][-1].get("message") or {}).get("chat", {}).get("id", "") if d["result"] else ""')
else
  echo "Can't read the bot's messages: $(printf '%s' "$UPDATES" | field 'd.get("description")')"
  echo "(A webhook or another app already uses this bot. That's fine, enter your chat id by hand.)"
fi
if [ -z "$CHAT_ID" ]; then
  echo "Your chat id: open @userinfobot in Telegram, press Start, it replies with your Id."
  read -rp "Chat id: " CHAT_ID
fi
[[ "$CHAT_ID" =~ ^-?[0-9]+$ ]] || { echo "Chat id must be a number."; exit 1; }

supabase secrets set --project-ref "$REF" TELEGRAM_BOT_TOKEN="$TOKEN" TELEGRAM_CHAT_ID="$CHAT_ID" > /dev/null
SENT=$(curl -sS -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" -H 'content-type: application/json' \
  -d "{\"chat_id\": ${CHAT_ID}, \"text\": \"T-minus is connected. Deadline reminders arrive here.\"}")
if [ "$(printf '%s' "$SENT" | field 'd.get("ok")')" = "True" ]; then
  echo "Done: secrets set, test message sent. First digest within 15 minutes."
else
  echo "Secrets set, but the test message failed: $(printf '%s' "$SENT" | field 'd.get("description")')"
  echo "Most likely you haven't pressed Start in your bot yet. Do it; reminders will arrive after that."
fi
