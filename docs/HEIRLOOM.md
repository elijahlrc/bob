# Bob — A winner's heirloom

Status: planned 2026-11-06, questions answered and built 2026-11-07, the server's new column included. A first vertical
pass: the smallest version that goes from a won run to a new run carrying the item, end to end. Section 2 holds the
owner's decisions; section 4 says what was built and how.

## 1. Why

Nothing passes from one run to the next today but the codex of uniques found (`src/run/codex.ts`) and the tips seen. A
winner's heirloom is a first step of progression across runs (TODO.md, asked 2026-10-26): a run that wins passes one item
on to a future character. A win is rare (12 of 1,240 posted runs on 2026-11-06), so it is a reward for the few, and a
reason to try again after one.

## 2. Decided (the owner, 2026-11-06 and 2026-11-07)

**Earning it**

- **Win only:** clearing map 100 (`run.phase === 'victory'`) earns an heirloom; nothing short of a win does.
- **Difficulty plays no part:** difficulty is not a player-facing feature, so it is not considered in anything the player
  sees here.
- **A worn piece:** the winner picks one piece they wear: a weapon, armour or jewellery. Nothing from the bag, and no
  gems, flasks or relics.
- **Picked on the victory screen, or lost:** leaving the victory screen, or closing the tab, without keeping a piece gives
  up the heirloom.
- **Empty sockets:** the heirloom keeps the item's sockets and links but not the gems in them.

**The collection**

- **Kept for good:** once earned, an heirloom can be taken into every future run. Each win adds one.
- **No limit, removable:** the collection has no size limit, and the player can remove an heirloom they no longer want.
- **Kept on the device:** in this browser, like the codex and the tips, not on the server.

**The heir's run**

- **One per run, any class:** a new run takes at most one heirloom, and any class can take any heirloom.
- **Chosen on the new-run screen:** beside the class, when the run starts. It arrives in the bag at map 1.
- **As it was, gated:** the item comes over unchanged but for its gems. It waits in the bag until the heir meets its level
  and attribute requirements (`canEquip`, `src/run/inventory.ts`, already gates both).
- **Marked in the bag:** the heir's copy is marked as an heirloom on its card and in the bag. It shows nothing else of
  where it came from.
- **Like any item, favourited:** the copy may be salvaged, sold or crafted like any other item, and starts as a favourite
  so it is not salvaged by accident. The collection keeps its own copy either way.

**Marking the run**

- **Only if worn** (2026-11-07): the high scores and a rival's card in duels mark a character that wears an heirloom
  when its run ends, not every run that started with one. The run statistics sent to the server say whether the run
  started with an heirloom, and whether it was still worn.

## 3. The vertical pass

Each step is small and leaves the game working. Together they make the whole loop playable once.

**H1. The collection (headless).** `src/run/heirloom.ts`: load, add, remove and list the heirlooms in the controller's
`KeyValueStore` under one key (`bob.heirlooms`), with its own version number so a stored item can be brought up to date
when items change (the way `migrate` in `src/run/save.ts` does for runs). An entry is the item as it was won, its sockets
emptied. Unit tests for add, remove, load, emptied sockets and a stored item from an older version.

**H2. Picking it on the victory screen.** On `Summary` when the run is won (`c.screen === 'victory'`): a choice of the
pieces the character wears (`run.build.equipment`), and a button that keeps the chosen piece. `c.run` is still held after
the run's save is deleted, so the items are there to pick from. Once kept, the screen says so; nothing is kept if the
player leaves first.

**H3. Taking it into a new run.** `ClassSelect` shows the collection when it is not empty: the player may pick one
heirloom (or none), or remove one. `beginRun` / `newRun` take the pick, put a copy in the bag with a new uid from the
run's own uid source, mark the copy as an heirloom (an optional field on `Item`), add it to `run.favourites`, and record
on `RunState` that the run carries an heirloom (an optional field, so saves from before load unchanged). The item card
and the bag row show the mark.

**H4. Marking the run.** The posted rival row (`src/run/rivals.ts`) and the run record (`src/run/telemetry.ts`) carry
whether the run started with an heirloom; the leaderboard (`src/ui/Leaderboard.tsx`) and the rival's card in a duel show
a mark. This needs a column on two server tables (`rivals`, `runs`), a change to the live database that is confirmed with
the owner before it is applied.

**H5. Words and a play-through.** A line for "heirloom" in `src/data/glossary.ts` (new UI brings a new word). Then one
win played to the end in the browser (the Debug panel or the dev hooks get a run to map 100), a worn piece kept, a new
run started with it, and the copy checked in the bag: marked, favourited, sockets empty, and kept there by its
requirements until the heir meets them.

## 4. Built (2026-11-07)

- **H1:** `src/run/heirloom.ts` (`keepHeirloom`, `listHeirlooms`, `removeHeirloom`, `asHeirloom`), tested in
  `heirloom.test.ts`. An entry that no longer reads (an unknown base) is dropped on load.
- **H2:** `HeirloomPick` (`src/ui/Heirloom.tsx`) on the victory screen; `Controller.keepHeirloom` keeps one piece per win.
- **H3:** `HeirloomChoice` above the classes on the new-run screen, with a remove that asks first; `beginRun` /
  `startRun` / `newRun` take the pick. The copy carries `Item.heirloom`, shown as "Heirloom" on the bag row, the item
  page and the item card; `RunState.heirloom` marks the run.
- **H4:** the run record carries `heirloom: 'worn' | 'carried'` in `details`, so `runs` needs no new column. Worn is
  `wornHeirloom(build)`: the rival row sends `heirloom` only then, and `high_scores_page` and `high_score_standing`
  return it (`docs/rivals.sql`); a rival's card reads it from the build it already has, so `rivals_for` is unchanged.
  The high scores and a rival's card show a ✦ that explains itself on hover or tap. The column and the two
  functions went onto the live database on 2026-11-07 (with the owner's go), before the client that sends it.
- **H5:** the glossary line, and a play-through in the browser (a won run kept its body armour, a new Mystic took it,
  the copy was in the bag starred, marked and with its sockets empty, and a remove took it out of the collection).
