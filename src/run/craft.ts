import { KNUCKLE_ODDS, type KnuckleFall, type KnuckleThrow } from '../data/stops';
import { GAMBLE_ODDS, type GambleFall } from '../data/knucklebone';
import { Rng } from '../core/rng';
import { family, familyMods, FAMILIES, type Family } from '../data/affixes';
import { itemBase } from '../data/bases';
import { salvageCut } from '../data/constants';
import {
  augerCost,
  BENCH_RECIPES,
  currencyDef,
  SALVAGE_BASE,
  tabletsNeeded,
  TABLET_SETS,
} from '../data/currency';
import { affixesConflict, MAP_AFFIXES } from '../data/mapAffixes';
import {
  EQUIP_SLOTS,
  type AffixRoll,
  type EquipSlot,
  type InventoryItem,
  type Item,
  type Rarity,
} from '../data/types';
import { UNIQUE_FLASKS } from '../data/uniqueFlasks';
import { UNIQUES, uniqueDef } from '../data/uniques';
import {
  eligible,
  itemTags,
  magicName,
  rarityWeights,
  rareName,
  rollAffix,
  rollAffixOfFamily,
  rollItemOf,
  rollSockets,
  rollUnique,
  rollUniqueFlask,
  rollValue,
  socketLimit,
} from '../gen/loot';
import { uidSource, type RunState } from './run';
import { noteFound } from './found';
import { discard, unequip } from './inventory';
import { dustCut } from './relics';

/**
 * Crafting (EXPANSION section 8). The player chooses what changes; chance fills in the details or
 * offers a short list to pick from. Every draw comes from `new Rng(seed).fork('craft' + craftSeq)`
 * and bumps `craftSeq`, so reloading a save shows the same outcomes and closing the game gains
 * nothing.
 */

export type CraftResult = { ok: true } | { ok: false; reason: string };
const OK: CraftResult = { ok: true };
const fail = (reason: string): CraftResult => ({ ok: false, reason });

/** Polished affixes allowed on one item. */
export const POLISH_LIMIT = 2;
/** Alternatives a Reforging Ember draws. */
export const REFORGE_OPTIONS = 3;

export function craftRng(run: RunState, label = 'craft'): Rng {
  return new Rng(run.seed).fork(`${label}${run.craftSeq}`);
}

export const owned = (run: RunState, id: string): number => run.currency[id] ?? 0;

function pay(run: RunState, id: string, n = 1): boolean {
  if (owned(run, id) < n) return false;
  run.currency[id] -= n;
  if (run.currency[id] <= 0) delete run.currency[id];
  return true;
}

export function addCurrency(run: RunState, id: string, n = 1): void {
  run.currency[id] = (run.currency[id] ?? 0) + n;
}

// ---- Finding and replacing an item --------------------------------------------------------------

type Located = { item: Item; slot: EquipSlot | null; index: number };

/** An item the player has: worn, or in the inventory. */
export function locate(run: RunState, uid: number): Located | null {
  for (const slot of EQUIP_SLOTS) {
    const it = run.build.equipment[slot];
    if (it?.uid === uid) return { item: it, slot, index: -1 };
  }
  const i = run.inventory.findIndex((x) => x.kind === 'item' && x.uid === uid);
  return i >= 0 ? { item: run.inventory[i] as Item, slot: null, index: i } : null;
}

function replace(run: RunState, loc: Located, next: Item): void {
  if (loc.slot)
    run.build = { ...run.build, equipment: { ...run.build.equipment, [loc.slot]: next } };
  else run.inventory[loc.index] = next;
}

function changeable(it: Item): CraftResult {
  return it.sealed ? fail('A sealed item can never be changed') : OK;
}

// ---- Affix slots ---------------------------------------------------------------------------------

function typeOf(a: AffixRoll): 'prefix' | 'suffix' {
  return family(a.family).type;
}

function slotCounts(affixes: AffixRoll[]): { prefix: number; suffix: number } {
  let prefix = 0;
  for (const a of affixes) if (typeOf(a) === 'prefix') prefix++;
  return { prefix, suffix: affixes.length - prefix };
}

/** The rarity an item has after gaining one more affix. */
export function rarityAfterAdd(it: Item): Rarity {
  if (it.rarity === 'rare' || (it.rarity === 'magic' && it.affixes.length >= 2)) return 'rare';
  return 'magic';
}

/**
 * The affix families that could be added to an item: a free prefix or suffix, a family it may carry,
 * and a tier its level allows. (A normal item becomes magic; a magic item with two affixes becomes rare.)
 */
export function addableFamilies(it: Item): Family[] {
  if (it.uniqueId || it.sealed) return [];
  const tags = itemTags(itemBase(it.baseId));
  const used = new Set(it.affixes.map((a) => a.family));
  const result = rarityAfterAdd(it);
  const cap = result === 'rare' ? 3 : 1;
  const c = slotCounts(it.affixes);
  return FAMILIES.filter(
    (f) =>
      !used.has(f.id) &&
      (f.type === 'prefix' ? c.prefix : c.suffix) < cap &&
      eligible(f, tags, result) &&
      f.tiers.some((t) => t.minIlvl <= it.ilvl),
  );
}

function withAffix(it: Item, roll: AffixRoll, rng: Rng): Item {
  const base = itemBase(it.baseId);
  const affixes = [...it.affixes, roll];
  const rarity = rarityAfterAdd(it);
  const name =
    rarity === 'rare'
      ? rarity === it.rarity
        ? it.name
        : rareName(rng, base)
      : magicName(base, affixes);
  return { ...it, affixes, rarity, name };
}

function withoutAffix(it: Item, familyId: string): Item {
  const affixes = it.affixes.filter((a) => a.family !== familyId);
  const polished = (it.polished ?? []).filter((f) => f !== familyId);
  const name = it.rarity === 'magic' ? magicName(itemBase(it.baseId), affixes) : it.name;
  return { ...it, affixes, name, ...(polished.length ? { polished } : { polished: undefined }) };
}

// ---- Previews (for the bots and the UI): what a craft would do, on average --------------------------

/** A typical roll of a family: the tiers an item level allows, weighted as the drops are. */
export function expectedRoll(f: Family, ilvl: number): AffixRoll | null {
  const tiers = f.tiers.filter((t) => t.minIlvl <= ilvl);
  if (tiers.length === 0) return null;
  const total = tiers.reduce((s, t) => s + t.weight, 0);
  const values = f.mods.map((m, i) => {
    const mean = tiers.reduce((s, t) => s + (t.weight * (t.ranges[i][0] + t.ranges[i][1])) / 2, 0);
    const k = Math.pow(10, m.dec ?? 0);
    return Math.round((mean / total) * k) / k;
  });
  const top = tiers[tiers.length - 1];
  return { family: f.id, tier: top.tier, mods: familyMods(f, values) };
}

/** The item with a typical roll of a family added. */
export function previewAdd(it: Item, f: Family): Item | null {
  const roll = expectedRoll(f, it.ilvl);
  return roll ? withAffix(it, roll, new Rng(0)) : null;
}

/** The item with an affix removed. */
export const previewRemove = (it: Item, familyId: string): Item => withoutAffix(it, familyId);

/** The item with one affix polished. */
export function previewPolish(it: Item, familyId: string): Item {
  return {
    ...it,
    affixes: it.affixes.map((a) => (a.family === familyId ? polishedRoll(a) : a)),
    polished: [...(it.polished ?? []), familyId],
  };
}

// ---- The Respite's crafts (docs/ATTRITION.md) -----------------------------------------------------

/** Add a random affix to an item: one of the families it can take, weighed as the drops are, at its best tier. */
export function addRandomAffix(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  if (!addableFamilies(it).length) return fail('This item cannot take another affix');
  const rng = craftRng(run);
  run.craftSeq++;
  replace(run, loc, withAffix(it, rollAddedAffix(it, run.map, rng)!, rng));
  return OK;
}

/** A new affix for an item, of a family it could take (null: none). */
function rollAddedAffix(it: Item, level: number, rng: Rng): AffixRoll | null {
  const fams = addableFamilies(it);
  if (!fams.length) return null;
  const weights = fams.map((f) =>
    f.tiers.filter((t) => t.minIlvl <= it.ilvl).reduce((s, t) => s + t.weight, 0),
  );
  const f = fams[rng.weightedIndex(weights)];
  // At the best tier the item's level or the level being played allows, so a craft is worth a level (the playtests:
  // a drop-weighted roll gave +6 life).
  const tier = bestTier(it, f.id, level);
  const values = tier.ranges.map(([lo, hi], i) => rollValue(rng, lo, hi, f.mods[i].dec));
  return { family: f.id, tier: tier.tier, mods: familyMods(f, values) };
}

/** The best tier of a family that the item's level, or the level being played, allows. */
export function bestTier(it: Item, familyId: string, level: number): Family['tiers'][number] {
  return family(familyId)
    .tiers.filter((t) => t.minIlvl <= Math.max(it.ilvl, level))
    .at(-1)!;
}

/** The tier above an affix's that the item's level, or the level being played, allows, if any. */
export function nextTier(it: Item, familyId: string, level = 0): Family['tiers'][number] | null {
  const a = it.affixes.find((x) => x.family === familyId);
  if (!a || it.sealed) return null;
  const f = family(familyId);
  const up = f.tiers[f.tiers.findIndex((t) => t.tier === a.tier) + 1];
  return up && up.minIlvl <= Math.max(it.ilvl, level) ? up : null;
}

/** Raise one affix a tier, rolled afresh within the new tier (a polished affix loses its polish). */
export function raiseTier(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const up = nextTier(it, familyId, run.map);
  if (!up) return fail('That affix is at the best tier this level allows');
  const f = family(familyId);
  const rng = craftRng(run);
  run.craftSeq++;
  const values = up.ranges.map(([lo, hi], i) => rollValue(rng, lo, hi, f.mods[i].dec));
  const polished = (it.polished ?? []).filter((x) => x !== familyId);
  replace(run, loc, {
    ...it,
    affixes: it.affixes.map((a) =>
      a.family === familyId ? { family: f.id, tier: up.tier, mods: familyMods(f, values) } : a,
    ),
    polished: polished.length ? polished : undefined,
  });
  return OK;
}

// ---- The Knucklebone Man's throws (docs/ATTRITION.md) --------------------------------------------

/** The tier below an affix's, if any. */
function lowerTierOf(a: AffixRoll): Family['tiers'][number] | null {
  const f = family(a.family);
  const i = f.tiers.findIndex((t) => t.tier === a.tier);
  return i > 0 ? f.tiers[i - 1] : null;
}

/** How many tiers an affix could still rise, to the best the item's level or the level being played allows. */
function roomAbove(it: Item, a: AffixRoll, level: number): number {
  const tiers = family(a.family).tiers;
  return tiers.indexOf(bestTier(it, a.family, level)) - tiers.findIndex((t) => t.tier === a.tier);
}

/** An item with one affix moved to another tier of its family, rolled afresh there (a polished affix loses its polish). */
function retiered(it: Item, familyId: string, tier: Family['tiers'][number], rng: Rng): Item {
  const f = family(familyId);
  const values = tier.ranges.map(([lo, hi], i) => rollValue(rng, lo, hi, f.mods[i].dec));
  const polished = (it.polished ?? []).filter((x) => x !== familyId);
  return {
    ...it,
    affixes: it.affixes.map((a) =>
      a.family === familyId ? { family: f.id, tier: tier.tier, mods: familyMods(f, values) } : a,
    ),
    polished: polished.length ? polished : undefined,
  };
}

/** Whether the bones could do an item good: neither unique nor sealed, with an affix that could rise or room for another. */
export function knuckleCan(it: Item, level: number): boolean {
  if (it.uniqueId || it.sealed) return false;
  return addableFamilies(it).length > 0 || it.affixes.some((a) => roomAbove(it, a, level) > 0);
}

/**
 * The Knucklebone Man throws his bones over an item: how they fall is drawn by `KNUCKLE_ODDS` (the owner, 2026-10-30: a gamble
 * leans good and can pay big). Bad: an affix drops a tier. Good: one rises a tier. Great: the one with the most room rises to
 * the best tier the level allows. Jackpot: every affix does, and one is added if there is room. Where nothing can rise, the
 * good throws add an affix instead. The item is replaced, never edited in place. Returns what the bones did.
 */
export function throwBones(run: RunState, itemUid: number): CraftResult & { what?: KnuckleThrow } {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  let it = loc.item;
  const level = run.map;
  if (!knuckleCan(it, level)) return fail('The bones can do nothing with this item');
  const rng = craftRng(run);
  run.craftSeq++;
  const falls = Object.keys(KNUCKLE_ODDS) as KnuckleFall[];
  const fall = falls[rng.weightedIndex(falls.map((f) => KNUCKLE_ODDS[f]))];
  const rising = it.affixes.filter((a) => roomAbove(it, a, level) > 0);
  const add = () => {
    const roll = rollAddedAffix(it, level, rng);
    if (roll) it = withAffix(it, roll, rng);
  };
  let what: KnuckleThrow;
  if (fall === 'bad') {
    const falling = it.affixes.filter((a) => lowerTierOf(a));
    if (falling.length) {
      const a = rng.pick(falling);
      it = retiered(it, a.family, lowerTierOf(a)!, rng);
      what = 'down';
    } else what = 'nothing';
  } else if (!rising.length) {
    add();
    what = 'add';
  } else if (fall === 'good') {
    const a = rng.pick(rising);
    const tiers = family(a.family).tiers;
    it = retiered(it, a.family, tiers[tiers.findIndex((t) => t.tier === a.tier) + 1], rng);
    what = 'up';
  } else if (fall === 'great') {
    const most = Math.max(...rising.map((a) => roomAbove(it, a, level)));
    const a = rng.pick(rising.filter((x) => roomAbove(it, x, level) === most));
    it = retiered(it, a.family, bestTier(it, a.family, level), rng);
    what = 'best';
  } else {
    for (const a of rising) it = retiered(it, a.family, bestTier(it, a.family, level), rng);
    add();
    what = 'all';
  }
  replace(run, loc, it);
  return { ok: true, what };
}

// ---- The Knucklebone Man in maps (docs/LOOT.md) ------------------------------------------------------

/** The level his crafts reach: the item's own, or the area level of the map he waited in if higher. */
export const rerollLevel = (run: RunState, it: Item): number =>
  Math.max(it.ilvl, run.knuckle?.level ?? run.map);

/** Why the Knucklebone Man cannot touch an item (null: he can). */
function knuckleRefuses(it: Item): string | null {
  if (it.uniqueId) return 'He will not touch a unique';
  if (it.sealed) return 'A sealed item can never be changed';
  return null;
}

/**
 * Re-roll an affix: the one chosen goes, and a random affix of the same kind (prefix or suffix) that the item can take
 * comes in its place, at any tier the level allows, weighed as a drop's; never the one that went.
 */
export function rerollAffix(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const no = knuckleRefuses(it);
  if (no) return fail(no);
  const old = it.affixes.find((a) => a.family === familyId);
  if (!old) return fail('The item has no such affix');
  const rng = craftRng(run);
  const base = itemBase(it.baseId);
  const roll = rollAffix(
    rng,
    base,
    rerollLevel(run, it),
    it.rarity,
    typeOf(old),
    new Set(it.affixes.map((a) => a.family)),
  );
  if (!roll) return fail('No other affix fits this item');
  run.craftSeq++;
  const affixes = it.affixes.map((a) => (a.family === familyId ? roll : a));
  const polished = (it.polished ?? []).filter((f) => f !== familyId);
  replace(run, loc, {
    ...it,
    affixes,
    name: it.rarity === 'magic' ? magicName(base, affixes) : it.name,
    polished: polished.length ? polished : undefined,
  });
  return OK;
}

/** Re-roll a tier: the affix chosen rolls its tier again among those the level allows, weighed as a drop's. */
export function rerollTier(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const no = knuckleRefuses(it);
  if (no) return fail(no);
  if (!it.affixes.some((a) => a.family === familyId)) return fail('The item has no such affix');
  const tiers = family(familyId).tiers.filter((t) => t.minIlvl <= rerollLevel(run, it));
  const rng = craftRng(run);
  run.craftSeq++;
  const tier = tiers[rng.weightedIndex(tiers.map((t) => t.weight))];
  replace(run, loc, retiered(it, familyId, tier, rng));
  return OK;
}

/**
 * The kinds of affix he could add to an item at a level: a prefix or a suffix where the item, at the rarity it will have,
 * has room for one and some family of that kind fits it.
 */
export function addKinds(it: Item, level: number): ('prefix' | 'suffix')[] {
  if (it.uniqueId || it.sealed) return [];
  const rarity = rarityAfterAdd(it);
  const cap = rarity === 'rare' ? 3 : 1;
  const c = slotCounts(it.affixes);
  const tags = itemTags(itemBase(it.baseId));
  const used = new Set(it.affixes.map((a) => a.family));
  return (['prefix', 'suffix'] as const).filter(
    (t) =>
      c[t] < cap &&
      FAMILIES.some(
        (f) =>
          f.type === t &&
          !used.has(f.id) &&
          eligible(f, tags, rarity) &&
          f.tiers.some((x) => x.minIlvl <= level),
      ),
  );
}

/**
 * Add an affix (docs/LOOT.md 2d): a random affix of any tier the level allows, weighed as a drop's, of a kind the item has
 * room for (a prefix or a suffix at even odds where both fit). A normal item becomes magic, a magic item rare (a rare name).
 */
export function knuckleAdd(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const no = knuckleRefuses(it);
  if (no) return fail(no);
  const level = rerollLevel(run, it);
  const kinds = addKinds(it, level);
  if (!kinds.length) return fail('It has no room for another affix');
  const rng = craftRng(run);
  const used = new Set(it.affixes.map((a) => a.family));
  const base = itemBase(it.baseId);
  const first = rng.pick(kinds);
  const roll =
    rollAffix(rng, base, level, rarityAfterAdd(it), first, used) ??
    (kinds.length > 1
      ? rollAffix(
          rng,
          base,
          level,
          rarityAfterAdd(it),
          first === 'prefix' ? 'suffix' : 'prefix',
          used,
        )
      : null);
  if (!roll) return fail('No affix fits this item');
  run.craftSeq++;
  replace(run, loc, withAffix(it, roll, rng));
  return OK;
}

/** Re-roll sockets: the count rolls again as a drop of the level would roll it (gems in lost sockets go to the bag). */
export function rerollSockets(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const no = knuckleRefuses(loc.item);
  if (no) return fail(no);
  const base = itemBase(loc.item.baseId);
  const level = rerollLevel(run, loc.item);
  if (socketLimit(base, level) <= 0) return fail('This item takes no sockets');
  const rng = craftRng(run);
  run.craftSeq++;
  replace(run, loc, resocket(run, loc, rollSockets(rng, base, level)));
  return OK;
}

/**
 * Gamble an item (`GAMBLE_ODDS`): it is destroyed (its gems go to the bag), becomes a plain drop of its base, a strong rare
 * (`strong`, the Quartermaster's lean), or a unique of its base (a strong rare where the base has none). It keeps its gems
 * where the sockets allow. Returns how it fell.
 */
/** The uniques a gamble may make of a base (none: that share of the gamble is a strong rare). */
export const uniquesOfBase = (baseId: string) =>
  UNIQUES.filter((u) => u.baseId === baseId && !u.noDrop);

export function gambleItem(
  run: RunState,
  itemUid: number,
  strong: (rng: Rng, base: ReturnType<typeof itemBase>, ilvl: number) => Item,
): CraftResult & { fall?: GambleFall } {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const no = knuckleRefuses(it);
  if (no) return fail(no);
  const rng = craftRng(run);
  run.craftSeq++;
  const falls = Object.keys(GAMBLE_ODDS) as GambleFall[];
  let fall = falls[rng.weightedIndex(falls.map((f) => GAMBLE_ODDS[f]))];
  if (fall === 'destroyed') {
    if (loc.slot) unequip(run, loc.slot);
    discard(run, it.uid);
    return { ok: true, fall };
  }
  const base = itemBase(it.baseId);
  const level = rerollLevel(run, it);
  const uid = uidSource(run);
  const uniques = uniquesOfBase(base.id);
  if (fall === 'unique' && !uniques.length) fall = 'strong';
  let made: Item;
  if (fall === 'unique') made = rollUnique(rng, uid, rng.pick(uniques), level);
  else if (fall === 'strong') made = strong(rng, base, level);
  else {
    const w = rarityWeights('normal');
    const rarity = rng.weighted(['normal', 'magic', 'rare'] as Rarity[], (r) => w[r]);
    made = rollItemOf(rng, uid, base, level, rarity);
  }
  replace(run, loc, remake(run, loc, made));
  return { ok: true, fall };
}

// ---- The currencies ------------------------------------------------------------------------------

/** Marrow Pearl: add an affix of a family you choose. Only the tier and value are rolled. */
export function usePearl(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const f = addableFamilies(loc.item).find((x) => x.id === familyId);
  if (!f) return fail('That affix cannot be added to this item');
  if (!pay(run, 'pearl')) return fail('You have no Marrow Pearl');
  const rng = craftRng(run);
  run.craftSeq++;
  replace(run, loc, withAffix(loc.item, rollAffixOfFamily(rng, f, loc.item.ilvl)!, rng));
  return OK;
}

/** Unravelling Thread: remove the affix you choose. */
export function useThread(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (!loc.item.affixes.some((a) => a.family === familyId))
    return fail('The item has no such affix');
  if (!pay(run, 'thread')) return fail('You have no Unravelling Thread');
  run.craftSeq++;
  replace(run, loc, withoutAffix(loc.item, familyId));
  return OK;
}

/** An affix with every value at the maximum of its tier. */
export function polishedRoll(a: AffixRoll): AffixRoll {
  const f = family(a.family);
  const tier = f.tiers.find((t) => t.tier === a.tier) ?? f.tiers[f.tiers.length - 1];
  return {
    ...a,
    mods: familyMods(
      f,
      tier.ranges.map(([, hi]) => hi),
    ),
  };
}

/** Whetstone: raise one affix to the maximum of its tier. At most two polished affixes per item. */
export function useWhetstone(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const sealed = changeable(it);
  if (!sealed.ok) return sealed;
  const a = it.affixes.find((x) => x.family === familyId);
  if (!a) return fail('The item has no such affix');
  const done = it.polished ?? [];
  if (done.includes(familyId)) return fail('That affix is already polished');
  if (done.length >= POLISH_LIMIT) return fail('An item can hold two polished affixes');
  if (!pay(run, 'whetstone')) return fail('You have no Whetstone');
  run.craftSeq++;
  replace(run, loc, {
    ...it,
    affixes: it.affixes.map((x) => (x.family === familyId ? polishedRoll(x) : x)),
    polished: [...done, familyId],
  });
  return OK;
}

/** Socket Augers needed to go from `from` sockets up to `to` (going down is free). */
export function socketCost(from: number, to: number): number {
  let n = 0;
  for (let k = from + 1; k <= to; k++) n += augerCost(k);
  return n;
}

/** The most sockets an item can be set to (a unique with fixed sockets keeps them). */
export function socketCeiling(it: Item): number {
  if (it.fixedSockets || it.sealed) return it.sockets.length;
  return socketLimit(itemBase(it.baseId), it.ilvl);
}

/** Change an item's socket count, returning gems from removed sockets to the inventory. */
function resocket(run: RunState, loc: Located, count: number): Item {
  const it = loc.item;
  const sockets = it.sockets.slice(0, count);
  for (const g of it.sockets.slice(count)) if (g) run.inventory.push(g);
  while (sockets.length < count) sockets.push(null);
  if (run.build.primaryGem !== undefined) {
    const lost = it.sockets.slice(count).some((g) => g?.uid === run.build.primaryGem);
    if (lost) run.build = { ...run.build, primaryGem: undefined };
  }
  return { ...it, sockets };
}

/** Socket Auger: set the socket count. */
export function useAuger(run: RunState, itemUid: number, count: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (loc.item.fixedSockets) return fail('This unique keeps the sockets it has');
  if (count < 0 || count > socketCeiling(loc.item))
    return fail('This item cannot have that many sockets');
  if (count === loc.item.sockets.length) return fail('It already has that many sockets');
  const cost = socketCost(loc.item.sockets.length, count);
  if (owned(run, 'auger') < cost) return fail(`That needs ${cost} Socket Augers`);
  if (cost > 0) pay(run, 'auger', cost);
  run.craftSeq++;
  replace(run, loc, resocket(run, loc, count));
  return OK;
}

/**
 * One more socket in an item, the Respite's socket craft (docs/ATTRITION.md; the cut Awlsmith stop's service before
 * it). Works with crafting closed: it is a Respite's service, not the Workbench. The Respite charges for it.
 */
export function addSocket(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (loc.item.fixedSockets) return fail('This unique keeps the sockets it has');
  const to = loc.item.sockets.length + 1;
  if (to > socketCeiling(loc.item)) return fail('This item cannot have that many sockets');
  run.craftSeq++;
  replace(run, loc, resocket(run, loc, to));
  return OK;
}

// ---- The Respite's Reforge (docs/STOPS.md) --------------------------------------------------------

/**
 * An item rebuilt at a level (the Respite's Reforge): on the base given, at that item level, each affix at the best tier the
 * level allows and rolled afresh within it (the owner, 2026-12-03), the implicits the base's. Sockets, gems and a rare's name
 * stay; a magic item is named again; polish is lost with the old rolls.
 */
export function renewedItem(it: Item, baseId: string, level: number, rng: Rng): Item {
  const base = itemBase(baseId);
  const lifted: Item = { ...it, baseId, ilvl: Math.max(it.ilvl, level) };
  const affixes = it.affixes.map((a): AffixRoll => {
    const f = family(a.family);
    const t = bestTier(lifted, a.family, level);
    const values = t.ranges.map(([lo, hi], i) => rollValue(rng, lo, hi, f.mods[i].dec));
    return {
      family: f.id,
      tier: t.tier,
      mods: familyMods(f, values),
      ...(a.bench ? { bench: true } : {}),
    };
  });
  const { polished: _polished, ...rest } = lifted;
  return {
    ...rest,
    implicits: base.implicits.map((m) => ({ ...m })),
    affixes,
    name: it.rarity === 'magic' ? magicName(base, affixes) : it.name,
  };
}

/** Reforge an item onto a base at the level being played (the base is the caller's choice, `reforgeBase` in run/respite.ts). */
export function renewItem(run: RunState, itemUid: number, baseId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (loc.item.uniqueId) return fail('A unique cannot be reforged');
  const rng = craftRng(run);
  run.craftSeq++;
  replace(run, loc, renewedItem(loc.item, baseId, run.map, rng));
  return OK;
}

// ---- Reforging Ember: pin, draw, pick ---------------------------------------------------------

/** 1 Ember, plus 1 for each affix pinned: the price of control. */
export function reforgeCost(pinned: number): number {
  return 1 + pinned;
}

/** One alternative: the pinned affixes stay, and the others are rolled again in the same prefix/suffix slots. */
function alternative(rng: Rng, it: Item, pinned: Set<string>): Item {
  const base = itemBase(it.baseId);
  const keep = it.affixes.filter((a) => pinned.has(a.family));
  const redo = it.affixes.filter((a) => !pinned.has(a.family));
  const used = new Set(keep.map((a) => a.family));
  const affixes = [...keep];
  for (const old of redo) {
    const a = rollAffix(rng, base, it.ilvl, it.rarity, typeOf(old), used);
    if (a) {
      used.add(a.family);
      affixes.push(a);
    }
  }
  const polished = (it.polished ?? []).filter((f) => pinned.has(f));
  return { ...it, affixes, ...(polished.length ? { polished } : { polished: undefined }) };
}

/** Pay the Embers and draw three alternatives, which wait in `run.pendingCraft` to be picked. */
export function drawReforge(run: RunState, itemUid: number, pinned: string[]): CraftResult {
  if (run.pendingCraft) return fail('Pick a result for the open craft first');
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const it = loc.item;
  const sealed = changeable(it);
  if (!sealed.ok) return sealed;
  if (it.rarity !== 'rare') return fail('Only rare items can be reforged');
  const have = new Set(it.affixes.map((a) => a.family));
  if (pinned.some((f) => !have.has(f))) return fail('You can only pin affixes the item has');
  if (pinned.length >= it.affixes.length) return fail('Leave at least one affix unpinned');
  const cost = reforgeCost(pinned.length);
  if (owned(run, 'ember') < cost) return fail(`That needs ${cost} Reforging Embers`);
  pay(run, 'ember', cost);
  const rng = craftRng(run);
  run.craftSeq++;
  const keep = new Set(pinned);
  const options = Array.from({ length: REFORGE_OPTIONS }, () => alternative(rng, it, keep));
  run.pendingCraft = { itemUid, pinned: [...pinned], options };
  return OK;
}

/** Pick one of the drawn alternatives, or null to keep the original. The Embers are spent either way. */
export function pickReforge(run: RunState, index: number | null): CraftResult {
  const pending = run.pendingCraft;
  if (!pending) return fail('There is no open craft');
  const loc = locate(run, pending.itemUid);
  if (index !== null) {
    const opt = pending.options[index];
    if (!opt) return fail('No such option');
    if (loc) replace(run, loc, opt);
  }
  run.pendingCraft = null;
  return OK;
}

// ---- Knucklebone Die and Rot Seal: the two gambles --------------------------------------------

/** Replace an item's contents but keep its identity and carry its gems over. */
function remake(run: RunState, loc: Located, made: Item): Item {
  const old = loc.item;
  const gems = old.sockets.filter(Boolean);
  const sockets = made.sockets.length >= old.sockets.length ? made.sockets : made.sockets;
  const next: Item = {
    ...made,
    uid: old.uid,
    sockets: [...sockets],
    ...(old.heirloom ? { heirloom: true as const } : {}),
  };
  // Move gems into the new sockets in order; any that do not fit go back to the inventory.
  next.sockets = next.sockets.map(() => null);
  gems.forEach((g, i) => {
    if (i < next.sockets.length) next.sockets[i] = g!;
    else run.inventory.push(g!);
  });
  return next;
}

/** Knucklebone Die: a normal item becomes magic (60%), rare (30%) or a unique of its base (10%). */
export function useDie(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  if (loc.item.rarity !== 'normal') return fail('The die only works on normal items');
  if (!pay(run, 'die')) return fail('You have no Knucklebone Die');
  const rng = craftRng(run);
  run.craftSeq++;
  const uid = uidSource(run);
  const base = itemBase(loc.item.baseId);
  const r = rng.next();
  const uniques = UNIQUES.filter((u) => u.baseId === base.id && !u.noDrop);
  let made: Item;
  if (r >= 0.9 && uniques.length) made = rollUnique(rng, uid, rng.pick(uniques), loc.item.ilvl);
  else made = rollItemOf(rng, uid, base, loc.item.ilvl, r < 0.6 ? 'magic' : 'rare');
  replace(run, loc, remake(run, loc, made));
  return OK;
}

/** Corruption implicits a Rot Seal can give. */
export const SEAL_IMPLICITS = [
  { stat: 'socketedGemLevel', kind: 'base', value: 1 },
  { stat: 'maxResist.fire', kind: 'base', value: 2 },
  { stat: 'maxResist.cold', kind: 'base', value: 2 },
  { stat: 'maxResist.lightning', kind: 'base', value: 2 },
  { stat: 'maxResist.chaos', kind: 'base', value: 2 },
] as const;

/** Rot Seal: seal an item for good. 25% each: a corruption implicit, new sockets, a new rare, or nothing. */
export function useSeal(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  if (loc.item.sealed) return fail('It is already sealed');
  if (!pay(run, 'seal')) return fail('You have no Rot Seal');
  const rng = craftRng(run);
  run.craftSeq++;
  const it = loc.item;
  const base = itemBase(it.baseId);
  const outcome = rng.int(0, 3);
  let next: Item = it;
  if (outcome === 0) {
    const imp = rng.pick([...SEAL_IMPLICITS]);
    next = { ...it, implicits: [...it.implicits, { ...imp }] };
  } else if (outcome === 1 && !it.fixedSockets) {
    next = resocket(
      run,
      loc,
      Math.min(socketLimit(base, it.ilvl), rollSockets(rng, base, it.ilvl)),
    );
  } else if (outcome === 2) {
    next = remake(run, loc, rollItemOf(rng, uidSource(run), base, it.ilvl, 'rare'));
    if (loc.slot === null) next = { ...next };
  }
  replace(run, loc, { ...next, sealed: true });
  return OK;
}

// ---- Essences -------------------------------------------------------------------------------------

/**
 * Essence: add an affix of a family from the essence's list. If the item has no free slot of that
 * kind, `replaceFamily` names the affix of the same kind to give up.
 */
export function useEssence(
  run: RunState,
  itemUid: number,
  essenceId: string,
  familyId: string,
  replaceFamily?: string,
): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const def = currencyDef(essenceId);
  if (!def.families?.includes(familyId)) return fail('That essence cannot give that affix');
  if (owned(run, essenceId) < 1) return fail(`You have no ${def.name}`);
  let it = loc.item;
  let f = addableFamilies(it).find((x) => x.id === familyId);
  if (!f && replaceFamily) {
    const target = family(familyId);
    const old = it.affixes.find((a) => a.family === replaceFamily);
    if (!old || typeOf(old) !== target.type)
      return fail('Choose an affix of the same kind to replace');
    it = withoutAffix(it, replaceFamily);
    f = addableFamilies(it).find((x) => x.id === familyId);
  }
  if (!f) return fail('That affix cannot be added to this item');
  pay(run, essenceId);
  const rng = craftRng(run);
  run.craftSeq++;
  replace(run, loc, withAffix(it, rollAffixOfFamily(rng, f, it.ilvl)!, rng));
  return OK;
}

// ---- The Workbench: Bone Dust --------------------------------------------------------------------

/** Salvage value of an inventory item, in Bone Dust; for a run, after its relics' cut (relic 19). */
export function salvageValue(it: InventoryItem, run?: RunState): number {
  const v =
    it.kind === 'gem'
      ? SALVAGE_BASE.gem
      : it.kind === 'flask'
        ? Math.round(SALVAGE_BASE.flask * (1 + it.ilvl / 50))
        : // Drops grow with level and Bone Dust half as much: an item salvages for less (docs/LOOT.md).
          Math.max(
            1,
            Math.round(SALVAGE_BASE[it.rarity] * (1 + it.ilvl / 50) * salvageCut(it.ilvl)),
          );
  return run ? dustCut(run, v) : v;
}

export function salvage(run: RunState, uid: number): CraftResult {
  const i = run.inventory.findIndex((x) => x.uid === uid);
  if (i < 0) return fail('Only carried items can be salvaged');
  const it = run.inventory[i];
  run.dust += salvageValue(it, run);
  run.inventory.splice(i, 1);
  // A gem inside the item is not salvaged with it.
  if (it.kind === 'item') for (const g of it.sockets) if (g) run.inventory.push(g);
  return OK;
}

/** What the discarded pile would give if it were all salvaged. */
export const discardedValue = (run: RunState): number =>
  (run.discarded ?? []).reduce((n, x) => n + salvageValue(x, run), 0);

/** Break down everything in the discarded pile for Bone Dust. Final. */
export function salvageDiscarded(run: RunState): { count: number; dust: number } {
  const pile = run.discarded ?? [];
  const dust = discardedValue(run);
  run.dust += dust;
  run.discarded = [];
  return { count: pile.length, dust };
}

/** Whether a Dust recipe is unlocked at this point of the run. */
export const unlocked = (run: RunState, minMap: number): boolean => run.map >= minMap;

/** Bench: add an affix of a listed family at a fixed mid-low tier, for Dust. One per item. */
export function benchAdd(run: RunState, itemUid: number, familyId: string): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const rec = BENCH_RECIPES.find((r) => r.kind === 'add' && r.family === familyId);
  if (!rec || rec.kind !== 'add') return fail('No such recipe');
  if (!unlocked(run, rec.minMap)) return fail(`Unlocks at map ${rec.minMap}`);
  if (loc.item.affixes.some((a) => a.bench)) return fail('The item already has a bench affix');
  const f = addableFamilies(loc.item).find((x) => x.id === familyId);
  if (!f) return fail('That affix cannot be added to this item');
  if (run.dust < rec.dust) return fail(`That needs ${rec.dust} Bone Dust`);
  const tiers = f.tiers.filter((t) => t.minIlvl <= loc.item.ilvl);
  const tier = tiers[Math.min(2, tiers.length - 1)];
  const values = tier.ranges.map(([lo, hi], i) => {
    const dec = f.mods[i].dec ?? 0;
    const k = Math.pow(10, dec);
    return Math.round(((lo + hi) / 2) * k) / k;
  });
  run.dust -= rec.dust;
  const rng = craftRng(run);
  run.craftSeq++;
  const roll: AffixRoll = {
    family: f.id,
    tier: tier.tier,
    mods: familyMods(f, values),
    bench: true,
  };
  replace(run, loc, withAffix(loc.item, roll, rng));
  return OK;
}

/** Remove the bench affix for free. */
export function benchRemoveBench(run: RunState, itemUid: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const b = loc.item.affixes.find((a) => a.bench);
  if (!b) return fail('The item has no bench affix');
  run.craftSeq++;
  replace(run, loc, withoutAffix(loc.item, b.family));
  return OK;
}

/** Bench: remove an affix of your choice, for Dust. */
export function benchRemove(run: RunState, itemUid: number, familyId: string): CraftResult {
  const rec = BENCH_RECIPES.find((r) => r.kind === 'remove');
  if (!rec) return fail('No such recipe');
  if (!unlocked(run, rec.minMap)) return fail(`Unlocks at map ${rec.minMap}`);
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (!loc.item.affixes.some((a) => a.family === familyId))
    return fail('The item has no such affix');
  if (run.dust < rec.dust) return fail(`That needs ${rec.dust} Bone Dust`);
  run.dust -= rec.dust;
  run.craftSeq++;
  replace(run, loc, withoutAffix(loc.item, familyId));
  return OK;
}

/** Dust needed to go from `from` sockets up to `to` (the fourth to sixth socket have a price). */
export function benchSocketCost(from: number, to: number, map: number): number | null {
  let dust = 0;
  for (let k = from + 1; k <= to; k++) {
    if (k <= 3) continue;
    const rec = BENCH_RECIPES.find((r) => r.kind === 'socket' && r.nth === k);
    if (!rec || map < rec.minMap) return null;
    dust += rec.dust;
  }
  return dust;
}

/** Bench: raise the socket count, for Dust. */
export function benchSockets(run: RunState, itemUid: number, count: number): CraftResult {
  const loc = locate(run, itemUid);
  if (!loc) return fail('No such item');
  const sealed = changeable(loc.item);
  if (!sealed.ok) return sealed;
  if (loc.item.fixedSockets) return fail('This unique keeps the sockets it has');
  if (count <= loc.item.sockets.length) return fail('Use the Auger to remove sockets');
  if (count > socketCeiling(loc.item)) return fail('This item cannot have that many sockets');
  const dust = benchSocketCost(loc.item.sockets.length, count, run.map);
  if (dust === null) return fail('Those sockets are not unlocked yet');
  if (run.dust < dust) return fail(`That needs ${dust} Bone Dust`);
  run.dust -= dust;
  run.craftSeq++;
  replace(run, loc, resocket(run, loc, count));
  return OK;
}

// ---- Tablets ------------------------------------------------------------------------------------

/** Unique ids whose tablet set is complete. */
export function completeTabletSets(run: RunState): string[] {
  return Object.keys(run.tablets).filter((id) => {
    const need = tabletsNeeded(id);
    return need > 0 && run.tablets[id] >= need;
  });
}

/** Exchange a complete tablet set for its unique. */
export function redeemTablets(run: RunState, uniqueId: string): CraftResult {
  const need = tabletsNeeded(uniqueId);
  if (need === 0) return fail('No tablets exist for that unique');
  if ((run.tablets[uniqueId] ?? 0) < need) return fail(`That needs ${need} tablets`);
  run.tablets[uniqueId] -= need;
  if (run.tablets[uniqueId] <= 0) delete run.tablets[uniqueId];
  const rng = craftRng(run, 'tablet');
  run.craftSeq++;
  const uid = uidSource(run);
  const flask = UNIQUE_FLASKS.find((u) => u.id === uniqueId);
  if (flask) {
    const made = rollUniqueFlask(rng, uid, flask, Math.max(run.map, flask.level));
    run.inventory.push(made);
    noteFound(run, made);
  } else {
    const def = uniqueDef(uniqueId);
    const it = rollUnique(rng, uid, def, Math.max(run.map, def.level));
    run.inventory.push(it);
    noteFound(run, it);
  }
  return OK;
}

/** Every unique a faction's tablets can build. */
export function tabletTargets(): string[] {
  return Object.values(TABLET_SETS).flatMap((l) => l.map((t) => t.unique));
}

// ---- Wayfinder's Chalk ----------------------------------------------------------------------------

/** The three affixes Chalk offers to add to an offered map. Fixed until the next craft. */
export function chalkOptions(run: RunState, offer: number): string[] {
  const rng = craftRng(run, `chalk${offer}.`);
  const have = new Set(run.offers[offer]?.affixes);
  // An affix is not offered if the map has it or one that conflicts with it (the same stat or element).
  const pool = MAP_AFFIXES.filter(
    (a) => !a.chalkOnly && ![...have].some((h) => affixesConflict(h, a.id)),
  ).map((a) => a.id);
  return rng.shuffle(pool).slice(0, 3);
}

export function chalkAdd(run: RunState, offer: number, affixId: string): CraftResult {
  const target = run.offers[offer];
  if (!target || target.kind !== 'map') return fail('No such map');
  if (!chalkOptions(run, offer).includes(affixId)) return fail('That affix is not on offer');
  if (!pay(run, 'chalk')) return fail("You have no Wayfinder's Chalk");
  run.craftSeq++;
  target.affixes = [...new Set([...target.affixes, affixId])].sort();
  return OK;
}

export function chalkRemove(run: RunState, offer: number, affixId: string): CraftResult {
  const target = run.offers[offer];
  if (!target || target.kind !== 'map') return fail('No such map');
  if (!target.affixes.includes(affixId)) return fail('The map has no such affix');
  if (owned(run, 'chalk') < 2) return fail("That needs 2 Wayfinder's Chalk");
  pay(run, 'chalk', 2);
  run.craftSeq++;
  target.affixes = target.affixes.filter((id) => id !== affixId);
  return OK;
}
