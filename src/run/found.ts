import type { AnyItem, InventoryItem, Rarity } from '../data/types';
import type { RunState } from './run';

/**
 * What the player has found, looked at and kept (docs/MOBILE.md 3.8): the unseen list, the map each item was found
 * on, favourites, and the choice of old items for the clean-up. Everything here is keyed by an item's uid, which stays
 * the same through equip, unequip and every craft, so a star follows its item.
 */

/** Record a new item, gem or flask: when it was found, and that the player has not seen it yet. Currency has no uid. */
export function noteFound(run: RunState, it: AnyItem): void {
  if (it.kind === 'currency') return;
  // A dropped flask is found holding part of its charges (`FlaskItem.fill`); a flask the vitals already know keeps its own.
  if (it.kind === 'flask' && it.fill !== undefined && run.vitals.flasks[it.uid] === undefined)
    run.vitals.flasks[it.uid] = it.fill;
  run.acquired[it.uid] = run.map;
  if (!run.unseen.includes(it.uid)) run.unseen.push(it.uid);
}

/** The player has looked at these items (or at all of them). */
export function markSeen(run: RunState, uids: readonly number[] | 'all'): void {
  if (uids === 'all') run.unseen = [];
  else {
    const gone = new Set(uids);
    run.unseen = run.unseen.filter((u) => !gone.has(u));
  }
}

/** The inventory items not yet seen, in inventory order. */
export function unseenItems(run: RunState): InventoryItem[] {
  const u = new Set(run.unseen);
  return run.inventory.filter((x) => u.has(x.uid));
}

/** The rarity of anything in the inventory, for the clean-up: a flask with affixes counts as magic, a gem as normal. */
export function itemRarity(it: InventoryItem): Rarity {
  if (it.kind === 'item') return it.rarity;
  if (it.kind === 'flask')
    return it.uniqueId ? 'unique' : it.affixes.length > 0 ? 'magic' : 'normal';
  return 'normal';
}

export const isFavourite = (run: RunState, uid: number): boolean => run.favourites.includes(uid);

/** Star or unstar an item. */
export function toggleFavourite(run: RunState, uid: number): boolean {
  const on = !isFavourite(run, uid);
  run.favourites = on ? [...run.favourites, uid] : run.favourites.filter((u) => u !== uid);
  return on;
}

/** How many levels ago an item was found: 0 for an item found on the current level (or with no record). */
export function ageOf(run: RunState, uid: number): number {
  const at = run.acquired[uid];
  return at === undefined ? 0 : Math.max(0, run.map - at);
}

/** Found on the level just played or since (a map's drops, the pick and stops after it): the Skills tab marks such gems NEW. */
export function foundLastLevel(run: RunState, uid: number): boolean {
  const at = run.acquired[uid];
  return at !== undefined && run.map - at <= 1;
}

export type CleanOpts = {
  /** Items found MORE than this many levels ago are old. */
  olderThan: number;
  items: boolean;
  flasks: boolean;
  gems: boolean;
  rarities: Record<Rarity, boolean>;
  includeUnseen: boolean;
  /** Also salvage every copy of a gem in the bag past the first, whatever its age (socketed gems do not count as copies). */
  dupeGems?: boolean;
};

/** The defaults of the clean-up panel: items and flasks, not uniques, not gems, not what has not been looked at. */
export const DEFAULT_CLEAN: CleanOpts = {
  olderThan: 10,
  items: true,
  flasks: true,
  gems: false,
  rarities: { normal: true, magic: true, rare: true, unique: false },
  includeUnseen: false,
  dupeGems: false,
};

export type CleanPlan = {
  /** What the clean-up would salvage. */
  items: InventoryItem[];
  /** What it would keep, by reason (an item that is both starred and unseen counts as starred). */
  kept: { favourite: number; unseen: number; young: number; other: number };
  /** How many of `items` were chosen only as a spare copy of a gem. */
  dupes: number;
};

/**
 * Choose the old items of the inventory. An item is chosen when it is old, of a chosen kind and rarity, not a favourite
 * and (unless asked) already seen. Equipped gear and socketed gems are not in the inventory, so they cannot be chosen.
 */
export function oldItems(run: RunState, opts: CleanOpts = DEFAULT_CLEAN): CleanPlan {
  const unseen = new Set(run.unseen);
  const plan: CleanPlan = {
    items: [],
    kept: { favourite: 0, unseen: 0, young: 0, other: 0 },
    dupes: 0,
  };
  const keptFor = new Map<number, keyof CleanPlan['kept']>();
  for (const it of run.inventory) {
    const kindOn = it.kind === 'item' ? opts.items : it.kind === 'flask' ? opts.flasks : opts.gems;
    const why: keyof CleanPlan['kept'] | null =
      !kindOn || !opts.rarities[itemRarity(it)]
        ? 'other'
        : isFavourite(run, it.uid)
          ? 'favourite'
          : ageOf(run, it.uid) <= opts.olderThan
            ? 'young'
            : unseen.has(it.uid) && !opts.includeUnseen
              ? 'unseen'
              : null;
    if (why) {
      plan.kept[why]++;
      keptFor.set(it.uid, why);
    } else plan.items.push(it);
  }
  if (opts.dupeGems) spareGems(run, plan, keptFor);
  return plan;
}

/**
 * Add the spare copies of each gem in the bag to the plan: of the copies the plan leaves, one stays (a favourite if there
 * is one, else the newest found) and the rest go, favourites excepted. Socketed gems are not in the bag, so a worn gem
 * keeps its bag copy.
 */
function spareGems(
  run: RunState,
  plan: CleanPlan,
  keptFor: Map<number, keyof CleanPlan['kept']>,
): void {
  const left = new Map<string, InventoryItem[]>();
  for (const it of run.inventory) {
    if (it.kind !== 'gem' || !keptFor.has(it.uid)) continue;
    const copies = left.get(it.gemId);
    if (copies) copies.push(it);
    else left.set(it.gemId, [it]);
  }
  for (const copies of left.values()) {
    if (copies.length < 2) continue;
    const fav = copies.find((it) => isFavourite(run, it.uid));
    const keep =
      fav ??
      copies.reduce((a, b) => ((run.acquired[b.uid] ?? 0) > (run.acquired[a.uid] ?? 0) ? b : a));
    for (const it of copies) {
      if (it === keep || isFavourite(run, it.uid)) continue;
      plan.items.push(it);
      plan.dupes++;
      // It was counted as kept (too new, not yet seen, gems not chosen); it goes now.
      plan.kept[keptFor.get(it.uid)!]--;
    }
  }
}

/** Forget uids that are nowhere any more (salvaged or discarded), so the lists do not grow for ever. */
export function pruneFound(run: RunState): void {
  const live = new Set<number>();
  for (const it of run.inventory) live.add(it.uid);
  for (const it of run.discarded ?? []) live.add(it.uid);
  for (const it of Object.values(run.build.equipment)) {
    live.add(it.uid);
    for (const g of it.sockets) if (g) live.add(g.uid);
  }
  for (const f of run.build.flasks) if (f) live.add(f.uid);
  for (const it of [...(run.reward ?? []), ...(run.nextReward ?? [])]) live.add(it.uid);
  run.unseen = run.unseen.filter((u) => live.has(u));
  run.favourites = run.favourites.filter((u) => live.has(u));
  for (const k of Object.keys(run.acquired))
    if (!live.has(Number(k))) delete run.acquired[Number(k)];
}

/** Give every item a run already has the map counter of now (a new run's starting gear, a migrated save). */
export function stampAll(run: RunState, map = run.map): void {
  const put = (uid: number) => {
    if (run.acquired[uid] === undefined) run.acquired[uid] = map;
  };
  for (const it of run.inventory) put(it.uid);
  for (const it of Object.values(run.build.equipment)) {
    put(it.uid);
    for (const g of it.sockets) if (g) put(g.uid);
  }
  for (const f of run.build.flasks) if (f) put(f.uid);
}
