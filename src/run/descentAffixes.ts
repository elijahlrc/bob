import { Rng } from '../core/rng';
import type { BossId } from '../data/bosses';
import { DEPTH_STACK_FROM, type DangerId } from '../data/descent';
import { affixesConflict, MAP_AFFIXES } from '../data/mapAffixes';

/** The guardian of the seventh depth (docs/DESCENT.md), when it exists. */
export const DESCENT_BOSS: BossId | null = 'motherBelow';

/** The danger that is a plain modifier, by its affix family (the rest are rules the sim plays, `sim/dangers.ts`). */
const DANGER_AFFIX: Partial<Record<DangerId, string>> = {
  wards: 'depthWards',
  choke: 'depthChoke',
  drain: 'depthDrain',
};

/**
 * The ordinary monster affixes a way down stacks, one more at each depth from `DEPTH_STACK_FROM`: those that only change
 * the monsters (none that adds monsters or loot, none that touches the player: the dangers do that), in an order drawn
 * once for the way down, skipping one that clashes with those before it.
 */
export function stackOrder(seed: number, offerId: string, mapAffixes: string[]): string[] {
  const pool = MAP_AFFIXES.filter(
    (a) =>
      !a.chalkOnly &&
      !a.fixed &&
      a.monsterMods?.length &&
      !a.playerMods &&
      !a.extraRarePacks &&
      !a.packSize &&
      !a.magicBonus,
  ).map((a) => a.id);
  new Rng(seed).fork(`descentstack.${offerId}`).shuffle(pool);
  const out: string[] = [];
  for (const id of pool)
    if (![...mapAffixes, ...out].some((o) => affixesConflict(o, id))) out.push(id);
  return out;
}

/**
 * The hidden map affixes of a depth: its own strength (`depthN`), the stacked monster affixes, and the dangers that are
 * plain modifiers at the depth's power.
 */
export function depthAffixes(
  n: number,
  dangers: { id: DangerId; power: number }[],
  stack: string[],
): string[] {
  const out = [`depth${n}`, ...stack.slice(0, Math.max(0, n - DEPTH_STACK_FROM + 1))];
  for (const d of dangers) if (DANGER_AFFIX[d.id]) out.push(`${DANGER_AFFIX[d.id]}${n}`);
  return out;
}
