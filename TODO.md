# TODO

Loose ends to come back to. Plans with milestones live in `docs/`; this is the short list.

## The owner's list (2026-11-15)

As the owner gave them; not yet planned.

- **More interesting crafting.** It is currently too strong and too flat.
- **Make sure players see Respite.**
- **A better selection of gems** on offer.
- **Make sure forcing some off-attribute skills is possible.**
- **When a new skill tier unlocks, reward skills from that tier.**
- **A rolling monthly high score** (added 2026-12-05).
- **Show the next map's details as icons rather than text** (added 2026-12-05).

## Playtest notes (2026-11-08)

The owner's notes from watching a playtest, as written. Taken one by one into [docs/PLAYTEST.md](docs/PLAYTEST.md).

- Should say non-interactive on first screen.
- Should say about replenish of flasks?
- "Compare" is a confusing button label for "equip".
- On PC, should show node effects on hover.
- The skill tree leads to an "oh no" impulse in the player. Incremental upgrades are just boring to some players. Feels
  like it's hiding simplicity in mess. Choices are often unsatisfying.
- The map screen needs to show maps clearly when loaded.
- The map screen's choice details are appreciated.
- Force looking at the tabs (the Strategy tab was missed).
- Support gems should have a popup explaining them on first open.

## Writing

- **Rewrite the class blurbs** (`style` in `src/data/classes.ts`). All six are plain weapon descriptions ("Two daggers, quick
  and close."). They should say how each class feels to play, in the game's voice.
- **Spread the overwrought voice.** "Duel for your damned soul's fate" (`DUEL_TITLE`, `src/ui/Rivals.tsx`) is the tone we want:
  Diablo-style hellfire silliness about souls, damnation and demons. Places it could go: screen headings, the death screen,
  the run summary, stop names and flavour, button labels at big moments (New Run, Abandon the run). Rules text stays plain
  and short (CLAUDE.md, "In-game text is concise"); the voice belongs in names, headings and flavour.
- **Unique flavour lines** (`flavour` in `src/data/uniquesGen.ts` and the hand-written unique files). Too many share one
  aphorism shape ("It does not strike; it unmakes.", "Winter, with a handle."). Read twenty in a row, they feel generated.
  Start with the uniques that drop in the first ten maps.
- **Monster advice** (`src/data/monsterInfo.ts`). Most lines follow one formula ("…: evasion, block and reach help").
  Vary it.
- **Reprieve cards** (`src/ui/Satchel.tsx`). "Always ready; used up when it saves you." under every reprieve repeats the
  card's own text and the first-use tip. Cut it, or decide it earns its place.

## Bone Dust

- **More ways to earn and spend it.** Bone Dust is the only money (docs/WAYSIDE.md), but it comes almost only from
  salvage and goes almost only to the stops. Plan more sources and sinks so it is a real economy.
- **Show how much you hold.** Outside a stop's shop the total is shown nowhere: the camp and the HUD don't show it, and
  the Workbench pouch that does is closed (`CRAFTING_OPEN = false`). It should be visible in camp at least.

## Interface

- **A palette swap setting** (asked 2026-10-26). About a day's work for a clean "swap the whole palette". What exists:
  about 25 colour variables in `src/ui/leaf/leaf.css` and the painted panels' ramps in `src/data/palette.ts`. What it
  would take: move the roughly 390 hard-coded hex colours in the CSS files (`styles.css`, `items.css`, `leaf/hud.css`,
  `leaf/leaf.css`, `leaf/items.css` and others) onto those variables; key the cached panel paintings
  (`src/ui/leaf/painter.ts`, kept between sessions) by palette; add a setting. Item rarity and damage-type colours are
  the bulk of the cleanup. The base theme (backgrounds, gold, text) swaps cheaply.

## Sound

- **Plan more item drop sounds** (asked 2026-11-03). Today only a rare or unique drop sounds (Find, sound 9 in
  docs/AUDIO.md, from the sim's `drop` event); plain and magic drops were left silent (J13 there). Write a plan for more
  drop sounds during play, then build it the way AUDIO.md asks: recipes in `src/ui/sound/recipes.ts` approved by ear,
  wired in `hooks.ts`, with caps so a burst of drops does not pile up.

## Passive tree

- **Rework the Shade's start** (the Knife region, `src/data/passives/knife/`; asked 2026-10-28). Too many weapon-specific
  nodes sit near the start, so a Shade build has to pick a weapon type early. Specialising in a weapon should come later
  in a build's progression; the first points should serve any weapon. Follow docs/tree/design/PHILOSOPHY.md, and after the
  change run `npm run passives:bake` (and bump the save version with a refund if nodes in deployed saves move).

## Meta progression

- **A winner's heirloom** (asked 2026-10-26). A save that wins its run passes one item on to a future character, as a
  first step of progression from one run to the next. Built 2026-11-07: docs/HEIRLOOM.md.

## Balance

- **Thunder Rebuke and Slag Blow may be too strong early** (noted 2026-10-27). Both match the reference data (the strike
  multipliers, added damage, conversion and Slag Blow's molten balls), so it is not a translation error, but they lead the
  early melee attacks: against a stationary dummy at character level 1 Slag Blow does about 47 damage a second and Thunder
  Rebuke 30 (Crushing Blow 24); against a pack of five, 145 and 122. Slag Blow stays ahead at level 12. Thunder Rebuke's
  aura grows to 12-220 lightning at gem level 20, so it matters more later. Not yet checked: the same comparison at gem
  level 20, and the reference's Frost Sunder and Primal Strike flat damage tables, which sit well above both.
