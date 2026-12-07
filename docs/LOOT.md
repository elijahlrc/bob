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
- **Magic find is an ordinary affix:** item rarity rolls on helmets, gloves, boots, rings, amulets and belts.
- **By mid game** (about level 40) a typical build carries about +100% item rarity from its gear.
- **Luck** (the owner, 2026-12-06): body armour, weapons, shields and quivers roll a prefix of increased critical strike
  chance with increased item quantity, from item level 1, so that a typical build carries about +50% item quantity by
  level 80.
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

- **What he works on:** the items worn, never a unique (the owner, 2026-12-06, 2d).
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
- **The luck affix** (`luckPrefix`, `src/data/armourAffixes.ts`): seven tiers from item level 1 to 82, critical strike
  chance 4–6% up to 20–22% (about half a crit affix's) with item quantity 9–16% up to 99–120%, at weight 2.5, so that a rare
  of those slots carries it 37 to 66% of the time by slot (weapons least, quivers most). A build (body armour with one-hand
  and shield, two one-handers, a two-hander, or a bow and quiver) wears about +23% at level 20, +40% at 40, +45% at 60 and
  +50% at 80 (`npx tsx scripts/rarity.ts --stat itemQuantity`). With +100% rarity, +50% quantity takes a map at level 71
  from 4.4 rares to 6.6 and from 145 Bone Dust to 215 (`npx tsx scripts/drops.ts --rarity 100 --quantity 50`).
- **Chests** (the owner, 2026-12-06; `rollChest`, `src/gen/loot.ts`): as many finds as a rare monster drops items, one or two,
  one more as item quantity allows, times the ramp; each a magic-or-better item rolled with the character's item rarity, or a
  gem (40%). A map holds about one chest; at level 71 it gives about 3.4 finds with no quantity, 4.5 with +50%. A Holdout
  wave drops a chest's loot, so it grows the same way.
- **The ramp** (`dropRamp`, `src/data/constants.ts`): a monster's items are 1 times what they were up to item level 20,
  climbing evenly to 2.25 times at 60 and after. Gems are as before. Flasks are not raised: their share of the
  drops falls as the ramp rises. With a typical build's item rarity, rares and uniques a map at level 41 are 1.8 times
  before, at 61 2.75 times, at 71 3 times (`npx tsx scripts/drops.ts --rarity 0,100`).
- **Bone Dust:** salvage pays `salvageCut` of what it did, (1 + ramp) / (2 × ramp) by the item's level, so Dust grows with
  half the rise in the count: a map at level 61 gives about 117 Dust against 63.
- **Where he waits** (`holdsKnucklebone`, `src/run/offers.ts`; numbers in `src/data/knucklebone.ts`): a seeded roll per
  offer from level 8 (where his stop began), boss maps included; never a Crawl, a depth or a map with a way down. His stop
  no longer comes up (weight 0, kept for old saves). The Debug panel puts him in every map.
- **The meeting** (`src/run/knucklebone.ts`, `src/ui/Knucklebone.tsx`): on the cleared map, before the way out, as the
  Descent's choice waits (the controller's `knuckleWait`; the reward pick comes after, at camp). It lasts until Go on, which
  closes the map. The map's finds go to the bag when he opens, so they can pay; a paid find is gone (its gems go to the
  bag). The craft is made at the area level of the map he waited in (the item's own if higher). The bot never meets him. (Built first at camp after the reward pick, which was not the plan; moved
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
- **Style:** a Gold Leaf painting for his screen (`src/ui/leaf/knuckleArt.ts`), at the head of his zone (about 190 px; on a
  narrow screen 200 px beside the slot buttons, 2d). The painting is the master design; the map figure (`knucklebone` in
  `src/render/style/figure.ts`, 1.6 times a monster's scale) is the same shapes and colours at map size.
- **Motion:** he sways where he stands; on his screen each craft is a throw: he lifts the bones to his mouth, shakes them,
  flicks them out, and they fall before him (`KnucklePortrait`, `src/ui/`). On the map he only sways.

## 2d. His screen and a fifth option (the owner, 2026-12-06; built the same day)

From a mock-up of his screen built on real items.

- **Worn items only:** he works on what the character wears; the map's finds only pay.
- **Two zones:** the gear to choose from on the left (on top on a phone), what he does, what it costs and what came of it on
  the right (below on a phone), his painting on that side.
- **On PC the gear is a fixed grid,** ten cards of one size in fixed places, all on one screen, each affix on one line with
  its tier (1 the best; the mock-up's variant B); for the two affix re-rolls the player taps the line on the card.
- **On a phone the ten slots are buttons beside his painting;** a tap opens that piece's card under them.
- **A payment line says what the find is** (slot, base, sockets), never "in place of" a worn item: it is paid away.
- **Add an affix,** a fifth option: the item gains a random affix of any tier, of a kind it has room for. The price is by the
  affix it makes, in finds of the rarity the item will have: the 1st 1 magic (a normal item becomes magic), the 2nd 2 magic,
  the 3rd 1 rare (a magic item becomes rare), the 4th 2 rares, the 5th 3, the 6th 4. A rarer find may pay for a commoner one
  (a rare for a magic, a unique for a rare). It is the way back from a gamble that falls plain.
- **The re-rolls keep their prices:** an affix 1 find of the item's rarity, a tier 2.

Taken while building it (first guesses):

- **Which kind an add makes:** a prefix or a suffix at even odds where the item has room for both, then a family of that
  kind weighed as a drop's, at any tier the level allows (`knuckleAdd`, `src/run/craft.ts`).
- **A rare with fewer than two affixes** pays for an add in rares (the rarity it will have), at the price of the affix it
  makes.
- **The payment list** shows the commoner finds first.
- **The grid** from 1100 interface pixels wide, the panel the height of the screen, each card showing the affix lines that
  fit (the rest in its tip); narrower, the slot buttons.
- **The Facet Sister** keeps the first layout (the `knuckle-*` rules); his screen has its own (`kb-*`, `camp-extra.css`).

## 3. Open

- **His screen (2d):** built from the mock-up; to be judged in play. The add's numbers are to be checked against how many
  rares and magics a map drops at each stage (`scripts/drops.ts`).
- **The item rarity affix:** how the Items tab and the gear compare weigh it against power.
- **More drops in a map:** the time spent picking them up and the bag filling up (the character takes everything; about 30
  finds a map at level 61 against 13). Judged in play, not measured (the owner, 2026-12-04).
- **His screen with many finds:** the payment list holds every find that could pay; with about 30 finds a map late on, it
  is long.

## 4. Steps (all built 2026-12-04, not yet tuned in play)

1. **A baseline:** a script that prints what a map drops by level (rarity, sockets, uniques, Bone Dust), so every later step
   is measured against today.
2. **The item rarity affix** on the armour pieces and jewellery named above.
3. **The ramp in drops** and the cut in salvage per item, measured with step 1's script with a typical build's item rarity.
4. **The Knucklebone Man in maps:** his icon on the card, the meeting at the map's end, the four options paid with the map's
   finds; his stop removed.
5. **Text and records:** the card, the screen, a glossary line for new words, the run record.
