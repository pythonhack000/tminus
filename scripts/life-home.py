#!/usr/bin/env python3
"""Sorts the notes Gemini could not: words from the voice on this Mac, the sorting by Claude Code without tools.

usage: life-home.py path/to/ear     (ear: prints the words of a sound file; one at a time, a second run leaves at once)
       life-home.py brief           (what he is at, for a new Claude session)
"""
import base64
import fcntl
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

POST = Path(__file__).with_name("tminus-post.sh")
CLAUDE = Path.home() / ".local/bin/claude"
FFMPEG = "/opt/homebrew/bin/ffmpeg"
WAIT_S = 180


def post(**body):
    with tempfile.NamedTemporaryFile("w", suffix=".json") as f:
        json.dump(body, f)
        f.flush()
        out = subprocess.run([POST, "life-home", f.name], capture_output=True, text=True, timeout=WAIT_S, check=True).stdout
    answer = json.loads(out)
    if not answer.get("success"):
        raise RuntimeError(answer.get("error"))
    return answer["data"]


def words(sound, ear):
    with tempfile.TemporaryDirectory() as room:
        raw, wav = Path(room, "note"), Path(room, "note.wav")
        raw.write_bytes(sound)
        subprocess.run([FFMPEG, "-loglevel", "error", "-i", raw, "-ar", "16000", "-ac", "1", wav], check=True, timeout=WAIT_S)
        return subprocess.run([ear, wav], capture_output=True, text=True, check=True, timeout=WAIT_S).stdout.strip()


def ask(prompt, content):
    line = json.dumps({"type": "user", "message": {"role": "user", "content": content}})
    out = subprocess.run(
        [CLAUDE, "-p", "--model", "sonnet", "--system-prompt", prompt, "--tools", "", "--strict-mcp-config", "--disable-slash-commands",
         "--no-session-persistence", "--setting-sources", "", "--settings", '{"disableAllHooks":true}',
         "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"],
        input=line + "\n", capture_output=True, text=True, timeout=WAIT_S, check=True, cwd=tempfile.gettempdir()).stdout
    return next(e["result"] for e in map(json.loads, out.splitlines()) if e.get("type") == "result")


def sort(note, ear):
    said, content = note["said"], []
    if note["kind"] != "text":
        file = post(action="file", id=note["id"])
        if file["mime"].startswith("image/"):
            content.append({"type": "image", "source": {"type": "base64", "media_type": file["mime"], "data": file["data"]}})
        else:
            said = words(base64.b64decode(file["data"]), ear)
    content.append({"type": "text", "text": f"<note>{said or ''}</note>"})
    return post(action="settle", id=note["id"], answer=ask(note["prompt"], content))


def main():
    if sys.argv[1] == "brief":
        print(post(action="brief")["text"])
        return
    turn = open(Path(tempfile.gettempdir(), "life-home.lock"), "w")
    try:
        fcntl.flock(turn, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    for note in post(action="waiting")["notes"]:
        try:
            print(note["id"], sort(note, os.path.abspath(sys.argv[1])))
        except (subprocess.SubprocessError, OSError, RuntimeError, StopIteration, ValueError) as e:
            print(note["id"], "still waits:", type(e).__name__, file=sys.stderr)


if __name__ == "__main__":
    main()
