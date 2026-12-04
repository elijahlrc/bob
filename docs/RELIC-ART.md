# Bob — Relic art

Status: planned 2026-12-03, from the owner's answers the same day. Steps 1 and 2 done the same day (shapes drawn in code
won; the first six approved). Step 3: all 52 drawn the same day, by six subagents in parallel, one family each, audited
and revised; the owner approved the set the same day, Headsman's Tally and the Lingering Rot after a redraw (a tally of
four bone strokes struck through in red; a candle with a green flame). Step 4 mostly built the same day: the `relic`
painter kind (`data-relic`), the effects bar's relics as 44 px icons (name and text in the tip), the reward pick's icon,
and a 96 px picture on the relic card. Step 5's test is `src/ui/leaf/relicArt.test.ts`. Step 6, the duel result, built the
same day (`src/ui/RelicRow.tsx`, the row the effects bar uses too). The drawings are `src/ui/leaf/relics/` (a file per family, the helpers in
`kit.ts`), painted by `src/ui/leaf/relicArt.ts`; the review sheet is `scripts/relics/` (`node scripts/relics/build.mjs`),
and `node scripts/relics/render.mjs <out.png> <id> ...` draws any relics to a PNG to look at. Section 2 holds the owner's
decisions; section 3 what is still open; section 4 the steps.

## 1. Why

The 52 relics (`RUN_REWARDS`, `src/data/runRewards.ts`; docs/ATTRITION.md) are shown only as words: a name and its text on
the relic cards (`RelicPanel`, `src/ui/WareCard.tsx`) and a row of names on the Character tab's effects bar
(`EffectsBar`), which the owner meant to become icons (DESIGN.md Appendix A, 2026-10-30). A picture for each relic makes
the bar compact and lets a relic be recognised before its name is read.

## 2. Decided (the owner, 2026-12-03)

- **Shapes drawn in code:** the bake-off drew six relics both ways, as shapes drawn in code (like the gems, flasks and
  gear roundels in `src/ui/leaf/kinds.ts`) and as hand-placed pixel grids; the shapes were the clear winner, and the
  grids are gone.
- **Subject per relic, readability first:** a relic shows the object it names or a sign of what it does, whichever reads
  better for that relic.
- **In a gold medallion:** every relic sits in a medallion like the painter's (`medallion`, `src/ui/leaf/shapes.ts`).
- **Attribute relics tinted:** a relic with `attrs` takes its attribute's colour (strength, dexterity, intelligence) in
  its field; the others are neutral. 25 of the 52 have `attrs`, 11 of them two. **Two attributes split the field** down
  the middle.
- **The picture stays inside the field:** nothing reaches onto the rim.
- **One icon size:** 44 px (22 art pixels), the reward pick's, on the effects bar too, where a relic chip was 37 px tall.
  A small medallion keeps a one-pixel ink line, so its field is 18 art pixels across.
- **Effects bar: icons only.** The row of names becomes a row of icons; a hover or a tap shows the name and text, as the
  text shows today.
- **Where the art appears:** the effects bar, the relic cards (the reward pick, the Quartermaster's wares, the Envious
  Dead's relic choice) and the duel result.
- **Duels: the result screen only** (2026-12-03). The duel result shows each side's relics; the rival cards, the high
  scores and the fight itself show none. Every relic a side holds shows, at the one icon size, wrapping to as many rows as
  it takes. A hover shows a relic's name and text (the owner chose hover for the rival cards, where an icon sits inside the
  card's button; on the result screen no button is in the way, so a tap on a phone shows it too, as on the effects bar).
- **Review:** a sheet of about six relics first, to settle the look, then the other relics in batches on the same sheet.
  The six: The Thirsting Cup (a plain object), Gravewarden's Satchel (cloth), The Grafted Root (a tree relic), Blind Fury
  (an abstract name), Bulwark Before the Throne (defence) and Elements at War (two attributes).

## 3. Open

- **The card's picture:** built at 96 px beside the name; the owner has not ruled on the size.
- **A count or uses on the icon:** today the bar shows only the name (each relic is held at most once; a tree relic's uses
  left are not shown). Whether an icon should show more stays open.

## 4. Steps

1. **Bake-off sheet.** The six relics drawn both ways, each in its medallion, the attribute ones tinted. Each is shown at
   its true size, aged, on the real porphyry chip of the effects bar and on a relic card, at phone and desktop widths,
   with a scaled-up copy beside it. A sheet that only shows the scaled-up copies flatters both techniques. The sheet runs
   the real painter code (`ramps.ts`, `age.ts`, `shapes.ts` from `src/ui/leaf`), so what is approved is what ships. It
   goes to the owner as an Artifact link (memory: mock-ups go out as Artifacts). The owner picks a technique.
2. **Settle the look** on the six in the chosen technique: revise until the owner approves them, the open questions of
   section 3 on the medallion and the two-attribute tint answered on the way.
3. **The rest in batches** on the same sheet, grouped by family (the pouch and flask relics, the tree's, skill and
   defence, Bone Dust, the attribute relics), each batch reviewed before the next.
4. **Into the game.** The drawings go in `src/ui/leaf`, keyed by relic id, painted by a new painter kind (`data-paint`
   with the relic's id). The effects bar becomes icons with the tip it has now; `RelicPanel` gets the picture. Paintings
   are kept between sessions (`src/ui/leaf/store.ts`), so a change to a drawing must change its cache key, or a revised
   icon shows stale (the painter's version, `LEAF_VERSION` in `vite.config.ts`, hashes `src/ui/leaf` with its folders).
5. **Check.** In the browser at phone and desktop widths. Once the art is settled (not while iterating), a test that every
   `RUN_REWARDS` id has a drawing, so a new relic cannot ship without one.
6. **The duel result.** `DuelResult.tsx` shows, for each side, its build's relics (`DuelMode.a` and `.b`, the builds as
   handed to the fight, so a rival's come from its stored build) in a row of icons under that side's name, above its
   report: a slot for it in `MapReportView` under the title. The row is the effects bar's, made one component that both
   use. A side with no relics shows no row. The Envious Dead's fight ends on the same screen, so it shows there too.
   Checked in the browser at phone and desktop widths, with a duel from the Debug panel and one against a rival.

Decisions taken on the way go in section 2 here and in DESIGN.md Appendix A.
