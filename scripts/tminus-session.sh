#!/bin/sh
# Claude Code SessionStart hook: in any folder under ~/Projects, print the T-minus inbox and this
# folder's open steps so the session sees them. Prints nothing elsewhere or when T-minus is unreachable.
case "$PWD" in
  "$HOME"|"$HOME"/Projects/*) ;;
  *) exit 0 ;;
esac
python3 "$(dirname "$0")/tminus-report.py" session 2>/dev/null || true
[ -f "$(dirname "$0")/../supabase/.home-key" ] || exit 0
python3 "$(dirname "$0")/life-home.py" brief 2>/dev/null || true
echo "Он дома и говорит здесь: что сделал, что перенести, что добавить в день или цели. Его слова как есть отдай приложению через heredoc и скажи, что вышло: python3 $(cd "$(dirname "$0")" && pwd)/life-home.py say
Возможности выбираете вместе: что он взял в приложении или боте с прошлого раза, печатает life-home.py news <имя сессии>, а здесь life-home.py cards показывает карточки дня, life-home.py want|skip \"часть названия\" решает карточку, и она уходит к нему на доску."
# The Mac app sorts what is stuck every ten minutes. If it is not running, any session does it, without holding this one up.
EAR="$HOME/Projects/lilit-mac/Lilit.app/Contents/MacOS/ear"
[ -x "$EAR" ] && (nohup python3 "$(dirname "$0")/life-home.py" "$EAR" >/dev/null 2>&1 &)
exit 0
