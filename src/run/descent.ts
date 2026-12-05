import { Rng } from '../core/rng';
import { ITEM_BASES } from '../data/bases';
import {
  DANGERS,
  dangerPower,
  DEPTH_DUST,
  DEPTH_PRIZES,
  DESCENT_DEPTHS,
  type DangerId,
  type DepthPrize,
} from '../data/descent';
import { priceAt } from '../data/sale';
import type { ItemBase } from '../data/types';
import { rollUniqueOf, uniqueIdOf } from '../gen/loot';
import type { MapPlan } from '../gen/mapPlan';
import type { MapResult } from '../sim/runMap';
import { combineReports } from '../sim/ledger';
import type { MapOffer } from './offers';
import { depthAffixes, DESCENT_BOSS, stackOrder } from './descentAffixes';
import { planFor, uidSource, type RewardCard, type RunState } from './run';
import { fineRare, newGem } from './sale';
import { drawRelics } from './wayside';

/**
 * The Descent (docs/DESCENT.md): below a map that holds a way down, up to seven small, hard-hitting depths in the same
 * level. Each cleared depth pays its prize; between depths the player goes down or leaves. Nothing is refilled on the way.
 * The game walks it step by step in the controller; `playOffer` (run/play.ts) does the same headlessly.
 */

/**
 * The dangers of a way down, in the order the depths add them: drawn once for the offer, so a replay meets the same. Each depth
 * draws from the dangers left that may come at it (`from`).
 */
export function dangerOrder(run: RunState, offer: MapOffer): DangerId[] {
  const rng = new Rng(run.seed).fork(`descentdangers.${offer.id}`);
  const left = [...DANGERS];
  const order: DangerId[] = [];
  while (left.length) {
    const can = left.filter((d) => (d.from ?? 1) <= order.length + 1);
    const d = rng.pick(can.length ? can : left);
    left.splice(left.indexOf(d), 1);
    order.push(d.id);
  }
  return order;
}

/** The dangers on a depth: one more at each depth, each as strong as the depth makes it. */
export function depthDangers(
  run: RunState,
  offer: MapOffer,
  n: number,
): { id: DangerId; power: number }[] {
  return dangerOrder(run, offer)
    .slice(0, Math.min(n, DANGERS.length))
    .map((id) => ({ id, power: dangerPower(n) }));
}

/** The plan of a depth below an offered map. */
export function depthPlan(run: RunState, offer: MapOffer, n: number): MapPlan {
  const dangers = depthDangers(run, offer, n);
  return planFor(run, offer, n, {
    n,
    dangers,
    boss: n === DESCENT_DEPTHS ? (DESCENT_BOSS ?? undefined) : undefined,
    affixes: depthAffixes(n, dangers, stackOrder(run.seed, offer.id, offer.affixes)),
  });
}

/** Whether there is a depth below the one just cleared (0: the map itself). */
export const deeper = (n: number): boolean => n < DESCENT_DEPTHS;

/** The prize of a depth (1 to 7). */
export const depthPrize = (n: number): DepthPrize => DEPTH_PRIZES[n - 1];

/** What a depth's prize gives: Bone Dust, or cards to choose one from (a single card when there is no choice). */
export type PrizeGrant = { dust: number; cards: RewardCard[] };

const JEWELLERY = ['ring', 'amulet', 'belt'];

/** A base of jewellery for an item level: a ring, an amulet or a belt, among the best few of its class. */
function jewelleryBase(rng: Rng, ilvl: number): ItemBase {
  const cls = rng.pick(JEWELLERY);
  const pool = ITEM_BASES.filter((b) => b.itemClass === cls && !b.uniqueOnly && b.level <= ilvl);
  const top = Math.max(...pool.map((b) => b.level));
  return rng.pick(pool.filter((b) => b.level >= top - 15));
}

/**
 * Roll a depth's prize, from the run seed, the offer and the depth (the same way down pays the same). Items get real uids
 * from the run's counter.
 */
export function rollPrize(run: RunState, offer: MapOffer, n: number): PrizeGrant {
  const rng = new Rng(run.seed).fork(`descentprize.${offer.id}.${n}`);
  const uid = uidSource(run);
  const ilvl = Math.min(100, offer.areaLevel + n);
  const prize = depthPrize(n);
  const cards: RewardCard[] = [];
  switch (prize.kind) {
    case 'dust':
      return { dust: priceAt(DEPTH_DUST, run.map), cards };
    case 'rare':
      cards.push(fineRare(run, rng, uid, ilvl));
      break;
    case 'jewellery':
      cards.push(fineRare(run, rng, uid, ilvl, (r) => jewelleryBase(r, ilvl)));
      break;
    case 'gems': {
      const taken = new Set<string>();
      for (let i = 0; i < prize.choices; i++) cards.push(newGem(run, rng, uid, ilvl, taken));
      break;
    }
    case 'unique':
    case 'uniques': {
      const seen = new Set<string>();
      const count = prize.kind === 'unique' ? 1 : prize.choices;
      for (let i = 0; i < count; i++) {
        const u = rollUniqueOf(rng, uid, ilvl, undefined, seen);
        if (!u) break;
        seen.add(uniqueIdOf(u) ?? '');
        cards.push(u);
      }
      break;
    }
    case 'relics':
      for (const r of drawRelics(run, rng, prize.choices))
        cards.push({ kind: 'relic', uid: uid(), id: r.id });
      break;
  }
  return { dust: 0, cards };
}

/**
 * One result for a map and the depths played below it: their time, kills and loot added up, and where the last left
 * things. The map was cleared, so the whole is cleared unless the character died below (leaving a depth early keeps it).
 */
export function combineDescent(parts: MapResult[]): MapResult {
  const first = parts[0];
  const last = parts[parts.length - 1];
  const sum = (f: (r: MapResult) => number) => parts.reduce((n, r) => n + f(r), 0);
  return {
    ...last,
    type: first.type,
    status: last.status === 'dead' ? 'dead' : 'cleared',
    time: sum((r) => r.time),
    ticks: sum((r) => r.ticks),
    xpGained: sum((r) => r.xpGained),
    kills: sum((r) => r.kills),
    rares: sum((r) => r.rares ?? 0),
    stuck: sum((r) => r.stuck),
    picked: parts.flatMap((r) => r.picked),
    ...(parts.some((r) => r.reprieves)
      ? { reprieves: parts.flatMap((r) => r.reprieves ?? []) }
      : {}),
    report: combineReports(parts.flatMap((r) => (r.report ? [r.report] : []))),
    depth: parts.length - 1,
  };
}
