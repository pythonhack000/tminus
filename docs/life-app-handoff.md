# Life app handoff

Last commit: 518a892 (branch claude/life-app-v0-6ce7fc, local only). Tests in src/life green, browser check done at 375 px and 1280 px, light and dark.

New scope from the owner, not started yet. Order: backend and logic first, then the whole look.

1. Read all of T-minus before writing anything: src/ (radar, board, hacks, ideas atlas, record, timeline), supabase/migrations 024 to 029 (ideas, idea_sources, idea_scout, idea_tracks, take_starter, idea_ru), functions ideas-scout and _shared/ideas, progress, docs/routines.md, scripts/tminus-report.py, ~/Projects/applications, student-opportunities/data/opportunities.json.
2. Ideas tab sits on the atlas: inbox_notes gets a nullable idea_id to ideas. A weekly batch groups notes about one thing into a new spark idea or attaches them to an existing idea. Reuse ideas-scout where it already does the work.
3. Opportunities become a daily portion: each morning (Asia/Dushanbe) up to three per category (hackathons, jobs, internships, grants and scholarships, other). Home shows one pile per category with counts, tap opens the swipe for that pile. Rank in one pure function shared by app and bot: can he apply at all, then days to deadline, then value, then likeness to past right swipes. Empty category stays empty. Left swipe never returns, unreviewed items roll over until the deadline. Store the day's picks in a table so the portion is fixed for the day. Each type gets its own card layout, one accent, no badge rainbow. Bot sends one line with counts and a Mini App button.
4. All app and bot text in one dictionary (Lilith voice, uncensored, jokes from his real data), swappable for a clean voice later.
5. Money: money in play (prizes of submitted hackathons with result dates, salaries of applications waiting for an answer), streams by source (Swarm, prizes, work, investments), a goal with progress, somoni next to dollars. Link opportunity, idea (idea_tracks), money and week events.
6. Telegram layer: fullscreen, vertical swipes off, add to home screen; check Context7 first. Keep everything Telegram in src/life/telegram.ts. No new bot token: the T-minus bot is reused.
7. Look: the current style is rejected (red accent and anything copied from T-minus DESIGN.md). Run forge style mode from scratch, starting from the material in /private/tmp/claude-501/s/534694498666/scratchpad/forge-style/ (brief, two directions, Venice lines; write Lilith's lines by hand). Live previews of all four tabs with a real swipe on motion, render loop, Slop Cop. Logo, bot name and avatar from the same direction.
8. Report: hard stops (live database, live bots, deploy, push to main, keys) and BotFather steps with ready texts for name, about and description.
