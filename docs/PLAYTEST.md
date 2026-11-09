# Bob — Playtest fixes (plan, 2026-11-08)

The owner's notes from watching a playtest (TODO.md, "Playtest notes (2026-11-08)"), taken one at a time with the owner
for what to do about each. Only what was decided is here; points still open say so.

**Built (2026-11-08):**

- 1: `FirstMap.tsx` is three cards (what the game is; pause, speed and Abandon; the icons, with how flasks refill), each with its own tags, moved on only by its button. On a fresh browser it shows at the start of
  map 1, before the first fight.
- 2: `FLASK_REFILL` (`src/data/glossary.ts`) on the HUD flask's hover, the flask card and the third first-map card;
  `FlasksLow` in camp the first time a worn flask is under a third of its charges (intro id `flasks`).
- 3: a bag item or flask opens on `ItemCompare` / `FlaskCompareView`, which carry previous/next, the star, Discard (and
  Craft); the bag page's Compare button is gone.
- 4: `.tv-hovercard` in `TreeView.tsx`: a named node's name, the lines and the path's cost; hidden while dragging or
  zooming.
- 5: the home view opens up to `FIT_MAX_K` 0.75 with `FIT_PAD` 300 (was 0.42 and 450).
- 9: from 1100 px the Next map tab is a grid: the camp's state and notices in a column at the left (`.camp-status`), the
  choices beside it with the foot under them. At 1280 × 720 and up the three choices are in full view when it opens.
- 11: `FIRST_WALK` in `Camp.tsx`: the Next button walks Items, Skills, Strategy, the tree, Character and Last map until
  each has been opened (kept in `walk.visited`, then intro id `walk`), with the run intro's line for each tab in the
  camp bar; only in the first five maps of a run, so a player mid-run is not walked.
- 12: `SupportIntro.tsx` over the camp when the first support gem is in the bag, with Socket it (the Skills tab with the
  gem picked) and Got it; `FirstSupport` in the Skills tab is removed.

## 1. Say on the first map that the game plays itself

Note: "Should say non-interactive on first screen."

Today the first map of a device's first run waits, paused, under one card ("Your character fights on its own / Between
maps, you make it stronger.") with tags on the life and mana orbs and on pause and speed (`src/ui/FirstMap.tsx`, shown by
`Hud.tsx` while `w.t < 1`). Any click closes it.

- **Check that it shows before the first fight** on a browser that has never seen it. The owner thinks it may come
  after; if it does, fix that first.
- **Several cards, clicked through,** so it is read rather than dismissed.
- **Name the controls:** the player does not steer the fight; what they control is pause, game speed and Abandon.
- **Tags on the skill bar and the flasks** (hover, or tap, for more information), beside the orb tags, and **a tag on
  Abandon**.
- **Closes only on its button,** not on a click anywhere.
- **Abandon is open from map 1** (the owner, 2026-11-08): the block on the first four maps is gone.

## 2. Say how flasks refill

Note: "Should say about replenish of flasks?"

Kills give no flask charges; a Respite, a fallen boss, a stop or a reprieve refills the worn flasks. A HUD flask's hover
says only its charges and "Used automatically."

- **The hover says what refills it,** on the HUD flask and on the flask's item card.
- **The first-map cards (1) say it** with the flask tag.
- **Camp warns the first time the worn flasks run low** (once per device, like the other first-time notes),
  naming the Respite as the way to refill them.

## 3. A bag item opens on its compare

Note: "'Compare' is a confusing button label for 'equip'."

Today a tap on a bag item opens its page (Compare, Discard); the swap is inside Compare.

- **A tap on a bag item or flask goes straight to the compare.** The separate item page is gone for them; a gem in the
  bag keeps its page.
- **The compare takes what the page had:** Discard, the favourite star and previous/next, and its back button returns
  to the bag.

## 4. A tree node shows its lines on hover

Note: "On PC should show node effects on hover."

Today a hover lights the path to a node; its lines show only after a click, in the side panel, or on the tree when
zoomed in.

- **With a mouse, a hovered node shows a card beside the pointer:** its name, its lines and the points its path costs,
  gone when the pointer leaves. A click still picks it into the side panel.

## 5. The tree's first look

Note: "Skill tree leads to 'oh no' impulse in player."

The first open frames the start and fills the screen with every node's lines. The tree's size stays (the owner): the
fix is the screen.

- **The tree opens zoomed closer** on the start, so fewer nodes are on screen at once.

## 6 to 8. The tree's design: noted, no change

Notes: "Incremental upgrades are just boring to some players." "Feels like it's hiding simplicity in mess." "Choices
are often unsatisfying."

Recorded; no tree change from this playtest (the owner).

## 9. The map choices are in view on the Next map tab

Note: "Map screen needs to show maps clearly when loaded."

At 1440 × 900 the three choices start at the bottom edge, most of each card below the fold, under a camp column with
much empty space around it.

- **A more compact Next map tab:** the camp details and its notices, and all three choices in full, fit on the screen
  when the tab opens, and the screen still looks good.

## 10. Keep the choice details

Note: "Map screen choice details is appreciated."

- **The details on each map choice stay** through the compaction in 9.

## 11. The first run walks every tab once

Note: "Force looking at tabs (strategy tab was missed)."

The camp's Next button walks Items, Skills, the passive tree (while points are left) and the map choice; Character and
Strategy are never on it.

- **On a first run, the Next walk passes every tab the first time,** Character and Strategy included, with a one-line
  note on each, then goes back to today's short walk.

## 12. A support gem explains itself when the first one is picked

Note: "Support gems should have a popup explaining on first open."

Today the first support gem in the bag brings an inline tip in the Skills tab (`FirstSupport`, `src/ui/Skills.tsx`),
once per device.

- **The first time a support gem is picked up** (a reward card or a drop), a card that must be closed explains it, with
  the suggested pairing and a button to the Skills tab with the gem picked. It replaces the inline tip.
