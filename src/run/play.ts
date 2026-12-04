import { CRAWL_SEGMENTS } from '../data/mapTypes';
import { combineReports } from '../sim/ledger';
import { runMap, type MapResult } from '../sim/runMap';
import type { MapOpts, World } from '../sim/types';
import { holdsWayDown, type MapOffer } from './offers';
import { readyReprieves, startProvisions } from './provisions';
import { planFor, worldOptsFor, type RunState } from './run';
import { combineDescent, deeper, depthPlan, rollPrize, type PrizeGrant } from './descent';

/** One result for a whole Crawl: the maps' time, kills and loot added up, and where the last of them left things. */
export function combineCrawl(parts: MapResult[]): MapResult {
  const last = parts[parts.length - 1];
  const sum = (f: (r: MapResult) => number) => parts.reduce((n, r) => n + f(r), 0);
  return {
    ...last,
    type: 'crawl',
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
  };
}

/**
 * Play an offered map headlessly from the run's state: a single map, or the three maps of a Crawl back to back (the
 * character and what it carries pass from one to the next with no camp between). The bot and the tests use this; the
 * game does the same step by step in the controller.
 */
export function playOffer(
  run: RunState,
  offer: MapOffer,
  tweak?: (opts: MapOpts) => void,
  onTick?: (w: World) => void,
  /**
   * The Descent (docs/DESCENT.md): asked after a cleared map that holds a way down, and after each cleared depth, whether to go
   * down (`depth` is the one just cleared, 0 for the map). Without it the player never goes down. `pick` takes a prize's pick
   * (`run.reward`), as the bot takes a reward.
   */
  descent?: {
    down: (run: RunState, depth: number, res: MapResult) => boolean;
    pick: (run: RunState) => void;
  },
): MapResult {
  // What is armed burns as the map starts (docs/WAYSIDE.md 6.1); the game does the same in the controller.
  startProvisions(run);
  let build = run.build;
  let xp = run.xp;
  let start = run.vitals;
  const parts: MapResult[] = [];
  // The reprieves that have fired on the maps of a Crawl so far: each fires once (the run spends them when it finishes the Crawl).
  const fired: string[] = [];
  const segments = offer.type === 'crawl' ? CRAWL_SEGMENTS : 1;
  for (let s = 0; s < segments; s++) {
    const plan = planFor(run, offer, s);
    const base = worldOptsFor(run, plan);
    // The first map starts as the run says (a relic may fill the flasks for a boss); the later ones as the last left things.
    const opts = {
      ...base,
      start: s === 0 ? base.start : start,
      reprieves: readyReprieves(run, fired),
    };
    tweak?.(opts);
    const res = runMap(plan, build, xp, opts, undefined, onTick);
    parts.push(res);
    fired.push(...(res.reprieves ?? []));
    if (res.status !== 'cleared') break;
    build = { ...build, level: res.level };
    xp = res.xp;
    start = res.vitals;
  }
  const result = parts.length === 1 ? parts[0] : combineCrawl(parts);
  if (!descent || result.status !== 'cleared' || !holdsWayDown(run.seed, run.map, offer))
    return result;
  // Down the way found in the map, as long as the player chooses to go on.
  const below: MapResult[] = [result];
  for (let n = 1; deeper(n - 1) && descent.down(run, n - 1, below[below.length - 1]); n++) {
    const plan = depthPlan(run, offer, n);
    const opts = { ...worldOptsFor(run, plan), start, reprieves: readyReprieves(run, fired) };
    tweak?.(opts);
    const res = runMap(plan, build, xp, opts, undefined, onTick);
    below.push(res);
    fired.push(...(res.reprieves ?? []));
    if (res.status !== 'cleared') break;
    build = { ...build, level: res.level };
    xp = res.xp;
    start = res.vitals;
    grantPrize(run, rollPrize(run, offer, n));
    if (run.reward) descent.pick(run);
  }
  return below.length === 1 ? result : combineDescent(below);
}

/** Give a depth's prize: its Bone Dust at once, its cards as a pick (`run.reward`), one card or several. */
export function grantPrize(run: RunState, prize: PrizeGrant): void {
  run.dust += prize.dust;
  if (prize.cards.length) run.reward = prize.cards;
}
