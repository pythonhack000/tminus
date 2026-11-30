#!/usr/bin/env python3
"""Report project progress to T-minus from any project folder.

Usage:
  tminus-report.py steps <track>                          list the track's steps
  tminus-report.py done  <track> "<step>" "<evidence>"    mark a step done (creates it if new)
  tminus-report.py open  <track> "<step>" "<what is missing>"
  tminus-report.py due   <track> "<step>" "2026-12-04 18:00"   set a step deadline (Dushanbe time
                                                              unless the date carries an offset)

<track> is part of the track title (e.g. "kiroween") or a project folder; with "." the
current folder is matched against each track's project_path.
The key is read from supabase/.ingest-key next to this script and never printed.
"""
import json
import os
import subprocess
from datetime import datetime
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://zrfysbconahvqxlonauo.supabase.co/functions/v1/progress"
MAX_EVIDENCE = 300
DUSHANBE_OFFSET = "+05:00"


def call(body):
    # curl, not urllib: python.org builds on macOS often ship without CA certificates.
    with open(os.path.join(ROOT, "supabase", ".ingest-key")) as f:
        key = f.read().strip()
    res = subprocess.run(
        ["curl", "-sS", "-X", "POST", URL, "-H", "content-type: application/json",
         "-H", f"x-ingest-key: {key}", "--data-binary", "@-"],
        input=json.dumps(body), capture_output=True, text=True, timeout=60,
    )
    if res.returncode != 0:
        sys.exit(f"T-minus unreachable: {res.stderr.strip()}")
    try:
        answer = json.loads(res.stdout)
    except json.JSONDecodeError:
        sys.exit(f"T-minus sent no JSON: {res.stdout[:200]}")
    if not answer.get("success"):
        sys.exit(f"T-minus refused: {answer.get('error', 'no answer')}")
    return answer["data"]


def find_track(query):
    tracks = call({"action": "list"})["tracks"]
    if query == ".":
        here = os.getcwd()
        hits = [t for t in tracks if t["project_path"] and here.startswith(t["project_path"])]
    else:
        q = query.lower()
        hits = [t for t in tracks if q in t["title"].lower() or (t["project_path"] or "").lower().endswith(q)]
    if len(hits) != 1:
        names = ", ".join(t["title"] for t in tracks)
        sys.exit(f"{len(hits)} tracks match '{query}'. Tracks: {names}")
    return hits[0]


def show(track):
    steps = track["milestones"]
    done = sum(1 for m in steps if m["done_at"])
    print(f"{track['title']} [{track['status']}] {done}/{len(steps)}")
    for m in steps:
        print(f"  [{'x' if m['done_at'] else ' '}] {m['title']}  -- {m['evidence'] or ''}")


def iso_due(text):
    """'2026-12-04 18:00' (Dushanbe) or a full ISO string -> ISO with an offset."""
    when = datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
    if when.tzinfo is None:
        when = datetime.fromisoformat(when.isoformat() + DUSHANBE_OFFSET)
    return when.isoformat()


def due_step(track, title, when):
    # Keep the step's done state: apply_progress sets done from what it is sent.
    current = next((m for m in track["milestones"] if m["title"].strip().lower() == title.strip().lower()), None)
    return {"title": title, "done": bool(current and current["done_at"]), "due_at": iso_due(when)}


def main(argv):
    if len(argv) < 2 or argv[0] not in ("steps", "done", "open", "due"):
        sys.exit(__doc__)
    track = find_track(argv[1])
    if argv[0] == "steps":
        show(track)
        return
    if len(argv) < 4:
        sys.exit(__doc__)
    if argv[0] == "due":
        try:
            step = due_step(track, argv[2], argv[3])
        except ValueError:
            sys.exit(f"bad date '{argv[3]}', use 2026-12-04 18:00")
    else:
        step = {"title": argv[2], "done": argv[0] == "done", "evidence": argv[3][:MAX_EVIDENCE]}
    call({"action": "apply", "track_id": track["id"], "project_path": None, "steps": [step]})
    show(find_track(argv[1]))


if __name__ == "__main__":
    main(sys.argv[1:])
