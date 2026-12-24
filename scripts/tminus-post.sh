#!/usr/bin/env bash
# POSTs a JSON file to a T-minus edge function using the key stored in supabase/.ingest-key.
# Usage: scripts/tminus-post.sh ingest|ingest-track|notify|progress|life-home path/to/body.json
# Used by the local "T-minus scout" scheduled task; the key is read here and never printed.
set -euo pipefail
cd "$(dirname "$0")/.."
ENDPOINT="${1:?endpoint: ingest | ingest-track | notify | progress | life-home}"
BODY="${2:?path to a JSON body}"
case "$ENDPOINT" in ingest|ingest-track|notify|progress|life-home) ;; *) echo "unknown endpoint: $ENDPOINT" >&2; exit 2 ;; esac
[ -f "$BODY" ] || { echo "no such file: $BODY" >&2; exit 2; }
python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$BODY" || { echo "invalid JSON in $BODY" >&2; exit 2; }

HEADER=x-ingest-key; KEY=supabase/.ingest-key
[ "$ENDPOINT" = life-home ] && { HEADER=x-home-key; KEY=supabase/.home-key; } # the routines have the other one, and his notes are not for them
curl -sS -X POST "https://zrfysbconahvqxlonauo.supabase.co/functions/v1/${ENDPOINT}" \
  -H 'content-type: application/json' \
  -H "$HEADER: $(cat "$KEY")" \
  --data-binary "@${BODY}"
echo
