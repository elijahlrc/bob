# Bob — Stops and crafting, second pass

Status: planned 2026-12-03, from an interview with the owner the same day; steps 1 to 3 built the same day. Section 2 holds the owner's decisions; section 3
what is still open; section 4 the steps. It follows docs/ATTRITION.md (flask scarcity, the Respite's crafts, the stops of
2026-10-30) and docs/WAYSIDE.md (stops, provisions, reprieves), and changes what they built.

## 1. Why

The TODO item "more interesting crafting" (2026-11-15: too strong and too flat) and player feedback. What a player meets
today: the Workbench and crafting currency are shut (`CRAFTING_OPEN`, `CURRENCY_DROPS`), so crafting is the Respite's three
crafts and the Knucklebone Man; each makes a number on an item bigger, the Respite's first craft is free, and Bone Dust has one
source (salvage) and few uses. The non-combat stops are limited, unevenly strong and thin in theme and strategy.

The owner's diagnosis (2026-12-03):

- Crafting is boring because there is **no real decision**, the work is **soon replaced** (gear changes every few levels),
  and **nothing thrilling** can happen. Crafts that only raise numbers are fine in themselves.
- **Too weak:** the Gem Hoard, the Shrine, the Quartermaster. **Too strong:** the Surgeon ("quantitatively stronger than
  almost any other option") and the Respite.
- The Knucklebone Man is seldom met (about 2.2 times in 100 levels by the stop schedule, from level 8), so how strong it is,
  is unknown.

## 2. Decided (the owner, 2026-12-03)

- **Balance is numerical.** A stop or a craft is judged by what it gives against what a combat level gives at that point of
  the run: reasoned from the numbers in the code, then judged in the owner's playtests. Bot runs are no measure of it (the
  bots are not good enough players): a sheet yardstick built on bot builds was tried and dropped the same day.
- **Stakes may go up to death.** Wanted: jackpots, push-your-luck, deals with a price, rare discoveries.
- **Some encounters may live inside maps:** shown on the map's card, earned in the map, and allowed to pause the map for a
  choice. A choice that stops the player must pay for the interruption: a rare item, or life traded for a craft, is not
  enough (the chained soul and the blood altar were turned down).
- **Foresight stays as it is:** the next set of offers and when the next Respite comes.
- **Some items may be kept longer**, if crafting keeps them worth keeping; cheap crafts that pay off at once are fine too.
- **Reforge:** a craft that rebuilds an item at the level being played (the best base of its kind, every affix rolled again
  at that level's tier, the same affixes and sockets).
- **The Respite** keeps rest and craft. Resting is a full refill. Its crafting stops being an open grid of every item and
  affix: a visit lays out a few specific crafts drawn from what the character wears. **Every craft costs Bone Dust**; no
  craft is free, and crafting does not cost any of the rest.
- **Bigger crafts cost more, everywhere:** a later affix, a higher tier, a higher socket and a Reforge cost more than lesser
  ones, at the Respite and in every other place that crafts.
- **The Shrine becomes vows:** a blessing that comes with a vow, defined only by what the offers show (no Respite, no stop,
  no map below its level, an empty flask slot, ...), growing each level the vow is kept and ending when it is broken.
- **The Gem Hoard, the Shrine and the Quartermaster keep their names and roles**; what each does is redesigned.
- **Gems the player picks are still needed**, as an event inside a level, so they cost less than a stop.
- **The Quartermaster:** relics cost much more; its items become worth a look (better than the best of a few random rares);
  it may sell build-changing services, such as respec points. No credit or debt.
- **The Descent** (a door down at the end of a map) is worth working out: section 4, step 5.
- **The Respite's menu:** three crafts laid out; any of them may be made, each once, as Bone Dust allows, then rest.
- **Reforge rolls fresh:** each affix rolls a new value within its new tier.
- **Prices:** much steeper than the first shape proposed, growing steadily from the first step (no flat price for the first
  few affixes or sockets). No extra price for a second craft of a visit.
- **The Surgeon:** smaller gains; the first trade of a visit clearly worth it, the second only slightly, the third a loss that
  only some builds will take.
- **The Quartermaster's relics** cost about six times what they did. **Its gear** leans towards better rolls than a drop's
  (bases, affixes, sockets), with no number of affixes, tier or socket promised, and now and then a unique. **It sells several gems**, so it is another way to choose gems. **Its services:** refund
  points, Reforge, crafts to order and buying a relic back, not all of them on every visit. The rest of its stock stays.
- **A finished rare costs more than crafting it:** its price is what its affixes and sockets would cost one by one. **No
  restock:** a visit's wares are what they are. **A service paid for holds the level.**
- **Vows, as far as decided:** the Shrine offers three **patrons**, each a figure whose vow and blessing share one theme. A
  blessing starts small and grows each level its vow is kept, up to a cap, and lasts until the vow is broken or another
  patron replaces it; a broken vow only ends it. No warning before an offer breaks a vow (the vow shows on the effects bar).
  Of the drafts, kept: no stop; the Ember Penitent (never a plain map when a special one is offered; item quantity grows).
- **Why vows fall flat (the owner, 2026-12-03):** few choices in the game are bad ones, so a vow that forbids some of them
  costs little; the drafts mostly forbade choices that are fine anyway. Vows make sense only once there are more bad
  choices to swear off.
- **The Descent** (the owner, 2026-12-03): a way down is **found inside a map** (about one map in fifteen), not shown on its
  card; once the map is cleared the game asks: go down or leave. All its depths belong to the same level of the run, as a
  Crawl's maps do; nothing is refilled between depths. Each depth is harder **in ways of its own** and climbs quickly:
  stacking monster modifiers; **a faction of its own**, met only there; and dangers that test the build, not reflexes
  (failing light was dropped: the game plays itself): spreading ground (patches that widen and hurt more over time), flask
  drain, choked recovery (regeneration, leech and replenish cut), eroding wards (maximum resistances fall), tremors
  (telegraphed blasts across the floor), restless dead (the slain may rise once more). **Prizes, one per depth:** 1 Bone
  Dust; 2 a rare that leans better (as the Quartermaster's); 3 one of four gems; 4 a rare ring, amulet or belt; 5 a unique;
  6 one of three uniques; 7 one of three relics. The seventh depth is the deepest. The faction and the Descent are designed
  together and built in one step.
- **Not wanted:** a crafting budget on every item (it solves no real problem); the Quartermaster lending.

## 3. Open

- The Gem Hoard's gem pick: a prize of the Descent, or an encounter of its own on a map's card.
- Rare finds (single crafts that drop, used from the bag at camp: move an affix, seal one, double one): not yet ruled on.
- Whether reforging the same item again costs more than the first time.
- **The Shrine** (on hold): which patrons there are (more vows and blessings are needed), and first where the bad choices
  they would swear off come from.
- The Knucklebone Man's redesign (a push-your-luck streak was proposed): after it is measured.
- More Bone Dust to match the new costs: how much, and from where (the Descent may pay some). The Quartermaster's prices
  went up with the Respite's (a rare is about 450 to 800 Bone Dust at the median from level 20 to 70, up to several thousand with many sockets; a relic 300 to 650), so this
  matters more now.
- The Workbench and the old currency: left shut for now; whether they return is open.
- The Descent's details: which dangers come at which depth, the depth faction (its theme, types and kits), and how much
  harder each depth is in numbers.

## 4. Steps

1. **Real players' pick rates.** Each run that ends records the levels it passed without a map: its Respites (with how many
   crafts) and its stops (the Knucklebone Man with how many throws), as `stops` in the run record's `details`
   (`src/run/telemetry.ts`, docs/TELEMETRY.md). What each level offered comes from the seed, so the rate each is taken at
   can be worked out. Built 2026-12-03. The Surgeon is then retuned by reasoning (its gains against what the passive tree
   gives for the same price) and the owner's play.
2. **One price rule for crafts** (`src/data/craftPrices.ts`), by what a craft makes: an affix by the count after it, a tier by
   how high it sits in its family, a socket by the one it adds, a Reforge by the affixes it carries; raised by the item's
   level (`priceAt`); first guesses, to be tuned in play. **The Respite** (`src/run/respite.ts`, `src/ui/Respite.tsx`) lays
   out three crafts drawn from what is worn, kept for the level once looked at. **Reforge** (`renewedItem`,
   `src/run/craft.ts`) moves the item to the highest base of its kind (class, defence type, hands, weapon kind, implicit
   stats) that the level allows and the character can wear, at the level's item level, every affix at the best tier the
   level allows. **The Surgeon** (`SURGEON_TRADES`, `SURGEON_KEEP` in `src/data/stops.ts`): gains about two small passives
   at full strength against a price of about one, the second trade keeping 60% of its gain and the third 30%. Built
   2026-12-03.
3. **The Quartermaster** (`src/run/sale.ts`, `src/run/stops.ts`, `src/data/sale.ts`, `src/ui/Stop.tsx`). Eleven wares:
   relics at six times their base price (`RELIC_MARKUP`); two gear wares, each a unique 15% of the time, else a rare rolled as a drop is but leaning towards more affixes (four, five, six at 25, 40, 35 against a drop's 50, 35, 15), better tiers (`GEAR_TIER_LEAN`: a tier's weight doubled for each allowed tier below it; the mean tier sits about two thirds of the way up the allowed ladder against two fifths for a drop) and more sockets (every count as likely), none of it promised, on a base the character can wear if a few rolls find one; priced at what its affixes and sockets would cost to craft one by one (`gearWareDust`); three gems the run does not hold, all different;
   a utility flask, three provisions and a reprieve as before. Each visit offers two of four services (`SERVICES_OPEN`), drawn
   from the offer's seed among those that can be used: a passive refund point (each one of the visit costs half as much
   again), a Reforge or crafts to order on a worn item (an affix, a tier up, a socket) at 1.5 times a Respite's price, and a
   relic bought back for a third of what it would sell for (not a relic used on the tree, nor the Gravewarden's Satchel while
   the pouch needs it). A service is paid and made at once, and from then on the visit holds the level, as the Knucklebone
   Man's does. The restock is cut (it fished for relics and uniques). Every number is a first guess. Built 2026-12-03.
4. **The Shrine's patrons.** Postponed (the owner, 2026-12-03): the vows proposed cost little because the choices they forbid
   are mostly fine anyway. It comes back after step 7.
5. **The Descent:** some maps' cards show a way down; once the map is cleared it pauses: go down or leave. Each depth is a
   short floor, harder than the last, with life, mana and flasks carried over and nothing refilled; between depths the
   choice comes again. Death ends the run as anywhere (reprieves fire as usual). Each depth has a prize, growing; the gem
   pick may be one. The choice is an input to the seeded sim, so replays stay the same, and the bot has a rule for it.
6. **The Knucklebone Man**, once measured; **rare finds**, if the owner keeps them.

7. **Make the player's decisions more meaningful** (the owner, 2026-12-03), once steps 5 and 6 are done: more choices that
   tempt and can go wrong, across offers, maps and stops, so a vow has something to swear off. The Shrine's patrons
   (step 4) follow it.

Decisions taken on the way go in section 2 here and in DESIGN.md Appendix A.
