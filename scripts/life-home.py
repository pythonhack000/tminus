#!/usr/bin/env python3
"""Sorts the notes Gemini could not: words from the voice on this Mac, the sorting by Claude Code without tools.
Answers what he asked about his ideas and himself, too. Ideas go through the forge: Codex, DeepSeek and Grok speak first,
then Claude judges them with the web at hand, and has no other tool.

usage: life-home.py path/to/ear     (ear: prints the words of a sound file; one at a time, a second run leaves at once)
       life-home.py brief           (what he is at, for a new Claude session)
       life-home.py say < words     (what he told Claude in a terminal goes to his day, the answer is printed)
"""
import base64
import fcntl
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

POST = Path(__file__).with_name("tminus-post.sh")
CLAUDE = Path.home() / ".local/bin/claude"
COUNCIL = Path.home() / ".claude/skills/council/ask-all.sh"
MEMBERS = "deepseek,grok"
CODEX_LENS = "\n\nLens: reason it through. Start from the hardest constraint and work forward step by step."
# The brief may carry words found on the web, and nobody watches this run: Codex gets to think and nothing to act with.
CODEX_HANDS = ("shell_tool", "unified_exec", "apps", "plugins", "browser_use", "browser_use_external", "in_app_browser", "computer_use", "view_image", "hooks", "image_generation")
FFMPEG = "/opt/homebrew/bin/ffmpeg"
WAIT_S = 180
STUDY_S = 600
HUNT_S = 900
COUNCIL_S = 540
LINKS = 400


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


def ask(prompt, content, tools="", wait=WAIT_S, model="sonnet"):
    line = json.dumps({"type": "user", "message": {"role": "user", "content": content}})
    out = subprocess.run(
        [CLAUDE, "-p", "--model", model, "--system-prompt", prompt, "--tools", tools, "--allowedTools", tools, "--strict-mcp-config", "--disable-slash-commands",
         "--no-session-persistence", "--setting-sources", "", "--settings", '{"disableAllHooks":true}',
         "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"],
        input=line + "\n", capture_output=True, text=True, timeout=wait, check=True, cwd=tempfile.gettempdir()).stdout
    events = [json.loads(e) for e in out.splitlines()]
    return next(e["result"] for e in events if e.get("type") == "result"), [e for e in events if e.get("type") == "user"]


def sort(note, ear):
    said, content = note["said"], []
    if note["kind"] != "text":
        file = post(action="file", id=note["id"])
        if file["mime"].startswith("image/"):
            content.append({"type": "image", "source": {"type": "base64", "media_type": file["mime"], "data": file["data"]}})
        else:
            said = words(base64.b64decode(file["data"]), ear)
    content.append({"type": "text", "text": f"<note>{said or ''}</note>"})
    return post(action="settle", id=note["id"], answer=ask(note["prompt"], content)[0])


# Its own folder is all of his home it can see, even if some tool of its is still on.
CODEX_WALL = f'(version 1)(allow default)(deny file-read-data (subpath "{Path.home()}"))(allow file-read-data (literal "{Path.home()}") (subpath "{Path.home()}/.codex"))'


def quietly(cmd, **more):
    """What it printed, or nothing: who has no credits or is late is simply not there."""
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=COUNCIL_S, check=True, cwd=tempfile.gettempdir(), **more).stdout
    except (subprocess.SubprocessError, OSError) as e:
        print("no council:", type(e).__name__, file=sys.stderr)
        return ""


def council(brief):
    """What the other models say, by name."""
    off = [flag for hand in CODEX_HANDS for flag in ("--disable", hand)]
    with ThreadPoolExecutor() as pool:
        codex = pool.submit(quietly, ["/usr/bin/sandbox-exec", "-p", CODEX_WALL, "codex", "exec", "-c", 'web_search="disabled"', "--ignore-user-config", "--ephemeral", "--skip-git-repo-check", "--sandbox", "read-only", *off, "-"], input=brief + CODEX_LENS)
        rest = pool.submit(quietly, [COUNCIL, "--lens", "--no-search", "--models", MEMBERS, brief])
    said = [("codex", codex.result()), *re.findall(r"^===== (\w+) \(round 1\) =====\n(.*?)(?=^===== |\Z)", rest.result(), re.M | re.S)]
    return {name: text.strip() for name, text in said if text.strip() and not text.startswith("[no answer]")}


def links_in(searched):
    found = dict.fromkeys(re.findall(r'https?://[^\s"\\<>]+', json.dumps(searched, ensure_ascii=False)))
    return [u for u in found if len(u) <= 2000][:LINKS]


def study(asked):
    matter, others = asked["matter"], {}
    if asked.get("brief"):
        post(action="take", id=asked["id"])
        others = council(asked["brief"])
        matter += f"\n<council>{json.dumps(others, ensure_ascii=False).replace('<', chr(92) + 'u003c')}</council>"
    answer, searched = ask(asked["prompt"], [{"type": "text", "text": matter}], "WebSearch" if asked["search"] else "", STUDY_S, "opus" if others else "sonnet")
    return post(action="study", id=asked["id"], answer=answer, links=links_in(searched), by=list(others))


def hunt(asked):
    answer, searched = ask(asked["prompt"], [{"type": "text", "text": asked["matter"]}], "WebSearch", HUNT_S)
    return post(action="hunt", answer=answer, links=links_in(searched))


def main():
    if sys.argv[1] == "brief":
        print(post(action="brief")["text"])
        return
    if sys.argv[1] == "say":
        print(post(action="say", text=sys.stdin.read())["text"])
        return
    turn = open(Path(tempfile.gettempdir(), "life-home.lock"), "w")
    try:
        fcntl.flock(turn, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    ear, waiting = os.path.abspath(sys.argv[1]), post(action="waiting")
    work = [(n["id"], lambda n=n: sort(n, ear)) for n in waiting["notes"]] + [(s["id"], lambda s=s: study(s)) for s in waiting.get("studies", [])]
    if waiting.get("hunt"):
        work.append(("hunt", lambda: hunt(waiting["hunt"])))
    for name, do in work:
        try:
            print(name, do())
        except (subprocess.SubprocessError, OSError, RuntimeError, StopIteration, ValueError) as e:
            print(name, "still waits:", type(e).__name__, file=sys.stderr)


if __name__ == "__main__":
    main()
