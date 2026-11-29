#!/usr/bin/env bash
# Push-triggered Pages builds do not fire on this repo, so dispatch the workflow for HEAD and
# verify the live bundle changed. Usage: scripts/deploy-site.sh [text that must appear in the bundle]
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=pythonhack000/tminus
SHA=$(git rev-parse HEAD)
[ "$(git ls-remote origin main | cut -f1)" = "$SHA" ] || { echo "push main first" >&2; exit 1; }
gh workflow run pages.yml -R "$REPO" --ref main
for _ in $(seq 1 12); do
  RID=$(gh run list -R "$REPO" --workflow pages.yml --limit 5 --json databaseId,headSha,event \
    --jq "[.[] | select(.headSha == \"$SHA\" and .event == \"workflow_dispatch\")][0].databaseId // empty")
  [ -n "$RID" ] && break
  sleep 5
done
[ -n "${RID:-}" ] || { echo "no run found for $SHA" >&2; exit 1; }
gh run watch "$RID" -R "$REPO" --exit-status > /dev/null
JS=$(curl -s "https://pythonhack000.github.io/tminus/?v=$SHA" | grep -o 'assets/index-[^"]*\.js' | head -1)
echo "live bundle: $JS"
if [ -n "${1:-}" ]; then
  curl -s "https://pythonhack000.github.io/tminus/$JS" | grep -q "$1" && echo "verified: '$1' is live" || { echo "NOT live yet: '$1'" >&2; exit 1; }
fi
