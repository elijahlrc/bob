import { describe, expect, it } from 'vitest';
import type { MonsterSpec } from '../calc/monster';
import { DESCENT_DEPTHS } from '../data/descent';
import {
  MOTHER_HASTE,
  MOTHER_LAMPREYS,
  MOTHER_QUILLBACKS,
  SHELL_HITS,
  SHELL_PLATES,
  WARD_EVERY,
  WARD_SHARE,
} from '../data/lightless';
import type { MonsterTypeId } from '../data/monsters';
import { makeGem, makeItem } from '../gen/items';
import { depthPlan } from '../run/descent';
import { holdsWayDown, makeOffer, type MapOffer } from '../run/offers';
import { newRun, setMap, type RunState } from '../run/run';
import { bossSpeedMult } from './bosses';
import { applyDamage, refreshPlayerDefence } from './combat';
import { createDummyWorld } from './dummy';
import { shellbackHit, shellbackPlates } from './lightless';
import { applyStatus, statusTaken } from './statuses';
import type { Actor, World } from './types';
import { spawnMonster, stepWorld } from './world';

/** A level 40 character, frozen to the spot, in an open arena with no dummies. */
function arena(god = true): World {
  const run = newRun('vanguard', 1);
  const uid = () => run.nextUid++;
  const b = run.build;
  b.level = 40;
  b.equipment.mainHand = makeItem(uid, 'mace2_3', 40, 1);
  b.equipment.mainHand.sockets = [makeGem(uid, 'crushingBlow')];
  b.primaryGem = b.equipment.mainHand.sockets[0]!.uid;
  delete b.equipment.offHand;
  const { world } = createDummyWorld(b, { distance: 30 });
  world.sides[0].player.stunT = 1e9;
  world.sides[0].opts.godMode = god;
  for (const a of world.actors) if (a.dummy) a.alive = false;
  return world;
}

function put(w: World, type: MonsterTypeId, dx: number, over: Partial<MonsterSpec> = {}): Actor {
  const spec: MonsterSpec = {
    type,
    variant: 'none',
    rarity: 'normal',
    level: 30,
    mods: [],
    ...over,
  };
  const m = spawnMonster(w, spec, w.sides[0].player.x + dx, w.sides[0].player.y, 0, 0, type);
  m.state = 'chase';
  return m;
}

const run = (w: World, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) stepWorld(w);
};

function wayDownOffer(r: RunState): MapOffer {
  for (let map = 6; map < 100; map++)
    for (let slot = 0; slot < 3; slot++) {
      const o = makeOffer(r.seed, map, slot, 'ashenCrypt', 0);
      if (holdsWayDown(r.seed, map, o)) {
        setMap(r, map);
        return o;
      }
    }
  throw new Error('no way down');
}

describe('the Lightless (docs/DESCENT.md)', () => {
  it('fill the depths alone, from the first way down there can be', () => {
    const r = newRun('vanguard', 11);
    const o = wayDownOffer(r);
    const plan = depthPlan(r, o, 1);
    expect(plan.theme.id).toBe('lightlessDeep');
    const types = plan.pop.monsters.map((m) => m.spec.type);
    expect(types.length).toBeGreaterThan(0);
    for (const t of types)
      expect(['shellback', 'broodmatron', 'lamprey', 'quillback']).toContain(t);
  });

  it('the seventh depth ends on the Mother Below', () => {
    const r = newRun('vanguard', 11);
    const o = wayDownOffer(r);
    const plan = depthPlan(r, o, DESCENT_DEPTHS);
    expect(plan.endKind).toBe('boss');
    expect(
      plan.pop.monsters.some((m) => m.spec.type === 'motherBelow' && m.spec.rarity === 'boss'),
    ).toBe(true);
  });

  it('a Shellback sheds a plate every few hits, and its armour with it', () => {
    const w = arena();
    const m = put(w, 'shellback', 6);
    const full = m.def.armour;
    for (let i = 0; i < SHELL_HITS * 2; i++) shellbackHit(w, m);
    expect(shellbackPlates(m)).toBe(SHELL_PLATES - 2);
    expect(m.def.armour).toBeLessThan(full * 0.7);
    for (let i = 0; i < SHELL_HITS * 10; i++) shellbackHit(w, m);
    expect(shellbackPlates(m)).toBe(0);
    expect(m.def.armour).toBeGreaterThan(0);
  });

  it('a Shellback sunders and the Mother shatters: less armour, lower resistances', () => {
    const w = arena();
    const s = w.sides[0];
    refreshPlayerDefence(w, s);
    const armour = s.player.def.armour;
    applyStatus(w, s.player, 'sundered', { v: 50 });
    refreshPlayerDefence(w, s);
    expect(s.player.def.armour).toBeCloseTo(armour * 0.5, 5);
    applyStatus(w, s.player, 'shattered', { v: 30 });
    expect(statusTaken(s.player).res).toEqual([0, 30, 30, 30, 30]);
  });

  it("a Brood Matron's ward mends against steady damage, and a heavy blow breaks it for good", () => {
    const w = arena();
    const matron = put(w, 'broodmatron', 6);
    const kin = put(w, 'shellback', 7);
    run(w, 1);
    expect(kin.shellBy).toBe(matron.id);
    const size = kin.def.maxLife * WARD_SHARE;
    expect(kin.es).toBeCloseTo(size, 0);
    // Small blows: the ward is back to full a second later.
    applyDamage(w, kin, [size * 0.2, 0, 0, 0, 0]);
    run(w, 1);
    expect(kin.es).toBeCloseTo(size, 0);
    // A blow bigger than the ward breaks it, and it is not given again.
    applyDamage(w, kin, [size * 1.2, 0, 0, 0, 0]);
    expect(kin.es).toBe(0);
    run(w, WARD_EVERY + 1);
    expect(kin.es).toBe(0);
  });

  it("a Lamprey's bite goes past energy shield, straight to life", () => {
    const w = arena(false);
    const p = w.sides[0].player;
    p.es = 500;
    const life = p.life;
    applyDamage(w, p, [100, 0, 0, 0, 0], { name: 'Lamprey', kind: 'skill', pastEs: true });
    expect(p.es).toBe(500);
    expect(p.life).toBeLessThan(life);
    applyDamage(w, p, [100, 0, 0, 0, 0], { name: 'Shellback', kind: 'skill' });
    expect(p.es).toBeLessThan(500);
  });

  it('the Mother Below sheds a plate as it bleeds: less armour, more speed, and its brood wakes', () => {
    const w = arena();
    const m = put(w, 'motherBelow', 5, { rarity: 'boss', level: 40 });
    run(w, 0.5);
    const armour = m.def.armour;
    const before = w.actors.length;
    m.life = m.def.maxLife * 0.7;
    run(w, 0.2);
    expect(m.def.armour).toBeLessThan(armour);
    expect(bossSpeedMult(m)).toBeCloseTo(1 + MOTHER_HASTE, 5);
    const woke = w.actors.slice(before).map((a) => a.mon?.spec.type);
    expect(woke.filter((t) => t === 'lamprey')).toHaveLength(MOTHER_LAMPREYS);
    expect(woke.filter((t) => t === 'quillback')).toHaveLength(MOTHER_QUILLBACKS);
  });
});
