/**
 * What a craft costs in Bone Dust, by what it makes (docs/STOPS.md, the owner 2026-12-03): every craft costs, a bigger one
 * costs more, and the price grows steadily from the first step, with the top steps several times the bottom ones. These are
 * base prices, before the item's level factor (`priceAt`, data/sale.ts). First guesses, to be tuned in play.
 */

/** Adding an affix, by how many the item has once it is added (1 to 6). */
export const affixDust = (count: number): number => 12 * 1.9 ** (Math.max(1, count) - 1);

/** Raising an affix a tier, by how high the new tier sits in its family: 0 the lowest, 1 the highest. */
export const tierDust = (rank: number): number => 15 * 8 ** Math.min(1, Math.max(0, rank));

/** Adding a socket, by the socket it adds (1 to 6). */
export const socketDust = (n: number): number => 8 * 2.5 ** (Math.max(1, n) - 1);

/** A Reforge (the item rebuilt at the level being played), by how many affixes it carries. */
export const reforgeDust = (affixes: number): number => 120 + 30 * affixes;
