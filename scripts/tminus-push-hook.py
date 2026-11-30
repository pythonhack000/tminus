#!/usr/bin/env python3
"""git pre-push hook: reports T-minus steps named in the pushed commits.

A commit reports a step with a trailer in its message:

    Tminus-Done: Answering Machine demo video

The track is, in order: a `Tminus-Track: <track>` trailer in the same commit, `git config tminus.track`,
or the T-minus track whose project folder holds this repo.
Reports run in the background and never block or fail the push; results go to
.push-hook.log in the T-minus folder.
"""
import os
import subprocess
import sys

TMINUS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORT = os.path.join(TMINUS, "scripts", "tminus-report.py")
LOG = os.path.join(TMINUS, ".push-hook.log")
ZERO = "0" * 40
TRAILER = "Tminus-Done"
TRACK_TRAILER = "Tminus-Track"
SEP = "\x1d"
FIELD, RECORD = "\x1f", "\x1e"
MAX_SUBJECT = 80


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True).stdout.strip()


def pushed_range(local_sha, remote_sha):
    if local_sha == ZERO:
        return None  # deleting a branch
    if remote_sha == ZERO:
        return [local_sha, "--not", "--remotes"]  # new branch: commits no remote has yet
    return [f"{remote_sha}..{local_sha}"]


def reports(lines, default_track):
    """(track, step, evidence) for each Tminus-Done trailer in the pushed commits, oldest first."""
    repo = os.path.basename(git("rev-parse", "--show-toplevel"))
    found = {}
    for line in lines:
        parts = line.split()
        if len(parts) != 4:
            continue
        rng = pushed_range(parts[1], parts[3])
        if not rng:
            continue
        fmt = (f"%h{FIELD}%s{FIELD}%(trailers:key={TRAILER},valueonly,separator=%x1d)"
               f"{FIELD}%(trailers:key={TRACK_TRAILER},valueonly,separator=%x1d){RECORD}")
        out = git("log", "--reverse", f"--format={fmt}", *rng)
        for rec in filter(None, (r.strip() for r in out.split(RECORD))):
            sha, subject, steps, tracks = (rec.split(FIELD) + ["", "", ""])[:4]
            track = next(filter(None, (t.strip() for t in tracks.split(SEP))), None) or default_track
            for step in filter(None, (s.strip() for s in steps.split(SEP))):
                found[(track, step.lower())] = (track, step, f"{repo}@{sha}: {subject[:MAX_SUBJECT]}")
    return list(found.values())


def main():
    # "." makes tminus-report match this repo's folder against each track's project folder.
    default_track = git("config", "tminus.track") or "."
    todo = reports(sys.stdin.read().splitlines(), default_track)
    if not todo:
        return
    script = "; ".join(
        f"python3 {quote(REPORT)} done {quote(track)} {quote(step)} {quote(evidence)}" for track, step, evidence in todo
    )
    with open(LOG, "a") as log:
        log.write(f"--- {git('rev-parse', '--show-toplevel')}: {len(todo)} step(s)\n")
        log.flush()
        subprocess.Popen(["sh", "-c", script], stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True)
    print(f"T-minus: reporting {len(todo)} step(s) in the background", file=sys.stderr)


def quote(s):
    return "'" + s.replace("'", "'\\''") + "'"


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # a reporting problem must never stop a push
        print(f"T-minus hook skipped: {e}", file=sys.stderr)
