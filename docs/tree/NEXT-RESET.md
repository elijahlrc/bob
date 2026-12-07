# Passive tree: changes queued for the next reset

Changes the owner wants made to the passive tree the next time it gets a major edit and a passive refund (a save-version
bump with `refundOldTree`, `migrate` in `src/run/save.ts`). They wait here so a deployed save is reset once, not once
per change.

**When to read this:** before any tree work that moves, retires or rewrites nodes (`src/data/passives/`). Take every open
item below into that pass, or ask the owner about the ones left out, then move each one done to "Done" with its date.

Each item records what the owner asked for in their words and what is still open. Nothing here is decided beyond that.

## Open

### 1. Remove the pure % increased damage nodes (2026-11-15)

The owner: remove the pure "% increased damage" nodes from the tree, except maybe in some niche areas and possibly the
centre of the tree.

Scope (the owner, 2026-11-15): the plain "N% damage" line (`allDamage` in `src/data/passives/lines.ts`), not the typed
ones (spell damage, sword damage, bleeding damage...). Aim to remove all of them, and maybe add some in the centre.

Where they are now (2026-11-15): 8 small nodes have `allDamage` as their only line (2 in the bow's quiver, 2 each in the
cathedral, knife and spire home areas). Six more nodes carry it beside other lines (one small node with life and one
notable in each of the cathedral, knife and spire home areas); the centre has none.

Open questions for the owner when the pass starts:

- Do the nodes that carry it beside other lines lose it too?
- How many go in the centre, if any, and where?
- What fills the nodes that go: other lines, or fewer nodes?

### 2. Crit in the top section should reach wands as well as spells (2026-11-15)

The owner: crit strike in the top section of the tree should try to apply to wands as well as spells where possible.
This runs the opposite way to item 1: that one narrows a line that was too universal, this one widens a line that is too
narrow.

Where it stands (2026-11-15, not audited node by node): the lines involved are in `src/data/passives/lines.ts`. Spell
crit is `spellCrit` (and `critChance` / `critMulti` given the spell tag), which a wand attack gets nothing from; wand
crit is the separate `weaponCrit('wand', ...)`. The wand's home is the Spire (`design/CONSTRAINTS.md`).

Open questions for the owner when the pass starts:

- Which nodes count as "the top section": the Spire's home area only, or its neighbours' crit nodes too?
- One line that covers both ("crit chance with spells and wands"), or the two lines side by side on a node?
- Crit chance only, or crit multiplier as well?
- Are any spell crit nodes meant to stay spell-only (the chaos spell and dagger spell ones, say)?

### 3. Item rarity and item quantity on the tree (2026-12-06)

The owner: add item rarity and item quantity to the tree in the next rework.

Where it stands (2026-12-06): the tree gives neither; `src/data/passives/lines.ts` has no line for `itemRarity` or
`itemQuantity`. Gear carries both (docs/LOOT.md): item rarity as a prefix and a suffix of helmets, gloves, boots, rings,
amulets and belts (about +100% on a typical build by level 40), item quantity with crit chance in the luck prefix of body
armour, weapons, shields and quivers (about +50% by level 80).

Open questions for the owner when the pass starts:

- Small nodes, notables, or both, and how many?
- Where: one area of their own, spread along the roads, or beside the crit nodes the luck affix echoes?
- Paired with power (as the luck affix pairs quantity with crit) or alone, a pure cost in power?
- How much on a build that takes them, next to what gear gives?

## Done

(None yet.)
