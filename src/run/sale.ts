import { Rng } from '../core/rng';
import { flaskBase } from '../data/flasks';
import {
  GEAR_AFFIX_COUNTS,
  GEAR_EVEN_SOCKETS,
  GEAR_ILVL_BONUS,
  GEAR_TIER_LEAN,
  GEAR_TRIES,
  gearWareDust,
  GEMS_SOLD,
  priceAt,
  QUARTERMASTER_SIZE,
  RELIC_MARKUP,
  UNIQUE_WARE_BASE,
  UNIQUE_WARE_CHANCE,
  WARE_BASE,
} from '../data/sale';
import { PROVISIONS, type ProvisionId } from '../data/provisions';
import { REPRIEVES, type ReprieveId } from '../data/reprieves';
import {
  rareName,
  rollAffix,
  rollBase,
  rollFlask,
  rollGem,
  rollSockets,
  rollUniqueOf,
  socketLimit,
} from '../gen/loot';
import type { AffixRoll, GemItem, InventoryItem, Item, ItemBase } from '../data/types';
import { canEquip, slotsFor } from './inventory';
import { noteFound } from './found';
import { addProvision } from './provisions';
import { acquireReprieve } from './reprieves';
import type { RunState } from './run';
import { uidSource } from './run';
import { grantRelic, keptRelics, type Ware } from './wayside';
import { relicDef, type RunRewardId } from '../data/runRewards';

/**
 * The Quartermaster's: eleven wares, three gems, a reprieve and a run reward among them (docs/WAYSIDE.md 5.2, docs/ATTRITION.md,
 * docs/STOPS.md step 3).
 */
const SALE_SLOTS = [
  'gear',
  'gear',
  ...new Array<'gem'>(GEMS_SOLD).fill('gem'),
  'flask',
  'provision',
  'provision',
  'provision',
  'reprieve',
  // A run reward (docs/ATTRITION.md): a provision instead when none is left to buy.
  'reward',
] as const;

type Slot = (typeof SALE_SLOTS)[number];

/** Stock items carry a negative uid until they are bought (a real uid comes from the run's counter, so the roll never moves it). */
function tempUid(): () => number {
  let n = 0;
  return () => -++n;
}

export function heldGems(run: RunState): Set<string> {
  const held = new Set<string>();
  for (const it of run.inventory) if (it.kind === 'gem') held.add(it.gemId);
  for (const it of Object.values(run.build.equipment))
    for (const g of it?.sockets ?? []) if (g) held.add(g.gemId);
  return held;
}

/**
 * A rare worth a stop (docs/STOPS.md step 3, the owner 2026-12-03): rolled as a drop is, but leaning towards more affixes,
 * better tiers and more sockets, with none of them promised; one the character can wear, if a few rolls find one.
 */
export function fineRare(
  run: RunState,
  rng: Rng,
  uid: () => number,
  ilvl: number,
  base: (rng: Rng) => ItemBase = (r) => rollBase(r, ilvl),
): Item {
  let item: Item | null = null;
  for (let i = 0; i < GEAR_TRIES; i++) {
    item = leanedRare(rng, uid, base(rng), ilvl);
    if (slotsFor(item).some((s) => canEquip(run, item!, s).ok)) break;
  }
  return item!;
}

/** A rare on a base, its affix count, tiers and sockets leaning the Quartermaster's way. */
function leanedRare(rng: Rng, uid: () => number, base: ItemBase, ilvl: number): Item {
  const affixes: AffixRoll[] = [];
  const used = new Set<string>();
  const target = rng.weighted(GEAR_AFFIX_COUNTS, (x) => x[1])[0];
  let pre = 0;
  let suf = 0;
  for (let guard = 0; affixes.length < target && guard < 20 && (pre < 3 || suf < 3); guard++) {
    const type: 'prefix' | 'suffix' =
      pre < 3 && (suf >= 3 || rng.chance(0.5)) ? 'prefix' : 'suffix';
    const a = rollAffix(rng, base, ilvl, 'rare', type, used, GEAR_TIER_LEAN);
    if (!a) {
      if (type === 'prefix') pre = 3;
      else suf = 3;
      continue;
    }
    used.add(a.family);
    affixes.push(a);
    if (type === 'prefix') pre++;
    else suf++;
  }
  const most = socketLimit(base, ilvl);
  const sockets =
    most <= 0 ? 0 : GEAR_EVEN_SOCKETS ? rng.int(1, most) : rollSockets(rng, base, ilvl);
  return {
    kind: 'item',
    uid: uid(),
    baseId: base.id,
    rarity: 'rare',
    name: rareName(rng, base),
    ilvl,
    implicits: base.implicits.map((m) => ({ ...m })),
    affixes,
    sockets: new Array(sockets).fill(null),
  };
}

/** A gem the run does not hold, and not one already in `taken` (which it joins). */
export function newGem(
  run: RunState,
  rng: Rng,
  uid: () => number,
  level: number,
  taken: Set<string>,
): GemItem {
  const held = heldGems(run);
  let gem = rollGem(rng, uid, { classId: run.build.classId, ilvl: level });
  for (let i = 0; i < 20 && (held.has(gem.gemId) || taken.has(gem.gemId)); i++)
    gem = rollGem(rng, uid, { classId: run.build.classId, ilvl: level });
  taken.add(gem.gemId);
  return gem;
}

/** What one slot holds: drawn from the run seed, the level and the offer, so a reload shows the same stock. */
function ware(run: RunState, slot: Slot, index: number, rng: Rng, taken: Set<string>): Ware {
  const level = run.map;
  const uid = tempUid();
  const price = (base: number) => priceAt(base, level);
  switch (slot) {
    case 'gem': {
      const gem = newGem(run, rng, uid, level, taken);
      return { id: String(index), kind: 'gem', price: price(WARE_BASE.gem), item: gem };
    }
    case 'flask': {
      let flask = rollFlask(rng, uid, level, 1);
      for (let i = 0; i < 10 && flaskBase(flask.baseId).kind !== 'utility'; i++)
        flask = rollFlask(rng, uid, level, 1);
      return { id: String(index), kind: 'flask', price: price(WARE_BASE.flask), item: flask };
    }
    case 'provision': {
      const open = PROVISIONS.filter((p) => p.kind !== 'reprieve' && p.from <= level);
      const p = rng.weighted(open, (x) => x.weight);
      return { id: String(index), kind: 'provision', price: price(p.base), ref: p.id };
    }
    case 'reprieve': {
      const r = rng.weighted(
        REPRIEVES.filter((x) => x.from <= level),
        (x) => x.weight,
      );
      return { id: String(index), kind: 'reprieve', price: price(r.base), ref: r.id };
    }
    default: {
      const ilvl = Math.min(100, level + GEAR_ILVL_BONUS);
      // Now and then a unique (the owner, 2026-12-03).
      const unique: InventoryItem | null = rng.chance(UNIQUE_WARE_CHANCE)
        ? rollUniqueOf(rng, uid, ilvl)
        : null;
      if (unique)
        return { id: String(index), kind: 'gear', price: price(UNIQUE_WARE_BASE), item: unique };
      const item = fineRare(run, rng, uid, ilvl);
      return {
        id: String(index),
        kind: 'gear',
        price: price(gearWareDust(item.affixes.length, item.sockets.length)),
        item,
      };
    }
  }
}

/**
 * The Quartermaster's stock for the offer at hand (docs/WAYSIDE.md 5.2): nine wares, a reprieve and a run reward among them.
 * Drawn from the run seed, the level and the offer, so it is the same every time it is looked at.
 */
export function rollSale(run: RunState, offerId: string): Ware[] {
  const rng = new Rng(run.seed).fork(`sale${offerId}`);
  const slots = SALE_SLOTS.slice(0, QUARTERMASTER_SIZE).map((s) =>
    s === 'reprieve' && !REPRIEVES.some((r) => r.from <= run.map) ? 'gear' : s,
  );
  // The run reward draws from a stream of its own, so the other wares are what they were before it was added.
  const rr = new Rng(run.seed).fork(`salereward${offerId}`);
  const taken = new Set<string>();
  return slots.map((slot, i) =>
    slot === 'reward'
      ? (rewardWare(run, offerId, i, rr) ?? ware(run, 'provision', i, rr, taken))
      : ware(run, slot, i, rng, taken),
  );
}

/**
 * A relic the run can still take, for sale (docs/ATTRITION.md): drawn by the character's attributes the first time the stock is
 * looked at, then kept for the level (`keptRelics`). Null when there is none.
 */
function rewardWare(run: RunState, offerId: string, index: number, rng: Rng): Ware | null {
  const id = keptRelics(run, `sale${offerId}.${index}`, rng, 1)[0];
  if (!id) return null;
  return { id: String(index), kind: 'reward', price: relicPrice(run, id), ref: id };
}

/** What the Quartermaster asks for a relic: six times its base (the owner, 2026-12-03), by the level. */
export const relicPrice = (run: RunState, id: RunRewardId): number =>
  priceAt(relicDef(id).base * RELIC_MARKUP, run.map);

/** The ware joins the run (the Dust is the caller's business). */
export function grantWare(run: RunState, ware: Ware): void {
  if (ware.item) {
    const bought = { ...ware.item, uid: uidSource(run)() };
    run.inventory.push(bought);
    noteFound(run, bought);
  } else if (ware.kind === 'reprieve' && ware.ref) {
    acquireReprieve(run, ware.ref as ReprieveId);
  } else if (ware.kind === 'provision' && ware.ref) {
    addProvision(run, ware.ref as ProvisionId);
  } else if (ware.kind === 'reward' && ware.ref) {
    grantRelic(run, ware.ref as RunRewardId);
  }
}
