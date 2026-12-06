# Bob — The Facet Sister: a gem keeper met in the maps

Status: built 2026-12-05 (section 5), the painting and the numbers waiting for the owner's look. She answers the owner's TODO.md item "a better selection of gems";
the off-attribute and new-tier items were part of the pitch and are left to their own plans. Section 1 is where things stand, section 2 holds the owner's decisions, section 3 what is open.

## 1. Where it starts

- **A run starts with no gems.** They come from the picks of maps 1 to 4 (held to the class's attributes until map 5),
  the every-fifth-map picks (a gem is about one card in four), drops (few: about one gem in five rare monsters), the Gem
  Hoard stop (four kinds; ten laid out, four taken; it costs the level) and the Quartermaster (three random gems for Bone
  Dust). Only the Hoard lets the player aim, and only at a tag.
- **Off-attribute gems** can always be socketed, but a gem's level stops where the character's attributes fall short
  (`naturalGemLevel`, `src/calc/gems.ts`), and offers weight the main attribute ×4 to area level 20, ×2 after.
- **There are no skill tiers in the code.** A gem's first level opens at character level 1, 4, 8, 10, 12, 16, 18, 24,
  28, 31, 34 or 38 (`GEM_START`, `src/data/gemLevels.ts`); nothing happens when one opens.
- The pitch with three looks and three mechanics (the Commission, the Draft, the Exchange) was shown on 2026-12-05.

## 2. Decided (the owner, 2026-12-05)

- **A character met inside a map,** in the Knucklebone Man's pattern (docs/LOOT.md), who lets the player steer which gems
  they get.
- **Her name: the Facet Sister.**
- **The look: a glass abbess.** A hooded abbess in a dark red robe with gold edging. Her face is pale leaded glass, lit
  from inside, set with gems in all three attribute colours (red strength, green dexterity, blue intelligence). Behind her
  hangs a rose window of petals in the three colours, worn like a halo. Gold Leaf painting for her screen, as the Ram's;
  her map figure follows the painting, as his does.
- **The halo is lit and still when she is idle:** nothing flashes or cycles.
- **She breaks the gem she gives you out of her own face,** and the break is abrupt and violent, like glass shattering:
  - a grip and a strain;
  - then a snap in one instant: a flash, a spray of glass, cracks left in her face, her body jolting;
  - then she lays the gem in her palm.
  - Beautiful and disturbing is the aim (the owner).
- **The gap lasts only for the meeting:** next time she is whole.
- **The mechanic: the Commission.** She shows every gem open at the character's level, which the player can filter by
  attribute and tag, and the player buys the one they want with Bone Dust. The gem she breaks out of her face is the one
  bought, in its attribute's colour.
- **Up to three gems a meeting,** each dearer than the last.
- **The price rises through the run:** a base of about two to three times a Quartermaster gem (a chosen gem is worth more
  than a random one), rising with every gem she has sold this run, so she does not become the only source of gems.
- **Forcing an off-attribute skill is not her job.** She sells any open gem, off-attribute ones included; making them
  level is planned separately (TODO.md).
- **A new tier is rewarded separately,** not by her (TODO.md).
- **Met in about one map in six from map 8,** as the Knucklebone Man is, shown on the map's card.
- **One of the two at most in a map:** a map holds her, the Knucklebone Man, or neither.
- **The Gem Hoard stop stays:** it gives many gems of one tag for a level; she gives a few exact gems for Bone Dust.

## 3. Open

- **The numbers,** first guesses in `src/data/facetSister.ts`: a base of 30 Bone Dust (two and a half Quartermaster gems),
  each gem of a meeting 50% of the base dearer than the one before, each gem she sold earlier in the run 10% dearer, all
  scaled by the level as every price is (`priceAt`). On map 10 with nothing sold before: 36, 54, 72. The risk the pitch
  named stays to be watched: with the whole list on offer, every run may drift to the same best gems.
- **She is paid with the Bone Dust carried in.** Dust comes from salvage at camp, so the map just cleared cannot pay her,
  and a player who arrives with little Dust gets her screen and no gem (against "interruptions must pay"): whether she
  should take the map's finds for salvage, as the Knucklebone Man takes them into the bag, is the owner's call.
- **On a phone** the filter buttons fill the first screen and the gem list sits below them, scrolling inside the scrolling
  screen; the tags may want one row that scrolls sideways.
- **Her screen's words** are a first draft: the flavour line under her name, the line she says when she sells.
- **The painting's finishing pass** is a first pass (section 5); her eyes, the face gems and the robe wait for the owner.
- **The break's sound:** it plays the find sound for now; a shatter of its own is the owner's call, by ear (docs/AUDIO.md).
- **A third gem of one colour:** her face has two of each; a third breaks a gem of another colour, while the gem laid in
  her palm is the colour bought.

## 4. Steps

1. **The painting, finished** with the owner: the face's six gems kept readable with her eyes, a richer robe and hands, the
   halo still; the break as sketched. Then the map figure from the same design.
2. **The schedule:** her roll beside the Knucklebone Man's (one of the two at most), her icon on the map's card.
3. **The meeting** at the end of a cleared map, before the way out: every open gem with filters by attribute and tag, up
   to three bought, the prices rising in the meeting and through the run; she breaks each one out of her face.
4. **Text and records:** her screen's words, the run record of what she sold.

## 5. Built (2026-12-05)

- **The schedule** (`visitorOf`, `holdsFacetSister`, run/offers.ts): the Knucklebone Man's roll is his as it was; she takes
  the maps he does not, at a chance raised so that she is one map in six overall from map 8. Never on a Crawl, a depth or a
  map with a way down. Her mark (a cut gem of the three colours, one facet broken out) is in the map card's visitor
  setting. The Debug panel has "Facet Sister in every map".
- **The meeting** (`run/facetSister.ts`, `src/ui/FacetSister.tsx`): on a cleared map that held her, before the way out, as
  the Knucklebone Man. Every gem the character's level after the map opens (`gemStart`), filtered by attribute (a hybrid
  under both), skills or supports, the Gem Hoard's tags (supports by what they support) and a search; a gem held already
  is marked. Up to three bought; a purchase is final (undo cannot hand the Dust back). The map's record keeps the gems
  bought (`MapRecord.sister`), and the run's telemetry a `sisters` line.
- **The painting** (`src/ui/leaf/sisterArt.ts`, `src/ui/SisterPortrait.tsx`), from the "gem from her face" sketch: the head
  drawn half again larger than the body so the face reads; lead kept off the eyes, which are dark almonds with a point of
  light; the six gems in gold settings; a cope over a tunic with a gilt orphrey set with stones in the three colours, a
  gold morse, gold-edged sleeves, glass hands with a ring. The halo is lit and still. The break is as sketched (grip and
  strain, the snap with a flash, glass spray, cracks and a jolt, the gem laid in her palm), in the bought gem's colour;
  each hole and its cracks stay for the meeting. The sketch file is gone.
- **The map figure** (`'sister'` in render/style/figure.ts, her palette in grim/paint.ts): a red column under a ring of
  the three colours with a pale face, standing where the Knucklebone Man would, by the exit, under a pale light.
- **Text:** a glossary line (`GLOSSARY.sister`).
