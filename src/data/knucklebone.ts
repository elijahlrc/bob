/**
 * The Knucklebone Man in maps (docs/LOOT.md, the owner 2026-12-04): about one map in six holds him, shown by his mark on the
 * map's card; he is met when that map is cleared, and paid with items found in it. These are his numbers; the crafts are
 * run/knucklebone.ts and run/craft.ts.
 */

/** The share of maps that hold him. */
export const KNUCKLE_CHANCE = 1 / 6;
/** The first level a map may hold him (as his stop was). */
export const KNUCKLE_FROM = 8;

export type KnuckleOption = 'add' | 'affix' | 'tier' | 'sockets' | 'gamble';

/** What each option does, in a line, and what it costs (the socket re-roll's price climbs over the visit). */
export const KNUCKLE_OPTIONS: { id: KnuckleOption; name: string; text: string }[] = [
  { id: 'add', name: 'Add an affix', text: 'The item gains another affix, of any tier.' },
  {
    id: 'affix',
    name: 'Re-roll an affix',
    text: 'The affix you choose becomes another, of any tier.',
  },
  { id: 'tier', name: 'Re-roll a tier', text: 'The affix you choose rolls its tier again.' },
  {
    id: 'sockets',
    name: 'Re-roll sockets',
    text: 'The socket count rolls again, as a drop of this level.',
  },
  {
    id: 'gamble',
    name: 'Gamble',
    text: 'The item is remade: a strong rare, a unique, a plain drop, or dust.',
  },
];

/** Finds of the item's rarity that an affix re-roll and a tier re-roll cost. */
export const AFFIX_PRICE = 1;
export const TIER_PRICE = 2;

/**
 * What adding an affix costs, by the affix it makes (the owner, 2026-12-06): finds of the rarity the item will have, the
 * 1st and 2nd paid in magic finds, the 3rd to 6th in rares. A rarer find may pay for a commoner one.
 */
export const ADD_PRICE = [0, 1, 2, 1, 2, 3, 4] as const;

/** How a gamble falls, in percent (the owner, 2026-12-04: kind odds). Where the base has no unique, that share is a strong rare. */
export const GAMBLE_ODDS = { destroyed: 15, plain: 20, strong: 60, unique: 5 } as const;
export type GambleFall = keyof typeof GAMBLE_ODDS;
