# TODO

Loose ends to come back to. Plans with milestones live in `docs/`; this is the short list.

## The owner's list (2026-11-15)

As the owner gave them; not yet planned.

- **Make sure players see Respite.**
- **A better selection of gems** on offer. Built as the Facet Sister; her painting, prices and words wait for a look:
  [docs/FACET-SISTER.md](docs/FACET-SISTER.md).
- **Make sure forcing some off-attribute skills is possible.**
- **When a new skill tier unlocks, reward skills from that tier.**

## Writing

- **A pass over all the flavour text, with the owner** (2026-12-06). Much of it reads trite and machine-written. Gather
  every line into one list for the owner to edit: the stops' subtitles (`flavour` in `src/data/stops.ts`), what the
  Knucklebone Man and the Facet Sister say (`src/ui/Knucklebone.tsx`, `src/ui/FacetSister.tsx`), the unique lines and the
  class blurbs below, and any other subtitles and taglines. New lines go in only after the owner's edit (CLAUDE.md).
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

## Balance

- **Thunder Rebuke and Slag Blow may be too strong early** (noted 2026-10-27). Both match the reference data (the strike
  multipliers, added damage, conversion and Slag Blow's molten balls), so it is not a translation error, but they lead the
  early melee attacks: against a stationary dummy at character level 1 Slag Blow does about 47 damage a second and Thunder
  Rebuke 30 (Crushing Blow 24); against a pack of five, 145 and 122. Slag Blow stays ahead at level 12. Thunder Rebuke's
  aura grows to 12-220 lightning at gem level 20, so it matters more later. Not yet checked: the same comparison at gem
  level 20, and the reference's Frost Sunder and Primal Strike flat damage tables, which sit well above both.
