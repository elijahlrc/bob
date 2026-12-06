import { afterEach, describe, expect, it } from 'vitest';
import { Rng } from '../core/rng';
import { ITEM_BASES } from '../data/bases';
import { EQUIP_SLOTS, type Item } from '../data/types';
import { rollItemOf } from '../gen/loot';
import { fullVitals } from '../sim/types';
import type { MapResult } from '../sim/runMap';
import {
  knuckleCraft,
  knuckleFinds,
  knuckleMeeting,
  knucklePrice,
  knuckleProblem,
  knuckleTargets,
  meetKnucklebone,
} from './knucklebone';
import { forceKnucklebone, holdsKnucklebone, rollOffers } from './offers';
import { finishMap, newRun, setMap, uidSource, type RunState } from './run';

const cleared = (level: number, picked: MapResult['picked']): MapResult => ({
  status: 'cleared',
  areaLevel: level,
  time: 90,
  ticks: 5400,
  level,
  xp: 0,
  xpGained: 100,
  kills: 10,
  stuck: 0,
  picked,
  eventHash: 0,
  lifeFrac: 1,
  vitals: fullVitals(),
});

const rare = (run: RunState, seed: number): Item => {
  const base = ITEM_BASES.find((b) => b.level <= 5 && !b.id.startsWith('quiver'))!;
  return rollItemOf(new Rng(seed), uidSource(run), base, 20, 'rare');
};

/** A run at level 10, a rare carried from before, and a cleared map that dropped three rares. */
function meeting() {
  forceKnucklebone(true);
  const run = newRun('vanguard', 7);
  setMap(run, 10);
  const old = rare(run, 1);
  run.inventory.push(old);
  const finds = [rare(run, 2), rare(run, 3), rare(run, 4)];
  const offer = rollOffers(run.seed, run.map).find((o) => holdsKnucklebone(run.seed, run.map, o))!;
  const res = cleared(10, finds);
  return { run, old, finds, offer, res };
}

describe('the Knucklebone Man on the cleared map (docs/LOOT.md)', () => {
  afterEach(() => forceKnucklebone(false));

  it('works on what is worn, never on a find or what was carried before', () => {
    const { run, old, finds, offer, res } = meeting();
    expect(meetKnucklebone(run, res, offer)).toBe(true);
    expect(knuckleMeeting(run)).not.toBeNull();
    const targets = knuckleTargets(run).map((t) => t.uid);
    for (const f of finds) expect(targets).not.toContain(f.uid);
    expect(targets).not.toContain(old.uid);
    const worn = EQUIP_SLOTS.map((s) => run.build.equipment[s]).filter(
      (x): x is Item => !!x && !x.uniqueId && !x.sealed,
    );
    expect(targets.sort()).toEqual(worn.map((w) => w.uid).sort());
  });

  it('the finds pay for a craft on a worn piece; the map keeps the rest once and records the crafts', () => {
    const { run, offer, res } = meeting();
    meetKnucklebone(run, res, offer);
    const target = knuckleTargets(run).find((t) => !knuckleProblem(run, 'add', t))!;
    const { count } = knucklePrice(run, 'add', target);
    const pay = knuckleFinds(run, 'add', target)
      .slice(0, count)
      .map((f) => f.uid);
    const slot = EQUIP_SLOTS.find((s) => run.build.equipment[s]?.uid === target.uid)!;
    const made = knuckleCraft(run, 'add', target.uid, null, pay);
    expect(made.ok).toBe(true);
    expect(run.build.equipment[slot]!.affixes.length).toBe(target.affixes.length + 1);
    for (const uid of pay) expect(run.inventory.some((x) => x.uid === uid)).toBe(false);
    const count2 = run.inventory.length;
    finishMap(run, res);
    expect(run.inventory).toHaveLength(count2);
    expect(run.knuckle).toBeUndefined();
    expect(run.history[run.history.length - 1].knuckle).toBe(1);
  });

  it('a map that does not hold him leaves its finds to the map close', () => {
    const { run, offer, res } = meeting();
    forceKnucklebone(false);
    const held = meetKnucklebone(run, res, offer);
    if (held) return; // the seed's roll put him there anyway
    const count = run.inventory.length;
    finishMap(run, res);
    expect(run.inventory).toHaveLength(count + res.picked.length);
    expect(run.history[run.history.length - 1].knuckle).toBeUndefined();
  });
});
