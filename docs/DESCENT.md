# Bob — The Descent

Status: designed 2026-12-03 in an interview with the owner (docs/STOPS.md, step 5); not built. Section 1 holds the owner's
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

## 2. Open

- Which dangers come at which depth, and how the modifiers stack.
- The numbers: how hard each depth is, how small a floor is, the size of each prize.
- The Lightless's bodies (which rigs of `src/render/style/`), archetypes and defence profiles, by the roster's method
  (docs/ROSTER.md).
- Whether the Gem Hoard's gem pick moves here (docs/STOPS.md section 3); depth 3 already offers one of four gems.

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
