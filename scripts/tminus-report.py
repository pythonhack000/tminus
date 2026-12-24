#!/usr/bin/env python3
"""Report project progress to T-minus from any project folder.

Usage:
  tminus-report.py inbox                                  tracks he joined that still have no real plan
  tminus-report.py session                                short context for a new Claude session (used by a hook)
  tminus-report.py steps <track>                          list the track's steps
  tminus-report.py plan  <track> <plan.json> [folder]     post a whole plan (see below)
  tminus-report.py done  <track> "<step>" "<evidence>"    mark a step done (creates it if new)
  tminus-report.py open  <track> "<step>" "<what is missing>"
  tminus-report.py close <track> submitted "<results date or ->" "<note>"   after the deadline: sent, waiting
  tminus-report.py close <track> dropped - "<note>"                          after the deadline: gave up
  tminus-report.py close <track> won <prize usd or -> "<award>" "<note>"    after the results: won
  tminus-report.py close <track> lost - - "<note>"                             after the results: not placed
  tminus-report.py projects <track> "Name|https://...|What it does" ...   projects on the public record
                                                              (link and sentence are optional)
  tminus-report.py hide|show <track>                         keep a sent entry off / on the public record
  tminus-report.py due   <track> "<step>" "2026-12-04 18:00"   set a step deadline (Dushanbe time
                                                              unless the date carries an offset)

Applications (jobs, internships, schools, grants; not hackathons):
  tminus-report.py pick <title part | opportunity id>     he chose a Radar item in chat: put it on his board
  tminus-report.py batch                                  picked in the bot, not sent yet: the work queue
  tminus-report.py applied <track> "<site>" [cv] [note]   sent: ticks the step, follow-up in 7 days
  tminus-report.py reply <track> replied|interview|offer|rejected|silence [note]
  tminus-report.py funnel                                 sent -> answered -> interview -> offer, by kind, site, CV

Ideas (the idea atlas on the board, #/ideas):
  tminus-report.py idea "<name>" ["<pitch>"] ["<niche>"]   drop a product idea in as a spark
  tminus-report.py atlas <projects.json | ->               the projects on this Mac, as sessions left them, see below
  tminus-report.py starters                               the atlas starter titles, one per line
  tminus-report.py starter-add <starters.json>             add starters: [{title, pitch, niche, gap, first_step,
                                                              level simple|medium|hard, source_url}]
  tminus-report.py notify "<text>"                        send him a Telegram message
  tminus-report.py demand "<idea title part>" <asked> <yes> ["120,150,200"]
                                                              owners asked, owners who said yes, and what
                                                              each yes would pay per month in somoni
  tminus-report.py build "<idea title part>" ["2027-01-10"]  start building: a track with dated steps
                                                              (needs 3 yes; launch defaults to 4 weeks out)
  tminus-report.py ideas-pending [n]                       the scout's finds nobody adapted yet (JSON)
  tminus-report.py idea-review <reviews.json>              post adaptations, see below
  tminus-report.py ideas-ru-pending [n]                    atlas cards still without Russian text (JSON)
  tminus-report.py idea-ru <ru.json>                       post Russian text: [{"id": "...", "ru": {"title": "...",
                                                              "pitch", "niche", "edge", "next_step", "signal",
                                                              "adaptation", "fit"}}]; keys left out stay English

reviews.json is a list, one entry per find from ideas-pending:
  [{"id": "...", "adaptation": "how to build it for Dushanbe as a Telegram Mini App", "score": 80,
    "fit": "why it fits him", "donor_url": "https://github.com/...", "design_url": "https://mobbin.com/..."},
   {"id": "...", "dismiss": true}]

projects.json is a list; only `project` (the folder name) is required, what is left out stays as it was:
  [{"project": "kiosk", "title": "Kiosk", "pitch": "what it is", "status": "building", "state": "what works",
    "next": "one next step", "blocker": "", "live": "https://...", "at": "2026-12-24T10:00:00+05:00"}]
A folder with several projects in it sends each as "folder.name".

plan.json is a list of steps in order:
  [{"title": "Working MVP", "due": "2026-12-04 18:00", "todo": "what exactly to do"},
   {"title": "Rules read and plan", "done": true, "evidence": "rules: 3 min video, public repo"}]
Steps with the same title as an existing one update it; new titles are added.
The owner gets the plan in Telegram.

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
NOTIFY_URL = "https://zrfysbconahvqxlonauo.supabase.co/functions/v1/notify"
MAX_NOTIFY = 3500
STARTERS_PER_CALL = 2
RU_PER_CALL = 20
MAX_EVIDENCE = 300
MAX_IDEA_TITLE = 120
MAX_IDEA_PITCH = 2000
MAX_IDEA_NICHE = 80
CURL_TIMEOUT_S = "15"
DUSHANBE_OFFSET = "+05:00"
RESPONSES = ("replied", "interview", "offer", "rejected", "silence")


def call(body, url=URL):
    # curl, not urllib: python.org builds on macOS often ship without CA certificates.
    with open(os.path.join(ROOT, "supabase", ".ingest-key")) as f:
        key = f.read().strip()
    res = subprocess.run(
        ["curl", "-sS", "--max-time", CURL_TIMEOUT_S, "-X", "POST", url, "-H", "content-type: application/json",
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


def price_line(prices):
    """', pays 120-200 somoni a month, median 150' or nothing."""
    if not prices:
        return ""
    ordered = sorted(float(p) for p in prices)
    mid = len(ordered) // 2
    median = ordered[mid] if len(ordered) % 2 else (ordered[mid - 1] + ordered[mid]) / 2
    fmt = lambda n: f"{n:g}"
    span = fmt(ordered[0]) if ordered[0] == ordered[-1] else f"{fmt(ordered[0])}-{fmt(ordered[-1])}"
    return f", pays {span} somoni a month, median {fmt(median)}"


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


def needs_plan(track):
    """A hackathon joined but not planned: no steps, or only the untouched template the bot added.
    Applications need no plan: their template steps are the plan, and they go to the batch queue."""
    steps = track["milestones"]
    return track.get("kind") == "hackathon" and (not steps or all(m["source"] == "rules" and not m["done_at"] for m in steps))


def queued(track):
    """Picked application not sent yet."""
    return track.get("kind") not in (None, "hackathon") and not track.get("applied_at")


def batch():
    tracks = [t for t in call({"action": "list"})["tracks"] if queued(t)]
    if not tracks:
        print("Queue empty: nothing picked that is not sent. New picks come in the bot on Sundays (/batch).")
    for t in tracks:
        open_steps = [m["title"] + (f" (due {m['due_at'][:10]})" if m.get("due_at") else "") for m in t["milestones"] if not m["done_at"]]
        print(f"{t['title']} [{t['kind']}] deadline {t['apply_deadline'] or 'none'}\n  {t['url']}\n  open: {', '.join(open_steps) or '-'}")


def funnel():
    rows = call({"action": "funnel"})["funnel"]
    if not rows:
        print("No applications recorded yet.")
    for r in rows:
        rate = round(100 * r["answered"] / r["sent"]) if r["sent"] else 0
        print(f"{r['dim']:>4} {r['key']:<24} sent {r['sent']:>3}  answered {r['answered']:>3} ({rate}%)  "
              f"interview {r['interviews']:>2}  offer {r['offers']:>2}  rejected {r['rejected']:>2}")


def inbox():
    tracks = [t for t in call({"action": "list"})["tracks"] if needs_plan(t)]
    if not tracks:
        print("Nothing new: every joined track has a plan.")
    for t in tracks:
        print(f"{t['title']} [{t['status']}] deadline {t['apply_deadline'] or 'unknown'}\n  {t['url']}")
        for m in t["milestones"]:
            print(f"    template: {m['title']}")


def session():
    """What a new Claude session in ~/Projects should know: new picks without a plan, and this folder's track."""
    tracks = call({"action": "list"})["tracks"]
    here = os.getcwd()
    lines = []
    fresh = [t for t in tracks if needs_plan(t)]
    waiting = [t for t in tracks if queued(t)]
    if waiting:
        lines.append(f"T-minus applications: {len(waiting)} picked and not sent ("
                     + ", ".join(t["title"] for t in waiting[:5])
                     + "). They are done in ~/Projects/applications (see its CLAUDE.md), not in project folders.")
    if fresh:
        lines.append("T-minus inbox: he joined these and they have no real plan yet. Before other work in a matching project, "
                     "read the official rules and post a plan with tminus-report.py plan (see ~/.claude/CLAUDE.md).")
        lines += [f"- {t['title']} (deadline {t['apply_deadline'] or 'unknown'}): {t['url']}" for t in fresh]
    mine = [t for t in tracks if t["project_path"] and here.startswith(t["project_path"])]
    for t in mine:
        open_steps = [m for m in t["milestones"] if not m["done_at"]]
        lines.append(f"This folder belongs to the T-minus track '{t['title']}' [{t['status']}]. Open steps:")
        lines += [f"- {m['title']}" + (f" (due {m['due_at'][:16]})" if m.get("due_at") else "") for m in open_steps]
        lines.append("Report each finished step: ~/Projects/tminus/scripts/tminus-report.py done "
                     f"\"{t['title'].split()[0].lower()}\" \"<step>\" \"<evidence>\"")
    if lines:
        print("\n".join(lines))


def plan_steps(path):
    with open(path) as f:
        items = json.load(f)
    if not isinstance(items, list) or not items:
        sys.exit("plan.json must be a non-empty list of steps")
    steps = []
    for item in items:
        step = {"title": str(item["title"]), "done": bool(item.get("done", False))}
        note = item.get("evidence") or item.get("todo")
        if note:
            step["evidence"] = str(note)[:MAX_EVIDENCE]
        if item.get("due"):
            step["due_at"] = iso_due(str(item["due"]))
        steps.append(step)
    return steps


def main(argv):
    if argv[:1] == ["inbox"]:
        inbox()
        return
    if argv[:1] == ["session"]:
        session()
        return
    if argv[:1] == ["batch"]:
        batch()
        return
    if argv[:1] == ["starters"]:
        print("\n".join(call({"action": "ideas_atlas"}).get("starters") or []))
        return
    if argv[:1] == ["starter-add"] and len(argv) >= 2:
        with open(argv[1]) as f:
            items = json.load(f)
        for start in range(0, len(items), STARTERS_PER_CALL):
            done = call({"action": "idea_starter", "items": items[start:start + STARTERS_PER_CALL]})
            for title in done["added"]:
                print(f"added: {title}")
            for title in done["duplicates"]:
                print(f"already there: {title}")
        return
    if argv[:1] == ["notify"] and len(argv) >= 2:
        call({"text": argv[1][:MAX_NOTIFY]}, NOTIFY_URL)
        print("sent")
        return
    if argv[:1] == ["idea"] and len(argv) >= 2:
        body = {"action": "idea", "title": argv[1][:MAX_IDEA_TITLE]}
        if len(argv) > 2 and argv[2] != "-":
            body["pitch"] = argv[2][:MAX_IDEA_PITCH]
        if len(argv) > 3:
            body["niche"] = argv[3][:MAX_IDEA_NICHE]
        print(f"idea saved: {call(body)['title']}")
        return
    if argv[:1] == ["atlas"] and len(argv) == 2:
        with sys.stdin if argv[1] == "-" else open(argv[1]) as f:
            items = json.load(f)
        print(f"projects in the atlas: {call({'action': 'atlas', 'items': items})['projects']}")
        return
    if argv[:1] == ["demand"] and len(argv) >= 4:
        try:
            asked, yes = int(argv[2]), int(argv[3])
        except ValueError:
            sys.exit("asked and yes are whole numbers")
        body = {"action": "idea_demand", "query": argv[1], "asked": asked, "yes": yes}
        if len(argv) > 4:
            try:
                body["prices"] = [float(p) for p in argv[4].split(",") if p.strip()]
            except ValueError:
                sys.exit("prices are numbers in somoni, comma separated: 120,150,200")
        done = call(body)
        print(f"{done['idea']}: {done['yes']} of {done['asked']} owners said yes{price_line(done.get('prices') or [])}")
        return
    if argv[:1] == ["build"] and len(argv) >= 2:
        body = {"action": "idea_start", "query": argv[1]}
        if len(argv) > 2:
            try:
                body["launch"] = iso_due(argv[2] if " " in argv[2] else f"{argv[2]} 18:00")
            except ValueError:
                sys.exit(f"bad date '{argv[2]}', use 2027-01-10")
        done = call(body)
        print(f"building: {done['idea']} is on the board, steps are dated back from launch")
        return
    if argv[:1] == ["ideas-pending"]:
        limit = int(argv[1]) if len(argv) > 1 else 15
        print(json.dumps(call({"action": "ideas_pending", "limit": limit})["ideas"], ensure_ascii=False, indent=1))
        return
    if argv[:1] == ["idea-review"] and len(argv) >= 2:
        with open(argv[1]) as f:
            reviews = json.load(f)
        if not isinstance(reviews, list):
            sys.exit("reviews.json must be a list")
        for review in reviews:
            done = call({"action": "idea_review", **review})
            print(f"{'dismissed' if done['dismissed'] else 'adapted'}: {done['reviewed']}")
        return
    if argv[:1] == ["ideas-ru-pending"]:
        limit = int(argv[1]) if len(argv) > 1 else 20
        print(json.dumps(call({"action": "ideas_ru_pending", "limit": limit})["ideas"], ensure_ascii=False, indent=1))
        return
    if argv[:1] == ["idea-ru"] and len(argv) >= 2:
        with open(argv[1]) as f:
            items = json.load(f)
        if not isinstance(items, list):
            sys.exit("ru.json must be a list")
        for start in range(0, len(items), RU_PER_CALL):
            done = call({"action": "idea_ru", "items": items[start:start + RU_PER_CALL]})
            print(f"translated {len(done['saved'])}" + (f", not found: {', '.join(done['missing'])}" if done["missing"] else ""))
        return
    if argv[:1] == ["funnel"]:
        funnel()
        return
    if argv[:1] == ["pick"] and len(argv) >= 2:
        q = argv[1].lower()
        if len(q) == 36 and q.count("-") == 4:
            print(json.dumps(call({"action": "pick", "opportunity_id": q}), ensure_ascii=False))
            return
        radar = call({"action": "radar", "limit": 100})["radar"]
        hits = [o for o in radar if q == o["id"] or q in o["title"].lower()]
        if len(hits) != 1:
            names = "\n  ".join(f'{o["title"]} [{o["kind"]}]' for o in (hits or radar))
            sys.exit(f"{len(hits)} radar items match '{argv[1]}':\n  {names}")
        print(json.dumps(call({"action": "pick", "opportunity_id": hits[0]["id"]}), ensure_ascii=False))
        return
    if argv[:1] == ["applied"] and len(argv) >= 3:
        track = find_track(argv[1])
        body = {"action": "applied", "track_id": track["id"], "via": argv[2]}
        if len(argv) > 3 and argv[3] != "-":
            body["cv"] = argv[3]
        if len(argv) > 4:
            body["note"] = argv[4][:MAX_EVIDENCE]
        print(json.dumps(call(body), ensure_ascii=False))
        return
    if argv[:1] == ["reply"] and len(argv) >= 3:
        if argv[2] not in RESPONSES:
            sys.exit(f"answer is one of {', '.join(RESPONSES)}")
        track = find_track(argv[1])
        body = {"action": "reply", "track_id": track["id"], "response": argv[2]}
        if len(argv) > 3:
            body["note"] = argv[3][:MAX_EVIDENCE]
        print(json.dumps(call(body), ensure_ascii=False))
        return
    if argv[:1] == ["plan"] and len(argv) >= 3:
        track = find_track(argv[1])
        folder = os.path.abspath(argv[3]) if len(argv) > 3 else None
        call({"action": "apply", "track_id": track["id"], "project_path": folder, "steps": plan_steps(argv[2]), "replace_template": True})
        show(find_track(argv[1]))
        return
    if argv[:1] == ["projects"] and len(argv) >= 3:
        track = find_track(argv[1])
        links = []
        for spec in argv[2:]:
            name, url, summary = (spec.split("|") + ["", ""])[:3]
            if not name.strip():
                sys.exit(f"use Name|https://link|What it does, got '{spec}'")
            item = {"name": name.strip()}
            if url.strip():
                item["url"] = url.strip()
            if summary.strip():
                item["summary"] = summary.strip()
            links.append(item)
        print(json.dumps(call({"action": "projects", "track_id": track["id"], "projects": links})))
        return
    if argv[:1] in (["hide"], ["show"]) and len(argv) >= 2:
        track = find_track(argv[1])
        print(json.dumps(call({"action": "projects", "track_id": track["id"], "public": argv[0] == "show"})))
        return
    if argv[:1] == ["close"] and len(argv) >= 3:
        track = find_track(argv[1])
        outcome = argv[2]
        if outcome not in ("submitted", "dropped", "won", "lost"):
            sys.exit("outcome is submitted, dropped, won or lost")
        arg = lambda i: argv[i] if len(argv) > i and argv[i] != "-" else None
        body = {"action": "close", "track_id": track["id"], "outcome": outcome}
        if outcome in ("won", "lost"):
            prize = arg(3)
            body["prize_usd"] = float(prize.replace(",", "").lstrip("$")) if prize else None
            body["award"] = arg(4)
            note = arg(5)
        else:
            when = arg(3)
            body["results_at"] = iso_due(when) if when else None
            note = arg(4)
        if note:
            body["note"] = note[:MAX_EVIDENCE]
        print(json.dumps(call(body), ensure_ascii=False))
        return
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
