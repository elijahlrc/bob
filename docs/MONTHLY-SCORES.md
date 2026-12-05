# Rolling monthly high scores

A second high score list beside the all-time one: the same characters and the same ranking, limited to those posted in the
last 30 days. Asked for on 2026-12-05 (TODO.md, the owner's list); this plan holds what the owner decided that day and leaves
the rest open.

## 1. What the owner decided (2026-12-05)

- **Ranked by duel rating**, as the all-time list is: rating, then wins, then the older snapshot, then the id
  (`high_scores_page`, docs/rivals.sql 15c). Only snapshots that have fought and are not bots, as now.
- **A rolling window of the last 30 days**: the list always holds the characters posted in the past 30 days, so nobody is
  wiped at once. A character leaves the list when its post is more than 30 days old. No calendar months and no history of
  past months.
- **Current save version only**, like the all-time list's main table: a save-version bump (a tree reset) empties the monthly
  list until characters are posted on the new version.
- **Shown in two places, in addition to the all-time list, never instead of it:**
  - the High scores screen (`src/ui/HighScores.tsx`);
  - a run's end screen (`src/ui/Leaderboard.tsx`, at the foot of `Summary.tsx`).

## 2. What exists

- `public.rivals` holds one row per posted character, with `created_at` (the post time), `save_version`, `rating`, `fights`,
  `wins`, `bot`. A character's rating keeps moving after it is posted, with every rated fight anyone reports against it.
- `high_scores_page(save_version, outdated, start, k)` gives a page of the list with each row's rank on the whole list;
  `high_score_standing(snapshot_id, span)` gives the rows around one snapshot. Both are in docs/rivals.sql 15c and live on
  Supabase. Older builds still call them (and `high_scores`), so their signatures and results must keep working.
- The client: `loadHighScores` and `loadStanding` in `src/rivals.ts`; the screens `HighScores.tsx` (fifty rows at a time, Show
  more, the outdated box) and `Leaderboard.tsx` (`boardOf`: the top five, the rows either side of the run's character, its rank).

## 3. Milestones

### H1. The window on the server

The two list functions learn a window: rank only the snapshots posted within it. Either an added argument with a default that
means "all time" (so older builds' calls are unchanged), or two new functions beside the old ones; pick whichever keeps the old
calls working with the least risk. The rank a row carries is its rank in the window's list. Written into docs/rivals.sql as a
new numbered section, with the same grants.

Check whether the board index (`rivals_board_idx`) still serves the order with the window's filter at today's row count; add an
index only if it does not.

### H2. Applying it to Supabase

The SQL goes to the live project only with the owner's yes (it changes what every deployed build reads). Before it goes, check
that an older build's calls still give the same rows; after, check the new calls against a direct query of the table.

### H3. The client

`loadHighScores` and `loadStanding` take the window; the monthly and all-time lists are asked for side by side, and either
can fail alone (one list shown, the other's "Could not reach" line).

### H4. The High scores screen

The monthly list appears beside the all-time one. The player's own rows are marked in both.

### H5. The end screen

The run's character is shown on both lists: its slice and rank on the monthly list as well as on the all-time list.

### H6. Checks

Tests for the window's edge (a character just inside and just outside 30 days), for one list failing while the other loads,
and for the end screen's two slices (`boardOf` per list). `npm run check` and `npm run build`, then the screens in the browser
pane against the live data.

## 4. Where it stands (2026-12-05)

- **Heading:** "Last 30 days" (the owner). The all-time panel's heading is now "All time" on both screens (it was "This
  version" on the High scores screen and "High scores" on the end screen).
- **Built:** H1 as two new functions, `recent_scores_page` and `recent_score_standing` (docs/rivals.sql 15d); 15c's are
  untouched. At today's size (184 ranked snapshots on this version, 150 in the window) the board index is enough. H3 to H6:
  `RECENT_DAYS` and the `days` argument of the loaders (`src/rivals.ts`, `src/run/rivals.ts`), the two screens, the tests in
  `src/rivalsScreens.test.ts`. The window's edge and the standing rows were checked by running the function bodies as plain
  reads on the live table.
- **Layout as built, open to change:** both screens stack the two lists as panels, the last 30 days above all time; the end
  screen shows the same rows for each (the top five and two either side).
- **Left:** H2 (the functions on Supabase, with the owner's yes), then the screens in the browser against live data.
- **Still open:** whether the monthly list needs anything the all-time one lacks (a line saying when a character leaves it,
  say), or none.
