/**
 * The Facet Sister in maps (docs/FACET-SISTER.md, the owner 2026-12-05): a glass abbess met at the end of about one map in
 * six from level 8, shown on the map's card, who sells any gem open at the character's level for Bone Dust, up to three a
 * meeting, breaking each out of her own face. These are her numbers; the meeting is run/facetSister.ts.
 *
 * The prices are first guesses, to be tuned in play (section 3 of the plan).
 */

/** The share of maps that hold her or the Knucklebone Man: she takes maps he does not (`visitorOf`, run/offers.ts). */
export const SISTER_CHANCE = 1 / 6;
/** The first level a map may hold her (as the Knucklebone Man). */
export const SISTER_FROM = 8;
/** How many gems she sells in a meeting. */
export const SISTER_TAKE = 3;
/** A gem's base price before the level factor (`priceAt`): two and a half times a Quartermaster gem (WARE_BASE.gem, 12). */
export const SISTER_BASE = 30;
/** Each gem of a meeting costs this share of the base more than the one before it. */
export const SISTER_MEET_STEP = 0.5;
/** Each gem she sold earlier in the run raises her prices by this share of the base. */
export const SISTER_RUN_STEP = 0.1;
