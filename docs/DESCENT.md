# Bob — The Descent

Status: designed 2026-12-03 in an interview with the owner (docs/STOPS.md, step 5); all seven milestones built 2026-12-04. Section 1 holds the owner's
decisions, section 2 what is still open, section 3 the milestones. Decisions taken while building go in section 1 and in
DESIGN.md Appendix A.

## 1. Decided (the owner, 2026-12-03)

**What it is.** A way down, found inside a map. Once that map is cleared the game pauses and asks: go down or leave. Below
are up to seven short floors (depths), each harder than the last, each paying a prize. Between depths the question comes
again. Death ends the run as anywhere (reprieves fire as usual).

- **Found, not foreseen:** about one map in fifteen holds a way down; the map's card does not show it.
- **One level:** every depth belongs to the level of the map it was found in, as a Crawl's maps do; nothing is refilled
  between depths (life, mana, energy shield and flasks carry over).
- **Small and deadly:** each depth is a small floor that hits hard, so going deep pays in prizes, not in monsters to farm
  or experience. The difficulty climbs quickly.
- **Harder in ways of its own:** monster modifiers stack with depth; the monsters are the Lightless (below), met only
  there; and the depths bring dangers that test the build rather than reflexes (the game plays itself, so failing light was
  dropped):
  - **spreading ground:** patches that appear, widen and hurt more over time (not instant death);
  - **flask drain:** worn flasks lose charges over time and gain fewer;
  - **choked recovery:** regeneration, leech and replenish cut by a share;
  - **eroding wards:** maximum resistances fall;
  - **tremors:** blasts telegraphed across the floor now and then;
  - **restless dead:** the slain may rise once more.
- **Tremors** (2026-12-04, on the first build): never on the first depth, and milder where they first come. The owner
  first asked for them on the threshold of landing, so that movement speed counts, in sizes that vary. Centred on the
  character they were a poor design (a melee character stays in a blast that also covers its target), so they fall at
  random around the character instead; the character's dodge is left as it is; they are smaller, a mix of sizes, and come
  more often.
- **Prizes, one per depth:** 1 Bone Dust; 2 a rare that leans better (as the Quartermaster's, `src/run/sale.ts`); 3 one of
  four gems; 4 a rare ring, amulet or belt; 5 a unique; 6 one of three uniques; 7 one of three relics. The seventh depth is
  the deepest. (A relic is worth more than a unique, so it comes last.)

**The Lightless**, a faction met only in the depths. Its question: **can the build break defences?** Its look: things that
never saw light, pale, eyeless, too many limbs, cave fauna grown monstrous, glistening, chalk-white and violet.

| Type (role)                | What it does                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shellback** (front)      | a plated, blind crawler with huge armour that cracks plate by plate as it is hit; its slam sunders, cutting the character's armour for a few seconds |
| **Brood Matron** (support) | wraps the Lightless near her in a ward that soaks damage until broken: burst breaks it, steady damage barely does                                    |
| **Lamprey** (special)      | burrows, rises under the character and strikes past energy shield, straight to life                                                                  |
| **Quillback** (ranged)     | hears the character, winds up with a clear telegraph and looses a volley of bone quills that pierce part of its armour: a large hit at range         |

**The Mother Below**, the guardian of the seventh depth, before the relic: a vast blind thing in plates, **harder than the
average boss of the level it is met at**. Its plates fall away as its life drops (less armour, more speed); Lampreys burst
from the floor around it and Quillbacks wake in the dark around the arena; its slam shatters the character's resistances
for a while.

## 1b. Taken while building (2026-12-03/04, first guesses to be tuned in play)

These are not the owner's decisions; they are what the build needed, recorded so they can be changed.

- **Where it is found:** from level 6 (`DESCENT_FROM`), never on a tenth map (boss or champion), in a Crawl or in a depth.
  The roll is seeded by the offer (`holdsWayDown`, `src/run/offers.ts`), so the same run finds the same (nothing replays a
  whole run from its inputs today: only duels are replayed, and a duel holds no way down). The way down is drawn
  in the end room, within four tiles of the exit (a dark pit with a violet lip).
- **The choice:** when the map is cleared, the game holds on the choice screen (`src/ui/DescentChoice.tsx`): the prize just
  paid (a pick when it has cards), then the next depth's prize and dangers and what the character carries. The bottom shows
  its pick and then only Leave. The run records one map with the depth reached (`MapRecord.depth`).
- **A depth** (`src/data/descent.ts`, `src/run/descent.ts`): two rooms (`DEPTH_ROOMS`), no side branches, a cavern, the
  map's area level, ending on a rare (the seventh on its guardian). Its monsters deal 22% more damage and have 18% more life
  per depth (`DEPTH_DAMAGE`, `DEPTH_LIFE`), and from the second depth each depth stacks one more ordinary monster affix
  (one that changes only the monsters), drawn once for the way down. A depth's affixes pay nothing: no item quantity,
  rarity or experience from them.
- **The dangers:** one more at each depth, in an order drawn for each way down (each depth draws from the dangers left that
  may come at it: tremors from the second), each stronger the deeper it is met
  (`dangerPower`: from about a third at depth 1 to full at depth 6). At full power: a patch of spreading ground every six
  seconds near the character, widening from 0.8 to 3.2 tiles over twelve seconds and burning up to 6% of life a second as
  chaos; flasks lose 1.2% of their charges a second and gain 60% fewer; regeneration, leech and replenish 60% less;
  maximum resistances 15% lower; every five seconds five tremors marked for 1.1 seconds at random within six tiles of the
  character, apart from each other, each of a radius between 0.8 and 2.4 tiles (about four fit on most floors), each 30% of
  life and energy shield as physical damage, growing with the square of the power (7.5% at depth 2, about 12% at 3, 17% at
  4, 23% at 5, 30% from 6); a slain monster has a 35% chance to rise once, 2.5 seconds later, at half
  life and paying nothing (never a guardian or a champion).
- **Prizes:** the Bone Dust of depth 1 is 80 before the level factor (`DEPTH_DUST`); prizes are rolled at the area level
  plus the depth; the rares lean as the Quartermaster's; the gems are four the run does not hold.
- **How often tremors land** (`npx tsx scripts/tremors.ts`: a depth with tremors alone, god mode, characters with the
  rival bots' strong kit, 120 seeds, 360 to 600 rounds a class): a blast is marked under the character in about half the
  rounds, and a round lands 27 to 36% of the time for a Vanguard, a Strider, a Mystic and a Reaver, one hit in about 14 to
  18 seconds. 30% more movement speed makes no difference beyond chance: leaving a blast from off its middle is a walk of
  under a tile, and a melee character does not leave one that also covers its target (docs/PLAYER-AI.md 3). A melee
  character is struck mostly because it keeps fighting (no safe spot within reach of its target, often in a crowd) or
  walks back in after getting out; never because a blow held it all the warning.
- **The bot** goes down while it carries at least 70% of its life and only to the third depth; the random bot tosses a coin.
- **The Lightless** (`src/data/lightless.ts`, `src/sim/lightless.ts`; their theme is the Lightless Deep, hidden from offers and
  duels): as a faction 60% more armour, fire resistance -30%, cold, lightning and chaos +25%. Bodies are branches of rigs that
  exist, chalk-white with violet: the Shellback on the beetle (a row of plates), the Brood Matron on the spider (an egg sac),
  the Lamprey on the worm (a ringed sucker), the Quillback on the boar (a fan of quills that rise as it winds up).
  - **Shellback** (bruiser): 160% more armour on top, a slam; every three hits it takes it sheds one of four plates, down to
    a fifth of its armour; its slam sunders, 50% less armour for 4 seconds.
  - **Brood Matron** (support): every six seconds wards Lightless within five tiles that have none with half their life;
    the ward mends 35% of its size a second, so only a blow bigger than what is left breaks it, and broken it is gone. Her
    death ends her wards.
  - **Lamprey** (ambusher): burrows and rises under the character; its bite goes past energy shield (a flag on the hit,
    so its damage keeps its type).
  - **Quillback** (sniper): a lance down a marked lane every three seconds, a large hit that ignores half the character's
    armour.
- **The Mother Below** (a boss with no map of its own, `map: 0`): 250% more armour, its slam shatters, -30% to every
  resistance for 6 seconds; at 75%, 50% and 25% of its life it sheds a plate (armour to three quarters, half, a quarter of
  what it was), is 15% faster for each, and two Lampreys burst from the floor around it while two Quillbacks wake six to
  nine tiles away. Harder than its peers: life 0.7 and damage 1.15 of a type's (the other bosses 0.25 to 0.56 and 0.55 to 1),
  on top of the seventh depth's modifiers. It pays no boss relic pick of its own: the seventh depth's prize is the relic.

## 2. Open

- The numbers (section 1b holds first guesses): how hard each depth is, how small a floor is, the size of each prize.
- The Lightless's bodies, archetypes and defence profiles: first guesses in section 1b, for the owner's review
  (`npm run sheet -- out.svg --types shellback,broodmatron,lamprey,quillback,motherBelow`).
- Whether the Gem Hoard's gem pick moves here (docs/STOPS.md section 3); depth 3 already offers one of four gems.
- **Abandoning inside a depth.** The map above was cleared, so today Abandon (or the automatic one, or running out of
  time) below ends the whole as cleared: the map's own reward pick is kept, and the depth's prize is not paid. That makes
  a depth a free look: go down, see the floor, leave with no cost. Whether that stands, or abandoning below costs
  something (the map's pick, a share of what was won below), is the owner's call.
- **Known, not built:** a Shellback's falling plate shows only a spark (no plate drops from the body); nothing is saved
  between depths, so a reload during a descent returns to camp with the map as it was before going down.

## 3. Milestones

1. **The way down:** a seeded door in about one map in fifteen, visible in the map; when the map is cleared the game pauses
   on a choice, go down or leave. The choice is an input to the seeded sim, so replays stay the same; the bot has a rule.
2. **The depths:** small floors chained within the level (the Crawl's machinery, `controller.ts`), nothing refilled,
   modifiers stacking with depth, little experience or loot beyond the prize.
3. **The prize ladder** of seven rungs, shown before each choice.
4. **The dangers**, built one by one as map rules the sim can play.
5. **The Lightless:** four types with bodies, kits and archetypes (`npm run sheet` to review the bodies).
6. **The Mother Below.**
7. **Text and records:** the choice screen, a glossary line for new words, the run record notes the depth reached
   (docs/TELEMETRY.md).
