# Bob — Loot, magic find and the Knucklebone Man

Status: planned 2026-12-04 in an interview with the owner (docs/STOPS.md, step 6). Section 1 is where things stand, section 2
holds the owner's decisions, section 3 what is still open, section 4 the steps. Decisions taken while building go in
section 2 and in DESIGN.md Appendix A.

## 1. Where it starts

- **Drops do not grow with level.** A monster drops an item by a fixed chance (8% normal, 25% magic, one or two from a rare;
  `rollMonsterDrops`, `src/gen/loot.ts`) of a fixed mix (60 normal, 32 magic, 7.5 rare, 1.5 unique; `rarityWeights`); a late
  map drops more only because it holds more monsters.
- **What one cleared map drops** (computed from the map and loot code, 150 to 250 seeds, plain map, every monster killed,
  no map affixes and no item rarity or quantity on the character):

  | Level | normal / magic / rare / unique | at least 1 rare | at least 2 rares | at least 1 unique |
  | ----- | ------------------------------ | --------------- | ---------------- | ----------------- |
  | 12    | 2.9 / 3.4 / 0.7 / 0.2          | 52%             | 21%              | 13%               |
  | 31    | 3.4 / 3.8 / 0.9 / 0.1          | 64%             | 23%              | 17%               |
  | 61    | 5.6 / 5.5 / 1.4 / 0.2          | 74%             | 40%              | 24%               |

  A tenth map's boss drops two uniques, a mini-boss one. Six sockets come only on body armour and two-handed weapons from
  item level 50, about 7% of those (`rollSockets`: fewer sockets likelier).

- **Item rarity** is on some uniques, three bases, one flask and one gem, and no ordinary affix or passive; quantity comes
  mostly from map affixes and themes. Rarity raises magic, rare and unique against normal alike.
- **Bone Dust** comes only from salvage.
- **The Knucklebone Man** is a stop (it costs the level, from level 8, about two in a hundred levels): throws of the bones for
  rising Bone Dust, each moving affix tiers (docs/ATTRITION.md, docs/STOPS.md).

## 2. Decided (the owner, 2026-12-04)

**Drops.**

- **They grow with level:** early maps about as now; by the late game a typical build, with its magic find, sees two to four
  times today's worthwhile drops. (The rise in the count itself is smaller than that, since magic find adds to it.)
- **Magic find is an ordinary affix:** item rarity, not quantity (quantity stays the map's). It rolls on helmets, gloves,
  boots, rings, amulets and belts; not on body armour, weapons, shields or quivers.
- **By mid game** (about level 40) a typical build carries about +100% item rarity from its gear.
- **Bone Dust rises about half as much as the drops** (if worthwhile drops triple, Dust about doubles): salvage per item is
  cut in part.

**The Knucklebone Man** is no longer a stop. He is met **inside a map**, at its end, before the return to camp; the map's
card shows his icon, so the player knows before going in. **About one map in six** holds him. He is **paid with items found
in that map**:

1. **Re-roll an affix:** the player picks an affix of an item; it becomes a random affix, of any tier, that fits the item.
   Costs one item found in the map of the same rarity as the item.
2. **Re-roll a tier:** the player picks an affix; its tier is rolled again at random. Costs two items found in the map of
   the item's rarity.
3. **Re-roll sockets:** the item's socket count is rolled again as a drop of the level would roll it. Paid with items found
   in the map with at least as many sockets as the item: one for the first re-roll of the visit, one more for each re-roll
   after it.
4. **Gamble:** costs one unique found in the map. About 15% the item is destroyed, 20% it becomes a plain drop of its type,
   60% a strong rare, 5% a unique of its base.

The tiers a re-roll may reach are the **level played's**, as his throws do today, so a kept item stays worth keeping.

- **What he works on:** the items worn and the items found in that map, never a unique (the owner, 2026-12-05: not what
  was carried before the map).
- **Paying:** the player picks which finds to give up.
- **A map that dropped nothing he takes:** he has nothing to offer, and the player goes on to camp.
- **The gamble's strong rare** leans as the Quartermaster's gear does (more affixes, better tiers, nothing promised); on a
  base with no unique, the 5% is a strong rare too, and the card says so before paying.

## 2b. Taken while building (2026-12-04, first guesses to be tuned in play)

- **The item rarity affixes** (`rarityPrefix`, `raritySuffix`, `src/data/armourAffixes.ts`): a prefix and a suffix, seven
  tiers each from item level 1 to 82, the prefix 12–20% up to 93–108%, the suffix 10–16% up to 79–92% (about four times
  the reference's ladders, which would give a typical build about +40% by level 40). A rare of those slots carries one about
  as often as a drop does (28 to 56% of pieces by slot); a build of such pieces wears about +60% at level 20, +100% at 40,
  +107% at 60 and +127% at 80 (`npx tsx scripts/rarity.ts`).
- **The ramp** (`dropRamp`, `src/data/constants.ts`): a monster's items are 1 times what they were up to item level 20,
  climbing evenly to 2.25 times at 60 and after. Chests and gems are as before. Flasks are not raised: their share of the
  drops falls as the ramp rises. With a typical build's item rarity, rares and uniques a map at level 41 are 1.8 times
  before, at 61 2.75 times, at 71 3 times (`npx tsx scripts/drops.ts --rarity 0,100`).
- **Bone Dust:** salvage pays `salvageCut` of what it did, (1 + ramp) / (2 × ramp) by the item's level, so Dust grows with
  half the rise in the count: a map at level 61 gives about 117 Dust against 63.
- **Where he waits** (`holdsKnucklebone`, `src/run/offers.ts`; numbers in `src/data/knucklebone.ts`): a seeded roll per
  offer from level 8 (where his stop began), boss maps included; never a Crawl, a depth or a map with a way down. His stop
  no longer comes up (weight 0, kept for old saves). The Debug panel puts him in every map.
- **The meeting** (`src/run/knucklebone.ts`, `src/ui/Knucklebone.tsx`): on the cleared map, before the way out, as the
  Descent's choice waits (the controller's `knuckleWait`; the reward pick comes after, at camp). It lasts until Go on, which
  closes the map. The map's finds go to the bag when he opens, so he can work on them; a paid find is gone (its gems go to the
  bag). The craft is made at the area level of the map he waited in (the item's own if higher). An item he worked on cannot
  pay for the next craft. The bot never meets him. (Built first at camp after the reward pick, which was not the plan; moved
  onto the map on 2026-12-05. A meeting in an older save is let finish at camp.)
- **No limit to a visit** beyond what the map dropped, and **the bot never meets him**, so its runs measure the rest of the
  game without him (the owner, 2026-12-04).
- **The record:** each map that held him notes the crafts made there; the run's details carry them as `knuckles`
  (docs/TELEMETRY.md).

## 2c. His figure (the owner, 2026-12-05)

- **Where:** on the map and on his screen. On a map that holds him he stands beside the portal (`plan.knucklebone`, a spot
  in the end room about two steps off the exit, fixed by the layout with no random draw), facing into the room; reaching
  the portal is reaching him. He is drawn only: the fight and the bot never see him.
- **Look, the Ram (chosen from three sketches):** a hunched caster in an oxblood robe, a narrow ram's skull worn for a face
  under the hood, its horns curling out, one eye burning (it flickers, and flares when he throws); his casting hand is bare
  bone (he throws his own knuckles), the hand on his crooked staff is missing two fingers, knucklebones round his neck. The
  face is what tells him apart, so the head is drawn larger than the body. Unique features over a generic hooded figure.
- **Style:** a Gold Leaf painting for his screen (`src/ui/leaf/knuckleArt.ts`), full height down the left of the screen
  (about 320 px; a band under his name on a phone). The painting is the master design; the map figure (`knucklebone` in
  `src/render/style/figure.ts`, 1.6 times a monster's scale) is the same shapes and colours at map size.
- **Motion:** he sways where he stands; on his screen each craft is a throw: he lifts the bones to his mouth, shakes them,
  flicks them out, and they fall before him (`KnucklePortrait`, `src/ui/`). On the map he only sways.

## 3. Open

- **The item rarity affix:** how the Items tab and the gear compare weigh it against power.
- **More drops in a map:** the time spent picking them up and the bag filling up (the character takes everything; about 30
  finds a map at level 61 against 13). Judged in play, not measured (the owner, 2026-12-04).
- **His screen with many finds:** it lists every worn and carried item in one column and every find that could pay; with
  about 30 finds a map late on, that list is long, and it is not yet seen on a phone.

## 4. Steps (all built 2026-12-04, not yet tuned in play)

1. **A baseline:** a script that prints what a map drops by level (rarity, sockets, uniques, Bone Dust), so every later step
   is measured against today.
2. **The item rarity affix** on the armour pieces and jewellery named above.
3. **The ramp in drops** and the cut in salvage per item, measured with step 1's script with a typical build's item rarity.
4. **The Knucklebone Man in maps:** his icon on the card, the meeting at the map's end, the four options paid with the map's
   finds; his stop removed.
5. **Text and records:** the card, the screen, a glossary line for new words, the run record.
