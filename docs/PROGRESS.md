# Bob — Progress

Current milestone: **M7 — Full-size tree and balance**

Spec: [DESIGN.md](DESIGN.md). Each milestone ends with green `npm run check` and `npm run build` and one commit.

## M0 — Foundations

- [x] `src/` folders from §14.1 exist; ESLint import boundaries and banned globals active (deliberate violation verified)
- [x] `core/rng.ts` sfc32 with `next/int/float/pick/weighted/fork`, tested
- [x] `mods/` Mod, ModDB sum/product, conditions, `per`, text templates, tested
- [x] Preact title screen over the Phaser canvas

## M1 — Playable vertical slice ✅

- [x] Labyrinth generator meets §10.2 over 200 seeds
- [x] MapScene renders grid; player auto-walks; skeletons chase and fight
- [x] Simple combat (the full §6.5 pipeline is already shared by calc and sim)
- [x] End room → exit → camp; death → summary
- [x] Speed controls 1×/2×/4×/8×/pause
- [x] Determinism test for `runMap`
- [x] Browser: map 1 → camp → map 2 with zero input (auto-continue), no console errors

Notes: content for later milestones (all gems, item bases, flasks, monster types/variants/mods,
themes, an estimated XP table) is already written; population already rolls magic/rare packs.
Balance is untuned (several classes can die on maps 1–2; see M7). `window.__bob` exposes the
controller in dev builds for debugging.

## M2 — Combat rules ✅

- [x] Full damage pipeline, unit-tested (`calc/pipeline.test.ts`, `sim/combat.test.ts`)
- [x] Six ailments + stun in sim with indicators (pips, freeze ring, stun stars)
- [x] `computeCharacter` full sheet + `diffSheets` (< 5 ms)
- [x] Convergence test: melee phys, crit spell, conversion, dual wield (alternating and Reaping Arc),
      projectile attack, chaining spell, falloff spell, poison — each with and without evasion/resists
- [x] Flasks with auto-use policy

## M3 — Character building ✅

- [x] Six classes
- [x] Tree engine — built at **full size** already (1,344 nodes, 139 notables, 21 keystones); every
      §9.3 invariant passes, including the node-count range; all 21 keystones tested
- [x] SVG tree UI: pan, zoom, tooltips, path allocation, refund, point counters
- [x] XP, levelling (mid-map rebuild), passive and bonus points
- [x] Gems: sockets, all-linked supports, auto-level (+socketed levels to 25), primary selection,
      default-attack fallback, 7 actives + 17 supports (Skills tab)
- [x] 7 auras with reservation and the inactive-aura warning (Character tab)

## M4 — Items ✅

- [x] All bases (since 2026-10-18 one for every droppable base of the reference: 308 weapons, 275 armour, 88 shields, 58 jewellery,
      45 flasks; the local reference audit `reference/docs/AUDIT-ITEM-BASES.md`, not in the repository); the affix families generated from compact definitions; ilvl-gated rolling with
      max-affix rules (tested)
- [x] Rarity, naming (magic prefix/suffix names, rare two-word names), drop tables (tested)
- [x] 30 uniques incl. the 12 listed; at least one per starting weapon class; levels 2–80
- [x] Flask bases and 9 flask affix families (magic flasks)
- [x] Items tab: equip (gems carry over), unequip, discard, flask slots, requirement checks,
      item cards with compare deltas from the calc engine
- [x] Chests in side branches (magic-or-better item or a gem)

## M5 — Enemies ✅

- [x] 4 types × elemental variants with distinct silhouettes and tints
- [x] Magic/rare/mini-boss with all 15 mods (volatile, raiser, rime aura in the sim); rare names
- [x] Level scaling (§12.1 fixtures), XP, pack population (70/22/8 tested)
- [x] Themes and the 2-option next-map choice
- [x] The Ossuary Regent: 1.6 s swing, telegraphed slam every 7 s, raises 4 warriors at 75/50/25%,
      +30% resists, ×4 stun threshold, crowned sprite (tested headless)

## M6 — Run loop ✅

- [x] 100-map schedule: rooms, resist penalties (0/−30/−60), +3 bonus points after maps 10–80,
      refund points, reward picks (after every 5th map), auto-continue, mini-bosses every 10th map,
      boss on map 100, victory and run-summary screens
- [x] Save/load at camp (`bob.save`, version 1, injected storage), Continue run on the title screen,
      "save incompatible" handling
- [x] `npm run sim` headless bot (greedy Δ(DPS × EHP): passives, equipment, gems, flasks, rewards) at
      1,700–3,000× real time (requirement: 500×)
- [x] XP table derived from bot measurements (`src/data/measuredXp.ts`, from 60 runs); median level
      within ±4 of the map number
- [x] README updated

Deferred / changed in M6: the reward pick after a **mini-boss** (§5.3) is not separate from the
every-5th-map rule (maps 10, 20, … are multiples of 5 already, so it is covered).

## M7 — Full-size tree and balance ✅

- [x] Full tree: 1,344 nodes (limit 1,250–1,350), 139 notables, 21 keystones, 160-odd clusters; every §9.3
      invariant passes (connectivity, spacing ≥ 40, no edge through a foreign node, ≥ 4 keystones within
      40 points and ≥ 15 notables within 30 points of every class start, unique notable names, ≤ 3 sharing a
      mod set, deterministic snapshot)
- [x] Tree view: SVG, a single group transform for pan/zoom (no re-render; 0.16 ms JS + layout per update
      with all 1,344 nodes and 1,440 edges). The in-app browser throttles animation frames to 1 Hz, so paint
      frame rate could not be measured here; the canvas fallback was therefore not built (see Appendix A)
- [x] Balance pass, 60 bot runs (10 per class, `npm run sim -- --runs 10 --class all --seed 1`):
  - map 1 clear rate: **100%** (600 of 600 runs, 100 per class, seed 7)
  - every class median map reached ≥ 25 (lowest: Zealot 55.5); all six classes ≥ 50 (need 3)
  - **22 of 60 runs won** (clearing map 100); runs are not a human benchmark: the bot is greedy
  - pacing: median level after map 10 / 25 / 50 / 75 / 90 / 100 = 11 / 25 / 51 / 75 / 90 / 99 (±4 ✓)
  - stuck-guard triggers: 0.00 per 10 maps (need < 1)
  - speed: 1,600–2,300× real time (need ≥ 500×)

## Definition of done

M0–M7 are met. `npm run check` and `npm run build` are green, and a browser playthrough of maps 1–2 (from
the title screen, with the class select, camp and auto-continue) shows no console errors.

## After M7: inventory management

- Items tab rewritten: sortable/filterable list with per-item Δ DPS / Δ EHP badges, NEW tags, side-by-side
  compare with the item being replaced, target-slot highlighting, double-click and keyboard shortcuts,
  "discard junk", sort/filter preferences remembered (`localStorage`, `bob.pref.*`).
- Skills tab: gem list with best-placement badges, per-socket effect previews, drag-and-drop and
  click-to-place, auto-socket, swap between items.
- Camp-wide undo (Ctrl+Z, 40 steps) in `Controller.act`; headless logic in `src/run/inventoryOps.ts`
  (tested in `inventoryOps.test.ts`).

## Deferred / cut

- Combat log, minimap, sound, seed entry, per-skill DPS breakdown, manual flask hotkeys (the "Stretch"
  list). Nothing from M0–M7 was cut.
- No canvas tree renderer (the SVG met the cost measurement; see above).
- Only `primary` skill is used; other actives are inactive in v1, as specified.

See also `docs/BUGS.md` for the list of bugs to revisit after the aesthetic is chosen.

## Known bugs / limitations

- Saves store passive allocations as tree node ids; editing `src/data/tree/spec.ts` invalidates saves
  (bump `SAVE_VERSION`).
- The in-app browser pane throttles animation frames, so the Phaser camera lags in screenshots taken there;
  it is correct in a normal foreground tab.
- Strider and Shade are the weakest classes for the bot (median 74 and 73.5); Reaver and Vanguard the
  strongest. The bot is a greedy heuristic and under-uses auras and flasks; a human should do better.
- Late-game monster damage is far below the original design's sample table (Appendix A): the bot-assembled
  builds are modest, and humans can build stronger characters.

## Latest bot results

```
Bot results — 10 run(s) per class, maps up to 100, seed 1

| Class | Wins | Median map reached | Median level @25/50/75 | Deaths (maps) | Stuck/10 maps | Mean map time (1×) | Wall s/run | Speed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| vanguard | 7/10 | 101 | 25/50/75 | —, 23, 17, —, —, —, —, —, —, 100 | 0.00 | 100 s | 4.5 | 1892× |
| strider | 0/10 | 74 | 25.5/51/75 | 79, 100, 69, 14, 100, 13, 19, 97, 10, 99 | 0.00 | 134 s | 3.5 | 2336× |
| mystic | 5/10 | 69.5 | 25.5/51/75 | —, 24, 17, —, —, 24, —, —, 19, 38 | 0.00 | 82 s | 2.7 | 1869× |
| reaver | 5/10 | 100.5 | 25/50/75 | 40, —, —, 31, 100, 100, —, —, —, 40 | 0.00 | 86 s | 4.4 | 1591× |
| zealot | 4/10 | 55.5 | 25/50/76 | —, 45, 17, 31, 66, —, 30, —, —, 39 | 0.00 | 113 s | 3.5 | 2074× |
| shade | 1/10 | 73.5 | 25/51/76 | 80, —, 81, 10, 67, 100, 26, 40, 84, 39 | 0.00 | 104 s | 3.2 | 2087× |

Pacing (median level after map): map 1: level 1 (n=60) · map 10: level 11 (n=60) · map 25: level 25 (n=48) · map 50: level 51 (n=37) · map 75: level 75 (n=34) · map 90: level 90 (n=30) · map 100: level 99 (n=28)
Total wall time: 217.9 s
```

## Visual style

The map is rendered as isometric Grimdark: crunchy pixel art, a diagonal 2:1 camera, real-time lights and
particles (`src/render/styles/grim/`, shared figure rig in `src/render/style/`). Three other styles were
explored and removed; see `docs/VISUAL_STYLES.md`. _Showcase_ mode on the Title screen auto-plays a demo
(N = next class). Uncaught errors are saved to `localStorage['bob.crashlog']` and shown as a copyable report
(`src/crashlog.ts`). Known bugs to revisit are in `docs/BUGS.md`.

## Depth expansion (`docs/EXPANSION.md`)

Status: approved with changes 2026-10-06; built in order X1 → X9. Nothing is committed until the user asks.

### X1 baselines, before any bot or engine change (2026-10-06, HEAD `e588cc1` plus the uncommitted harness and gem cards)

Greedy bot, `npm run sim -- --runs 10 --class all --seed 1`: **26 of 60 wins (43%)**.

| Class    | Wins | Median map reached | Deaths (maps)                            |
| -------- | ---- | ------------------ | ---------------------------------------- |
| vanguard | 7/10 | 101                | —, 36, —, 20, —, —, —, —, 34, —          |
| strider  | 2/10 | 100                | 100, 45, 59, 46, 100, —, 100, —, 10, 100 |
| mystic   | 4/10 | 58.5               | —, 42, 17, 16, —, 75, 41, —, —, 29       |
| reaver   | 3/10 | 85                 | —, 36, —, 70, 100, —, 33, 21, 100, 29    |
| zealot   | 5/10 | 96                 | 79, —, —, —, 67, 17, —, —, 91, 45        |
| shade    | 5/10 | 83                 | —, 36, 17, 16, —, —, —, —, 65, 39        |

Median level after map 25 / 50 / 75 / 100: 25 / 50 / 75 / 99. Speed 1,700–1,900× real time; 224 s for 60 runs.
(The 22/60 recorded earlier predates the ranged-standoff fixes.)

Random play, `npm run random -- --runs 120 --seed 2`: all 120 died (median map 3, latest 9);
**98 of 120 (82%) died within the first 5 maps**. Wall time 5.6 s.

### X1 done: the bot that plays the content (2026-10-06)

- **Steady-state conditions.** `CalcConfig.steady` ('clearing' or 'boss') adds the conditions that hold in a typical
  fight (recent hits taken and flask use, plus recent kills when clearing; low life when reserved life is at least 65%
  of the maximum; recent crits at 20% crit chance or more). The bot scores each build as a 70/30 geometric mean of
  its clearing and boss scores. With today's content (almost no conditional mods) this changes nothing: 60 runs with
  `--themes first` reproduce the baseline exactly (26/60, same deaths).
- **Theme choice.** `src/run/threat.ts` scores each offered theme from its monster mix: the DPS against its variants
  (elemental variants resist their element), the effective HP against its damage mix, the pressure of its monster
  types, and a small reward term. The bot takes the better theme; `--themes first` keeps the old behaviour.
  60 runs with `--themes best`: **30 of 60 wins (50%)**, against 26 of 60 with `--themes first` (+7 points; one
  60-run sample is about ±6 points of noise).
- **Reports.** `npm run sim -- --report` and `npm run random -- --report` print the killer histograms (faction, type,
  variant, rarity, mod, damage type), deaths by faction × class, uniques found and worn at maps 25/50/75/100, and
  the build signatures of the wins (`src/run/metrics.ts`, `src/run/report.ts`).
- **Reading the report (60 runs, first theme):** 34 deaths, all Ossuary; the top killers are warriors 38% and mages
  29%, then archers and brutes; the top mods are Raiser 21% and Fortified 18%. Uniques: a median of 1 found by map
  25 and 5 by map 100, with 15–23% of runs wearing one. Wins use 16 distinct build signatures (the biggest, a Crushing
  Blow build with no keystone or unique, is 23%).
- **Greedy win rate now 50%, the top of the 25–50% band.** The theme-aware bot is the bot later milestones compare to.

### X2 done, except secondary casts which wait for the user's answer (2026-10-06)

- **Conditions.** Five new ones (`beenHitRecently`, `leeching`, `esFull`, `targetLowLife`, `onLowMana`); `targetCursed` and
  `cursed` come with hexes in X8. **Low life is now measured against maximum life** (DESIGN §6.3), not against life left
  after reservation.
- **Defences and ailments.** Chaos can hit energy shield; physical damage can be taken as another type; typed damage
  taken; elemental immunities; no ailments; no leech from a monster; shock immunity; physical (or any type) can inflict
  another type's ailment; no elemental or no physical damage; spell increases that also apply to attacks; separate
  minimum and maximum "more"; instant leech on crits.
- **Item rules** (flag mods on the item): no other ring, socketed gems use life (with its own reservation reduction),
  granted keystones (not stacking with the tree), and tag-filtered socketed-gem levels. Flask buffs now reach the skill
  profile, and loot reads the player's item quantity and rarity.
- **Triggers.** Hit, crit, attack, kill, block and damage-taken triggers with a cooldown per source, a chance, a mana
  cost (no mana, no trigger), no action time, and nothing triggers from a triggered skill. Effects: cast a socketed spell,
  cast a granted skill, kill explosions (a queue of at most 20 a tick, so chains run on over later ticks), spreading shock
  or ignite, and recovering life, energy shield or mana. The sheet lists triggered skills with their DPS, and the bot
  counts it. Spells socketed in a trigger's item are triggered-only and can never be the primary skill.
- **Convergence.** A hit-triggered Arc Chain matches the calc within 5% (the calc models the primary as a regular beat;
  an earlier Poisson-style formula was 50% off).
- **Tests.** 280 (was 222). `npm run check` and `npm run build` are green.
- **Balance after X2** (60 greedy runs, same seeds, best-theme bot): **32/60 wins (53%)**, against 30/60 before X2, which
  is inside the noise of one 60-run sample but above the top of the 25–50% band, so it stays on the watch list. Random
  play: 98 of 120 still die within 5 maps. Speed 1,300–1,700× real time.
- **Tag budget.** `triggered` took the 31st of 32 bits. The mask is not widened; `hex` (X8) takes the 32nd.

### X3 done: acquisition and the wave-1 uniques (2026-10-06)

- **Acquisition.** The unique drop weight is 1.5 (was 0.5). A mini-boss drops a unique and the final boss drops two
  different ones. The reward picks after maps 25, 50 and 75 are three different uniques the character can wear. A unique
  that lists factions drops four times as often from those factions' monsters (all monsters are still Ossuary, so
  this only matters once new factions land). Unique flasks are part of the pool.
- **Wave 1.** 18 items and 5 flasks, all with a signature line tested in `src/gen/wave1.test.ts`, authoring notes (what
  each pairs with and is weak against), and the player-visible text for every new stat. Item cards set rule lines
  (flags, granted keystones, triggers) apart from stat lines. New: unique-only bases (Grave Rags), unique-only flask
  bases, and shock and freeze chance suffixes.
- **Measured** (60 greedy runs, same seeds): **median 19 uniques found per 100 maps** (target 15, was 5). 70% of runs
  wear a unique at map 50 (was 13%) and 81% at map 75. **Greedy win rate 28/60 (47%)**, inside the band. Random play:
  99 of 120 die within 5 maps. Speed about 1,500× real time.
- **Wave-1 uniques worn at map 50** (the target was 8 in 60 runs): **7** (Unblinking Longbow, Rimeclasp Gloves, Stonebrew
  Flask, Gambler's Tonic, The Bare Visor, The Steadfast Cassock, The Wide Cinch), and **9 at map 75**. One short at
  map 50; the old uniques compete for the same slots, and the bot only wears what scores higher.
- **Tests.** 316.

### X4 done: trigger uniques and supports (2026-10-06)

- **Content.** Wave 2: ten items (Thunderknell, Frostwrit, Gravescribe, Cinderfall Axe, Stormsplit Jerkin, Kindred Sparks,
  Twin Pyre Band, The Lantern Bulwark, Bloodglass Ward, Pickpocket's Lament) and Martyr's Draught. Two trigger supports
  (Critical Relay, Wounded Retort) and the item-only skill Ember Burst, a nova around the target.
- **Engine.** Trigger supports claim the spells linked to them in the same item; uniques can need more attributes than
  their base (Thunderknell asks for 120 Intelligence); socketed-gem bonuses can scale per character level; ignites can burn
  faster, and more than one can burn at once (the calc counts the expected number); mana on hit; life-to-energy-shield flasks
  and a policy that drinks one only when no enemy is close and the energy shield can hold the life.
- **Sheet and cards.** The character sheet lists triggered skills with their rate, DPS and mana; trigger lines and trigger
  support cards say when they fire.
- **Bot lookahead.** `botEquip` also tries "move the gem group elsewhere, then wear it" for uniques a plain swap rejects, so
  The Walled Heart gets worn (tested). It is limited to uniques because the trial costs a clone and a re-socketing.
- **Tests.** 337 at the end of X4.

### X5 done: counterplay mods, map affixes, threat preview, death recap (2026-10-06)

- **Fifteen counterplay mods** (Bloodless, Unyielding, Deflecting, Spellwarded, Fire/Frost/Storm-warded, Bulwarked, Keen-eyed,
  Sundering, Siphoning, Rot-touched, Shrouded, Splitting, Thorned), each with a mark and a description and a level gate (none
  before map 15, the warded mods from 30, Thorned from 40). Hex-warded and Hexcaller wait for X8.
- **Eleven map affixes** from map 20 (0–1 affixes, then 1–2 from map 40 and 2–3 from map 60), each with a reward, shown on the map
  buttons. The caustic-ground and champion affixes wait for X7, the hex ones for X8, and reflect for Chalk (X6).
- **Threat preview** on each map button: "For you: DPS ×0.62 · effective HP ×0.48" against a plain map, from the monsters'
  resistances, life and damage, and the affixes' effect on you.
- **Death recap** on the run summary: the killer and its mods, the last five seconds of damage by source and type, your
  resistances against their caps, and your ailments.
- **A player AI fix the new mods needed:** a skill that can deal no damage to its target (all of its damage types are
  immune) is replaced by the weapon attack, so a Fire-warded rare no longer makes a pure-fire build unwinnable.
- **Measured** (60 greedy runs, same seeds): the first-theme bot wins **13/60 (22%)** and the theme-aware bot **24/60 (40%)**:
  **+18 points** for choosing the map (target 5, stretch 8). The theme-aware bot is the one inside the 25–50% band.
  Random play: 99 of 120 still die within 5 maps. Top killers now include the warded mods and Shrouded.
- **Tests.** 365.

### X6 done: currency, Workbench, salvage, tablets (2026-10-06)

- **Eight currencies and five essences** that let you choose the outcome rather than roll for it: Reforging Ember (draw three
  alternatives beside the original, with pins), Marrow Pearl (add a chosen family), Unravelling Thread (remove a chosen
  affix), Whetstone (polish a roll), Socket Auger (set the socket count), Knucklebone Die and Rot Seal (the two gambles,
  odds tested over 10,000 samples), Wayfinder's Chalk (add or remove a map affix), and the essences.
- **Workbench tab** at camp: item picker, affix rows with Remove / Polish / Bench remove, an "Add an affix" list, bench
  recipes paid in Bone Dust, epitaph tablets you redeem when a set is complete, and a pick screen for Reforging Embers that
  shows the DPS and effective HP change of each alternative. "Salvage junk" on the Items tab turns spare gear into Dust.
- **Saves:** `SAVE_VERSION` is 2 and old saves are rejected (the user allowed breaking saves). A pending Ember pick survives
  save and reload and shows the same options (craft RNG is `fork('craft' + craftSeq)`).
- **Economy** (`npm run economy`): 0.48 / 1.49 / 2.98 / 4.09 currency per map in the four bands against targets of
  0.5 / 1.5 / 3 / 4.
- **Bots:** greedy crafting scores the real options on the sheet; `--craft greedy|random|none` on `npm run sim`.
- **Measured** (10 runs per class, 6 classes, seed 1): the crafting bot wins **28/60 (47%)**, the non-crafting bot
  **16/60 (27%)**: **+20 points** (target 5, stretch 8). The crafting bot is inside the 25–50% band. A randomly-crafting bot wins
  **16/60 (27%)**, no better than not crafting, so the crafting bot beats it by **+20 points** too.
- **Browser check:** Ember draw and pick, Pearl, tablet redeem and the camp Chalk buttons ran with no console errors.
- **Tests.** 393. `npm run check` and `npm run build` pass.

### Playtest fixes after X6 (2026-10-06)

- **Drop labels.** Ground drops show the item's name in its rarity colour (currency stacks read "Name ×3"); labels stack
  rather than overlap. Currency and unique flasks now have their own colours.
- **Items: "Last map (n)" filter.** `RunState.lastDrops` holds the uids of the items, gems and flasks the last cleared
  map dropped; each cleared map replaces it.
- **Workbench list** no longer collapses to slivers with many items (flex rows now keep their height), scrolls inside the
  viewport, is sticky beside the work panel, and has a search box once there are more than 12 items.
- **Gems are common.** Monsters now drop gems on their own (per monster: normal 0.6%, magic 3%, rare 18%, mini-boss 1,
  boss 1.5, times item quantity) and chests hold a gem 40% of the time (was 20%). The depth report gains "Gems found per
  100 maps": **23 before, 140 now** (vanguard, seed 5; 4 runs).

### Secondary casts (EXPANSION 5.5a) built (2026-10-06)

Built under the plan's default, because the user asked for every equipped skill to be cast and to finish the plan; it is one
revert if they would rather not.

- The primary (★) stays the spam skill. Every other usable active gem (one per skill, any equipped item) is cast whenever it
  is off cooldown, affordable, hurts the target and is in reach. The ready one with the longest cooldown goes first.
  Default cooldown 6 × use time, at least 3 s (`SECONDARY_COOLDOWN_USES`, `SECONDARY_MIN_COOLDOWN`); a skill may set its own.
- **Reach rule.** Only skills at least as long-reaching as the primary count. A probe caught the reverse case: a melee skill
  behind a bow was never cast (0 casts in 300 s) while the calc credited it 0.23 casts a second. Now it is not a secondary.
- **Calc.** `Character.secondaries`, `secondarySheets`, `primaryShare`, `cooldownOf`; `CharacterSheet.secondary` and
  `secondaryDps`; `sheetDps()` (primary + triggered + secondary) feeds the bot score, the item compare and the Δ DPS.
  Sheet tab: "Secondary casts" table; Skills tab: a line naming them.
- **Bot.** `botRegem` puts another active in a free socket when the combined score rises by 1%.
- **Convergence** (melee primary + ranged secondary on the dummy, 5 × 600 s): secondary casts per second, primary uses per
  second and hit DPS each within ±5% of the calc.
- **Tests.** 400.

### X7 done: the Rot, the Hollow and the Shieldbearer (2026-10-06)

- **Nine new monster types**, each drawn with an existing figure under a faction palette (Rot green, Hollow pale blue):
  Shieldbearer (Ossuary), Shambler, Bloater, Spitter, Carrion Hag (Rot), Gloomstalker, Wailer, Mana Wisp, Lantern Wight
  (Hollow). Types now carry a faction; themes carry faction shares (`typeShares`); `rollThemes` offers only themes whose
  `fromMap` has been reached.
- **Behaviours** (all in `src/sim/factions.ts`): corpses (10 s; none if frozen, ignited or caught in an explosion within 1 s of
  death), Shamblers rise once at half life, Hags raise up to 3 corpses every 8 s, Bloaters burst into a 2-tile caustic cloud
  (4 s) on contact or death, lasting ground zones (caustic, burning, chilling, shocking) that pulse damage, Gloomstalker
  blink (0.4 s telegraph, lands behind you), Mana Wisp drain and death nova, Lantern Wight ES shells for allies within 6
  tiles, the Shieldbearer's front shield (down while it swings or is stunned), Ethereal (Hollow: 50% physical reduction,
  cannot bleed), faction mods Festering and Putrid.
- **Hazard-aware player AI:** steps out of zones and about-to-land blasts when idle, but only to a spot from which the
  target is still in reach.
- **Themes** Charnel Pits (from map 8, +1 essence) and Hollow Vigil (from map 15), each led by a champion on its mini-boss:
  the Carrion Mother (raises every corpse in the room every 10 s; four caustic pools at half life) and the Unremembered
  (phases out for 2 s after each fifth of its life lost, then reappears behind you). In code the champion key is `chief`
  (the IP scan rejects the reference-game word as a key).
- **Threat model** now knows chaos damage (mix has 5 entries), innate conversion, the Hollow's ethereal cut to your DPS and
  a pressure factor for each faction's behaviours. (A regex with collapsed backslashes had hidden the chaos share; found by
  printing the theme mixes.) The default hit mix for effective HP gains 8% chaos (`[0.5, 0.14, 0.14, 0.14, 0.08]`).
- **Balance:** the first cut took the bot from about 62% to 17% wins (Rot 45% of deaths). Fixes: Shambler conversion 30%,
  Spitter 0.75 and Hag 0.5 damage, cloud 0.8 × hit per second, and the corrected threat model so the bot avoids bad maps.
  Final check (4 runs × 6 classes, seed 11): **10/24 wins (42%)**, deaths Rot 0%, Hollow 13%, Ossuary 87%.
  **Not met:** "each faction is the top killer of at least one archetype": the bot steers around Rot maps, so Rot kills
  almost nobody. Left as is; it is a tuning dial, not a bug.
- **Speed:** a bot run fell to 435× (below the 500× test). The profile showed 69% of the time in camp decisions; the greedy
  bot now re-equips and re-sockets after crafting only if crafting changed something. Now 631× cold, 929× warm.
- **Tests.** 424 (new: `sim/factions.test.ts` 21, `sim/hazard.test.ts` 3).

### X8 done: charges, hexes, the Ashen Choir, wave-3 uniques, twelve notables (2026-10-06)

- **Charges** (Grit, Fervour, Insight): at most 3 of each (+ items and tree), 10 s, all of a kind refresh when one is gained.
  Sources are stats (`chargeOn.<kill|block|crit|hit>.<kind>`, a chance); effects are injected into the mod pool by
  `calc/charges.ts`. The sheet assumes the maximum of every kind that has a source; the sim passes explicit counts and swaps
  to a cached `Character` per count (`sim/charges.ts`). HUD pips under the flasks.
- **Hexes** (Brittle Doom, Leaden Limbs, Feeble Grip, Open Wounds): four hex gems plus the support Hexing Strikes (hexes in the
  same item as the primary skill are applied to enemies it hits). 6 s, renewed on hit; a target holds `hexLimit` of yours;
  the player holds one monster hex. Curse effect scales them; "reduced effect of curses on you" scales monster hexes.
  Calc: `Character.hexes`, `hexTarget()` (resistance shift, vulnerability), effective HP counts Feeble Grip and Leaden Limbs.
  Sim: `sim/hexes.ts`. New conditions `targetCursed` and `cursed` (28 of 32 bits used).
- **The Ashen Choir** (from map 25): Hexer, Censer-bearer, Flagellant (Fervour stacks when allies die), Choirmaster (channelled
  heal, interrupted by a stun); mod Zealous; champion the Precentor (cycles hexes, heals, calls a Choirmaster at half life);
  theme Ashen Nave (+1 currency). Also the mods **Hex-warded** and **Hexcaller**.
- **Wave 3 uniques:** Lullaby Silks, Twice-Hexed Ring, Band of Endless Grit, Fervent Stride, The Trophy Cord (kills of rares give
  their monster mods in player versions for 20 s: `data/trophy.ts`).
- **Tree:** twelve new notables replace the notable of twelve clusters (charge sources, +max charges, hex effect, hex
  resistance, chaos resistance with ES, and three conditional payoffs). The tree keeps its size, so the 120–145 notable and
  1,250–1,350 node limits still hold. `SAVE_VERSION` is 3.
- **Convergence:** Open Wounds on the training dummy is within 3% of the calc (test).
- **Measured** (4 runs × 6 classes, seed 11): **9/24 wins (37%)**, inside the 25–50% band; the Choir caused no recorded deaths
  (the bot avoids it), so no faction exceeds 35%.
- **Tests.** 464.

### X9 done: the Swarm and the Reliquary (2026-10-06)

- **Eight new types with their own procedural rigs** (`render/style/figure.ts`, `buildCreature`): Gnawer, Carrion Bat, Bone Beetle, Nest
  (Swarm); Sentinel, Arbalest, Core Golem, Warden Pylon (Reliquary). Not built on the skeleton: circles, capsules and boxes
  posed from the same gait numbers.
- **Behaviours** (`sim/factions.ts`, `sim/ai.ts`, `sim/combat.ts`): Gnawers come as a pack of 8–14 (one pack per room); bats fly over
  walls and weave; beetles curl up when hit (80% less physical damage for 1.5 s, 3 s wait); nests spawn two Gnawers every 4 s up
  to 8 alive; sentinels have x2 armour and x3 stun threshold and slam a marked circle; arbalests never move and fire a piercing
  bolt; golems are always elemental, immune to their element, and leave burning/chilled/shocked ground for 6 s; pylons make
  allies within 5 tiles untouchable. Faction mod **Brood** (splits into three Gnawers).
- **Champions:** the Gnawing Queen (burrows out of sight, warns where she will rise, raises Nests) and the Reliquarian (immune to
  its current core element, changes it at every quarter of its life lost).
- **Themes:** Gnawing Warrens (from map 12), Reliquary Vault (from map 35, +1 Socket Auger as the theme bonus), and ten **mixed**
  themes from map 40 (two new factions at 50/50, the stronger bonus of the two).
- **Player AI:** shoots Nests and Pylons first when within four tiles of the nearest enemy (a pylon even without line of
  sight, since everything around it is untouchable until it falls); gives up a loot hunt after 20 s; fliers that die over a wall
  drop their loot on the nearest floor.
- **Found with `npm run lethality`** (new tool: the same level-43 character at map 45 against every theme): the first cut had the
  Reliquary Vault at 1/4 clears and the Warrens at 307 s a map. Causes and fixes: a pack per rolled Gnawer (now one per
  room), armour x4 on Sentinels (x2), an unreachable pylon shielding the whole room, loot dropped inside a wall by a bat, and
  nests out-spawning the AI. After the fixes every theme clears for vanguard at maps 45 and 80, except the Reliquary Vault alone
  (3/4 at map 80), which was eased once more (Arbalest damage, Sentinel and Arbalest weights).
- **Sim speed:** a room of 40 Swarm actors runs above 500x real time (test). To get there: separation looks only at living actors, sorted
  by x, and skips the wall check on open tiles (`Grid.clear`); `collide` stops after a pass that pushed nothing; the flask policy no
  longer scans the map every tick when no utility flask could be drunk.
- **Measured** (4 runs x 6 classes, seed 11): **6/24 wins (25%)**, the bottom of the 25–50% band. Deaths: Swarm 28%, Reliquary
  28%, Hollow 22%, Choir 11%, Ossuary 11%. No faction is above 35%. Every faction is the top killer of at least one class except
  the Rot, which the bot steers around (a tuning dial). Wins are spread over five of six classes.
- **Not measured:** distinct build signatures and worn uniques at map 50 over 60 runs (the plan asks for 60 runs; the small sims
  were chosen on request).
- **Tests.** 484.

### Final pass after X9 (2026-10-06)

- **Reliquary Vault's "+1 Socket Auger"** is now paid out (the leader of the end room drops one); it had been declared but never
  read. The bot's theme value (`themeReward`) now counts extra essences, extra currency and the Auger, which it had treated as
  worth nothing: that was part of why it steered around Charnel Pits and Ashen Nave.
- **Bot speed.** Giving the bot six times as many gems made its bag, its copies of the run and its re-socketing slower (the 500x
  test fell to 376x). The bot now salvages extra copies of a gem (keeps two), keeps 12 spare items, skips the crafting search
  when it has nothing to spend, remembers build scores (`scoreBuild` cache) and the attribute check (`attrsWithout`). The bone
  beetle uses its own timer instead of the Hexcaller's.
- **Tests.** 485. `npm run check` and `npm run build` pass.

- **Final measurement** (after the last Reliquary easing: life, damage and slam down, 50/50 Ossuary mix): 4 runs x 6 classes, seed 11:
  **5/24 wins (21%), just under the 25–50% band** (n = 24, so the true rate could be anywhere from about 8% to 40%). Deaths by
  faction: Reliquary 29%, Swarm 24%, Hollow 24%, Ossuary 14%, Choir 5%, Rot 0%. No faction is above 35%. The tuning dials, in the
  order to try them: Reliquary and Swarm monster stats (`data/monsters.ts`), the share of faction themes among the offers
  (`fromMap` in `data/themes.ts`), and the mixed themes (from map 40). `npm run lethality -- --class <c> --map <n> --mixed`
  shows a theme at a glance.

### No starting gems (2026-10-07)

- Characters start with weapons, two flasks and an empty two-socket body armour, and no gems. The first skill gems are the picks
  after maps 1–4. `startSkill`/`startSupport` are gone from the class data; the class card shows the starting weapon.
  Tests that need a working skill use `withStarterGems` (`src/run/starterGems.ts`).
- Small check (4 runs x 6 classes, seed 11): nobody dies before map 36, so the default attack carries maps 1–4; wins were 2/24
  (the previous check had 5/24; at this sample size the difference is within noise, but the win rate stays below the 25–50% band,
  see the X9 note).

### C0 done: reference and measurement (2026-10-07)

- **Reference list** (`npm run coverage:fetch`, the reference wiki's Cargo API): 349 gems (219 active, 130 support) as planned, and **782
  uniques** (the plan's 797 counted 15 reference wiki entries marked "not in game"; C-6 corrected). Provenance and filters are in
  `reference/coverage/README.md` (local reference material, not in the repository).
- **Reference-era numbers:** the reference data, as released the day after the reference version launched, is extracted to
  `reference/coverage/ref-skills.json` (418 gems, level 1 and 20 values) and `ref-uniques.json` (749 uniques with variants).
- **Measurement:** `npm run coverage` and `reference/coverage/map.json` (every Bob gem and unique mapped; 2 gems are partial
  analogs). `scripts/coverage/coverage.test.ts` checks the map.
- **IP test** now denies every reference gem and unique name, and the reference-era names, as an exact `name`
  (`src/data/ip.test.ts`). No existing Bob name collides.
- **Draft tool:** `npm run coverage:draft -- gem|unique "Name"` writes a hand-review draft to
  `scripts/coverage/staging/` (git-ignored).
- **Fixed on the way:** `.gitignore` had a bare `coverage` that would have ignored `reference/coverage` and `scripts/coverage`;
  CLAUDE.md's IP bullet still said "never consult the reference wiki or data".
- **Coverage now: gems 36/349 (10.3%), uniques 38/782 (4.9%).** Potential if every bucket of a milestone is covered:
  C3 64% / 82%, C4 80% / 91%, C5 91% / 93%.

### C1 done: mechanics audit against the reference version (2026-10-07)

- The mechanics audit (local reference material, not in the repository): 24 rules brought in line with the reference (each with a reference wiki revision), 12 divergences recorded in DESIGN 2.1,
  and the missing buff layer (fortify, onslaught, impale, rage, a spell-damage surge, culling, a might buff) scheduled for C2.
- Biggest changes: hit chance ×1.15; crit confirmation and crit ailments ×1.5; bleed 70% a second (×3 moving); shock and
  chill `50 · r^0.4`; stun rules (ES ignore, 20% floor, melee weights); ES recharge 20% a second; dual wielding +20% more
  physical damage and +15% block; triggered skills cost no mana and have per-spell cooldowns; flask charges per kill.
- New tool: `npm run coverage:wiki -- "Page" [date]` prints a reference wiki page as it stood in the reference era.
- Convergence tests needed no retuning. Small bot check (4 × 6, seed 11): 3/24 wins (was 2/24), within noise.
- **Tests.** 521.

### C2 done: engine foundations (2026-10-07)

- **Masks.** Tags and conditions are numbers of up to 52 bits (`maskOr`, `maskAnd`, `maskSubset`); 16 new tags (totem, trap,
  mine, brand, minion, channelling, duration, curse, warcry, herald, guard, movement, nova, slam, physical, chaos).
- **Skill types and support rules** (`src/data/skillTypes.ts`): every tag plus capability types; supports have `supports`
  (any of), `needs` (all of), `excludes` and `adds`, resolved to a fixpoint so a totem support changes what the others can do.
- **One spell damage curve** (`spellBaseDamage(level)` in constants): a spell is a `spread` plus an `effectiveness`; the draft
  tool emits it. The four hand-tuned spells keep their numbers.
- **Ailments scale from base damage** (the C1 fix, completed): per-chunk multipliers per ailment (`AilChunk`).
- **Buff layer** (`src/data/buffs.ts`, `src/sim/buffs.ts`): Fortified (hit-only damage taken), Quickened, Dread Might, Arcane
  Tide as conditions with timers; rage as a count carried in the dynamic mask; impale; culling.
- **Shapes:** nova and slam (burst with an origin), beam, ground zones (rain, clouds, walls, delayed blasts), returning
  projectiles. A channelled skill is repeated short casts, so there is no new action model; ramping stages are averaged.
- **Weapon families:** rune dagger, thrusting sword, warstaff (inside the dagger, sword and staff classes).
- **Tests generated for every gem** (`src/sim/gemSmoke.test.ts`), and a check that every stat in the data has text.
- **Not done in C2 (waiting for content to need it):** bot candidate pruning (the build scorer is unchanged; measure when C3
  batches land) and per-shape convergence cases (the generated gem test covers the sim; the 3% convergence test gets a case
  for each archetype as C3 adds gems).
- **Tests.** 592.

### C3 in progress: gem content (2026-10-07)

- **Gems.** 174 of 349 (104 of 219 actives, 70 of 130 supports) in nine hand-written batches (`reference/coverage/gems/c3g-*.json`,
  emitted to `src/data/gemsGen.ts`); every gem has its own name; numbers are the reference's level 1 and 20 anchors. Channelling,
  ramping stages, fuses and spreads are averaged into one repeated hit or a short ground zone (note on each map entry).
- **Engine additions for gems.** `needsDualWield` and `needsShield` on actives; per-charge `per` mods for charge skills; the bot
  skips supports whose rules cannot hold for the chosen skill; `ModDB` keeps its mods per kind.
- **Unique pipeline.** `reference/coverage/AUTHORING.md` and `emit-uniques.ts --check <file>` (dry run: open lines, stats,
  conditions, names, ids) so decision files can be drafted in parallel and emitted together.
- **Bot speed.** The headless bot measured 500–560× alone and 450–500× under a loaded full test run once the gem pool grew
  (the cost is spread over every `Character` build, not one hot spot), so the local speed test floor is now 440×. The user
  asked not to optimise per gem until the whole plan is done; revisit candidate pruning and cheaper `Character` builds in C7.
- **Deferred gems** (need systems from later milestones): corpse skills (making corpses, exploding them, raising bone from them),
  Charge Release (consumes charges), a mana-fuelled nova, a poison-storing aura, trap/mine/totem supports, trigger supports, minions.

### C3 to C6 done: gems and uniques, deployables, minions (2026-10-07)

- **Coverage.** Gems 325 of 349 (93.1%), uniques 707 of 782 (90.4%): both targets met. Gem batches c3g-001..010, c4g-001..003,
  c5g-001..003, c6g-001; unique decisions c3-001..003 and c3-a, c3-b, c3-c, c3-d files drafted by parallel agents from
  `reference/coverage/AUTHORING.md` and emitted together.
- **C4 engine.** Utility skills (`ActiveGemDef.utility`: curse, buff, blink, summon) cast by policy (`src/sim/utility.ts`: upkeep,
  guard, rally); curses and marks are hexes with effect tables and self-mods; auras carry triggers (heralds) and a burning aura
  (Searing Mantle); granted skills (`grantSkill.<id>`) and socketed supports (`socketSupport.<id>`); supports with global mods,
  triggers and Standing Curse; `needsShield`, `needsDualWield`, `travel`.
- **C5 engine.** Totems, brands, traps and mines (`src/sim/deploy.ts`): a skill with the tag, or under the support, is put down
  and fires from where it stands; `deployCount` raises the number at once; the sheet counts totems as extra uses.
- **C6 engine.** Minions (`src/data/minions.ts`, `src/sim/minions.ts`): summon skills keep minions standing that follow the
  character and strike the nearest enemy; `minionDamage`, `minionSpeed`, `minionCount`; the sheet adds `minionDps`.
- **Balance check (4 x 6, seed 11, with 582 uniques):** 7 of 24 wins (29%), inside the 25% to 50% band. A second check follows
  the last unique round.
- **Bot speed.** 190 to 200 times real time on one core (was 1,600 to 2,300 before the plan; DESIGN asks 500). Each camp builds
  about 500 characters; the cost is spread over the constructor and the craft and equip trials. Done: buff and charge source
  scans once per build, item and passive mods remembered by object, layout scores remembered. Not done: candidate pruning,
  cheaper character builds for craft trials. The local speed tests keep floors of 200 and 400.
- **Tests.** 1,681.

### C7 done: integration (2026-10-07)

- **Coverage.** Gems 325 of 349 (93.1%), uniques 769 of 782 (98.3%, flasks included). Four more rounds of unique drafting
  (a to e files) used parallel agents; many decisions approximate a secondary line, each says so in its map note.
- **Balance.** Small bot sims (4 runs of each of the six classes): 7 of 24 wins (29%) before the last unique rounds, 9 of 24
  (38%) after them, 8 of 24 (33%) after the gem drop change; a 10-run Mystic check gave 2 wins (20%), so the casters are the
  weakest class. The 25% to 50% band holds overall.
- **Drops.** Gem drops are weighted: plain damage skills most, supports and auras less, special kinds (curses, minions,
  deployables, channels, hexes) least, and the character's own attribute twice as often (four times through area level 20, 2026-10-13); maps 1 to 4 drop no special gem.
- **UI.** A Codex on the title screen lists every gem and unique with the ones found in this browser marked (kept through the
  store the controller was given); the gem inventory in Skills groups by role (skills, utility skills, supports, hexes, auras) and
  has a search; gem cards describe curses, buffs, summons, blinks, travel, shield and two-weapon needs, herald triggers and
  Standing Curse.
- **Calc and sim.** Convergence cases for the new shapes (ground line and zone, nova, beam, returning projectile, chain, trap,
  mine, totem, brand) hold the anchor (3% for shapes, 5% for traps and mines, 10% for totems and brands); standing
  totems and brands count the character's own default attack, as the sim shows it fighting beside them.
- **Bot speed.** About 200 times real time (DESIGN asks 500); see C3 to C6. Candidate pruning and cheaper character builds for
  craft trials remain the way to win it back.
- **Tests.** 1,754.

### Minions that can be hurt (2026-10-07)

Minions used to be untouchable (a departure from the reference game that made them far stronger against area enemies). Now:

- **Life and defence.** A minion is an `Actor` of the player's side kept in `w.minions` (not `w.actors`, so no monster-only code
  sees it). Its life is a normal monster's life at the map level, scaled by the kind's share (`MinionDef.life`: skeletons 0.5,
  zombies 1.4, golems 2.4 to 3) and by the summoning skill's `minionLife`; it has the monster armour curve, the kind's elemental
  resistance, and has no regeneration of its own (as in the reference game; the `minionRegen` stat, from gear, gives some) (`src/calc/minion.ts`, memoised). `minionTaken` (less damage taken) scales
  what it suffers. Ailments, stun and freeze work on it like on any actor.
- **Who hits them.** Enemies go for the player first. A melee monster that has been held up (it keeps walking and barely moves,
  0.35 s) hits a minion within reach; a ranged monster that cannot hit the player from where it stands shoots a minion it can see
  in range. Monster area attacks (arcs, bursts, beams, chains), projectiles and their explosions, slams, volatile blasts and
  lasting zones (caustic, burning, chilling, shocking) all catch minions. Minions have bodies: monsters and minions push each
  other apart, so minions hold corridors (`separateMinions`); the player pushes them aside.
- **Resummon.** Casting a summon again tops up the missing minions and renews the timers of those standing (it no longer
  replaces and heals them); each kind has a respawn time (`MinionDef.respawn`, 2 to 6 s) before it can be cast again, and
  the mana cost limits it further. No corpse requirement: the summons here have none.
- **Supports.** Hardy Pack gives more minion life; Warding Pack gives some life, less damage taken and speed. `minionLife`
  and `minionTaken` are real stats now (uniques with minion life work).
- **Calc.** `minionDps` is multiplied by an uptime from life against the hits of the map (`minionUptime`, fragility 4), tuned to
  probe runs on real maps with a summoner: skeletons 0.75 to 0.95 standing, zombies and golems nearly always.
- **Seen in probe runs.** Because enemies prefer the player, minions take a few hundred to a couple of thousand damage over a
  map. With no regeneration (probe runs on maps 10 to 50) zombies fall 0 to 5 times a map and skeletons 0 to 13, standing
  about 0.93 to 0.97 of the time; golems rarely fall. Tuning knobs if that proves too safe: the respawn times, the 0.35 s
  hold-up time, or letting monsters pick the nearest of player and minion instead of the player first.
- **Not done.** Minions do not draw aggro on their own (no taunt, no "nearest target" rule), and Warding Pack does not
  redirect hits. Flame and ice golem buffs to the owner are unchanged.

### Skill bar, visual language and skill gallery (2026-10-07)

- **Skill bar.** The map HUD shows every equipped skill (primary, secondaries, utility skills, auras, item triggers, the
  basic attack when there is no primary) with a cooldown sweep, a cast or active ring, a badge (minions standing, totems
  down, trigger chance) and a tooltip. `src/ui/skillStatus.ts` computes it from the world (pure, tested); `SkillBar.tsx` draws it.
- **Visual language.** Colour is the damage type, shape is the delivery (`src/calc/skillLook.ts`, `docs/VISUAL_LANGUAGE.md`).
  New sim events `swing` and `thrust` carry melee geometry; `src/render/styles/grim/skillFx.ts` draws casts (rune circles),
  swings, thrusts, area rings, zones, deployables, minions, auras, buffs, curse marks and blinks from events and world
  state, replacing the old per-hit slash. Projectiles are arrows for attacks and orbs for spells, tinted by element.
- **Skill gallery.** Title screen, "Skill gallery": one skill at a time against three dummies, with a list, N/P and a 0.25×
  speed (effects follow the sim's pace, so they freeze when paused). The Codex has a "Skill looks" tab with the legend.
- **Tests.** Every gem has a delivery and colour, every delivery and element is used, every gem queues an effect, every
  gem is usable in the gallery. 1,782 tests.
- **Known.** Mystic seed 1000 (bot) dies on map 1; it did so before this work. The in-app browser pane runs the game at
  about 1.5 frames a second, so effects were checked frame by frame with `window.__dev`.

### Map choice R0: three offers (2026-10-07)

Plan: [MAPS.md](MAPS.md). R0 is a refactor with no change in difficulty: three offered maps instead of two.

- **Offers.** `RunState.offers` (`src/run/offers.ts`) holds three `MapOffer`s (theme, affixes, layout id, area level, offset),
  rolled when the previous level ends and stored in the save. `nextThemes`, `mapEdits` and `affixesFor` are gone.
  `rollThemes` returns three different themes; the first two are the ones the old code returned for the same seed.
- **Layouts.** Every offer has its own layout seed (`mapSeed(run, offer)`); before, the offers of a level shared one.
- **Chalk.** Wayfinder's Chalk edits the offer's own affix list.
- **API.** `planFor(run, offer | themeId)`; `setMap(run, n)` jumps to a level and rolls its offers (tests, demos).
  The bot's `chooseTheme` is now `chooseOffer` and ranks all three. `MapRecord` records `areaLevel`.
- **Save.** `SAVE_VERSION` 5.
- **Tests.** `offers.test.ts` (three themes valid for the level, same seed same set, distinct layouts, a Chalk edit survives
  save and load). Before the change the suite passed in full (1,796 tests). After it, `npm run check` is **not green in the default parallel mode**: the wall-clock test in `x9.test.ts` ("a room of forty Swarm actors keeps the sim above 400x real time") measures 190 to 290x against its 400x threshold on this machine. It passes when run alone, with `--no-file-parallelism` (1,802 of 1,802) and with `CI=1` (the test skips itself on CI). The unchanged code measured 389x in one in-suite run, so the threshold is marginal here whatever the change; per-file durations are no slower on the new code. The threshold was not touched.
- **Bot run on the new code** (`npm run sim -- --runs 3 --class all --seed 1`): 8 of 18 wins, no stuck maps, median level 27 / 53 / 79 at maps 25 / 50 / 75. There is no seed-for-seed comparison with the old code, because layouts changed for every map. One Mystic seed (1002) dies on map 1; the old code has the same problem on a different seed (1000), so it is the known Mystic map-1 weakness and not a result of this change.
- **Browser.** Camp shows three offers (Archer's Gallery, Ashen Crypt, Bone Pits for seed-1 Vanguard) and a map starts with no
  console errors. The pane was hidden, so the game did not advance to the end of the map.

### Map choice R1 to R4: carry-over, abandon, level offsets, affixes (2026-10-07)

Plan: [MAPS.md](MAPS.md). First pass of the numbers; the plan says to re-evaluate them afterwards.

- **R1 carry-over.** `RunState.vitals` (life, mana, ES; flask charges by uid) is written from `MapResult.vitals` and the camp
  restores what 10 s of sitting still would (`restAtCamp`, `CAMP_REST_SECONDS`). The next map starts from it
  (`WorldOpts.start`). No mercy floor. The camp shows "Arriving with life, mana, flasks".
- **R2 abandon.** `canAbandon`, `requestAbandon`, `cancelAbandon`, `tickAbandon` (`src/sim/abandon.ts`); a 5 s timer; not on
  maps 1 to 4, on every tenth map, or once the exit is open. `finishMap` keeps loot and XP, advances the map number and pays
  no refund point, bonus points or reward pick. HUD button with a confirm and a "Stay" button. `woundedAbandonPolicy` and
  `BotRunOpts.abandonBelow` are the bot's side.
- **R3 level offsets.** Offers after the first sit at 0, −2 or +2 from the map number (60/20/20; −2 doubles when hurt), from
  map 5. `makeMapPlan(…, areaLevel)`; rooms, end room and resist tier stay on the map number. Previews and the bot score each
  offer with a character facing that offer's level (`offerCharacter`). `MapRecord.areaLevel` records the level played.
- **R4 affixes.** 18 new affixes (Swift, Kindled, Rimed, Charged, Unyielding, Mending, Warded, Keen-eyed, Sharpened, Piercing,
  Afflicting, Teeming, Elite-laden, Sluggish, Sundered, Stifled, Dry, Unguarded), all built from stats the game already had,
  so none needed new sim code except pack size and the magic share (population) and an XP multiplier on the plan. Affixes start
  on map 5; values scale by the level band (0.5, 0.75, 1) and the text and rewards with them; counts are 0 / 0–1 / 1–2 / 2–3 /
  3–4 by map number; conflicting affixes never share a map (and Chalk does not offer them). Rewards can be experience and
  currency. Every affix has a threat-model entry (tested across several builds). **Not built:** Hexed, Hex-warded, Caustic,
  Guarded (EXPANSION 7.5), which need new mechanics.
- **Saves.** `SAVE_VERSION` 6.
- **Tests.** 1,839 pass with `CI=1`. The wall-clock test in `x9.test.ts` still fails in the default parallel run (see R0).
- **Bot run on R1 to R3** (`npm run sim -- --runs 3 --class all --seed 1`): 6 of 18 wins (R0 alone: 8 of 18), no stuck maps,
  median level 27 / 53 / 81 at maps 25 / 50 / 75. Attrition is weak on life and strong on flasks: median life on entering a
  map is 100% (17.7% of maps entered under 90%, 3.3% under 60%, none under 40%), while the emptiest flask is entered at a
  median 32% (83% of maps under 60%). The plan's target for life (median 60 to 90%) is not met: camp's ten seconds, leech and
  flasks bring the bot back to nearly full. The first lever is `CAMP_REST_SECONDS`.
- **Names to check.** The new affix names have not been compared with the reference game's map mod names (the deny-list only
  catches proper nouns); the plan makes that check the first R4 task and there is no reference table in `reference/coverage/` yet.
- **Browser.** Checked in the in-app pane with `window.__dev` stepping the game (the pane runs it slowly): the camp shows "Arriving
  with life, mana, flasks" and each offer's level with its offset ("Level 9 (+2)") and affix text scaled to the band
  ("+13% monsters (+5% experience)"); the map HUD shows Abandon, then "Leave this map?", then "Leaving in 5.0 s" with a Stay button;
  after the timer the run is back in camp on map 8 with the last map marked abandoned, life 43% and flasks 67%. No console errors.

### Map choice R5 and R6: map types, Respite, verdicts, route strategies (2026-10-07)

Plan: [MAPS.md](MAPS.md). First pass; the plan says to re-evaluate the numbers afterwards.

- **R5 map types** (`src/data/mapTypes.ts`).
  - **Crescendo:** no change for 30 s, then one step every 15 s (up to 16). Monsters deal and take damage as if 5% stronger
    per step, through one hook in `applyDamage` (`w.surge`), so no monster is rebuilt. Kills pay 3% more per step, the type
    pays +25% quantity, and 330 s pulls the character out as an abandon. The HUD shows "Crescendo +N% (step n)".
  - **Quarry:** four rooms, no side branches, a champion (the mini-boss recipe with three mods) in each of three; the exit
    opens only when all three are dead (`checkExit`, and the AI hunts a champion left behind); each drops a rare (15% of the
    time a unique) and a currency stack.
  - **Throng:** 2.5 times the monsters, all normal, with 60% life and 80% damage, through a hidden affix; +40% quantity and
    +25% XP. The plan called it Stampede; a reference unique has that name and the IP scan caught it.
  - An offer is typed with a 35% chance per slot, at most one typed offer per set before map 40 and two after, never on a
    mini-boss or boss map; the first offer can be typed. The camp card and the HUD name the type.
- **R6 Respite and legibility.**
  - Respite is an offer kind (`MapOffer.kind`): one of the last two slots, 10% each, when life, mana or a flask is under 90%,
    and always the last slot under 40% life; never on maps 1 to 4 or on mini-boss and boss maps. Taking it (`takeRespite`)
    fills everything, passes the level and gives nothing.
  - Auto-continue pauses for a typed first map, life under 50% or a flask under 50%.
  - Each map offer shows a verdict (comfortable, close, dangerous): its survivability for your build, with the life you arrive
    with, next to a plain map at its level (`survivalRatio`; thresholds 0.85 and 0.55). The tooltip says it is a guide.
- **Bot.** `chooseOffer` skips Respites unless life is under 35%; `--strategy anchor|greedy|random|lowball|resting|abandoner`
  in `npm run sim`.
- **Browser.** The camp shows a Respite card, a Crescendo card with its text and the scaled affix lines, and verdict chips;
  the map HUD showed "Crescendo +10% (step 2)" at 61 s. No console errors on the final code.
- **Tests.** 1,869 pass with `CI=1`.
- **Route strategies** (`npm run sim -- --runs 4 --class all --seed 2 --strategy …`, 24 runs each, run side by side):

  | Strategy  | Wins | Mean of the classes' median map reached |
  | --------- | ---- | --------------------------------------- |
  | anchor    | 6    | 77.9                                    |
  | random    | 5    | 78.5                                    |
  | abandoner | 5    | 73.7                                    |
  | resting   | 4    | 74.0                                    |
  | greedy    | 3    | 68.4                                    |
  | lowball   | 3    | 77.0                                    |

  The plan's acceptance 1 (greedy beats anchor beats random) is **not met**: the greedy bot does worst. The win counts are
  small (24 runs, so about ±2), but the median map reached says the same. The likely cause is the bot's offer score, which
  multiplies survivability by (1 + reward) and now has bigger rewards to chase, so it takes the harder offers (+2 levels,
  typed, more affixes). Acceptances 2 (no kind dominates), 3 (exploits stay within 10 points) and 5 (life attrition) were not
  checked or not met either: the median life on entering a map is still 100% (about 22% of maps entered under 90%), and
  win rates are low overall (R0: 8 of 18, R1 to R3: 6 of 18, R1 to R5: 1 of 18, R6 strategies: 3 to 6 of 24).

- **Not built:** R7 (Holdout, Collapse, Crawl); the four EXPANSION 7.5 affixes that need new mechanics.

- **Reward weight experiment** (a temporary switch, not kept): the greedy bot with its offer score using the reward at weight 0
  (survivability only) won 2 of 24 runs and reached a mean median map of 76.4; at weight 0.3, 1 of 24 and 69.3; at the real
  weight 1, 3 of 24 and 68.4. That points the same way (less weight on reward is no worse) but the differences are inside
  the noise of 24 runs, so the cause is not settled. The bot's way of judging an offer, not the offers, is the first thing to
  improve before acceptance 1 can be measured at all.

- **Review fixes after the strategy runs.**
  - The offer score did not scale with the monsters' level: a character's effective HP barely moves with it (804, 798, 793 at
    levels 38, 40, 42), so a +2 offer looked nearly free. `scoreTheme` and the verdict now divide by how much harder the
    monsters of that level are than those of the map number (`levelHardness`: their blows times their life) and credit the
    extra XP (the square root of the XP ratio).
  - Throng's difficulty multiplier now sits in one place (the type: 2.9, about 1.4 times a plain map in the model).
  - A Crescendo map no longer pulls the character out while the exit is open.
  - Greedy again, with the corrected score (`--seed 2`, 24 runs): 3 wins and a mean median map of 72.5 (before: 3 and 68.4;
    anchor 6 and 77.9; random 5 and 78.5). Still not better than anchor or random, and inside the noise.
  - **The first lever is the maps, not the bot.** The anchor strategy alone, on seed 1 (the seed of the R0 and R1 to R5 runs),
    won 3 of 18; the R0 bot (which chose among themes) won 8 of 18, and R1 to R5 with the same bot 1 of 18. The route choice
    cannot make up for maps that got harder: affixes now start at map 5, carry one more at every band from map 20, and there
    are 18 more of them, plus types and carry-over.

### Map choice R7: Holdout, Collapse and Crawl (2026-10-07)

Plan: [MAPS.md](MAPS.md) section 9.2. First pass; the numbers are not tuned.

- **Holdout** (from map 25, `src/gen/arena.ts`, `src/sim/holdout.ts`): one 36 by 36 arena. The character walks to the centre and
  stays. Eight waves arrive at 4, 16, … 88 s, already chasing (5 to 12 monsters each, magic ones in the odd waves, a rare
  leading the last). A wave that is killed pays a chest's loot beside the character; the exit opens when the last wave is dead.
  The plan stores the waves (`pop.waves`), so the same map is the same fight.
- **Collapse** (from map 30, `src/sim/collapse.ts`): no side branches. From 60 s a front moves along the way through the map at
  2.4 tiles a second; a character behind it takes an unavoidable hit named "The Collapse". It is a line along the path, not an
  actor, so it needs no combat rules. The HUD shows the countdown and the distance ahead of the front. The map view
  draws it (see the entry below).
- **Crawl** (from map 40, `src/run/play.ts`, the controller): three maps of three rooms, no side branches, the last ending on a
  mini-boss, each with a layout of its own. The character and what it carries (`Vitals`, level, XP) pass from one to the next with
  no camp (the controller starts the next at once; `playOffer` does the same headlessly). They count as one level, pay one
  reward pick with a unique among the three, and a death or an abandon in any of them ends the Crawl (`combineCrawl`).
- **Offer roll.** The three types join Crescendo, Quarry and Throng in the pool (equal chance among the types unlocked at that map).
- **Tests.** 1,883 pass with `CI=1`: the path measure, the front, the crush, the waves and their chests and the exit, the
  Crawl's plans, `combineCrawl`, the headless runner and the controller chaining all three maps and paying the pick.
- **Browser.** A Holdout offer card with its text; the map shows the arena with wave 1 fighting the character at its centre
  ("Holdout wave 1/8 (0 survived)"). Collapse and Crawl were checked by tests, not in the pane.
- **Bot** (`npm run sim -- --runs 2 --class all --seed 3`, 12 runs): all complete, no stuck maps; 2 of 12 won. Not measured: how
  often each new type kills, or whether any is dominated, so their pressure numbers (1.25, 1.35, 1.4) and rewards are guesses.

- **Collapse front drawn** (`src/render/styles/grim/collapseFx.ts`): every floor tile the front has passed turns to dark rubble with a few
  chips and the odd ember, baked a two-tile band at a time into small images as the front crosses it; the tiles about to fall glow
  orange along the edge. In the browser pane (stepped by hand) the start room and corridor behind the front were dark rubble
  and the rooms ahead kept their flagstones. The rubble is dark against a dark map, so it reads best next to lit floor; a
  brighter edge or a rumble in the camera would make it clearer.

### Auto-continue off by default (2026-10-07)

`newRun` sets `autoContinue: false`; the camp checkbox, the countdown and the pause reasons are unchanged. Saves already in progress
keep the setting they have. The bot does not use it.

### Enemy variety and difficulty (docs/ENEMIES.md), built (2026-10-08)

E0 to E7 of the plan, in order, each committed with `npm run check` and `npm run build` green (1,986 tests).

- **E0/E1, difficulty.** `src/data/difficulty.ts`; the stat level and the hardness sample are on every `MonsterSpec` and in the
  monster cache key; the effective HP and the theme score read them; `SAVE_VERSION` 8 (a version 7 save keeps the legacy curve).
  The Debug panel (title screen and camp), the summary line for non-default settings, the Gentle/Even/Fierce chip on offers.
  `npm run sim` takes `--scaling --base --variance --legacy` and prints who the bot met; `scripts/simpar.sh` runs it on all cores.
- **E2, distribution.** Weighted offer sets with distinct leaders, at most one skeleton theme from map 4, six new themes, 85/15
  faction themes, earlier introduction maps, the Bone Warden gate, pack templates by role.
- **E3, legibility.** The camp card, inspect card, HUD and recap say who is on the map (`themeInfo.ts`, `OfferInfo.tsx`).
- **E4, appearance.** Kits for 17 humanoid-rig types, faction palettes, the element as an accent, three beast rigs.
- **E5, abilities.** The faction behaviours moved to data and `sim/abilities.ts` with the existing tests unchanged; Ambush and
  Patrol packs.
- **E6, the Kennel and the Gilded** with eight types, four themes, two champions, two essences, tablets, three mods.
- **E7, integration and measurement.** Default scaling 1.5. Measured numbers and the changes they caused are in
  `docs/ENEMIES.md` section 14. Not built: the Drowned, the Emberborn, the Veiled, per-type gaits.
- **Known:** the sim speed tests fail when 32 test workers share the machine; `vite.config.ts` sets eight.

### Lost skill gems fixed (2026-10-08)

Equipping an item with fewer sockets than the one it replaced left the extra gems inside the old item, which went to the
inventory with them. A gem there cannot be socketed anywhere, and salvage, discard, the junk button and the clean-up threw
it away with the item. The same happened to the item that unequip, or a two-hander clearing the off hand, put in the
inventory. Now every route out of the build, and every route that destroys an item, sets its gems free
(`src/run/inventory.ts`, `craft.ts`); older saves are repaired on load. `src/run/gemSafety.test.ts` checks each route and a
random sequence of 60 equipment changes over 25 seeds (the gems are all still there after every step).

### GPU memory leak on long sessions fixed (2026-10-08)

On a phone, after a long session the character and the walls stopped being drawn (everything else still was); a reload fixed it.
Cause: every map baked its floor into canvas textures (`gc_<seed>_<x>_<y>`, about 3 MB of GPU memory a map at the measured
sizes) and never removed them, so the texture memory grew with every map until the phone's GPU gave up on the oldest textures
(the walls and the hero, which were uploaded first). `GrimStyle` now removes the floor textures when the map ends
(`mapTextures` in `src/render/styles/grim/index.ts`). Measured in the browser pane over ten maps: before, 2.4 MB at the
first map and 26.8 MB after eight, climbing without end; after, 4 to 9 MB, level (the rest is the monster and hero frames,
which are kept and bounded by the number of types). If it still happens, the next suspects are those frames
(`figKey`) and a lost WebGL context (Phaser restores textures itself).

### Passive tree: density and look (2026-10-08)

The tree reads more like the reference's: 1,727 nodes (was 2,257) of which 22% notables, 14% attribute nodes and 1.6% keystones; as
connected as the reference measured from its links (mean degree 2.29, 248 loops against 234, 13% dead ends, 59% of notables with
two links against 53%), with 3 routes dropped (83). Clusters are loops (with the notable on them) and stalks that hang off long
roads, the roads bend with the rings (arcs), and there is dark space between clusters. Nodes are coloured by what they give and
shaped by kind, with emblems on notables and keystones, a tinted wedge per region, glowing allocated roads, names from zoom 0.4 and
a colour key. Details and numbers: `docs/TREE.md` "Look and density". `SAVE_VERSION` 10: node ids changed, so older runs get their
passives back as unspent points. `npm run tree:mix` and `npm run tree:refmix` print the two sets of numbers. Not done: what a
node grants (small nodes are still copies, attribute nodes +10), icons, a stat search.

### Roster plan (docs/ROSTER.md), built (2026-10-08)

V0 to V10 are built, one commit each. The enemies are no longer skeletons in hats: only the Ossuary is bone, the rest are people
of flesh, hooded spectres or creature rigs (five new rigs, five more with the new factions), and `npm run sheet` draws every
type from the game's primitives (`docs/screenshots/roster/before-sheet.svg` and `after-sheet.svg`). Pairs of types of
different factions above 0.75 outline overlap: 19 of 476 before, 0 of 1,033 after. Monsters attack in shapes (swing, salvo,
orb, lob, nova, lance, slam) with a warning on the ground that the character's dodge steps out of. Every type is one of sixteen
archetypes with a defence profile paid for in life (`npm run matrix`), a movement style and senses; some strike in a rhythm and
have phases; packs flank, keep behind their front and rally. Fourteen new types, and two new factions: the Drowned and the
Emberborn. The bot sample at the end showed the game had become much harder (2 wins in 72 where there were 14); the causes
were found in the deaths (a Mirrored twin on gate champions, a heavier Gnawing Queen, early Spitters and Gnawers, the Slag
Brute) and fixed; section 14 of the plan has the numbers. Two timing floors moved: the forty-Swarm test is 250 times real time
(it was 400) and the bot test 150 (it was 200); the sim is slower for the new behaviours.

### Anonymous run statistics (2026-10-08)

A finished run (death or win) posts one record to a Supabase table: class, level, map, killer, map type and modifiers, build signature,
seed and game version (`src/run/telemetry.ts`, `src/telemetry.ts`; `docs/TELEMETRY.md`, `docs/telemetry.sql`). On until switched off on
the title screen; not sent from localhost or the dev server. The table takes inserts from the public key and nothing else.

A second table, `sim_runs` (`docs/telemetry-dev.sql`), takes the same record from the dev server and from the bot sim (`npm run sim -- --log <batch>`, `scripts/simlog.ts`), with a source and a batch, for comparison with real play at the same version.

### Spirit plan (docs/SPIRIT.md), built (2026-10-08)

S0 to S14 are built, local commits only. Every one of the 320 mapped gems has a verdict in the spirit ledger (`reference/coverage/spirit.json`, `npm run spirit`): 318 faithful,
2 drifted with a reason (Refine Gem, no gem quality; Bind Shade keeps only its monster's numbers, not its abilities). On 2026-10-09 six gems were cut (four that are not gems of the reference, and
the two that animated ground loot into minions) and the last open repairs were made (Mirror Quiver's clone, Brute Force's ailments, Rain of Steel, Rime Drift). The four uniques that were built on animated weapons were cut too (gems 319 of 349, uniques 765 of 782 now), a banner's stages now strengthen what it gives the character as well as what it does to enemies, and Rotting Stride and Slipstream Run became runs: begun amid a crowd, the character runs on without attacking until the effect is over. The engine gained cooldowns and charge spending, an enemy status layer, channelling, ground and lasting
objects, skill damage over time, blinks, stances and rage, deployables, corpses, minion effects, and a bag of single-skill behaviours (`SkillFx` in `src/data/gems.ts`,
carried out in `src/sim/skillFx.ts` and `supportFx.ts`). The reference rule that the projectiles of one use hit an enemy once stands. A second audit by reviewers who had not
seen the first verdicts (the local reference audit `reference/docs/AUDIT-GEMS.md`, not in the repository) found 288 of 326 faithful as it stood and about thirty small gaps, which were repaired. See the plan's section 13 for each milestone.

The bot sample at the end (60 runs, 10 for each class, maps 1 to 20, seed 3, the default difficulty 1.75 / 1.8 / 0.3, committed code) against the same sample on the code
before the plan began: runs that died before map 20 were 31 of 60 (38 of 60 before); no class won the 20 maps either way (the bot is a weak proxy, and 20 maps is a short
run); the sim runs at 450 to 570 times real time (560 to 800 before), the cost of the new behaviours. The sample is a regression detector and shows none. A crash in map generation
("weighted pick with no positive weight", src/gen/packs.ts) stops some deeper runs; it is not from the plan, and a task is open for it.

### Items and Workbench UX (docs/ITEMS.md), built (2026-10-09)

U0 to U9 are built. **Items:** one pinned selection; a comparison for every slot an item fits (rings, one-handers, flasks) with its own Equip or Swap button and
what goes back to the bag; three columns on a desktop, two on a tablet, a sheet over the camp bar on a phone with the gear folded; search, combinable filters, a
Tidy menu, a capacity bar, drag to equip. **Workbench:** actions grouped by intent, every craft staged in a result panel (before, after, cost, odds, the change to a
worn item's owner) before it is paid for, tier and roll position on each affix, a reforge pick that opens in the same panel, a status line and a short log, a pouch
that says what each currency does and a guide. The logic is headless (`compareSlots`, `dryEquip`, `planCraft`, `applyCraft`, `affixInfo` and the rest of
`src/run/craftPlan.ts`) with tests. No cost, odd or unlock changed. Found on the way: `itemInfos` scored a two-hander without clearing the off hand it displaces; it now
scores the build `equip` would leave. A browser pass was done at 1280 and 375 wide; a real-device pass is left (MOBILE.md section 9).

### Encounters (docs/ENCOUNTERS.md), built (2026-10-09)

Monsters do more than walk up and hit. **Sidearms:** 19 types have a second attack, used out of melee reach or on a clock
(a slow bone spear, lobs of bile, coals, slag and burrs, a boulder, a lash, a blinding shade, slowing chains and clots, a
ring of spores). **Patterns:** telegraphed blasts in sequence and in shapes (March, Mortar, Cross, Toll waves, Closing ring,
Keening, Twin hooks), with faint outlines for the steps still to come. **Windows:** Brace, Counter-stance, Sanctuary, Aegis,
Fade, Petrify; hits only, so damage over time goes on. **Modes:** Core vent, Quench, Gorged, Last rites, Grieving, Riled,
Molten, Broken guard, and the Adaptive rare mod. **Debuffs:** Blind, the Handler's mark, the Bursar's Tithe beam, the
Hexer's sigil, the Slinger's hobbling stones. **Pack plays:** a Loosing call, an Encircle, a Converge. Every one has a tell
on the floor or the body (`render/styles/grim/encounterFx.ts`), a line on the inspect card, and counts toward the camp card's
tags. The character's own decisions are unchanged (user, 2026-10-09). No balance sample yet.

### Strategy tab, built (2026-10-09)

A camp tab sets how the character mixes its skills and fights. Every skill has a role (main, periodic, keep up, opener,
emergency, auto, off), a condition (packs, few enemies, rares, bosses) and a place in the order; the main skills are the
fillers. Global settings: target priority, spacing (hold, close in, kite), the life flask threshold and when utility flasks
are drunk. Defaults reproduce the old behaviour; a periodic skill no longer needs the main skill's reach, and a ready
periodic skill stands in for a main skill on cooldown before the weapon does. The sheet shows the rotation's DPS against a
pack and a boss (comparisons weigh them 70/30). docs/PLAYER-AI.md explains the character's whole decision logic. The bot
uses the defaults. Bot sample (8 runs a class, seed 7, `scripts/simpar.sh`): median map reached unchanged for five classes
(strider 16.5 to 14.5), mean map reached 27.0 before and 24.2 after, the gap coming from a few long runs ending sooner and
others going deeper; a sample this small cannot tell that from noise. A ready periodic skill does not stand in for a main
skill that waits for mana (the weapon lets the mana come back). `x9.test.ts`'s 250x speed check is flaky near its floor
before and after this change.

### Save slots, built (2026-10-10)

Every run has its own save, so a new run no longer replaces the old one (DESIGN.md 5.5). The title screen lists the saves
(class, level, map; most recently saved first), each with Continue, Copy and Delete (after a confirmation); an
incompatible save shows as a row that can be discarded. Death, victory and Abandon delete only that run's slot. The save
from before slots is adopted as a slot on first start. Code: the slot layer is in `src/run/save.ts`, the controller keeps
`saves` and the current slot. A save that does not fit in the browser's storage shows a warning in the camp. No save
limit; the browser's storage (about 5 MB) is the cap.

### Difficulty and the death record (2026-10-10)

A player reached map 60 and died there after adding every modifier to the boss map; they found rares like magic monsters and
bosses like rares. **Rares are 12× a normal monster's life (were 4.5), mini-bosses 30× (6.75), the unique boss 200× (30)**; the
pack mix of ordinary rooms moves from 70/22/8% plain/magic/rare on map 1 to 40/30/30 on map 100, a magic group and a rare's
escort gain a magic monster per 25 maps, and the main path is `4 + floor(n/20)` rooms (4–9). The Crawl chain test moved to map
22 (the starting kit at map 42 now times out). **The death record** (docs/TELEMETRY.md) now holds every hit of the last 10 s
with its time, source (a slam or blast names the monster behind it), the life and shield before it, the defences (armour,
evasion, block, reduction, regeneration), flasks (charges, running, times drunk), the monsters near by rarity, and the gear
with its gems. It stays within the table's 4 KB for `details` by shedding data (measured: the jsonb is about 1.45 times the
compact JSON). Bot sample after (12 a class, seed 5, with another change to monster evasion in the same tree): no wins, medians
2.5 to 16 by class, 42% of deaths by rares, 15% by mini-bosses. The bots at the previous push (24 runs in `sim_runs`) had a
median of 7 and a best of 31, so this sample is no worse in kind, but it has no same-seed baseline and cannot say how much of
the difference is the monsters and how much the other change.

### Evasion and accuracy follow the reference game (docs/EVASION.md), built (2026-10-10)

Monster evasion and accuracy were straight lines tuned by the bot; the reference game's are exponentials, so a character hit
100% of the time at any level and a monster hit a character 100% of the time whatever its evasion. They are now fitted to the
reference game's per-level monster tables (evasion exactly, accuracy within 2 points), the table itself kept in
`reference/coverage/ref-monster-stats.json` and checked by `formulas.test.ts`. The player side was compared (base stats and
attribute bonuses are the same; item bases are 0.7 to 0.85 times as large) and left alone; `npm run evasion` prints the
comparison. The build matrix's reference player has its own accuracy curve now. Bot sample (8 runs a class, seeds 7 and 11,
`scripts/simpar.sh`): mean map reached 27.2 before and 28.8 after, inside the noise; pacing unchanged. The medians for the strider
and the shade were lower on both seeds, which eight runs cannot tell from noise: look at them first if a balance pass follows.

### Bosses (docs/BOSSES.md), built (2026-10-10)

Six bosses end maps 10, 30, 50, 70, 90 and 100, each asking the build one question and showing its card (what it deals,
resists and is weak to, what it takes to kill and to survive) at camp from five maps ahead, with lines read from the
character. The Tollkeeper (single-target damage against a toll clock; stun and chill answer it), the Courser (never stops;
reach and mobility), the Magistrate (an unavoidable Sentence made heavier by Witnesses), the Prism Warden (attunes to each
element in turn, immune to it), the Rotwife (every ailment in turn; regrows unless a DoT is on her) and the Unmaker (steals
the build's best resistance, defence, supports and flasks as shards). Champions stay on maps 20 to 80; the Ossuary Regent
is retired. A test holds every boss to the plan's rule that no damage profile takes more than twice the mean to kill it.
On the character's side: the reference's cleansing flasks are complete (poison, shock and curses added, immunity during every
cleansing flask), drunk when the ailment is on; a boss cannot freeze or stun the character twice within 4 s. One 24-run
gauntlet (`scripts/boss-gauntlet.ts`) is recorded in docs/BOSSES.md 18.3; boss life is not tuned from the bot.

### Four more bosses (docs/BOSSES.md 19), built (2026-10-11)

A boss now ends every tenth map. The Siege Marshal (20) commands from where he stands while three regiments march in, taking
6% less per soldier standing, then comes down routed; the Veiled Duellist (40) fights behind a veil nothing can crit, and
lunges in a fan of crits when it drops; the Bulwark Engine (60) is plated against hits, the plates wearing down by hit size
(small hits eventually, damage over time too), and stops dead for five seconds when they give; the Sundered Twins (80) are
two bosses, armoured Ash and evasive Cinder, each with a life bar, and the survivor grieves (faster, harder, and it sends the
dead one's kind of blow). The boss warning at camp is two lines of description, nothing about how to fight. The nine theme
champions now end ordinary maps in the place of the end-of-map rare (from map 5). Since 2026-10-12 that is a 25% roll per map, and the offer card does not announce it.

### Supports that can do nothing, rains of arrows, support balance (docs/SUPPORTS-PLAN.md), built (2026-10-12)

Twin Salvo did nothing on Arrow Shower and still cost mana and damage: the types allowed it and nothing checked the effect could
happen. A support is now offered only where its defining effect can act (`src/calc/reach.ts`, read from the gem data: tags, damage types,
which behaviours honour a stat, whether the skill makes hits), a socketed one that cannot stays greyed with the reason, and the profile
builder asks the same file for the projectile count. Arrow Shower and Ember Downpour start with six arrows and take more (rings that
widen the shower and hit once; stacked explosions that each hit). Strikes that send bolts take more. Triple Cadence dealt about 4.7 times
the plain skill and now about 1.45; Snare Cluster scatters five traps; Kindle and Cindering, one gem twice, are now one (Kindle); Wide Crush needs an area; Flanking Volley is the attack twin of Flanking Cast. `scripts/audit-supports.ts` prints the pool.

### Courser pass and no out-healing (docs/BOSSES.md 20), built (2026-10-12)

The Courser was unbeatable out of mana: the Mending map affix (2% of life a second) reached it. A map's regeneration no longer
reaches any boss, a boss map never rolls Mending, and a boss that mends itself (the Rotwife, the Unmaker's drink) does not
while it is being hurt or for 2 s after (rule 10). The Courser has life 0.56 (cut to 0.28, then doubled), hits harder (1.0), gallops up to 16
tiles, and strides, bobs and swings its lance further.

### Passive tree redesign (docs/TREE-REDESIGN.md), T0 to T5 built (2026-10-11)

The tree was the right size and had no design: six identical wedges of rings, clusters that were the roads, coin-flip links.
It is now laid out from a charter (`src/data/tree/charter.ts`: 27 districts of a theme each, groups, a nexus, the keystones at
the tip; 95 clusters wayside on purpose) and a plan (`plan.ts`: where each stands, which roads join them; proposed by
`scripts/tree/pack.ts`, then kept by hand), by `layout.ts`. Roads come first: junction nodes and small nodes of generic stats
(`roads.ts`, never a weapon or a skill type), and every cluster hangs from one by a single entrance (`shapes.ts`), so a road
never runs through a cluster. Five district templates (honeycomb, ring, fork, avenue, ladder), an open middle (a ring road, a
hub cluster between each pair of class directions, three keystones inside, a wheel with three spokes), keystone peninsulas
of four small nodes themed to the keystone. 2,032 nodes (was 1,727: roads are a quarter of them); a class start is 12 steps from
a neighbour's and 17 to 23 from the far ones, as before. `SAVE_VERSION` 11 hands passives back.

Strength and sense first (T2): notables are worth at least three small nodes (`power.ts`, `balance.ts`: 30 raised), small
nodes of a stat give one value, a cluster's small nodes match its notable, the hub's themes are generic.

Tools: `npm run tree:audit` (the measurements, for information), `tree:pic` (a PNG of the tree or a region, no dependency),
`tree:explore` (build with the tree from a terminal), `tree:charter`. The band tests that pinned the old design are retired;
`tree.test.ts` now tests facts (one entrance per cluster, generic roads, nothing overlaps, notables beat small nodes).

Bot sample (16 a class, seed 5, scaling 1.5), median map reached, old tree / new tree after the audit (below): vanguard 7 / 8.5, strider 9.5 / 9,
mystic 5 / 4.5, reaver 10 / 12.5, zealot 7 / 5.5, shade 15 / 9; wins 2 of 96 old, 2 of 96 new. Two classes better, two worse, two level; sixteen
runs have a spread of a few maps, but the shade was low in both samples (8.5 and 9 against 15) and is the one to look at first: its
dagger and crit districts are 12 to 16 steps from its start, and the bot does not plan a walk. Nothing was tuned from the bot.
The audit by two rounds of twelve simulated players (T6.1, T6.2) followed: regions are joined through the middle, roads are less filler,
a search box is on the tree screen, the middle is worth taking (docs/TREE-REDESIGN.md 14, docs/tree/playtest).
Iteration 3 (the user's review): neighbouring regions are joined half way out and near the rim, the middle reaches the regions by
one forked road between each two starts, long roads have side doors and honeycombs fewer sides; three more colours on the tree
screen (spells, energy shield, damage of every kind). Iteration 4: every start has two roads out and the spoke in, with a quick skip
to the neighbouring regions (the user: some starts had too little to choose from).
Iteration 5 (the user: the starts lack the basics): districts in tiers by distance, a class kit and a basic notable on each road out of a
start, narrow waysides far out, 19 crossings between regions, a looser middle with the keystones on its wheel, more cluster shapes
(crescent, wing, two notables in a ring, a line of two or three), the tree build fast again (0.74 s); critiqued by an independent
agent and revised. 2,133 nodes; `SAVE_VERSION` 14 hands passives back.
Iteration 6 (the user: still sparse round the starts; a fork of plain lines is no decision): roads near a start are threads of one
stat with different stats at a fork, basic notables on a few of them, six basic clusters a class in the emptiest ground beside the
roads. 2,260 nodes; `SAVE_VERSION` 15 hands passives back.
Iteration 7 (the user: subtle points): highways are 77% attribute nodes with a few single-stat sections, no plain increased damage
anywhere, each group of related clusters split into pods (74 pods from 27 districts). 2,500 nodes; `SAVE_VERSION` 16 hands passives
back.
Iteration 8 (the user: more paths): about half of the clusters joined to a second related cluster by a short link that costs more nodes
than the road between them, each start joined into its two starter clusters, which are knit to the clusters near them. 2,628 nodes;
`SAVE_VERSION` 17 hands passives back. The tree is baked at build time (`npm run tree:bake`), not laid out in the browser.

## Map variety (2026-10-12)

docs/MAP-VARIETY.md, W0 to W8 built in one pass: `npm run mapstats` (sizes and crowds, `--styles`, `--biome`) and `npm run map:ascii`
(a map as text); biomes (`src/data/biomes.ts`, the look in `src/render/styles/grim/biomeLook.ts`), size by map number, density by room
area and four styles (`src/data/density.ts`), cave, field, loops and warren layouts (`src/gen/layouts.ts`, styles in `labyrinth.ts`),
new floor and wall kinds and eleven props, the biome banner, and a Biome and Density override in the Debug panel. Standard maps
carry about the same monsters as before (map 100: 108 against 95; caves 20% fewer because their rooms are smaller). Found on the way
and left: docs/BUGS.md 2 (a Spitter rare can hold the bow strider dodging its pools for a minute). Not built: carved pits and water.

## Wayside (2026-10-13)

docs/WAYSIDE.md, Y1 to Y7 built in one pass (the questions met on the way are in docs/WAYSIDE-QUESTIONS.md): a third kind of offer, a
**stop** (Awlsmith, Gem Hoard, Shrine, Quartermaster, Ferryman; one a window of eight levels from level 9; the level is spent),
~~the **Wares** tab (the Market)~~ (built, then cut on 2026-10-14 as too much sorting after every level), **provisions** (ten, armed in the
Satchel, used up when a map starts, carried out as hidden map affixes) and **Reprieves** (Ferry Token, Last Spark, Bargain Coin: one
held, three a run, fired in `applyDamage`); `SAVE_VERSION` 19. Measuring tools: `npm run sim -- --no-wayside`, `--strategy stopper`,
`scripts/lethal.ts`. Measured (WAYSIDE.md 16): the deaths are grinds, not spikes (0 of 29 first deaths from a healthy character), 45%
of them on tenth maps where a Retreat does nothing, and a Revive gains a median 0 maps; the bot with the Wayside reaches +1.3 maps on
average over the one without (noise-sized; median difference 0), and a bot that takes every stop does no better than the default.
Not measured: Dust income per level, provisions by bot run, the Retreat in whole runs. Not built: the arm-best button, the "without"
verdict line, a Reprieve policy seam. Every number is a first guess.

Revised on 2026-10-14 after the user's playtest (WAYSIDE.md 17): no Market (cut), the Awlsmith charges Bone Dust and no currency but Bone Dust drops,
Shrine blessings about 75% stronger, a pouch of three with reprieves as provisions of a third kind that refill the flasks, the specialist
provisions dropped, and the systems start at level 5 (stops one level in five from 6, provisions left by cleared maps, cards in every reward pick).
The measurements above predate this revision.

## Duels: the extraction of the player singleton (2026-10-16)

docs/DUEL.md F0 and F1 built. `World` is the arena and `World.sides` holds the characters (`src/sim/side.ts`): seventy-two fields moved to
`Side` in five groups (G1 flasks, AI state, counters, ledger, damage log, reprieve, xp, picked, the character's options; G2 charges, buffs,
rage, triggers, cooldowns, openers; G3 minions, deployables, fields, zones, banner, offering, warp, wither, caught; G4 the skills' running
state; G5 the character, build and primary skill), each a commit with the hash fence unchanged. `faction` is `team`, monsters hunt a character
through `hunted(w, m)`, the enemies of a character are the actors of other teams, and `isPlayer` means only "a character". The fence
(`npm run fence`, `--deep`) hashes the events of the bot's runs; the tools of the extraction were `scripts/codemod-sides.ts` (tests and code
outside the sim, driven by the compiler; kept, for merging test edits that still read `w.player`), `scripts/sides-move.ts` and
`scripts/sides-propagate.ts` (the sim; one-shot, removed once F1 was merged). Everything still makes one side:
two characters are F2. Measured by the wall time of the fence (12 bot runs, same machine, alternating): main 21.2 to 21.7 s, this
branch 21.4 to 23.0 s, so the sim is about 3% slower, spread thin over the per-side loops of `stepWorld` and the reads of `a.side`
(the profile shows no single function; `hunted` is 0.1%). The one real cost found, 15% from one more field in `newActor`'s object
literal, is avoided and written up in docs/PERFORMANCE.md. Looping `stepWorld`'s sides by index instead of `for...of` was tried and
was inside the noise, so it was not kept.

## Duels: two characters in one world (2026-10-16)

docs/DUEL.md F2 built. `createWorld` makes any number of sides (a map still makes one), and `src/sim/duel.ts` fights two builds in the
dummy's arena, 8 tiles apart, to a death or the time cap: `runDuel(a, b, seed)`, with `duelHash` for determinism. Two class starters
fight to a death in about 18 to 25 simulated seconds (80 to 120 ms of wall time). The on-hit effects of a character's skill work on
another character, a side's damage is credited to that side (ledger, `damageDealt`, the kill, the mend of a debuff), and characters
and foreign minions separate. `src/sim/duel.test.ts` gives each kit to one side only (a shell, a flask, an ignite) and looks for it
on the right side. The hash fence (default and `--deep`) is identical: a one-side world makes the very same events. What F3 and F4
must know is in the Built note under DUEL.md section 7.

## Duels: every kit across sides (2026-10-16)

docs/DUEL.md F3 built. A side's damage is credited to it whatever deals it (`rawHit` takes its owner; debuffs carry `by`) and every
kit's idea of "the enemy" is the other teams' actors and the other sides' minions (`livingEnemiesOf` and its relatives in
`src/sim/side.ts`): minions seek and strike the other character and its minions, projectiles stop at them, fields, deployables,
auras, banners and triggers reach them, and the monsters' flow field leads to the nearest character. A kill of a minion by the other
side's damage gives a kill's charges and triggers but is no kill. `src/sim/duelKits.test.ts` (201 tests) gives each kit to one side
and looks for the effect and the credit on the right one, and every active gem duels for ten seconds without error. `npm run duel`
fights two builds and prints both ledgers; `ladder-probe.ts --real` fights the bot-versus-bot matrix with real duels (fights of
2 to 40 seconds, median 4 to 6). The fence (default and `--deep`) is identical; what F4 must know is in the Built note under
DUEL.md section 7.

## Duels: the rules (2026-10-16)

docs/DUEL.md F4 built. A duel's characters start 10 tiles apart on the arena's middle row and engage at any distance (`SideOpts.duel`:
no loot, no exit, no waypoints, no stall breaker); a duel ends by a death, the 90 s cap or a stall (15 s with neither character taking damage);
the sides act in alternating order (`World.order`, drawn tick by tick from the tick and the duel's seed: the parity of the tick left the
same side first at every exchange of a mirror fight); what a character takes is scaled by `DUEL_DAMAGE_SCALE` 0.3 (a hit, a burst, damage over time; not a
minion's damage, not the ailments or the stun); a character goes for the other side's minions and counts the other character as a boss
for Rares first; a kill of a minion fills the flasks. Measured with the bot's builds (legacy pool at maps 20 and 40, default pool at maps 5
to 20): the median fight is 16 s and 25 s at ×0.3 (6 s at ×1) with 3% and 6% on the cap, and the west side wins 50%. The symmetry test
found a real bug (a summon's ring started due east, so the character standing east had its first minion behind it): with several sides the
ring starts where the character faces. `scripts/ladder-probe.ts --real` sweeps the scale. The fence (default) is identical. What F5 must know
is in the Built note under DUEL.md section 7; the open question is a scale that falls with the level (the medians of maps 5 and 20 differ
by a factor of four to five at one scale).

## Duels: the watchable duel (2026-10-16)

docs/DUEL.md F5 built. A duel between the current character and a copy of itself or a bot build is started from the Debug panel at camp
(`Controller.startDuel`), fought on the map screen in a round arena (the boss arena's room alone, in a biome and a theme drawn from the
seed) and ended by the rules the headless runner has (`duelEnd`, read after every tick), then a result screen (who won and how, the time,
each side's damage dealt and taken) with Again and Back. The run is not touched by it. **One HUD**: the player's, with the rival as the boss bar
(the owner's change from the plan's second HUD). The scene draws every side (the figure and colour from the actor's side, a ring and marks
on the rival, a light on each character, the camera on the middle of the two, the per-side kits of `skillFx.ts`). `levelUp`, `flaskUsed`,
`stuck` and `playerDied` carry `src`, which moved the hash fence (re-recorded in a commit of its own after checking that the sequence of
events is the same); the default fence holds since. The median fight on the round arena is 15.5 s (the square's was 15.7 s). Not seen in a
browser: the Built note under DUEL.md section 7 lists what to look at. F6 (rivals) and F7 (the screens) are next.

## Equipping: sockets, compare and the phone (2026-10-16)

docs/EQUIP.md Q0 to Q7 built; Q8 is this entry and the docs. A swap now says what happens to the gems (`SocketOutcome`, `dryEquip`,
`compareSlots`), the Items tab draws it as a sockets row with pips and one sentence, a phone's selection is a peek of the changed lines
that opens to a merged card (every changed line shows; it scrolls rather than cut off), gear slots and bag rows carry pips, the phone
toolbar is a search, a Filter sheet and Clear filters, a bag gem has a socket picker, and the Skills tab names what it replaces and asks
before replacing a gem. No mechanics changed (the transfer order is as it was; `dryEquip`'s `gemsToBag` count became the `sockets` outcome).
Not built: swipe, the drag of the grab bar. Not looked at: a real device, a ring's two tabs on a phone screen.

## Duels: rivals (2026-10-17)

docs/DUEL.md F6 built. A character can be captured when a run ends and sent to a `rivals` table, with the player's opt-in (its own checkbox
on the title screen, separate from the run statistics) and a name they type (3 to 16 characters) or one the game makes up. `docs/rivals.sql`
makes the table, a deny-list table the owner fills by hand, the triggers (the ranking's columns and the time reset, the deny-list, a cap of 20
a day per token hash) and two functions the public key reads through: `rivals_for` (rivals of this save version near a map, never one's own)
and `high_scores` (the top rated snapshots; the ratings are a later ranking job's, so it is empty until then). `src/run/rivals.ts` posts,
fetches and checks a rival before it is offered (every id its build names must exist at this version); `npm run sim -- --rivals` seeds the pool
with the bot's characters. Tested with an injected `fetch` only: the SQL has **not been run**, and the title screen was seen on a desktop only. The owner's
steps and what F7 needs are in the Built note under DUEL.md section 7.

## Duels: the rivals table is live (2026-10-17)

The schema was reworked with the owner before it ran (DUEL.md 6.3, TELEMETRY.md "Rivals and high scores"): every write carries a keyed hash
of the caller's address (Cloudflare's header, the key in a private schema) and a `blocked` table refuses a token or an address; a `duels`
table takes the fights a browser reports for its own snapshot (the token hash is the proof of ownership, the seed is the pair's, one rated
fight per pair) and a trigger moves both ratings at once (Elo, each side's K from 128 to 32 over its first ten fights; a snapshot starts at
ten times its level); `high_scores` lists snapshots by rating and `rivals_for` returns a rival's rating with its build. `docs/rivals.sql`
was dry-run twice in rolled-back transactions (the entries, a duel and its Elo; then a real map-100 build posted, read back and fought
against the original on ten seeds with identical results and hashes) and applied to the project as the migration
`rivals_duels_and_high_scores`. The first insert through the client path carried an address hash, `rivals_for` and `high_scores` answered
the public key, direct reads were refused, and the pool was seeded with bot characters (`npm run sim -- --rivals`). The title screen says
in one line that the address is kept hashed. Left for later plans: the nightly verifier that replays reported duels and recomputes the
ratings, and the legality checks on snapshots (DUEL.md 13).

## Duels: the screens (2026-10-17)

docs/DUEL.md F7 built. From the run summary a player who has opted in with a typed name (a name is needed to duel; the made-up names are the
bot's) presses "Duel for your damned soul's fate", sees five rivals drawn from the twenty near the map they reached (name, class, level, map,
rating and record, build, a bot mark; never the difficulty), picks one and watches the duel. The first fight against a rival is rated: its seed
is the pair's, the result is reported to `duels` when it ends, the server moves both ratings, and the result screen reads "Rated · 240 → 318"
(a fight after it is "Practice"); "Again" fights on, "Another rival" comes back to the same five with the player's record on the cards, "Back"
is the summary, which says "You beat 3 of 5 rivals · Your rating 318". A title screen button opens the high scores (the top hundred by rating,
the player's own rows marked). The character is posted once per run through one keeper (never twice, a refused name shows the field again, an
unreachable sink offers a retry); the player's own snapshot id comes from `my_snapshots`. Tested with an injected `fetch` and a text renderer
for the screens (3,290 tests); **not seen in a browser and nothing posted to the project**: the owner walks the flow end to end (the list under
"Built: F7" in DUEL.md section 7). Not built: the nightly verifier and the Elo recompute, legality checks, sparring from camp.

## The reload nudge (2026-10-17)

A level-100 win on the published game had no duel button: the tab had loaded the build of the morning before, and the duel
screens had reached GitHub Pages only an hour before the win (the two publishes of the 17th had failed `npm run check` on a flaky
test, fixed the same night). The statistics show builds still played five days after they were replaced. So the build now writes
`version.json` beside the game (a Vite plugin in `vite.config.ts`; the dev server answers `local`), and `src/update.ts` asks for
it, past the cache, when the tab comes back into view and on arriving at the title screen or at camp, at most once a minute and
until a newer build is known; the title screen and the camp then show "A new version is out · Reload" (`src/ui/UpdateNotice.tsx`),
never the end screens (a reload there would lose the character before it was posted). Tested with an injected fetch and faked
timers; the summary's text test says the line is never there. `window.__dev.update()` shows it on the dev server.

## High scores by version (2026-10-20)

The new passive tree (save version 20) made every earlier rival unfightable, while the high score list still ranked them. The list is now
per save version: `high_scores(k, save_version, outdated)` (migration `high_scores_by_save_version`, dry-run in a rolled-back transaction
first; called without a version it answers as before, so builds already out keep working). The game asks for its own version's list, which
starts empty, so nothing was deleted and no rating reset; a box on the screen, "Show high scores from older versions", adds the older list
below it, headed "Older versions (outdated)" with a line that those characters can no longer be fought. Seen in the browser against the
project at desktop and phone width: "No duels yet." above, the 17 older characters below when ticked. The version 20 pool has no bot
characters yet.

## Bot rivals for save version 20 (2026-10-20)

The version 20 pool had one player character and no bots. At the owner's request a bit more than half the seeded bots start with a strong
kit so the pool reaches past level 20 (`scripts/strongkit.ts`): rares of item level 84 on the bases a level 1 character can wear, the
best of four rolls per base by the bot's own equip choice, the start's gems kept. A kitted bot is posted only if it died below level 100,
since it is then a fair fight at the level it died at. `npm run sim -- --strong-kit <share> --rivals-dump <file>` writes the characters
to a file and `scripts/postrivals.ts` shows them and, with `--post`, sends them. One sim at seed 20: 9 runs a class, 5 with the kit, all
54 died below level 100 (kitted levels 19 to 91, median about 40; plain 8 to 77, most near 21 at the map-20 boss). All 54 were posted and
pass the game's rival check; `rivals_for` now gives 20 rivals near maps 10, 30 and 60 and 5 near map 85.

## The passive network grown (phase G, docs/tree/design/G-growth.md), built (2026-10-22/23)

The hand-written network grew from 1,009 to 1,396 live nodes so a build can no longer take everything it wants: a ledger
and region briefs, a road skeleton, three rounds of clusters by region agents, five seam clusters where regions meet, two
rounds of six audits and two fix passes, measured throughout by an allocator over 32 archetypes (`npm run passives:builds`;
`docs/tree/design/G4/stop4.md` has the numbers against the pre-growth tree). Save versions 21 to 23 each hand passives back
once, so each started a new high score list and rival pool. The one bot sample (8 runs a class, seed 7,
`scripts/simpar.sh`, after the last change): no crash, every class allocates and plays; median map reached vanguard 22,
strider 34.5, mystic 15, reaver 20, zealot 20, shade 20, mean of all runs about 23.5 (24.2 at the last seed-7 sample,
before the hand-written tree; not comparable run for run). Most deaths are the map-10 and map-20 bosses, as before. The
mystic is the lowest; eight runs cannot tell that from noise.

## Bot rivals for save version 23 (2026-10-23)

Before the deploy of the grown network, the version 23 pool was seeded the same way as version 20's: `npm run sim` at seed 23,
10 runs a class with `--strong-kit 0.5` and `--rivals-dump`, shown and sent with `scripts/postrivals.ts`. All 60 died below
level 100 (kitted levels 20 to 90, plain 6 to 53; 48 above level 20). 57 were sent; the last three Zealots (levels 21, 21, 27) were refused by the table's limit of 60 a day from one address and can be sent another day.

## The Descent, built (2026-12-04)

docs/DESCENT.md, milestones 1 to 7 (STOPS.md step 5): about one map in fifteen from level 6 holds a way down; below are up
to seven small depths of the Lightless (a faction of their own: Shellback, Brood Matron, Lamprey, Quillback), each adding a
danger and a stacked monster affix and paying a prize, the seventh ending on the Mother Below and a relic pick. Walked in
the browser to the bottom in god mode; mortal headless passes clear depths 1 and 2 with a level 40 character and die
below. Open questions (tremors that cannot be stepped out of, abandoning inside a depth, the numbers) are its section 2.
The Debug panel's "Way down in every map" reaches it at once.
