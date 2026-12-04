import { affixDust, socketDust } from './craftPrices';

/**
 * What the Quartermaster sells and what it costs (docs/WAYSIDE.md 5.2). Bone Dust is the money (what salvage pays), and every price
 * scales with the level the way salvage does, `1 + level / 50`, so a salvaged rare buys the same share of a ware on every level of
 * the run. Every number is a first guess. (A Market of every level was built and cut on 2026-10-14: too much to sort through after
 * every short level; the Quartermaster is the one place wares are for sale.)
 */

/** Base prices in Bone Dust, before the level factor. One salvaged rare is worth 5. */
export const WARE_BASE = {
  /** A gem the run does not hold yet. */
  gem: 12,
  /** A magic utility flask. */
  flask: 15,
} as const;

/** What a price comes to at a level. */
export function priceAt(base: number, level: number): number {
  return Math.max(1, Math.round(base * (1 + level / 50)));
}

/** How many wares the Quartermaster lays out. */
export const QUARTERMASTER_SIZE = 11;
/** How many of them are gems, each one the run does not hold (the owner, 2026-12-03: a way to choose gems). */
export const GEMS_SOLD = 3;
/**
 * The Quartermaster's flask refill (docs/ATTRITION.md), its base price before the level factor. (A restock that laid out new
 * wares was cut on 2026-12-03, the owner: with relics and fine rares in the stock it only fished for them.)
 */
export const REFILL_BASE = 12;

/**
 * The gear it sells (docs/STOPS.md step 3, the owner 2026-12-03): rares that lean towards better rolls than a drop's, with no
 * number of affixes, tier or socket promised, and now and then a unique. Rolled at the item level of an offer this many levels
 * above the one being played.
 */
export const GEAR_ILVL_BONUS = 2;
/** How many rolls it may take to find a rare the character can wear. */
export const GEAR_TRIES = 12;
/** How likely a rare is to have four, five or six affixes (a drop's are 50, 35 and 15). */
export const GEAR_AFFIX_COUNTS: [number, number][] = [
  [4, 25],
  [5, 40],
  [6, 35],
];
/** Each tier's weight is multiplied by this once for every allowed tier below it (`rollAffix`). */
export const GEAR_TIER_LEAN = 2;
/** The socket count: each count as likely as the next, where a drop's favour fewer (`rollSockets`). */
export const GEAR_EVEN_SOCKETS = true;
/** The chance a gear ware is a unique instead. */
export const UNIQUE_WARE_CHANCE = 0.15;
/** A unique's base price. */
export const UNIQUE_WARE_BASE = 150;
/**
 * A rare's base price: what its affixes and sockets would cost to craft one by one (data/craftPrices.ts), so a finished rare is
 * the dearer route (the owner, 2026-12-03).
 */
export const gearWareDust = (affixes: number, sockets: number): number => {
  let n = 0;
  for (let k = 1; k <= affixes; k++) n += affixDust(k);
  for (let k = 1; k <= sockets; k++) n += socketDust(k);
  return n;
};

/** Relics cost this many times their base price there (the owner, 2026-12-03: "about 6 times"). */
export const RELIC_MARKUP = 6;

/**
 * The services a visit may offer besides the refill (the owner, 2026-12-03): not all of them every time, so a
 * visit draws this many of those that can be used.
 */
export const SERVICES_OPEN = 2;
/** Crafts to order and a Reforge cost this many times a Respite's (data/craftPrices.ts). */
export const ORDER_MARKUP = 1.5;
/** A passive refund point (a cleared map gives one), the price growing with each bought in a visit. */
export const RESPEC_BASE = 15;
export const RESPEC_GROWTH = 1.5;
/** A relic sold back pays this share of what the Quartermaster would ask for it (a boss's or a duel's relic cost nothing). */
export const RELIC_BUYBACK = 1 / 3;
