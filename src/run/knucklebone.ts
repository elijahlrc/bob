import {
  ADD_PRICE,
  AFFIX_PRICE,
  TIER_PRICE,
  type GambleFall,
  type KnuckleOption,
} from '../data/knucklebone';
import { itemBase } from '../data/bases';
import { EQUIP_SLOTS, type Item, type Rarity } from '../data/types';
import { socketLimit } from '../gen/loot';
import {
  addKinds,
  gambleItem,
  knuckleAdd,
  rarityAfterAdd,
  rerollAffix,
  rerollLevel,
  rerollSockets,
  rerollTier,
  type CraftResult,
} from './craft';
import { discard } from './inventory';
import type { MapOffer } from './offers';
import { holdsKnucklebone } from './offers';
import { fineRare } from './sale';
import { collectPicked, uidSource, type RunState } from './run';
import type { MapResult } from '../sim/runMap';

/**
 * The Knucklebone Man in maps (docs/LOOT.md): met on a cleared map that holds him, before the way out, and paid with items
 * found in that map. `run.knuckle` holds the meeting: the map it is on, the area level of the map (the level his crafts
 * reach), the map's finds (which pay), the finds he worked on in an older meeting (which no longer pay), the socket
 * re-rolls made so far (each costs one find more than the last) and the crafts made, for the map's record.
 *
 * A meeting of an older save (no `crafts`) was held at camp after its map, on the level after it; it is let finish there.
 */
export type KnuckleMeeting = {
  at: number;
  level?: number;
  finds: number[];
  sockets: number;
  worked?: number[];
  crafts?: number;
};

/**
 * A cleared map that held him (the controller, before the map closes): the map's finds go to the bag now, so that he can
 * be paid with them, and the meeting opens. False when the map did not hold him.
 */
export function meetKnucklebone(run: RunState, res: MapResult, offer: MapOffer): boolean {
  if (res.status !== 'cleared' || !holdsKnucklebone(run.seed, run.map, offer)) return false;
  collectPicked(run, res);
  const finds = run.lastDrops.filter((uid) =>
    run.inventory.some((x) => x.uid === uid && x.kind === 'item'),
  );
  run.knuckle = { at: run.map, level: offer.areaLevel, finds, sockets: 0, worked: [], crafts: 0 };
  return true;
}

/** The meeting open now, if any. */
export function knuckleMeeting(run: RunState): KnuckleMeeting | null {
  const k = run.knuckle;
  return k && k.at === run.map && run.phase === 'camp' ? k : null;
}

/** Leave him: the meeting is over. */
export function leaveKnucklebone(run: RunState): void {
  delete run.knuckle;
}

/** Whether a meeting is one of an older save, held at camp (its finds are what is left of `finds`; it has no `worked`). */
const atCamp = (k: KnuckleMeeting): boolean => k.crafts === undefined;

/**
 * The items he can work on (the owner, 2026-12-06, docs/LOOT.md 2d): those worn, never a unique or a sealed item. The map's
 * finds only pay.
 */
export function knuckleTargets(run: RunState): Item[] {
  return EQUIP_SLOTS.map((s) => run.build.equipment[s]).filter(
    (x): x is Item => !!x && !x.uniqueId && !x.sealed,
  );
}

const RANK: Record<Rarity, number> = { normal: 0, magic: 1, rare: 2, unique: 3 };

/** What an option costs on an item: how many finds, and which finds may pay. */
export function knucklePrice(
  run: RunState,
  option: KnuckleOption,
  target: Item,
): { count: number; fits: (find: Item) => boolean; what: string } {
  const k = run.knuckle;
  const rarity = (n: number) => `${n} ${target.rarity} item${n > 1 ? 's' : ''}`;
  switch (option) {
    case 'add': {
      // By the affix it makes, in finds of the rarity the item will have, or rarer.
      const becomes = rarityAfterAdd(target);
      const count = ADD_PRICE[target.affixes.length + 1] ?? ADD_PRICE[ADD_PRICE.length - 1];
      return {
        count,
        fits: (f) => RANK[f.rarity] >= RANK[becomes],
        what: `${count} ${becomes} item${count > 1 ? 's' : ''} or rarer`,
      };
    }
    case 'affix':
      return {
        count: AFFIX_PRICE,
        fits: (f) => f.rarity === target.rarity,
        what: rarity(AFFIX_PRICE),
      };
    case 'tier':
      return {
        count: TIER_PRICE,
        fits: (f) => f.rarity === target.rarity,
        what: rarity(TIER_PRICE),
      };
    case 'sockets': {
      const count = (k?.sockets ?? 0) + 1;
      const need = target.sockets.length;
      return {
        count,
        fits: (f) => f.sockets.length >= need,
        what: `${count} item${count > 1 ? 's' : ''} with ${need} socket${need === 1 ? '' : 's'} or more`,
      };
    }
    case 'gamble':
      return { count: 1, fits: (f) => !!f.uniqueId, what: '1 unique' };
  }
}

/** The map's finds still in the bag that could pay for an option on an item (never the item itself). */
export function knuckleFinds(run: RunState, option: KnuckleOption, target: Item): Item[] {
  const k = run.knuckle;
  if (!k) return [];
  const { fits } = knucklePrice(run, option, target);
  return run.inventory.filter(
    (x): x is Item =>
      x.kind === 'item' &&
      x.uid !== target.uid &&
      k.finds.includes(x.uid) &&
      !k.worked?.includes(x.uid) &&
      fits(x),
  );
}

/** Why an option cannot be done on an item now, before choosing the finds (null: it can). */
export function knuckleProblem(run: RunState, option: KnuckleOption, target: Item): string | null {
  if (!knuckleMeeting(run)) return 'He is gone';
  if (target.uniqueId) return 'He will not touch a unique';
  if (target.sealed) return 'A sealed item can never be changed';
  if ((option === 'affix' || option === 'tier') && !target.affixes.length)
    return 'It has no affix to re-roll';
  if (option === 'add' && !addKinds(target, rerollLevel(run, target)).length)
    return 'It has no room for another affix';
  if (option === 'sockets' && socketLimit(itemBase(target.baseId), rerollLevel(run, target)) <= 0)
    return 'It takes no sockets';
  const { count, what } = knucklePrice(run, option, target);
  if (knuckleFinds(run, option, target).length < count) return `It costs ${what} found in this map`;
  return null;
}

/** Whether anything at all can be done: some item, some option, and finds enough to pay. */
export function knuckleHasAny(run: RunState): boolean {
  const opts: KnuckleOption[] = ['add', 'affix', 'tier', 'sockets', 'gamble'];
  return knuckleTargets(run).some((t) => opts.some((o) => knuckleProblem(run, o, t) === null));
}

/**
 * Make a craft: the finds chosen are paid (gone for good, their gems to the bag), then the item changes. `familyId` names the
 * affix for the two affix options. Counted on the map's record for the run's telemetry.
 */
export function knuckleCraft(
  run: RunState,
  option: KnuckleOption,
  targetUid: number,
  familyId: string | null,
  pay: number[],
): CraftResult & { fall?: GambleFall } {
  const target = knuckleTargets(run).find((t) => t.uid === targetUid);
  if (!target) return { ok: false, reason: 'He cannot work on that' };
  const why = knuckleProblem(run, option, target);
  if (why) return { ok: false, reason: why };
  const { count, what } = knucklePrice(run, option, target);
  const can = new Set(knuckleFinds(run, option, target).map((f) => f.uid));
  const paid = [...new Set(pay)];
  if (paid.length !== count || paid.some((u) => !can.has(u)))
    return { ok: false, reason: `Choose ${what} to pay` };
  if (
    (option === 'affix' || option === 'tier') &&
    !target.affixes.some((a) => a.family === familyId)
  )
    return { ok: false, reason: 'Choose an affix' };
  // The craft first: a refusal must not cost the finds.
  let res: CraftResult & { fall?: GambleFall };
  if (option === 'add') res = knuckleAdd(run, targetUid);
  else if (option === 'affix') res = rerollAffix(run, targetUid, familyId!);
  else if (option === 'tier') res = rerollTier(run, targetUid, familyId!);
  else if (option === 'sockets') res = rerollSockets(run, targetUid);
  else
    res = gambleItem(run, targetUid, (rng, base, ilvl) =>
      fineRare(run, rng, uidSource(run), ilvl, () => base),
    );
  if (!res.ok) return res;
  for (const uid of paid) discard(run, uid);
  const k = run.knuckle!;
  k.finds = k.finds.filter((u) => !paid.includes(u));
  if (option === 'sockets') k.sockets++;
  if (atCamp(k)) {
    // An older save's meeting: its map's record is the last one, and a find he worked on leaves the finds.
    k.finds = k.finds.filter((u) => u !== targetUid);
    const record = run.history[run.history.length - 1];
    if (record) record.knuckle = (record.knuckle ?? 0) + 1;
    return res;
  }
  // A find he worked on is no longer a plain find: it cannot pay for the next craft (it stays his to work on).
  if (k.finds.includes(targetUid) && !k.worked!.includes(targetUid)) k.worked!.push(targetUid);
  k.crafts = (k.crafts ?? 0) + 1;
  return res;
}
