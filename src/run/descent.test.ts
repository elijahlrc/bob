import { describe, expect, it } from 'vitest';
import { DT } from '../data/constants';
import { DEPTH_PRIZES, DEPTH_ROOMS, DESCENT_DEPTHS } from '../data/descent';
import { FLOOR } from '../gen/labyrinth';
import { stepWorld, createWorld } from '../sim/world';
import { killActor } from '../sim/combat';
import { botCamp } from './bot';
import { Controller } from './controller';
import { makeGem, makeItem } from '../gen/items';
import { combineDescent, depthDangers, depthPlan, rollPrize } from './descent';
import { holdsWayDown, makeOffer, type MapOffer } from './offers';
import { playOffer } from './play';
import { newRun, planFor, setMap, worldOptsFor, type RunState } from './run';
import type { MapResult } from '../sim/runMap';

/** The first map offer from map 6 on that holds a way down, for a run. */
function wayDownOffer(run: RunState): MapOffer {
  for (let map = 6; map < 100; map++) {
    if (map % 10 === 0) continue;
    for (let slot = 0; slot < 3; slot++) {
      const o = makeOffer(run.seed, map, slot, 'ashenCrypt', 0);
      if (holdsWayDown(run.seed, map, o)) {
        setMap(run, map);
        return o;
      }
    }
  }
  throw new Error('no way down found');
}

describe('The Descent (docs/DESCENT.md)', () => {
  it('a way down is found in about one map in fifteen, never early, on a tenth map or in a Crawl', () => {
    let found = 0;
    let maps = 0;
    for (let seed = 1; seed <= 20; seed++)
      for (let map = 1; map < 100; map++)
        for (let slot = 0; slot < 3; slot++) {
          const o = makeOffer(seed, map, slot, 'ashenCrypt', 0);
          const held = holdsWayDown(seed, map, o);
          if (map < 6 || map % 10 === 0) expect(held).toBe(false);
          else {
            maps++;
            if (held) found++;
          }
        }
    expect(found / maps).toBeGreaterThan(1 / 22);
    expect(found / maps).toBeLessThan(1 / 11);
    const crawl = makeOffer(1, 22, 0, 'ashenCrypt', 0, 'crawl');
    expect(holdsWayDown(1, 22, crawl)).toBe(false);
  });

  it('the map that holds it shows the way down on a floor tile of its last room', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    const plan = planFor(run, o);
    expect(plan.wayDown).toBeDefined();
    const { x, y } = plan.wayDown!;
    expect(plan.lab.tiles[Math.floor(y) * plan.lab.w + Math.floor(x)]).toBe(FLOOR);
  });

  it('a depth is a small floor that adds a danger and hardens its monsters with each step down', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    const one = depthPlan(run, o, 1);
    const five = depthPlan(run, o, 5);
    expect(one.type).toBe('depth');
    expect(one.lab.rooms.length).toBeLessThanOrEqual(DEPTH_ROOMS + 1);
    expect(one.depth!.dangers).toHaveLength(1);
    expect(five.depth!.dangers).toHaveLength(5);
    // The dangers of a way down come in one order: the deeper floor keeps the shallower one's.
    expect(five.depth!.dangers.slice(0, 1).map((d) => d.id)).toEqual(
      one.depth!.dangers.map((d) => d.id),
    );
    expect(one.affixes).toContain('depth1');
    expect(five.affixes).toContain('depth5');
    // Ordinary monster affixes stack from the second depth: four more at the fifth than at the first.
    const plain = (p: typeof one) => p.affixes.filter((a) => !a.startsWith('depth')).length;
    expect(plain(five) - plain(one)).toBe(4);
    expect(depthDangers(run, o, 7)).toHaveLength(6);
  });

  it('every depth pays its prize, the deepest a pick of relics', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    run.build.level = 30;
    for (let n = 1; n <= DESCENT_DEPTHS; n++) {
      const p = rollPrize(run, o, n);
      const kind = DEPTH_PRIZES[n - 1].kind;
      if (kind === 'dust') expect(p.dust).toBeGreaterThan(0);
      else expect(p.cards.length).toBeGreaterThan(0);
      if (kind === 'relics')
        expect(p.cards.every((c) => 'kind' in c && c.kind === 'relic')).toBe(true);
      // The same way down pays the same.
      expect(JSON.stringify(rollPrize(run, o, n).dust)).toBe(JSON.stringify(p.dust));
    }
  });

  it('the floor plays its dangers: spreading ground widens, tremors are marked, flasks drain', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    const plan = depthPlan(run, o, 7);
    const w = createWorld({
      plan,
      build: run.build,
      xp: 0,
      opts: { ...worldOptsFor(run, plan), godMode: true },
    });
    const flasks = w.sides[0].flasks.map((f) => f.charges);
    const seen = { blight: 0, tremor: 0, widest: 0 };
    for (let i = 0; i < 15 / DT && w.status === 'running'; i++) {
      stepWorld(w);
      for (const e of w.effects) {
        if (e.kind === 'blight') {
          seen.blight++;
          seen.widest = Math.max(seen.widest, e.radius);
        }
        if (e.label === 'Tremor') seen.tremor++;
      }
    }
    expect(seen.blight).toBeGreaterThan(0);
    expect(seen.widest).toBeGreaterThan(1.5);
    expect(seen.tremor).toBeGreaterThan(0);
    const after = w.sides[0].flasks.map((f) => f.charges);
    expect(after.some((c, i) => c < flasks[i])).toBe(true);
  });

  it('the headless runner goes down as its rule says, and adds the depths to the map', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    run.build.level = Math.max(run.build.level, o.areaLevel + 3);
    botCamp(run);
    const asked: number[] = [];
    const res = playOffer(
      run,
      o,
      (opts) => {
        opts.godMode = true;
      },
      undefined,
      {
        down: (_r, depth) => {
          asked.push(depth);
          return depth < 2;
        },
        pick: (r) => {
          r.reward = null;
        },
      },
    );
    if (res.status !== 'cleared') return;
    expect(asked).toEqual([0, 1, 2]);
    expect(res.depth).toBe(2);
  });

  it('a death below ends the whole', () => {
    const part = (status: MapResult['status'], time: number) =>
      ({
        status,
        time,
        ticks: 0,
        xpGained: 1,
        kills: 2,
        stuck: 0,
        picked: [],
        type: 'normal',
      }) as unknown as MapResult;
    const r = combineDescent([part('cleared', 10), part('cleared', 5), part('dead', 3)]);
    expect(r.status).toBe('dead');
    expect(r.time).toBe(18);
    expect(r.depth).toBe(2);
    expect(r.type).toBe('normal');
  });

  it('the game walks a way down to the bottom: a choice after each floor, every prize picked, one record', () => {
    const c = new Controller(null);
    c.setStartDifficulty({ scaling: 1.5, base: 1, variance: 0.1 });
    c.startRun('vanguard', 6);
    const run = c.run!;
    const offer = wayDownOffer(run);
    run.build.level = 45;
    botCamp(run);
    const uid = () => run.nextUid++;
    const weapon = makeItem(uid, 'sword_l20', 22, 1);
    weapon.sockets = [makeGem(uid, 'crushingBlow')];
    run.build.equipment.mainHand = weapon;
    run.build.primaryGem = weapon.sockets[0]!.uid;
    run.offers[0] = offer;
    let starts = 0;
    c.bus.on('mapStart', ({ world }) => {
      starts++;
      world.sides[0].opts.godMode = true;
      world.sides[0].opts.freeResources = true;
    });
    c.speed = 8;
    c.startMap(0);
    const picks: number[] = [];
    for (let i = 0; i < 20000 && c.screen === 'map'; i++) {
      const d = c.descent;
      if (d?.waiting) {
        if (run.reward?.length) {
          picks.push(d.depth);
          expect(c.descend()).toBe(false);
          expect(c.takePrize(run.reward[0].uid)).toBe(true);
        } else if (d.depth < DESCENT_DEPTHS) expect(c.descend()).toBe(true);
        else expect(c.leaveDescent()).toBe(true);
        continue;
      }
      c.bus.emit('frame', { dtMs: 100 });
    }
    expect(c.screen).toBe('camp');
    expect(starts).toBe(DESCENT_DEPTHS + 1);
    // Depths 2 to 7 pay cards; the first pays Bone Dust.
    expect(picks).toEqual([2, 3, 4, 5, 6, 7]);
    expect(Object.keys(run.build.relics ?? {}).length).toBeGreaterThan(0);
    expect(run.history).toHaveLength(1);
    expect(run.history[0]).toMatchObject({ status: 'cleared', depth: DESCENT_DEPTHS });
  });

  it("a depth's affixes pay nothing: its experience does not grow with the depth", () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    expect(depthPlan(run, o, 7).xpMult).toBe(depthPlan(run, o, 1).xpMult);
  });

  it('the restless dead rise once, never a guardian', () => {
    const run = newRun('vanguard', 11);
    const o = wayDownOffer(run);
    const plan = depthPlan(run, o, 1);
    plan.depth = { n: 1, dangers: [{ id: 'restless', power: 1 }] };
    const w = createWorld({
      plan,
      build: run.build,
      xp: 0,
      opts: { ...worldOptsFor(run, plan), godMode: true },
    });
    const slain = w.actors.filter((a) => !a.isPlayer && a.mon && a.mon.spec.rarity !== 'boss');
    for (const a of slain) killActor(w, a);
    const before = new Set(w.actors.map((a) => a.id));
    for (let i = 0; i < 4 / DT; i++) stepWorld(w);
    const risen = w.actors.filter((a) => !before.has(a.id) && a.risen);
    expect(risen.length).toBeGreaterThan(0);
    expect(risen.length).toBeLessThan(slain.length);
    expect(risen.every((a) => a.noReward)).toBe(true);
  });
});
