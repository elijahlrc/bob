import { Hasher } from '../core/hash';
import type { MapTypeId } from '../data/mapTypes';
import type { AnyItem, Build } from '../data/types';
import type { MapPlan } from '../gen/mapPlan';
import type { FlaskPolicy } from './flaskPolicy';
import { buildReport, type MapReport } from './ledger';
import { buildRecap } from './recap';
import type { DeathRecap, MapOpts, MapStatus, Vitals, World } from './types';
import { vitalsOf } from './vitals';
import { createWorld, stepWorld } from './world';

export type MapResult = {
  status: MapStatus;
  /** The map type, when it was not plain (a whole Crawl reports as 'crawl'). */
  type?: MapTypeId;
  /** The level of the map that was played (the monsters' level). */
  areaLevel: number;
  time: number;
  ticks: number;
  /** Character level and XP progress after the map. */
  level: number;
  xp: number;
  xpGained: number;
  kills: number;
  /** Rare monsters slain. */
  rares?: number;
  stuck: number;
  picked: AnyItem[];
  /** Hash of the full event log (determinism checks). */
  eventHash: number;
  lifeFrac: number;
  /** What the player carries out of the map (life, mana, energy shield and flask charges, as fractions). */
  vitals: Vitals;
  /** Why the player died, when they did (EXPANSION section 9). */
  recap?: DeathRecap;
  /** What was dealt and taken on the map, by source and damage type (the map report screen). */
  report?: MapReport;
  /** The reprieves that fired on this map (docs/WAYSIDE.md 7), in order. */
  reprieves?: string[];
  /** The deepest depth of the Descent reached below the map (docs/DESCENT.md), when the player went down. */
  depth?: number;
};

export function hashEvents(h: Hasher, w: World): void {
  for (const e of w.events) {
    h.str(e.t);
    for (const v of Object.values(e)) if (typeof v === 'number') h.num(v);
  }
}

/** Run a map headlessly as fast as possible (§8.2). */
export function runMap(
  plan: MapPlan,
  build: Build,
  xp: number,
  opts: MapOpts = {},
  policy?: FlaskPolicy,
  onTick?: (w: World) => void,
): MapResult {
  const w = createWorld({ plan, build, xp, opts });
  const h = new Hasher();
  while (w.status === 'running') {
    stepWorld(w, policy);
    hashEvents(h, w);
    onTick?.(w);
  }
  h.num(w.sides[0].player.x).num(w.sides[0].player.y).num(w.sides[0].player.life);
  return worldResult(w, h.digest());
}

/** Summarise a finished world. */
export function worldResult(w: World, eventHash = 0): MapResult {
  return {
    status: w.status,
    ...(w.plan.type !== 'plain' ? { type: w.plan.type } : {}),
    areaLevel: w.plan.areaLevel,
    time: w.t,
    ticks: w.tick,
    level: w.sides[0].build.level,
    xp: w.sides[0].xp,
    xpGained: w.sides[0].stats.xpGained,
    kills: w.sides[0].stats.kills,
    rares: w.sides[0].stats.rares,
    stuck: w.sides[0].stats.stuck,
    picked: w.sides[0].picked,
    eventHash,
    lifeFrac: w.sides[0].player.life / Math.max(1, w.sides[0].player.def.maxLife),
    vitals: vitalsOf(w),
    ...(w.status === 'dead' ? { recap: buildRecap(w) } : {}),
    ...(w.sides[0].reprieve.fired.length ? { reprieves: [...w.sides[0].reprieve.fired] } : {}),
    report: buildReport(w, w.sides[0]),
  };
}
