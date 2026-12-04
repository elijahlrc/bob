import { Rng } from '../core/rng';
import { DANGER, type DangerId } from '../data/descent';
import { openZone, type Corpse } from './factions';
import type { Side } from './side';
import type { World } from './types';

/**
 * The Descent's dangers that are rules of the floor (docs/DESCENT.md): spreading ground, flask drain over time, tremors and
 * the restless dead. Eroding wards, choked recovery and the drain's fewer charges are plain modifiers (the depth's hidden map
 * affixes, data/descent.ts). Each danger has a power from its depth (`dangerPower`); the numbers are at full power.
 *
 * Harm is a share of the character's life and energy shield, so a danger tests what a build does about it (moving out,
 * mitigation, flasks) rather than the area level.
 */

type DangerState = {
  rng: Rng;
  /** Countdown to the next patch and the next round of tremors. */
  groundT: number;
  tremorT: number;
  /** The spreading patches: the zone, its age, and its power. */
  patches: { id: number; age: number }[];
};

const states = new WeakMap<World, DangerState>();

/** A danger's power on this floor, or 0 when it is not here. */
export function dangerOn(w: World, id: DangerId): number {
  return w.plan.depth?.dangers.find((d) => d.id === id)?.power ?? 0;
}

function stateOf(w: World): DangerState {
  let s = states.get(w);
  if (!s) {
    s = {
      rng: new Rng(w.plan.seed).fork('dangers'),
      groundT: DANGER.groundEvery / 2,
      tremorT: DANGER.tremorEvery,
      patches: [],
    };
    states.set(w, s);
  }
  return s;
}

/** What one share of the character's pool is: life and energy shield together. */
const pool = (s: Side): number => s.player.def.maxLife + s.player.def.maxEs;

/** A floor tile within `min`..`max` tiles of a point, or none when none is found in a few tries. */
function spotNear(
  w: World,
  rng: Rng,
  x: number,
  y: number,
  min: number,
  max: number,
): { x: number; y: number } | null {
  for (let i = 0; i < 8; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = min + rng.next() * (max - min);
    const tx = x + Math.cos(a) * d;
    const ty = y + Math.sin(a) * d;
    if (w.grid.isFloor(Math.floor(tx), Math.floor(ty))) return { x: tx, y: ty };
  }
  return null;
}

/** Play the floor's dangers for one tick (from `stepWorld`). */
export function tickDangers(w: World, dt: number): void {
  if (!w.plan.depth?.dangers.length) return;
  const st = stateOf(w);
  const side = w.sides[0];
  const p = side.player;
  if (!p.alive) return;

  // Spreading ground: a patch opens near the character now and then, widens and burns harder as it ages.
  const ground = dangerOn(w, 'ground');
  if (ground > 0) {
    st.groundT -= dt;
    if (st.groundT <= 0) {
      st.groundT = DANGER.groundEvery / ground;
      const at = spotNear(w, st.rng, p.x, p.y, 1.5, 5) ?? { x: p.x, y: p.y };
      const id = w.nextId;
      openZone(w, at.x, at.y, DANGER.groundStart, DANGER.groundGrowSeconds * 2.5, 'blight', 0);
      st.patches.push({ id, age: 0 });
    }
    // Chaos, which energy shield does not soak: a share of life alone.
    const full = DANGER.groundLifePerSecond * ground * p.def.maxLife;
    st.patches = st.patches.filter((patch) => {
      const e = w.effects.find((x) => x.id === patch.id);
      if (!e) return false;
      patch.age += dt;
      const grown = Math.min(1, patch.age / DANGER.groundGrowSeconds);
      e.radius = DANGER.groundStart + (DANGER.groundMax - DANGER.groundStart) * grown;
      e.damage = full * (0.4 + 0.6 * grown);
      return true;
    });
  }

  // Flask drain: every flask loses a share of its charges over time (it also gains fewer: a modifier).
  const drain = dangerOn(w, 'drain');
  if (drain > 0)
    for (const f of side.flasks)
      f.charges = Math.max(0, f.charges - f.spec.maxCharges * DANGER.drainPerSecond * drain * dt);

  // Tremors: a round of blasts marked across the floor around the character, one under it. The others land clear of that
  // one, so a round strikes a character that stands still once, not two or three times.
  const tremors = dangerOn(w, 'tremors');
  if (tremors > 0) {
    st.tremorT -= dt;
    if (st.tremorT <= 0) {
      st.tremorT = DANGER.tremorEvery;
      const damage = DANGER.tremorLife * tremors * pool(side);
      const clear = DANGER.tremorRadius * 2 + p.r;
      for (let i = 0; i < DANGER.tremorBlasts; i++) {
        const at = i === 0 ? { x: p.x, y: p.y } : spotNear(w, st.rng, p.x, p.y, clear, clear + 4);
        if (!at) continue;
        w.effects.push({
          id: w.nextId++,
          x: at.x,
          y: at.y,
          radius: DANGER.tremorRadius,
          t: DANGER.tremorWarn,
          total: DANGER.tremorWarn,
          kind: 'slam',
          label: 'Tremor',
          damage,
          dtype: 0,
          team: 1,
        });
      }
    }
  }
}

/** Restless dead: whether a corpse rises once more now (rolled once, after a short while; a risen monster never rises again). */
export function restlessRises(w: World, c: Corpse): boolean {
  if (c.restless || c.age < DANGER.restlessDelay) return false;
  // A guardian or a champion stays down.
  if (c.spec.rarity === 'boss' || c.spec.rarity === 'miniboss') return false;
  const power = dangerOn(w, 'restless');
  if (power <= 0) return false;
  c.restless = true;
  return stateOf(w).rng.chance(DANGER.restlessChance * power);
}
