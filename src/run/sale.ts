import { Rng } from '../core/rng';
import { flaskBase } from '../data/flasks';
import { family } from '../data/affixes';
import {
  BASE_SLACK,
  GEAR_ILVL_BONUS,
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
  rollAffix,
  rollBase,
  rollFlask,
  rollGem,
  rollItemOf,
  rollUniqueOf,
  socketLimit,
} from '../gen/loot';
import type { InventoryItem, Item, ItemBase } from '../data/types';
import { renewedItem } from './craft';
import { slotsFor } from './inventory';
import { bestBase, kindOf } from './respite';
import { ITEM_BASES } from '../data/bases';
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

function heldGems(run: RunState): Set<string> {
  const held = new Set<string>();
  for (const it of run.inventory) if (it.kind === 'gem') held.add(it.gemId);
  for (const it of Object.values(run.build.equipment))
    for (const g of it?.sockets ?? []) if (g) held.add(g.gemId);
  return held;
}

/**
 * A rare worth a stop (docs/STOPS.md step 3): on the best base of its kind the item level allows that the character can wear, with
 * five or six affixes at the best tier of that item level, and a socket short of the most at worst. Null when no roll could be worn.
 */
function fineRare(run: RunState, rng: Rng, uid: () => number, ilvl: number): Item | null {
  let kept: { gap: number; rolled: Item; base: ItemBase } | null = null;
  for (let i = 0; i < GEAR_TRIES && !(kept && kept.gap <= BASE_SLACK); i++) {
    const rolled = rollItemOf(rng, uid, rollBase(rng, ilvl), ilvl, 'rare');
    const base = bestBase(run, rolled, ilvl, slotsFor(rolled));
    if (!base) continue;
    const kind = kindOf(base);
    const top = ITEM_BASES.reduce(
      (n, b) => (!b.uniqueOnly && b.level <= ilvl && kindOf(b) === kind ? Math.max(n, b.level) : n),
      0,
    );
    const gap = top - base.level;
    if (!kept || gap < kept.gap) kept = { gap, rolled, base };
  }
  if (!kept) return null;
  const { rolled, base } = kept;
  const affixes = [...rolled.affixes];
  const used = new Set(affixes.map((a) => a.family));
  const count = (t: 'prefix' | 'suffix') =>
    affixes.filter((a) => family(a.family).type === t).length;
  const target = rng.chance(0.4) ? 6 : 5;
  for (let guard = 0; affixes.length < target && guard < 12; guard++) {
    const type =
      count('prefix') < 3 && (count('suffix') >= 3 || rng.chance(0.5)) ? 'prefix' : 'suffix';
    if (count(type) >= 3) break;
    const a = rollAffix(rng, base, ilvl, 'rare', type, used);
    if (!a) continue;
    used.add(a.family);
    affixes.push(a);
  }
  const made = renewedItem({ ...rolled, affixes }, base.id, ilvl, rng);
  const most = socketLimit(base, ilvl);
  const sockets = Math.min(most, Math.max(made.sockets.length, most - 1));
  return { ...made, sockets: new Array(sockets).fill(null) };
}

/** What one slot holds: drawn from the run seed, the level and the offer, so a reload shows the same stock. */
function ware(run: RunState, slot: Slot, index: number, rng: Rng, taken: Set<string>): Ware {
  const level = run.map;
  const uid = tempUid();
  const price = (base: number) => priceAt(base, level);
  switch (slot) {
    case 'gem': {
      // One the run does not hold, and not one of the other gems laid out.
      const held = heldGems(run);
      let gem = rollGem(rng, uid, { classId: run.build.classId, ilvl: level });
      for (let i = 0; i < 20 && (held.has(gem.gemId) || taken.has(gem.gemId)); i++)
        gem = rollGem(rng, uid, { classId: run.build.classId, ilvl: level });
      taken.add(gem.gemId);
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
      const item =
        fineRare(run, rng, uid, ilvl) ?? rollItemOf(rng, uid, rollBase(rng, ilvl), ilvl, 'rare');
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
