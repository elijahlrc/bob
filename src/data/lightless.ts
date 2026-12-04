/**
 * The Lightless (docs/DESCENT.md): the numbers of what they do. Met only in the depths of the Descent, they ask whether a
 * build can break defences. `src/sim/lightless.ts` and the Mother Below's script in `src/sim/bosses.ts` are the rules. Every
 * number is a first guess, to be tuned in play.
 */

/** A Shellback's plates: it sheds one each time it has been hit this many times, down to this share of its armour. */
export const SHELL_PLATES = 4;
export const SHELL_HITS = 3;
export const SHELL_BARE = 0.2;

/** A Shellback's slam sunders: the character has this much less armour (percent) for this long. */
export const SUNDER = 50;
export const SUNDER_SECONDS = 4;

/**
 * A Brood Matron's ward on her kin nearby: a share of each one's life, given every few seconds to those within reach that have
 * none. It mends this share of its size a second until it breaks: a blow bigger than what is left breaks it, steady damage
 * barely does. Broken, it is gone for good; it ends when she dies.
 */
export const WARD_SHARE = 0.5;
export const WARD_RANGE = 5;
export const WARD_EVERY = 6;
export const WARD_MEND = 0.35;

/** The Mother Below's slam shatters: this much lower resistances (percent points) for this long. */
export const SHATTER = 30;
export const SHATTER_SECONDS = 6;

/**
 * The Mother Below sheds a plate at each of these shares of its life: its armour falls to the share of plates left (never
 * under the last), it is quicker by this much for each one shed, and its brood wakes: Lampreys burst from the floor around it
 * and Quillbacks wake in the dark around the arena.
 */
export const MOTHER_SHEDS = [0.75, 0.5, 0.25];
export const MOTHER_BARE = 0.1;
export const MOTHER_HASTE = 0.15;
export const MOTHER_LAMPREYS = 2;
export const MOTHER_QUILLBACKS = 2;
