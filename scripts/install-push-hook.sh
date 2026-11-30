#!/usr/bin/env bash
# Installs the T-minus pre-push hook into a project repo.
# Usage: scripts/install-push-hook.sh <repo folder> [track, e.g. kiroween]
# Without a track the hook uses a Tminus-Track trailer or the track whose project folder holds the repo.
set -euo pipefail
REPO="${1:?repo folder}"
TRACK="${2:-}"
HOOK_SRC="$(cd "$(dirname "$0")" && pwd)/tminus-push-hook.py"

cd "$REPO"
HOOKS="$(git rev-parse --git-path hooks)"
HOOK="$HOOKS/pre-push"
if [ -e "$HOOK" ] && ! grep -q tminus-push-hook "$HOOK"; then
  echo "a different pre-push hook already exists in $REPO, not touching it" >&2
  exit 1
fi
mkdir -p "$HOOKS"
printf '#!/bin/sh\nexec python3 "%s" "$@"\n' "$HOOK_SRC" > "$HOOK"
chmod +x "$HOOK"
[ -n "$TRACK" ] && git config tminus.track "$TRACK"
echo "T-minus hook installed in $(git rev-parse --show-toplevel)${TRACK:+ for track '$TRACK'}"
