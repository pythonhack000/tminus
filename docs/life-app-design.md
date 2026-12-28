# Life app: design

Telegram Mini App for one person. He opens it in short bursts between classes, holding the phone in one
hand in a moving marshrutka. First thing he must see: the next card to decide on, and his real score.

The look grows out of `DESIGN.md` (T-minus, launch control) but does not copy it. The forge style run
(`docs/forge/styles.md`) killed the black board with one orange accent as this season's average, and
picked the student record book (зачётка).

## What it rejects

- The average for this product type, from ui-ux-pro-max: glassmorphism, trust blue `#1E40AF` with profit
  green `#059669` on slate `#0F172A`, Caveat and Quicksand, a demo-plus-features page.
- Second-wave defaults this project is close to: near-black with one acid accent (T-minus today), paper
  with hairlines as the whole look, cream with a serif.
- Tinder for jobs: rotating throw, pink and green, hearts. The drag is a straight slide.
- A stats banner of big numbers. The score is one line of counts.

## References

- The paper зачётка: a table with "what, hours, grade, date, signature" columns and a stamp nobody can
  put for himself. The feed and the score take its table, the swipe takes its stamp.
- Telegram's own iOS lists: inset groups, 44 pt rows, hairline separators. Lists here follow them, so
  the app reads as part of Telegram rather than a foreign window.
- T-minus Radar card: tier, deadline, what it gives, the verdict on eligibility. Same facts, new paper.

## Tokens (`src/life/life.css`)

| Role | Light (Telegram light) | Dark (Telegram dark) |
|---|---|---|
| desk, behind the pages | `#e7eaed` | `#0f1114` |
| page | `#fdfdfc` | `#16191d` |
| ink | `#15181d` | `#e6e9ed` |
| faded ink, labels | `#5f6872` | `#8b949e` |
| ruling | `#c5cdd5` | `#2b3138` |
| stamp, the one accent | `#c3312b` | `#f0574c` |

The theme follows `Telegram.WebApp.colorScheme`, outside Telegram `prefers-color-scheme`. Header, background
and bottom bar are set to desk so the Telegram frame and the page match.

The stamp colour appears only on: a stamp after a decision or a real event, a deadline under 72 hours,
and the active tab mark. Nothing else is red.

Type: Golos Text (Cyrillic and Tajik glyphs: ӣ ӯ ҳ ҷ қ ғ are in it) for everything, 15-17 px body, 22-26 px
titles. PT Mono for every number, date and countdown, the way forms were filled on a typewriter.
Radius 3 px on pages and buttons, 0 on table rows. Spacing 4, 8, 12, 16, 24.

## Layout

Four tabs in a bottom bar within thumb reach: Возможности, Идеи, Деньги, Контент. One column, 16 px gutter.
Telegram's Main Button is not used; the stack has its own two buttons, because Telegram's button sits
under the thumb exactly where the skip button must be.

Возможности: score line, then the stack (the top page plus two page edges under it), then Мимо and Беру.
Undo for 6 seconds after each decision, since a shaking bus makes mis-swipes.
Идеи: notes from the bot, newest first, filter by project. Деньги: totals per currency (no conversion,
there is no honest rate source yet), the list, a form to add. Контент: the week as a зачётка table.

## Motion

One signature moment: the stamp lands on the page (scale 1.7 to 1, 180 ms, ease-out) and the page slides
off (220 ms). Routine changes 120 ms. Haptic `impactOccurred('light')` on the decision, `notificationOccurred
('success')` on a stamp that records a real event. All of it off under `prefers-reduced-motion`.

A card that shows the next thing stays where it is and only its words change (`Roll.jsx`: old ones go
up, new ones follow, the height grows with them). A finished thing is struck through by her strand, in
the place where he tapped. Tabs, piles and months change in one side wave (`flip` in `ui.jsx`). A card
put off dives into the word under the deck. Springs have no bounce, a move takes 0.3 to 0.7 s.

## Slop most at risk here

1. Stats banner on top of the stack. Keep the score to one line.
2. Card with icon in a coloured circle for each tab's empty state. Empty states are written lines.
3. Red creeping onto buttons and links. Only the stamp, urgent deadlines and the active tab mark.
4. Paper texture, torn edges, rotated cards for "character". The table and the stamp are enough.
5. Uppercase tracked labels on every section. Stamps are uppercase because real stamps are; nothing else.
