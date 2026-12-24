#!/bin/sh
# Claude Code SessionStart hook: in any folder under ~/Projects, print the T-minus inbox and this
# folder's open steps so the session sees them. Prints nothing elsewhere or when T-minus is unreachable.
case "$PWD" in
  "$HOME"|"$HOME"/Projects/*) ;;
  *) exit 0 ;;
esac
python3 "$(dirname "$0")/tminus-report.py" session 2>/dev/null || true
[ -f "$(dirname "$0")/../supabase/.home-key" ] && python3 "$(dirname "$0")/life-home.py" brief 2>/dev/null || true
