# Bob — The next map at a glance (map icons)

Status: built 2026-12-05 (section 6), waiting on the owner's look in the game; planned 2026-12-05 from the owner's TODO item "Show the next map's details as icons rather than text". Section 1
is where things stand, section 2 holds the owner's decisions, section 3 what the first mock-up proposes (nothing there is
decided), section 4 what is open, section 5 the steps, section 6 what was built. Decisions taken on the way go in section 2 and in DESIGN.md Appendix A.

## 1. Where it starts

The Next map tab shows up to three offers as arched niches (`Camp.tsx`, `OfferInfo.tsx`; `leaf/camp.css`). A map's card
says, top to bottom, in words:

- its theme's name and its level, with the offset (±2) when there is one;
- its **map type**, when not plain (Crescendo, Quarry, Throng, Holdout, Crawl; Collapse and Depth are not offered), the
  explanation in a tip;
- the **Knucklebone Man**, when he waits at its end (docs/LOOT.md), as a line with an emblem;
- its **density style**, when not standard (Sparse, Packed, Clustered, Scattered), the explanation in a tip;
- **what it pays** and **who is on it**: four fixed rows of pairs (Quantity · Rarity, Experience · Bonus, monsters ·
  bosses, magic · rare), the empty ones dimmed (`OfferTable`); the bonus is words ("+1 chest", "Each champion drops a
  rare or a unique");
- the **armies** (each faction's glyph, name and share, its rule in a tip) and the **damage bar** by type (`OfferInfo`);
- its **modifiers** (map affixes, `src/data/mapAffixes.ts`): 33 can roll, none to four on a map by its level (three or four from map 60, `affixCountRange`), each a sentence with its
  number for the level band and its reward in brackets ("Monsters have +30% cold resistance (+11% item quantity)").

A boss map's card (`BossOffer`) adds the boss's portrait and brief; a Respite and a stop are cards of their own with no
monsters. Provisions, curses and blessings armed for the next map are hidden affixes: they count in the figures but the card
does not list them. The same words appear elsewhere: the HUD's top row names the map type, the first-map guard
(`GemFlow.tsx`) lists the type and the modifiers, and Wayfinder's Chalk buttons name modifiers.

With three modifiers a card is a column of sentences; comparing three cards means reading all of them.

## 2. Decided (the owner, 2026-12-05)

- **Icons in place of the text** on the next map's card, readable, saying quickly what each map's modifiers are, so the
  choice of map is a real decision: how hard, how easy, how rewarding a map will be.
- **Map types, modifiers, etc. all get icons.**
- **Arranged consistently,** so that a card can be read at a glance.
- **First a plan and a mock-up** of the icons and the card.
- **Layout A** (fixed rows, section 3), with **the numbers beside the icons**.
- **Taps, on desktop and phone alike:** a tap (or click) on an icon shows its words, as a hover does, and does nothing
  else. A tap on the card's background selects the card and turns the whole arch into a **Start** button; a second tap on
  it starts the map. A tap anywhere not on it deselects it.
- **One way in for every choice** (the owner, 2026-12-05, after the build): a map, the boss, a Respite and a stop are
  all entered the same way: the first tap picks the card, and the whole arch says **Enter**; the second tap enters. Once
  entered, a Respite or a stop holds the level: no Back, through a reload too; a stop can be left with nothing taken
  (Leave), which passes the level. The boss card is picked and entered like the others (its Face button is gone). No
  question follows the second tap ("Enter this map?" is gone, with its setting); only starting a map with no usable
  skill still asks.
- **The armies and the damage bar** stay as they are.
- **The boss card** keeps its layout (banner, portrait, brief), and what it shares with a map card
  (the Knucklebone Man, the spoils and foes, the modifiers) becomes the same icon rows; a row it has nothing for (a boss
  map has no type or spread) stays blank. The **Respite** and **stop** cards stay as they are.
- **The other places** the words appear (the HUD's top row, the first-map guard, Wayfinder's Chalk) keep their words.
- **The hidden affixes** armed for the next map (provisions, curses, blessings) are not shown on the card.

## 3. The first mock-up (2026-12-05): proposals, not decisions

The mock-up (`scripts/mapicons/`, an Artifact for the owner) shows real camps (one seed's maps 45, 47, 14 and 8, and another's map 74 with four modifiers) as today's
card and in two layouts, painted by the game's own painter, and every icon drawn so far at its true size and three times
larger. A hover or a tap shows an icon's words.

- **Technique:** shapes drawn in code, as the relics are (docs/RELIC-ART.md, where the owner chose it over pixel grids),
  with the relic kit; 44 px icons in a frame, 28 px pictures without one.
- **A grammar** rather than a picture per modifier:
  - what kind of map (its type, its spread, the Knucklebone Man): a round medallion on porphyry;
  - a modifier on the **monsters**: a round medallion on the dark ground, a ring of red inside the gold;
  - a modifier on the **player**: a heater shield on the dark ground (the shape says "you");
  - a red chevron in the upper right means "less", a red plus "more";
  - an element wears its damage colour; a ring round it means the monsters resist it, a sword beside it that they deal it;
  - spoils (quantity, rarity, experience, a chest, a type's prize) and foes (monsters, magic, rare, bosses): small pictures
    beside their numbers.
- **Layout A, fixed rows:** the same rows in the same order on every card: three settings for the kind of map (an empty
  one a dark socket), the spoils, the bonus, the foes, the armies and damage bar as today, then the modifiers as icons with
  their numbers (monsters' first). A modifier's own reward is folded into the spoils and its tip.
- **Layout B, perils against spoils:** the same icons in two columns under five pips of danger and five of spoils. The
  danger pips in the mock-up come from the bot's threat model (`scoreTheme`'s pressure), which does not know the
  character; the spoils pips multiply the three percentages.
- **All drawn** (polish pass, 2026-12-05, which the owner asked for after liking the mock-up): the five types, the four
  spreads, the Knucklebone Man, all 33 modifiers (22 on monsters, 11 on the player), the spoils and the foes.
- **Clean pixels:** every picture's edges are hard (each pixel fully drawn or empty, no soft fringe) and pictures are aged
  only lightly (a little texture and glint, no loss or grime), so a 44 px icon stays legible; the frame keeps its full age.
  The drawings are `src/ui/leaf/mapIcons.ts`; the mock-up reads them from there.

## 4. Open

- **A read of danger and spoils** (layout B's pips): layout A, the one chosen, has none, so none is built; it can come later.

## 5. Steps

1. **Mock-up** (done 2026-12-05): real offers, the game's painter, today's card beside two layouts, the icons close up.
   `npx tsx scripts/mapicons/data.ts > scripts/mapicons/data.json`, then `node scripts/mapicons/build.mjs` writes
   `scripts/mapicons/sheet.out.html`.
2. **Settle the layout and the grammar** with the owner, on the mock-up, until approved (done 2026-12-05: layout A, section 2).
3. **The rest of the icons** in batches on the same sheet, each batch reviewed (done 2026-12-05, with a polish pass).
4. **Into the game** (done 2026-12-05, section 6): the drawings in `src/ui/leaf` with a painter kind keyed by id (paintings are kept between sessions,
   so a changed drawing must change the painter's version, as the relics' did); the card in `Camp.tsx` and
   `OfferInfo.tsx`, the boss card's shared rows, and the select-then-Start tap on every map card (section 2; the boss card keeps its Face button).
5. **Check** in the browser at phone and desktop widths (done 2026-12-05), and a test that every type, density and
   rollable modifier has a drawing, so a new one cannot ship without one (`src/ui/leaf/mapIcons.test.ts`).

## 6. Built (2026-12-05)

- **The drawings** are `src/ui/leaf/mapIcons.ts`, painted as `data-paint="mapicon"` (`data-icon`, `data-frame`) and
  `data-paint="mapglyph"` (`data-glyph`) (`leaf/kinds.ts`). The painter's version is a hash of `src/ui/leaf`, so a
  changed drawing is never shown stale.
- **The rows** are `OfferKinds`, `OfferSpoils` and `OfferPerils` (`OfferInfo.tsx`), on the map cards and the boss card;
  the words table they replace is gone. An empty setting has no tip. A modifier with no drawing would keep its sentence.
  A modifier's number is the first number of its words, signed (Sharpened shows its +5%, the multiplier is in its tip).
- **The tap model:** `tapInfo` (`info.tsx`) gives an icon its tip on a hover and on a click or tap with any pointer, and
  stops there. A picked card (`Camp.tsx`, `picked`) is painted vermilion with a large Start over its faint rows, and
  every tap on it starts the map; a press anywhere off it, or a new level, lets it go. The armies' chips and the damage
  bar take the same tap, so a tap on them shows their words rather than picking the card.
- **A spoil's or a foe's number sits under its picture,** as a modifier's does, on every screen (the owner,
  2026-12-05, over the mock-up's numbers beside: it reads more naturally, and three cards across are too narrow for
  them beside). Three across (from 900 px) the name keeps two lines, so a long name does not push its rows down.
  The armies line wraps when it does not fit: on one line it widened its card past its neighbours, so the rows of three
  cards no longer lined up.
- **Seen in the browser** at a phone's width, at 1100, 1280 and 1440 px: a Holdout with four modifiers, a Throng, a
  Crawl, a boss map, map 1. A second tap on a picked card starts the map, through the first-map guard as before.
