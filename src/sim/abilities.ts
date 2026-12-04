import { abilitiesOf, type AbilityDef } from '../data/abilities';
import { monsterAccuracyOf, monsterHitOf, rawHit } from './combat';
import {
  blinkBehind,
  hexPlayerAtRandom,
  openZone,
  raise as raiseCorpse,
  SIGIL_EVERY,
  spawnBeside,
} from './factions';
import { cue, healed } from './cues';
import { markPlayer, noteDevoured, quenched } from './encounters';
import { awaitsEncircle } from './packPlays';
import type { Actor, World } from './types';
import { hunted } from './side';
import { giveWard } from './lightless';

/**
 * The active abilities of the monster types (docs/ENEMIES.md 7.3), run every tick for a chasing monster. A type lists its
 * abilities in `data/abilities.ts`; the code for each is here. The numbers come from the list, so a faction that wants a
 * faster blink or a bigger slam changes a row, not a function.
 *
 * The first eight were the `switch` of `tickFactionBehaviour` and keep its timers (`skillT`, `blinkT`, `channelT`), which
 * the tests set directly; the abilities that came after use the per-ability timers `abT`.
 */

type Ctx = {
  w: World;
  m: Actor;
  dt: number;
  /** The character it hunts, and the distance to it. */
  p: Actor;
  d: number;
  ab: AbilityDef;
  /** The index of the ability in the type's list (its timer in `abT`). */
  i: number;
};

/** Tiles a second of a leap and of a charge. */
export const LEAP_SPEED = 15;
const CHARGE_SPEED = 10;
/** A charge runs on this far past the place it was aimed at. */
export const CHARGE_OVERSHOOT = 3;

/** Seconds between two rings that show an aura taking hold of someone new. */
const AURA_CUE_GAP = 2.5;
/** Seconds between two draws of a Tithe. */
const TITHE_PULSE = 0.5;
/** The Bursars whose beam is on the character now (the renderer draws it). */
const tithers = new WeakSet<Actor>();
export const tithing = (a: Actor): boolean => tithers.has(a);

/** Run a leap or a charge: cooldown, then a warning on the ground, then the rush itself. */
function dashing({ w, m, p, dt, d, ab, i }: Ctx, kind: 'leap' | 'charge'): void {
  if (m.dash.t > 0) {
    advanceDash(w, m, dt);
    return;
  }
  if (m.dash.windT > 0) {
    m.dash.windT -= dt;
    if (m.dash.windT <= 0) beginDash(m, kind);
    return;
  }
  // A hound whose pack is about to Encircle waits to leap with the rest (docs/ENCOUNTERS.md 8).
  if (kind === 'leap' && awaitsEncircle(w, m)) return;
  m.abT[i] = (m.abT[i] ?? w.rngAi.float(0.5, ab.interval!)) - dt;
  if (m.abT[i] > 0) return;
  if (d < (kind === 'leap' ? 2.5 : 3) || d > ab.range! || !w.grid.los(m.x, m.y, p.x, p.y)) return;
  if (m.action || m.stunT > 0) return;
  m.abT[i] = ab.interval!;
  aimDash(w, m, kind, ab.telegraph!);
}

/** Wind up a leap or a charge at where the character stands now: the place is marked on the ground for the whole warning. */
function aimDash(w: World, m: Actor, kind: 'leap' | 'charge', telegraph: number): void {
  const p = hunted(w, m);
  m.dash.windT = telegraph;
  m.dash.x = p.x;
  m.dash.y = p.y;
  w.effects.push({
    id: w.nextId++,
    x: p.x,
    y: p.y,
    radius: kind === 'leap' ? 1 : 0.8,
    t: telegraph,
    total: telegraph,
    kind: 'slam',
    damage: 0,
    dtype: 0,
    team: 1,
  });
  // A charge is not abandoned by a blow it was in the middle of.
  m.action = null;
  // The renderer marks the lane the charge will run (a leap is drawn by its own cue).
  if (kind === 'charge') w.events.push({ t: 'rush', id: m.id, seconds: telegraph });
}

/**
 * The lane a charge winding up will run, as `beginDash` will work it out from where the monster stands now: from the monster
 * through the place it was aimed at and `CHARGE_OVERSHOOT` tiles past it, as far as the first wall, `width` wide (its body).
 * Null when the monster is not winding up. The renderer draws it for the whole warning.
 */
export function chargeLane(
  w: World,
  m: Actor,
): { x: number; y: number; x2: number; y2: number; width: number } | null {
  if (m.dash.windT <= 0) return null;
  const dx = m.dash.x - m.x;
  const dy = m.dash.y - m.y;
  const len = Math.max(0.01, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const dist = len + CHARGE_OVERSHOOT;
  let x2 = m.x;
  let y2 = m.y;
  for (let s = 0.25; ; s += 0.25) {
    const d = Math.min(s, dist);
    const c = w.grid.collide(m.x + ux * d, m.y + uy * d, m.r);
    if (Math.hypot(c.x - (m.x + ux * d), c.y - (m.y + uy * d)) > 0.15) break;
    x2 = c.x;
    y2 = c.y;
    if (d >= dist) break;
  }
  return { x: m.x, y: m.y, x2, y2, width: m.r * 2 };
}

/** A charge on the spot, with a short warning (a Riled Rend-boar, docs/ENCOUNTERS.md 6); the charge ability carries it out. */
export function startCharge(w: World, m: Actor, telegraph: number): void {
  if (m.stunT > 0 || m.dash.t > 0 || m.dash.windT > 0) return;
  aimDash(w, m, 'charge', telegraph);
}

function beginDash(m: Actor, kind: 'leap' | 'charge'): void {
  const dx = m.dash.x - m.x;
  const dy = m.dash.y - m.y;
  const len = Math.max(0.01, Math.hypot(dx, dy));
  const dist = kind === 'charge' ? len + CHARGE_OVERSHOOT : len;
  m.dash.v = kind === 'charge' ? CHARGE_SPEED : LEAP_SPEED;
  m.dash.t = dist / m.dash.v;
  m.dash.x = m.x + (dx / len) * dist;
  m.dash.y = m.y + (dy / len) * dist;
}

function advanceDash(w: World, m: Actor, dt: number): void {
  const dx = m.dash.x - m.x;
  const dy = m.dash.y - m.y;
  const len = Math.hypot(dx, dy);
  const move = Math.min(len, m.dash.v * dt);
  const to = w.grid.collide(
    m.x + (dx / Math.max(len, 1e-6)) * move,
    m.y + (dy / Math.max(len, 1e-6)) * move,
    m.r,
  );
  const moved = Math.hypot(to.x - m.x, to.y - m.y);
  m.x = to.x;
  m.y = to.y;
  m.moving = true;
  m.dash.t -= dt;
  // It stops at a wall, when it has run its length, or when it has reached the character.
  const p = hunted(w, m);
  const reach = (m.mon?.range ?? 1) + p.r + m.r;
  if (moved < move * 0.3 || len - move < 0.05 || Math.hypot(p.x - m.x, p.y - m.y) <= reach)
    m.dash.t = 0;
}

const ACTIVE: Partial<Record<AbilityDef['id'], (c: Ctx) => void>> = {
  trail({ w, m, dt, ab, i }) {
    // A pool of burning ground where it has been, while it walks (one a little way behind it, so it never stands in its own).
    m.abT[i] = (m.abT[i] ?? ab.interval!) - dt;
    // A quenched Slag Brute leaves nothing behind it (docs/ENCOUNTERS.md 6).
    if (m.abT[i] > 0 || !m.moving || quenched(m)) return;
    m.abT[i] = ab.interval!;
    openZone(w, m.x, m.y, ab.range!, ab.amount!, 'burning', monsterHitOf(m) * 0.3);
  },
  devour({ w, m, dt, ab }) {
    // Eats a body within reach, and is the better for it. Hungry, it looks every tick, so a fast one does not run past a
    // meal (the owner, 2026-11-03); it eats once in its interval, and the first meal does not wait out the delay every
    // monster starts with.
    if (m.skillT > ab.interval!) m.skillT = 0;
    m.skillT -= dt;
    if (m.skillT > 0) return;
    const c = w.corpses.find((o) => Math.hypot(o.x - m.x, o.y - m.y) <= ab.range!);
    if (!c) return;
    w.corpses.splice(w.corpses.indexOf(c), 1);
    m.life = Math.min(m.def.maxLife, m.life + m.def.maxLife * ab.amount!);
    m.skillT = ab.interval!;
    healed(w, m);
    // And swells with it (Gorged, docs/ENCOUNTERS.md 6).
    noteDevoured(w, m);
  },
  raiseCorpses({ w, m, dt, d, ab }) {
    m.skillT -= dt;
    if (m.skillT > 0 || d > 16) return;
    m.skillT = ab.interval!;
    const near = w.corpses
      .filter((c) => Math.hypot(c.x - m.x, c.y - m.y) <= ab.range!)
      .slice(0, ab.max!);
    for (const c of near) {
      raiseCorpse(w, c);
      w.corpses.splice(w.corpses.indexOf(c), 1);
    }
  },
  blink({ w, m, p, dt, d, ab }) {
    if (m.modIds.includes('unremembered')) return;
    if (m.blinkT > 0) {
      m.blinkT -= dt;
      if (m.blinkT <= 0) blinkBehind(w, m);
      return;
    }
    m.skillT -= dt;
    if (m.skillT <= 0 && d > 3 && d < 14 && w.grid.los(m.x, m.y, p.x, p.y) && !m.action) {
      m.skillT = ab.interval!;
      m.blinkT = ab.telegraph!;
      w.events.push({ t: 'blink', id: m.id, x: m.x, y: m.y, end: false });
    }
  },
  spawn({ w, m, dt, ab }) {
    m.skillT -= dt;
    if (m.skillT > 0) return;
    m.skillT = ab.interval!;
    let alive = 0;
    for (const o of w.actors) if (o.alive && o.summonedBy === m.id) alive++;
    for (let i = 0; i < ab.amount! && alive < ab.max!; i++, alive++)
      spawnBeside(w, m, 'gnawer', 1.2);
  },
  slam({ w, m, p, dt, d, ab }) {
    m.skillT -= dt;
    if (m.skillT <= 0 && d <= 3 && !m.action && w.grid.los(m.x, m.y, p.x, p.y)) {
      m.skillT = ab.interval!;
      // A telegraphed slam on the spot where you stand.
      w.effects.push({
        id: w.nextId++,
        x: p.x,
        y: p.y,
        radius: ab.range!,
        t: 1,
        total: 1,
        kind: 'slam',
        damage: ab.amount! * monsterHitOf(m),
        dtype: 0,
        team: 1,
        owner: m.id,
        blockedBy: 'attack',
        accuracy: monsterAccuracyOf(m),
      });
    }
  },
  aura({ w, m, dt, ab, i }) {
    let fresh = false;
    for (const o of w.actors)
      if (!o.isPlayer && o.alive && Math.hypot(o.x - m.x, o.y - m.y) <= ab.range!) {
        if (o.choir.buffT <= 0) fresh = true;
        o.choir.buffT = 0.3;
      }
    // The reach shows when the aura takes hold of someone new (a tell only: nothing else reads this timer).
    m.abT[i] = (m.abT[i] ?? 0) - dt;
    if (fresh && m.abT[i] <= 0) {
      m.abT[i] = AURA_CUE_GAP;
      cue(w, 'aura', m, ab.range!);
    }
  },
  hex({ w, m, p, dt, d, ab }) {
    m.skillT -= dt;
    if (m.skillT <= 0 && d < 12 && w.grid.los(m.x, m.y, p.x, p.y)) {
      m.skillT = ab.interval!;
      hexPlayerAtRandom(w, p.side!, m);
    }
  },
  healChannel({ w, m, dt, ab }) {
    if (m.channelT > 0) {
      m.channelT -= dt;
      // A stun interrupts the channel.
      if (m.stunT > 0) {
        m.channelT = 0;
        m.skillT = ab.interval!;
        cue(w, 'mendBroken', m, ab.range!);
      } else if (m.channelT <= 0) {
        m.skillT = ab.interval!;
        cue(w, 'mend', m, ab.range!);
        for (const o of w.actors)
          if (!o.isPlayer && o.alive && Math.hypot(o.x - m.x, o.y - m.y) <= ab.range!) {
            const before = o.life;
            o.life = Math.min(o.def.maxLife, o.life + o.def.maxLife * ab.amount!);
            if (o.life > before) healed(w, o, m);
          }
      }
      return;
    }
    m.skillT -= dt;
    if (m.skillT <= 0 && !m.action && m.stunT <= 0) {
      const hurt = w.actors.some(
        (o) =>
          !o.isPlayer &&
          o.alive &&
          o.life < o.def.maxLife * 0.9 &&
          Math.hypot(o.x - m.x, o.y - m.y) <= ab.range!,
      );
      if (hurt) m.channelT = ab.telegraph!;
      else m.skillT = 1;
    }
  },
  leap: (c) => dashing(c, 'leap'),
  charge: (c) => dashing(c, 'charge'),
  whistle({ w, m, dt, d, ab, i }) {
    m.abT[i] = (m.abT[i] ?? w.rngAi.float(1, ab.interval!)) - dt;
    if (m.abT[i] > 0 || d > 14) return;
    m.abT[i] = ab.interval!;
    for (const o of w.actors)
      if (!o.isPlayer && o.alive && Math.hypot(o.x - m.x, o.y - m.y) <= ab.range!)
        o.choir.buffT = 4;
    cue(w, 'whistle', m, ab.range!);
    // And marks the quarry: the pack hits the character harder for a while (docs/ENCOUNTERS.md 7).
    if (d <= 10) markPlayer(w, m);
  },
  suppress({ p, d, ab }) {
    if (d <= ab.range!) p.suppressT = 0.25;
  },
  stasis({ w, m, dt, d, ab, i }) {
    // A warned pulse round the Pylon that mires the character in it (docs/ENEMY-DAMAGE.md).
    m.abT[i] = (m.abT[i] ?? ab.interval! * w.rngAi.float(0.3, 1)) - dt;
    if (m.abT[i] > 0 || d > ab.range! + 3) return;
    m.abT[i] = ab.interval!;
    w.effects.push({
      id: w.nextId++,
      x: m.x,
      y: m.y,
      radius: ab.range!,
      t: 1,
      total: 1,
      kind: 'slam',
      label: 'Stasis pulse',
      damage: ab.amount! * monsterHitOf(m),
      dtype: 1,
      team: 1,
      owner: m.id,
      blockedBy: 'spell',
      mire: true,
    });
  },
  tithe({ w, m, p, dt, d, ab, i }) {
    // A beam that drains the character's life into the Bursar while it can see the character (docs/ENCOUNTERS.md 7).
    const on = d <= ab.range! && w.grid.los(m.x, m.y, p.x, p.y);
    if (!on) {
      tithers.delete(m);
      return;
    }
    tithers.add(m);
    m.abT[i] = (m.abT[i] ?? TITHE_PULSE) - dt;
    if (m.abT[i] > 0) return;
    m.abT[i] = TITHE_PULSE;
    const amount = monsterHitOf(m) * ab.amount! * TITHE_PULSE;
    rawHit(w, p, amount, 4, null, 'Tithe');
    m.life = Math.min(m.def.maxLife, m.life + amount);
  },
  sigil({ w, m, p, dt, d, ab }) {
    // The Hexer draws its hex on the ground under the character: standing in it hexes (docs/ENCOUNTERS.md 7).
    m.skillT -= dt;
    if (m.skillT > 0 || d > 9 || !w.grid.los(m.x, m.y, p.x, p.y)) return;
    m.skillT = ab.interval!;
    openZone(w, p.x, p.y, ab.range!, ab.amount!, 'sigil', 0);
    // Half a second's grace before it bites: the time to step out.
    w.effects[w.effects.length - 1].acc = SIGIL_EVERY - 0.5;
    w.events.push({ t: 'window', id: m.id, kind: 'sigil' });
  },
  ward({ w, m, dt, ab, i }) {
    // A Brood Matron wards her kin near her that have no ward (sim/lightless.ts: it mends until it breaks).
    m.abT[i] = (m.abT[i] ?? 0) - dt;
    if (m.abT[i] > 0) return;
    m.abT[i] = ab.interval!;
    let warded = false;
    for (const o of w.actors) {
      if (o.isPlayer || !o.alive || o === m || o.mon?.kind.faction !== 'lightless') continue;
      if (o.mon.spec.type === m.mon?.spec.type || o.shellBy) continue;
      if (Math.hypot(o.x - m.x, o.y - m.y) > ab.range!) continue;
      giveWard(w, m, o, o.def.maxLife * ab.amount!);
      warded = true;
    }
    if (warded) cue(w, 'ward', m, ab.range!);
  },
  shell({ w, m, ab }) {
    let warded = false;
    for (const o of w.actors) {
      if (o.isPlayer || !o.alive || o === m || o.mon?.spec.type === m.mon?.spec.type) continue;
      if (o.shellBy || Math.hypot(o.x - m.x, o.y - m.y) > ab.range!) continue;
      o.shellBy = m.id;
      o.es = Math.max(o.es, o.def.maxLife * ab.amount!);
      warded = true;
    }
    if (warded) cue(w, 'ward', m, ab.range!);
  },
};

/** The ids of the active abilities that have code (a test checks that every one a type lists is here). */
export const IMPLEMENTED_ABILITIES = Object.keys(ACTIVE);

/** The Charging mod (docs/ENEMIES.md 7.2): any monster that has it rushes like a boar. */
export const CHARGING_MOD: AbilityDef = { id: 'charge', interval: 8, range: 9, telegraph: 0.6 };
export function tickChargingMod(w: World, m: Actor, dt: number): void {
  const p = hunted(w, m);
  ACTIVE.charge?.({
    w,
    m,
    p,
    dt,
    d: Math.hypot(p.x - m.x, p.y - m.y),
    ab: CHARGING_MOD,
    // A slot of its own, past the abilities of any type.
    i: 9,
  });
}

/** Run every active ability of a chasing monster for one tick. */
export function tickAbilities(w: World, m: Actor, dt: number): void {
  if (!m.mon) return;
  const abilities = abilitiesOf(m.mon.spec.type);
  if (abilities.length === 0) return;
  const p = hunted(w, m);
  const d = Math.hypot(p.x - m.x, p.y - m.y);
  for (const [i, ab] of abilities.entries()) ACTIVE[ab.id]?.({ w, m, p, dt, d, ab, i });
}
