import { Rng } from '../core/rng';
import { affixDust, reforgeDust, socketDust, tierDust } from '../data/craftPrices';
import { family } from '../data/affixes';
import { ITEM_BASES, itemBase } from '../data/bases';
import { priceAt } from '../data/sale';
import { EQUIP_SLOTS, type EquipSlot, type Item, type ItemBase } from '../data/types';
import {
  addableFamilies,
  addRandomAffix,
  addSocket,
  bestTier,
  nextTier,
  raiseTier,
  renewItem,
  socketCeiling,
  type CraftResult,
} from './craft';
import { canEquip } from './inventory';
import { takeRespite, TOTAL_MAPS, type RunState } from './run';
import { heldReward, waysideOf } from './wayside';

/**
 * The Respite (docs/STOPS.md, the owner 2026-12-03): rest, and a few crafts laid out first. A visit lays out `RESPITE_LAID`
 * crafts drawn from what the character wears (an affix added, one affix a tier up, a socket, a Reforge); any of them may be
 * made, each once, for Bone Dust by what it makes (data/craftPrices.ts). Each is made and shown at once. Resting refills
 * everything and passes the level; once a craft is made, resting is the only way out.
 */
export type RespiteCraft =
  | { kind: 'affix'; itemUid: number }
  | { kind: 'tier'; itemUid: number; family: string }
  | { kind: 'socket'; itemUid: number }
  | { kind: 'reforge'; itemUid: number };

/** How many crafts a Respite lays out. */
export const RESPITE_LAID = 3;

const worn = (run: RunState): [EquipSlot, Item][] =>
  EQUIP_SLOTS.map((s) => [s, run.build.equipment[s]] as const).filter(
    (x): x is [EquipSlot, Item] => !!x[1],
  );

/** The Respite visit where a craft has been made (the level is then the Respite's), if any. */
export const respiteVisit = (run: RunState) => {
  const r = waysideOf(run).respite;
  return r && r.crafts > 0 ? r : null;
};

/** An item the player has, worn or carried. */
const held = (run: RunState, uid: number): Item | undefined =>
  [...Object.values(run.build.equipment), ...run.inventory].find(
    (x): x is Item => x?.kind === 'item' && x.uid === uid,
  );

// ---- Reforge: the base it moves to -------------------------------------------------------------

/** What makes two bases the same kind of item: class, defence, hands, weapon kind, sockets of their own and implicit stats. */
const kindOf = (b: ItemBase): string =>
  [
    b.itemClass,
    b.defenceType ?? '',
    b.hands ?? '',
    b.spellWeapon ? 's' : '',
    b.minionWeapon ? 'm' : '',
    b.sockets ?? '',
    b.implicits
      .map((m) => m.stat)
      .sort()
      .join('+'),
  ].join('|');

/**
 * The best base of an item's kind, at most `level`, that the character can wear in one of `slots`, its own among them; null when
 * none can be worn. A Reforge moves a worn item to it, and the Quartermaster's rares are made on it.
 */
export function bestBase(
  run: RunState,
  it: Item,
  level: number,
  slots: readonly EquipSlot[],
): ItemBase | null {
  const kind = kindOf(itemBase(it.baseId));
  let best: ItemBase | null = null;
  for (const b of ITEM_BASES) {
    if (b.uniqueOnly || b.level > level || (best && b.level <= best.level)) continue;
    if (kindOf(b) !== kind) continue;
    if (slots.some((s) => canEquip(run, { ...it, baseId: b.id }, s).ok)) best = b;
  }
  return best;
}

/**
 * The base a Reforge puts a worn item on: the highest base of its kind the level being played allows that the character can
 * wear in the item's slot; its own when none is higher.
 */
export function reforgeBase(run: RunState, it: Item): ItemBase {
  const own = itemBase(it.baseId);
  const slot = worn(run).find(([, x]) => x.uid === it.uid)?.[0];
  if (!slot) return own;
  const best = bestBase(run, it, Math.max(it.ilvl, run.map), [slot]);
  return best && best.level > own.level ? best : own;
}

/** Whether a Reforge would change a worn item: a better base, or an affix that would rise a tier. */
export function reforgeHelps(run: RunState, it: Item): boolean {
  if (it.uniqueId || it.sealed || !it.affixes.length) return false;
  if (reforgeBase(run, it).id !== it.baseId) return true;
  const lifted = { ...it, ilvl: Math.max(it.ilvl, run.map) };
  return it.affixes.some((a) => bestTier(lifted, a.family, run.map).tier > a.tier);
}

// ---- What a visit lays out ---------------------------------------------------------------------

/** Every craft that could be made on a worn item now (the Respite lays some out; the Quartermaster takes orders for them). */
export function itemCrafts(run: RunState, it: Item): RespiteCraft[] {
  const out: RespiteCraft[] = [];
  if (addableFamilies(it).length) out.push({ kind: 'affix', itemUid: it.uid });
  for (const a of it.affixes)
    if (nextTier(it, a.family, run.map))
      out.push({ kind: 'tier', itemUid: it.uid, family: a.family });
  if (!it.sealed && !it.fixedSockets && it.sockets.length < socketCeiling(it))
    out.push({ kind: 'socket', itemUid: it.uid });
  if (reforgeHelps(run, it)) out.push({ kind: 'reforge', itemUid: it.uid });
  return out;
}

/** Every craft a Respite could lay out on what the character wears now. */
const candidates = (run: RunState): RespiteCraft[] =>
  worn(run).flatMap(([, it]) => itemCrafts(run, it));

/**
 * Draw a visit's crafts from the seed, the level and the slot: a kind of craft at random among those possible, then one of
 * them, preferring a kind and an item not laid out yet.
 */
function drawMenu(run: RunState, slot: number): RespiteCraft[] {
  const rng = new Rng(run.seed).fork(`respiteMenu${run.map}.${slot}`);
  const pool = candidates(run);
  const out: RespiteCraft[] = [];
  while (out.length < RESPITE_LAID) {
    const left = pool.filter((c) => !out.includes(c));
    if (!left.length) break;
    const kinds = new Set(out.map((c) => c.kind));
    const items = new Set(out.map((c) => c.itemUid));
    const fresh = left.filter((c) => !kinds.has(c.kind) && !items.has(c.itemUid));
    const newItem = left.filter((c) => !items.has(c.itemUid));
    const from = fresh.length ? fresh : newItem.length ? newItem : left;
    const kind = rng.pick([...new Set(from.map((c) => c.kind))]);
    out.push(rng.pick(from.filter((c) => c.kind === kind)));
  }
  return out;
}

/** The crafts a Respite lays out: drawn once, when it is first looked at, and kept for the level (changing gear cannot draw again). */
export function respiteMenu(run: RunState, slot: number): RespiteCraft[] {
  const r = waysideOf(run).respite;
  return r?.slot === slot && r.menu ? r.menu : drawMenu(run, slot);
}

/** Enter a Respite: its crafts are drawn and kept, and it holds the level until the player rests. */
export function viewRespite(run: RunState, slot: number): void {
  if (run.offers[slot]?.kind !== 'respite') return;
  const way = waysideOf(run);
  if (way.stopVisit) return;
  if (way.respite?.slot === slot && way.respite.menu) return;
  way.respite = { slot, crafts: 0, menu: drawMenu(run, slot), made: [] };
}

/** Whether a laid-out craft has been made this visit. */
export const respiteMade = (run: RunState, slot: number, index: number): boolean => {
  const r = waysideOf(run).respite;
  return r?.slot === slot && (r.made ?? []).includes(index);
};

// ---- Prices ------------------------------------------------------------------------------------

/** Bone Dust for a craft, by what it makes (data/craftPrices.ts), raised by the item's level: the price before any discount. */
export function craftDust(run: RunState, craft: RespiteCraft): number {
  const it = held(run, craft.itemUid);
  if (!it) return 0;
  if (craft.kind === 'affix') return priceAt(affixDust(it.affixes.length + 1), it.ilvl);
  if (craft.kind === 'socket') return priceAt(socketDust(it.sockets.length + 1), it.ilvl);
  if (craft.kind === 'reforge')
    return priceAt(reforgeDust(it.affixes.length), Math.max(it.ilvl, run.map));
  const tiers = family(craft.family).tiers;
  const up = nextTier(it, craft.family, run.map);
  const rank = up ? tiers.indexOf(up) / Math.max(1, tiers.length - 1) : 1;
  return priceAt(tierDust(rank), it.ilvl);
}

/** What a Respite asks for a craft; Thrifty Hands halves it. */
export function respiteCraftCost(run: RunState, craft: RespiteCraft): number {
  const dust = craftDust(run, craft);
  return heldReward(run, 'thriftyHands') > 0 ? Math.ceil(dust / 2) : dust;
}

// ---- Making a craft ----------------------------------------------------------------------------

/** Why a craft cannot be made on its item now (null: it can), Bone Dust aside. */
export function craftBlocker(run: RunState, craft: RespiteCraft): string | null {
  const it = held(run, craft.itemUid);
  if (!it) return 'That item is gone';
  if (craft.kind === 'affix' && !addableFamilies(it).length)
    return 'That item cannot take another affix';
  if (craft.kind === 'tier' && !nextTier(it, craft.family, run.map))
    return 'That affix is at the best tier this level allows';
  if (
    craft.kind === 'socket' &&
    (it.sealed || it.fixedSockets || it.sockets.length >= socketCeiling(it))
  )
    return 'That item has no room for a socket';
  if (craft.kind === 'reforge' && !reforgeHelps(run, it)) return 'A Reforge would change nothing';
  return null;
}

/** Make a craft on its item (the price is the caller's business). */
export function applyCraft(run: RunState, craft: RespiteCraft): CraftResult {
  const it = held(run, craft.itemUid);
  if (!it) return { ok: false, reason: 'That item is gone' };
  return craft.kind === 'affix'
    ? addRandomAffix(run, craft.itemUid)
    : craft.kind === 'tier'
      ? raiseTier(run, craft.itemUid, craft.family)
      : craft.kind === 'socket'
        ? addSocket(run, craft.itemUid)
        : renewItem(run, craft.itemUid, reforgeBase(run, it).id);
}

/** Whether a laid-out craft can be made: null when it can, else why not. */
export function respiteProblem(run: RunState, slot: number, index: number): string | null {
  if (run.phase !== 'camp') return 'not in camp';
  if (run.offers[slot]?.kind !== 'respite') return 'no Respite here';
  if (run.map >= TOTAL_MAPS) return 'The last level has no Respite';
  const visit = respiteVisit(run);
  if (visit && visit.slot !== slot) return 'no Respite here';
  const craft = respiteMenu(run, slot)[index];
  if (!craft) return 'No such craft';
  if (respiteMade(run, slot, index)) return 'Already made';
  const why = craftBlocker(run, craft);
  if (why) return why;
  const cost = respiteCraftCost(run, craft);
  if (run.dust < cost) return `That needs ${cost} Bone Dust`;
  return null;
}

/** Make a laid-out craft: paid, applied and marked made; the visit then belongs to this level. */
export function craftAtRespite(run: RunState, slot: number, index: number): CraftResult {
  const why = respiteProblem(run, slot, index);
  if (why) return { ok: false, reason: why };
  viewRespite(run, slot);
  const craft = respiteMenu(run, slot)[index];
  const cost = respiteCraftCost(run, craft);
  const res = applyCraft(run, craft);
  if (!res.ok) return res;
  run.dust -= cost;
  const r = waysideOf(run).respite!;
  r.crafts++;
  r.made = [...(r.made ?? []), index];
  return res;
}

/** Rest and leave: everything refilled, the level passes, whether or not crafts were made. */
export function restAtRespite(run: RunState): void {
  const crafts = respiteVisit(run)?.crafts ?? 0;
  const before = run.history.length;
  takeRespite(run);
  // The run record counts them (docs/STOPS.md, step 1).
  if (crafts && run.history.length > before) run.history[run.history.length - 1].crafts = crafts;
}
