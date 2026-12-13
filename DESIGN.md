# Design

Direction comes from the spec (`docs/superpowers/specs/2026-11-29-tminus-design.md`, "The look"):
launch control. Every opportunity is a launch and its deadline is T-0.

- Near-black `--void`, off-white `--ink`, grey `--dim`. One accent, `--signal` orange, only for
  things that need action now: under 72 hours, overdue steps, results in three days or less, a win.
- Martian Mono for every number, countdown and date; Schibsted Grotesk for text.
- Rows separated by hairlines, no cards. Section headings have a count and a grey note
  that says what to do with the rows.
- The one signature piece: the split-flap T-minus clock on the most urgent launch. Everything
  else gets a short mono countdown.
- Tokens live in `src/ui/tokens.css`. New screens reuse `board__*` sections and folds and add only
  their own row styles (see `src/hacks/hacks.css`).

Hackathons page: the right-hand column holds the one date that matters for that row
(deadline, edit window, results date or prize). Projects sit under the hackathon as a list
with a hairline on the left.
