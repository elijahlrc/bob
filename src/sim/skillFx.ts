import type { SkillChoice } from '../calc/character';
import type { SkillProfile } from '../calc/skill';
import { profileElement } from '../calc/skillLook';
import type { BuffId } from '../data/buffs';
import { levelValue } from '../calc/gems';
import { launch, scaleProfile } from './shots';
import { cloneOfPlayer, makeMinion, summonAt } from './minions';
import { actorById, enemiesOf } from './actions';
import { flaskMask, hit, lifeCap, playerConds, rawHit } from './combat';
import { corpseBlast } from './triggers';
import { noteRecover } from './recovery';
import { replenish } from './replenish';
import { MINIONS, MINION_ENEMY_RES } from '../data/minions';
import { spellBaseDamage } from '../data/constants';
import { applySkillDot } from './skillDots';
import type { Field } from './fields';
import { noteGain } from './ledger';
import type { Action, Actor, Projectile, World } from './types';
import { eachEnemy, enemiesWithin, foeMinions, hunted, livingEnemiesOf } from './side';
import type { Side } from './side';

/**
 * What single skills do beyond the common machinery (docs/SPIRIT.md S13): a line wave that sets off shockwaves, and the like.
 * The data of each lies in the gem (`SkillFx` in src/data/gems.ts).
 */

/** The type index a skill is mostly made of, for the picture of it. */
const mainType = (act: Action): number => profileElement(act.profile);

/**
 * A wave along the ground from the caster toward the target hits everything on its way; then a shockwave goes out, about each
 * enemy the wave struck (Rupture Line) or about the target (Cleansing Blaze), at a share of the damage. An enemy is hit at most once
 * by the shockwaves of a use, and not by them if the wave hit it.
 */
export function lineWave(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.wave!;
  const ang = Math.atan2(act.aimY - a.y, act.aimX - a.x);
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const len = spec.length * p.radiusMult;
  const wide = spec.width * p.radiusMult;
  const dtype = mainType(act);
  w.events.push({
    t: 'beam',
    x: a.x,
    y: a.y,
    x2: a.x + cos * len,
    y2: a.y + sin * len,
    dtype,
    width: wide,
    skill: p.skill.id,
  });
  const struck = new Set<number>();
  const landed: Actor[] = [];
  for (const e of enemiesOf(w, a)) {
    if (e.phaseT > 0) continue;
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const along = dx * cos + dy * sin;
    const side = Math.abs(-dx * sin + dy * cos);
    if (along < -e.r || along > len + e.r || side > wide / 2 + e.r) continue;
    if (a.side) a.side.lastOutcome = null;
    hit(w, a, e, p, act.hand, Math.hypot(dx, dy));
    struck.add(e.id);
    if (a.side?.lastOutcome === 'hit') landed.push(e);
  }
  if (spec.burst) {
    const r = spec.burst * p.radiusMult;
    w.events.push({ t: 'explode', x: act.aimX, y: act.aimY, r, dtype, skill: p.skill.id });
    for (const e of enemiesOf(w, a))
      if (!struck.has(e.id) && Math.hypot(e.x - act.aimX, e.y - act.aimY) <= r + e.r) {
        struck.add(e.id);
        hit(w, a, e, p, act.hand, Math.hypot(e.x - a.x, e.y - a.y));
      }
  }
  const q = scaleProfile(p, spec.shockMult / 100);
  const centres = spec.shockAt === 'target' ? [{ x: act.aimX, y: act.aimY }] : landed;
  const r = spec.shockRadius * p.radiusMult;
  for (const c of centres) {
    w.events.push({ t: 'explode', x: c.x, y: c.y, r, dtype, skill: p.skill.id });
    for (const e of enemiesOf(w, a))
      if (!struck.has(e.id) && Math.hypot(e.x - c.x, e.y - c.y) <= r + e.r) {
        struck.add(e.id);
        hit(w, a, e, q, act.hand, Math.hypot(e.x - a.x, e.y - a.y));
      }
  }
}

// ---- Spirit Saw: a projectile that turns toward enemies and puts a debuff on all about it

/** A projectile of a homing or debuff-carrying skill, once a step: it turns toward the nearest enemy ahead, and afflicts those about it. */
export function projectileFx(w: World, s: Side, pr: Projectile, dt: number): void {
  const sk = pr.profile.skill;
  if (sk.homing) {
    const heading = Math.atan2(pr.vy, pr.vx);
    let best: Actor | null = null;
    let bd = sk.homing.radius;
    for (const e of livingEnemiesOf(w, s.team)) {
      if (e.phaseT > 0 || pr.hitIds.includes(e.id)) continue;
      const d = Math.hypot(e.x - pr.x, e.y - pr.y);
      if (d >= bd) continue;
      // Only what lies ahead of it, within a quarter turn either side.
      let diff = Math.atan2(e.y - pr.y, e.x - pr.x) - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > Math.PI / 2) continue;
      bd = d;
      best = e;
    }
    if (best) {
      let diff = Math.atan2(best.y - pr.y, best.x - pr.x) - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-sk.homing.turn * dt, Math.min(sk.homing.turn * dt, diff));
      const speed = Math.hypot(pr.vx, pr.vy);
      pr.vx = Math.cos(heading + turn) * speed;
      pr.vy = Math.sin(heading + turn) * speed;
    }
  }
  // A drifting orb hurts what is about it every so often.
  if (sk.pulse) {
    pr.pulseT = (pr.pulseT ?? 0) - dt;
    if (pr.pulseT <= 0) {
      pr.pulseT += sk.pulse.interval;
      const r = sk.pulse.radius * pr.profile.radiusMult;
      w.events.push({
        t: 'explode',
        x: pr.x,
        y: pr.y,
        r,
        dtype: 1,
        skill: pr.profile.skill.id,
        pulse: true,
      });
      eachEnemy(w, s.team, (e) => {
        if (e.phaseT <= 0 && Math.hypot(e.x - pr.x, e.y - pr.y) <= r + e.r)
          hit(w, s.player, e, pr.profile, pr.hand, Math.hypot(e.x - s.player.x, e.y - s.player.y));
      });
    }
  }
  // A wanderer turns this way and that.
  if (sk.wander) {
    const heading = Math.atan2(pr.vy, pr.vx) + w.rngCombat.float(-1, 1) * sk.wander.turn * dt;
    const speed = Math.hypot(pr.vx, pr.vy);
    pr.vx = Math.cos(heading) * speed;
    pr.vy = Math.sin(heading) * speed;
    // It is gone once it has gone too far from the character.
    if (Math.hypot(pr.x - s.player.x, pr.y - s.player.y) > sk.wander.leash)
      pr.travelled = pr.maxRange;
  }
  const carried = pr.profile.skillDot?.spec.carried;
  if (carried)
    for (const e of livingEnemiesOf(w, s.team))
      if (Math.hypot(e.x - pr.x, e.y - pr.y) <= carried * pr.profile.radiusMult + e.r)
        applySkillDot(w, e, pr.profile, { by: s });
}

// ---- Charged Blow: a buff that stacks with hits, and beams while it lasts

/** A hit of the skill gives a stack of the buff: up to the most, each with its own time; at the most, the oldest is renewed. */
export function gainBeamStack(s: Side, p: SkillProfile): void {
  const spec = p.skill.beams;
  if (!spec) return;
  let st = s.staticFx;
  if (!st || st.key !== p.skill.id) st = s.staticFx = { key: p.skill.id, stacks: [], acc: 0 };
  if (st.stacks.length < spec.max) st.stacks.push(spec.seconds);
  else {
    let k = 0;
    for (let i = 1; i < st.stacks.length; i++) if (st.stacks[i] < st.stacks[k]) k = i;
    st.stacks[k] = spec.seconds;
  }
}

/** While the buff lasts, beams of lightning strike the enemies near the character, faster for each stack. */
function tickBeams(w: World, s: Side, dt: number): void {
  const st = s.staticFx;
  if (!st) return;
  let j = 0;
  for (const t of st.stacks) if (t - dt > 0) st.stacks[j++] = t - dt;
  st.stacks.length = j;
  if (j === 0) {
    s.staticFx = null;
    return;
  }
  const c = s.char.actives.find((x) => x.skill.id === st.key);
  if (!c || !c.usable || !s.player.alive) return;
  const base = s.char.profile(c, 0);
  const spec = base.skill.beams!;
  const interval = spec.interval / (1 + (spec.perStack / 100) * j);
  st.acc += dt;
  while (st.acc >= interval) {
    st.acc -= interval;
    pulseBeams(w, s, c, spec);
  }
}

type BeamSpec = NonNullable<SkillProfile['skill']['beams']>;

function pulseBeams(w: World, s: Side, c: SkillChoice, spec: BeamSpec): void {
  const p = s.player;
  const level = c.skill.level;
  const near = livingEnemiesOf(w, s.team)
    .filter((e) => e.phaseT <= 0)
    .map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) }))
    .sort((a, b) => a.d - b.d);
  if (near.length === 0) return;
  const prof = s.char.profile(c, playerConds(w, s, near[0].e));
  const reach = spec.radius * prof.radiusMult;
  const less = levelValue(p.moving ? spec.lessMoving : spec.lessStill, level);
  const q = scaleProfile(prof, 1 - less / 100);
  const count = Math.round(levelValue(spec.count, level));
  const picked = near.filter((n) => n.d <= reach + n.e.r).slice(0, count);
  s.inFx = true;
  const done = new Set(picked.map((n) => n.e.id));
  for (const n of picked) {
    w.events.push({ t: 'chain', from: p.id, to: n.e.id, dtype: 1 });
    hit(w, p, n.e, q, 0, n.d);
    // The beam leaps once more, to the nearest enemy it has not struck.
    let best: Actor | null = null;
    let bd = 3.5;
    for (const o of near) {
      if (done.has(o.e.id)) continue;
      const d = Math.hypot(o.e.x - n.e.x, o.e.y - n.e.y);
      if (d < bd) {
        bd = d;
        best = o.e;
      }
    }
    if (best) {
      done.add(best.id);
      w.events.push({ t: 'chain', from: n.e.id, to: best.id, dtype: 1 });
      hit(w, p, best, q, 0, Math.hypot(best.x - p.x, best.y - p.y));
    }
  }
  s.inFx = false;
}

// ---- Cinder Blow: a debuff that charges with hits and bursts

/** A hit of the skill puts a charge on the enemy (renewing the time); the most charges set it off at once. */
export function chargeEnemy(w: World, s: Side, dst: Actor, p: SkillProfile): void {
  const spec = p.skill.charge;
  if (!spec || !dst.alive) return;
  const st = (s.charged[dst.id] ??= { n: 0, t: 0, key: p.skill.id });
  st.n = Math.min(spec.max, st.n + 1);
  st.t = spec.seconds * p.skillDuration;
  if (st.n >= spec.max) detonate(w, s, dst);
}

/** The charged debuff goes off: an area about the enemy, hard for each charge it had. */
function detonate(w: World, s: Side, e: Actor): void {
  const st = s.charged[e.id];
  if (!st) return;
  delete s.charged[e.id];
  const c = s.char.actives.find((x) => x.skill.id === st.key);
  if (!c || !c.usable) return;
  const prof = s.char.profile(c, playerConds(w, s, e), flaskMask(s));
  const spec = prof.skill.charge!;
  const q = scaleProfile(prof, (st.n * spec.perCharge) / 100);
  const r = spec.radius * prof.radiusMult;
  w.events.push({ t: 'explode', x: e.x, y: e.y, r, dtype: mainTypeOf(prof), skill: prof.skill.id });
  s.inFx = true;
  if (e.alive) hit(w, s.player, e, q, 0, Math.hypot(e.x - s.player.x, e.y - s.player.y));
  eachEnemy(w, s.team, (o) => {
    if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) <= r + o.r)
      hit(w, s.player, o, q, 0, Math.hypot(o.x - s.player.x, o.y - s.player.y));
  });
  s.inFx = false;
}

const mainTypeOf = (p: SkillProfile): number => profileElement(p);

/** An enemy with the debuff dies: it goes off, and the body bursts for a share of its life as fire. */
export function chargedDeath(w: World, dead: Actor): void {
  const st = hunted(w, dead).side!.charged[dead.id];
  if (!st) return;
  const c = hunted(w, dead).side!.char.actives.find((x) => x.skill.id === st.key);
  const spec = c?.usable ? hunted(w, dead).side!.char.profile(c, 0).skill.charge : undefined;
  detonate(w, hunted(w, dead).side!, dead);
  if (spec) corpseBlast(w, hunted(w, dead).side!, dead, spec.deathPct, 'fire', spec.radius);
}

function tickCharged(w: World, s: Side, dt: number): void {
  for (const key in s.charged) {
    const id = Number(key);
    const st = s.charged[id];
    st.t -= dt;
    if (st.t > 0) continue;
    const e = actorById(w, id);
    if (e && e.alive) detonate(w, s, e);
    else delete s.charged[id];
  }
}

/** Every step: the buffs and debuffs the single skills keep. */
export function tickSkillFx(w: World, s: Side, dt: number): void {
  if (s.relicRegen.t > 0) tickRelicRegen(s, dt);
  if (s.shell) tickShell(w, s);
  if (s.staticFx) tickBeams(w, s, dt);
  if (s.char.frostSpec) tickFrostTrail(w, s, dt);
  if (s.virulence > 0) tickAgony(s, dt);
  tickSiphon(w, s, dt);
  if (s.minions.length > 0) tickBots(w, s, dt);
  if (s.vortex) tickVortex(w, s, dt);
  if (s.markers.length > 0) tickMarkers(w, s, dt);
  if (s.stormOrb) tickOrb(w, s, dt);
  if (s.fuses.length > 0) tickFuses(w, s, dt);
  if (s.spores.length > 0) tickSpores(w, s, dt);
  for (const _ in s.charged) {
    tickCharged(w, s, dt);
    break;
  }
}

// ---- Orbiting Blades: blades that orbit the caster and hit everything about it together

/** The radius of the ring now: the skill's, times its area, and wider for every blade. */
export function vortexRadius(s: Side): number {
  const v = s.vortex;
  const spec = v && s.char.actives.find((x) => x.skill.id === v.key)?.skill.vortex;
  if (!v || !spec) return 0;
  return spec.radius * v.mult * (1 + (spec.grow / 100) * v.blades.length);
}

/** A cast adds a blade (up to the most; at the most the oldest is replaced). */
export function addBlade(s: Side, p: SkillProfile): void {
  const spec = p.skill.vortex;
  if (!spec) return;
  let v = s.vortex;
  if (!v || v.key !== p.skill.id)
    v = s.vortex = { key: p.skill.id, blades: [], acc: 0, mult: p.radiusMult };
  v.mult = p.radiusMult;
  const t = spec.seconds * p.skillDuration;
  if (v.blades.length < spec.max) v.blades.push(t);
  else {
    let k = 0;
    for (let i = 1; i < v.blades.length; i++) if (v.blades[i] < v.blades[k]) k = i;
    v.blades[k] = t;
  }
}

function tickVortex(w: World, s: Side, dt: number): void {
  const v = s.vortex;
  if (!v) return;
  let j = 0;
  for (const t of v.blades) if (t - dt > 0) v.blades[j++] = t - dt;
  v.blades.length = j;
  if (j === 0) {
    s.vortex = null;
    return;
  }
  const c = s.char.actives.find((x) => x.skill.id === v.key);
  if (!c || !c.usable || !s.player.alive) return;
  const spec = c.skill.vortex!;
  // Each blade makes the round come sooner.
  const interval = spec.spin / (1 + (spec.hitRate / 100) * j);
  v.acc += dt;
  while (v.acc >= interval) {
    v.acc -= interval;
    const p = s.player;
    let near: Actor | null = null;
    let bd = Infinity;
    for (const e of livingEnemiesOf(w, s.team)) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) {
        bd = d;
        near = e;
      }
    }
    const base = s.char.profile(c, near ? playerConds(w, s, near) : 0);
    // Each blade: more damage and a better chance to crit, for the whole round.
    const q: SkillProfile = {
      ...base,
      hands: base.hands.map((h) => ({
        ...h,
        hitMult: h.hitMult * (1 + (spec.more / 100) * j),
        critChance: Math.min(1, h.critChance * (1 + (spec.crit / 100) * j)),
      })),
    };
    v.mult = base.radiusMult;
    const r = vortexRadius(s);
    w.events.push({
      t: 'explode',
      x: p.x,
      y: p.y,
      r,
      dtype: mainTypeOf(base),
      skill: base.skill.id,
    });
    eachEnemy(w, s.team, (e) => {
      if (e.phaseT <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= r + e.r)
        hit(w, p, e, q, 0, Math.hypot(e.x - p.x, e.y - p.y));
    });
  }
}

// ---- Skyfall: markers that all go off together

/** A cast sets a marker where it is aimed. */
export function placeMarker(w: World, s: Side, act: Action): void {
  const p = act.profile;
  const spec = p.skill.markers!;
  s.markers.push({ x: act.aimX, y: act.aimY, t: spec.delay, profile: p, hand: act.hand });
  w.events.push({ t: 'explode', x: act.aimX, y: act.aimY, r: 0.35, dtype: 1 });
}

function tickMarkers(w: World, s: Side, dt: number): void {
  let due = false;
  for (const m of s.markers) {
    m.t -= dt;
    if (m.t <= 0) due = true;
  }
  if (!due) return;
  // When one is struck, every marker is.
  const list = s.markers;
  s.markers = [];
  for (const m of list) {
    const r = m.profile.skill.markers!.radius * m.profile.radiusMult;
    w.events.push({
      t: 'explode',
      x: m.x,
      y: m.y,
      r,
      dtype: mainTypeOf(m.profile),
      skill: m.profile.skill.id,
    });
    eachEnemy(w, s.team, (e) => {
      if (e.phaseT <= 0 && Math.hypot(e.x - m.x, e.y - m.y) <= r + e.r)
        hit(w, s.player, e, m.profile, m.hand, Math.hypot(e.x - s.player.x, e.y - s.player.y));
    });
  }
}

// ---- Tempest Mote: an orb that strikes with lightning that splits

/** A cast puts an orb next to the character, in place of the one before. */
export function placeOrb(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.stormOrb!;
  const ang = Math.atan2(act.aimY - a.y, act.aimX - a.x);
  const spot = w.grid.collide(a.x + Math.cos(ang) * 0.9, a.y + Math.sin(ang) * 0.9, 0.3);
  // The new orb takes up where the old one was in its count to the next bolt.
  a.side!.stormOrb = {
    x: spot.x,
    y: spot.y,
    t: spec.seconds * p.skillDuration,
    acc: a.side!.stormOrb?.acc ?? 0,
    profile: p,
    hand: act.hand,
  };
  w.events.push({ t: 'explode', x: spot.x, y: spot.y, r: 0.5, dtype: 1 });
}

/** A bolt from the orb, or from the character who cast a lightning skill inside it: the nearest enemy, and others it splits to. */
function orbBolt(
  w: World,
  s: Side,
  fromX: number,
  fromY: number,
  orb: NonNullable<Side['stormOrb']>,
  from?: Actor,
): void {
  const p = orb.profile;
  const spec = p.skill.stormOrb!;
  const level = p.skill.level;
  const reach = spec.radius * p.radiusMult;
  const alive = livingEnemiesOf(w, s.team).filter((e) => e.phaseT <= 0);
  const first = alive
    .map((e) => ({ e, d: Math.hypot(e.x - fromX, e.y - fromY) }))
    .filter((n) => n.d <= reach + n.e.r)
    .sort((a, b) => a.d - b.d)[0];
  if (!first) return;
  const splits = Math.round(levelValue(spec.split, level));
  const rest = alive
    .filter((e) => e !== first.e)
    .map((e) => ({ e, d: Math.hypot(e.x - first.e.x, e.y - first.e.y) }))
    .filter((n) => n.d <= spec.reach)
    .sort((a, b) => a.d - b.d)
    .slice(0, splits);
  // The bolt leaves the orb (or the character) for the first enemy and splits from there to the others.
  const src = from ? { from: from.id } : { from: 0, at: { x: fromX, y: fromY } };
  w.events.push({ t: 'chain', ...src, to: first.e.id, dtype: 1 });
  for (const n of rest) w.events.push({ t: 'chain', from: first.e.id, to: n.e.id, dtype: 1 });
  for (const n of [first, ...rest])
    hit(w, s.player, n.e, p, orb.hand, Math.hypot(n.e.x - s.player.x, n.e.y - s.player.y));
}

function tickOrb(w: World, s: Side, dt: number): void {
  const o = s.stormOrb;
  if (!o) return;
  o.t -= dt;
  if (o.t <= 0) {
    s.stormOrb = null;
    return;
  }
  const spec = o.profile.skill.stormOrb!;
  // Quicker casting makes it strike sooner.
  const interval =
    levelValue(spec.interval, o.profile.skill.level) *
    (o.profile.useTime / Math.max(0.05, o.profile.skill.castTime));
  o.acc += dt;
  while (o.acc >= interval) {
    o.acc -= interval;
    orbBolt(w, s, o.x, o.y, o);
  }
}

/** A lightning skill cast inside the orb makes it strike once more, from where the character stands. */
export function orbAnswers(w: World, s: Side, p: SkillProfile): void {
  const o = s.stormOrb;
  if (!o || p.skill.id === o.profile.skill.id || !p.skill.tags.includes('lightning')) return;
  const r = o.profile.skill.stormOrb!.radius * o.profile.radiusMult;
  if (Math.hypot(s.player.x - o.x, s.player.y - o.y) > r) return;
  orbBolt(w, s, s.player.x, s.player.y, o, s.player);
}

// ---- Fuse Arrow: arrows that stick, and the first to explode takes the rest with it

/** An arrow has struck an enemy (or a wall, with `target` null): it sticks, and the fuse starts if none is burning there. */
export function stickArrow(s: Side, pr: Projectile, target: Actor | null): void {
  const p = pr.profile;
  const spec = p.skill.fuse!;
  const key = target ? target.id : 0;
  let f = key ? s.fuses.find((x) => x.target === key) : undefined;
  if (!f) {
    f = {
      target: key,
      x: target ? target.x : pr.x,
      y: target ? target.y : pr.y,
      t: spec.seconds * p.skillDuration,
      arrows: [],
    };
    s.fuses.push(f);
  }
  f.arrows.push({ profile: p, hand: pr.hand });
}

function tickFuses(w: World, s: Side, dt: number): void {
  let j = 0;
  for (const f of s.fuses) {
    f.t -= dt;
    if (f.t > 0) {
      s.fuses[j++] = f;
      continue;
    }
    const tgt = f.target ? actorById(w, f.target) : undefined;
    if (tgt && tgt.alive) {
      f.x = tgt.x;
      f.y = tgt.y;
    }
    const n = f.arrows.length;
    const p0 = f.arrows[0].profile;
    const spec = p0.skill.fuse!;
    // Each arrow in widens the blast and, for the ignite, makes it hit harder.
    const extra = Math.min(levelValue(spec.maxExtra, p0.skill.level), spec.radiusPer * (n - 1));
    const r = (spec.radius + extra) * p0.radiusMult;
    w.events.push({ t: 'explode', x: f.x, y: f.y, r, dtype: 3, skill: p0.skill.id });
    const grow = 1 + (spec.ignitePer / 100) * (n - 1);
    const hands = new Map<SkillProfile, SkillProfile>();
    for (const a of f.arrows) {
      let grown = hands.get(a.profile);
      if (!grown) {
        grown = {
          ...a.profile,
          hands: a.profile.hands.map((h) => ({
            ...h,
            ailChunks: h.ailChunks.map((c) => ({
              ...c,
              k: [c.k[0] * grow, c.k[1], c.k[2]] as [number, number, number],
            })),
          })),
        };
        hands.set(a.profile, grown);
      }
      const q = grown;
      eachEnemy(w, s.team, (e) => {
        if (e.phaseT <= 0 && Math.hypot(e.x - f.x, e.y - f.y) <= r + e.r)
          hit(w, s.player, e, q, a.hand, Math.hypot(e.x - s.player.x, e.y - s.player.y));
      });
    }
  }
  s.fuses.length = j;
}

// ---- Blight Hail: pods along the arrow's way that bloom into thorns

/** The released arrow leaves a pod for each stage along its path; each, a moment later, blooms into thorn arrows. */
export function scatterSpores(w: World, a: Actor, act: Action, stages: number): void {
  const p = act.profile;
  const spec = p.skill.sporePods;
  if (!spec || stages <= 0) return;
  const ang = Math.atan2(act.aimY - a.y, act.aimX - a.x);
  const far = Math.max(3, Math.min(9, Math.hypot(act.aimX - a.x, act.aimY - a.y) + 2));
  const q = scaleProfile(p, 1 - spec.less / 100);
  for (let i = 1; i <= stages; i++) {
    const d = (far * i) / (stages + 1);
    const spot = w.grid.collide(a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, 0.2);
    a.side!.spores.push({
      x: spot.x,
      y: spot.y,
      t: spec.delay,
      profile: q,
      hand: act.hand,
      arrows: spec.arrows,
      range: spec.range,
    });
    w.events.push({ t: 'explode', x: spot.x, y: spot.y, r: 0.3, dtype: 4 });
  }
}

function tickSpores(w: World, side: Side, dt: number): void {
  let j = 0;
  for (const s of side.spores) {
    s.t -= dt;
    if (s.t > 0) {
      side.spores[j++] = s;
      continue;
    }
    const phase = w.rngCombat.float(0, Math.PI * 2);
    // The thorns of one pod cannot hit the same enemy twice (those of different pods can).
    const hitIds: number[] = [];
    for (let i = 0; i < s.arrows; i++)
      launch(w, side.player, s.profile, s.hand, s.x, s.y, phase + (i / s.arrows) * Math.PI * 2, {
        hitIds,
        aimId: 0,
        range: s.range,
        pierce: 0,
      });
  }
  side.spores.length = j;
}

// ---- Rimeplate: the trail of chilled ground the character leaves while it moves

function tickFrostTrail(w: World, s: Side, dt: number): void {
  const fr = s.char.frostSpec;
  const p = s.player;
  if (!fr || !p.alive || !p.moving) return;
  s.trailT -= dt;
  if (s.trailT > 0) return;
  s.trailT = 0.4;
  const prof = s.char.profile(s.primary, 0);
  const q = { ...prof, chill: { ...prof.chill, effect: fr.slow / 100 } };
  s.fields.push({
    id: w.nextId++,
    owner: p.id,
    kind: 'chilling',
    x: p.x,
    y: p.y,
    r0: fr.radius,
    grow: 1,
    radius: fr.radius,
    t: fr.trail,
    total: fr.trail,
    profile: q,
    hand: 0,
    pulseT: 0,
    interval: 0.5,
    dps: 0,
    dtype: 2,
  });
}

/** An enemy that hits the character under Rimeplate is chilled a moment. */
export function frostBite(s: Side, attacker: Actor): void {
  const fr = s.char.frostSpec;
  if (!fr || attacker.team === s.team || attacker.def.cannotBeChilled) return;
  attacker.ail.chill = Math.max(attacker.ail.chill, fr.slow / 100);
  attacker.ail.chillT = Math.max(attacker.ail.chillT, fr.seconds);
}

// ---- Sour Herald: Virulence, and the crawler that follows it

/** A poison the character's hit put on an enemy while the herald stands: a point of Virulence, and the crawler if none lives. */
export function gainVirulence(w: World, s: Side): void {
  const ag = s.char.agonySpec;
  if (!ag || !s.player.alive) return;
  s.virulence = Math.min(ag.max, s.virulence + 1);
  if (s.minions.some((m) => m.kind === 'crawler' && m.alive)) return;
  const c = s.char.primary;
  const prof = s.char.profile(c, playerConds(w, s, null), flaskMask(s));
  const m = makeMinion(w, s, c, prof, 'crawler', s.player.x, s.player.y, {
    blowLevel: ag.level,
    seconds: undefined,
  });
  m.key = 'agony';
}

function tickAgony(s: Side, dt: number): void {
  const ag = s.char.agonySpec;
  if (s.virulence <= 0) return;
  if (!ag) {
    s.virulence = 0;
  } else {
    // The more it holds, the faster it goes.
    s.virulence = Math.max(0, s.virulence - (0.4 + 0.12 * s.virulence) * dt);
  }
  const n = Math.ceil(s.virulence);
  for (const m of s.minions)
    if (m.kind === 'crawler' && m.alive) {
      if (n <= 0) {
        // With no Virulence left, it is gone.
        m.alive = false;
        m.life = 0;
        continue;
      }
      // It cannot be hurt, and is as strong as the Virulence it follows.
      m.life = m.def.maxLife;
      m.dmg = 1 + (n * (ag?.dmgPer ?? 0)) / 100;
      m.speed = 1 + (n * (ag?.atkPer ?? 0)) / 100;
    }
}

// ---- Drain Trap: life and mana for the character from each enemy the beams hold

function tickSiphon(w: World, s: Side, dt: number): void {
  const p = s.player;
  if (!p.alive) return;
  for (const c of s.char.actives) {
    const sp = c.usable ? c.skill.siphon : undefined;
    if (!sp) continue;
    let n = 0;
    for (const e of livingEnemiesOf(w, s.team)) if (e.sdots.some((d) => d.src === c.skill.id)) n++;
    if (n === 0) continue;
    const lv = c.skill.level;
    const life = levelValue(sp.life, lv) + n * levelValue(sp.lifeEach, lv);
    const mana = levelValue(sp.mana, lv) + n * levelValue(sp.manaEach, lv);
    const l0 = p.life;
    const m0 = p.mana;
    // The siphon's life is replenish (src/sim/replenish.ts).
    p.life += replenish(p, Math.min(Math.max(0, lifeCap(p) - p.life), life * dt), c.skill.name);
    p.mana = Math.min(p.def.maxMana - s.char.reservedMana, p.mana + mana * dt);
    noteRecover(p, 'life', p.life - l0);
    noteRecover(p, 'mana', p.mana - m0);
  }
}

// ---- Skitterbots: their auras chill and shock the enemies near them

function tickBots(w: World, s: Side, dt: number): void {
  for (const m of s.minions) {
    if (!m.alive || !m.bot) continue;
    if ((m.botCd ?? 0) > 0) m.botCd = m.botCd! - dt;
    const sk = m.bot;
    for (const e of enemiesWithin(w, s.team, m.x, m.y, sk.radius, true)) {
      if (sk.kind === 'chill' && !e.def.cannotBeChilled) {
        e.ail.chill = Math.max(e.ail.chill, sk.v / 100);
        e.ail.chillT = Math.max(e.ail.chillT, 0.5);
      } else if (sk.kind === 'shock') {
        // (`sk.v` is a percent, `ail.shock` a fraction: the chill above divides too.)
        e.ail.shock = Math.max(e.ail.shock, sk.v / 100);
        e.ail.shockT = Math.max(e.ail.shockT, 0.5);
      }
    }
  }
}

// ---- Slag Carapace: a pool that takes the damage, and goes off as fire

type ShellSpec = NonNullable<
  Extract<NonNullable<SkillChoice['skill']['utility']>, { kind: 'buff' }>['shell']
>;

/**
 * The shell goes up: its pool is a share of the armour (the gem's armour counted), or a fixed size by level (measured against the
 * damage the character takes, so scaled in a duel like it), and it has not yet taken anything.
 */
export function startShell(
  s: Side,
  buff: BuffId,
  spec: ShellSpec,
  level: number,
  profile: SkillProfile,
): void {
  const pool =
    spec.capFlat !== undefined
      ? levelValue(spec.capFlat, level, true) * s.damageScale
      : Math.min(spec.capMax ?? Infinity, (s.player.def.armour * (spec.capPct ?? 0)) / 100);
  s.shell = {
    left: pool,
    taken: 0,
    absorb: spec.absorb / 100,
    reflect: spec.reflect === undefined ? 0 : levelValue(spec.reflect, level),
    radius: spec.radius ?? 0,
    buff,
    profile,
  };
}

/** Part of a hit goes into the shell: the share it takes, up to what is left of it. */
export function shellTakes(side: Side, total: number): number {
  const s = side.shell;
  if (!s || s.left <= 0) return 0;
  const taken = Math.min(s.left, total * s.absorb);
  s.left -= taken;
  // The pool is measured against the damage the character takes, scaled in a duel like its life (docs/DUEL.md 4.4); what the burst
  // gives back is of the damage as it was before the scale, which the burst is given when it lands. (`total` > 0 says the scale is not 0.)
  s.taken += taken / side.damageScale;
  return taken;
}

/** When the buff ends or the pool is spent, what the shell took goes out as fire to the enemies about. */
function tickShell(w: World, side: Side): void {
  const s = side.shell;
  if (!s) return;
  if (s.left > 0 && side.buffT[s.buff] > 0) return;
  side.shell = null;
  const dmg = (s.taken * s.reflect) / 100;
  if (dmg <= 0) return;
  const p = side.player;
  w.events.push({ t: 'explode', x: p.x, y: p.y, r: s.radius, dtype: 3 });
  eachEnemy(w, side.team, (e) => {
    if (e.phaseT <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= s.radius + e.r)
      rawHit(w, e, dmg, 3, side, 'Slag Carapace');
  });
}

// ---- Holy Relic: a nova when the character hits with an attack, and regeneration for those it helps

/** The character hit with an attack: a relic that stands sets off its nova (not more than once in its cooldown). */
export function relicNova(w: World, s: Side): void {
  const relic = s.minions.find((m) => m.kind === 'relic' && m.alive);
  if (!relic) return;
  const c = s.char.utilities.find((x) => x.key === relic.key);
  const u = c?.skill.utility;
  if (!c || u?.kind !== 'summon' || !u.relic) return;
  if (w.t - s.relicT < u.relic.cooldown) return;
  s.relicT = w.t;
  const spec = u.relic;
  const level = c.skill.level;
  const r = spec.radius * s.char.profile(c, 0).radiusMult;
  w.events.push({ t: 'explode', x: relic.x, y: relic.y, r, dtype: 0 });
  const own = u.hit === undefined ? undefined : levelValue(u.hit, level, true);
  const amount =
    (own ?? spellBaseDamage(relic.level) * (MINIONS.relic.nova ?? 0)) *
    relic.dmg *
    MINION_ENEMY_RES;
  eachEnemy(w, s.team, (e) => {
    if (e.phaseT <= 0 && Math.hypot(e.x - relic.x, e.y - relic.y) <= r + e.r)
      rawHit(w, e, amount, 0, s, 'Relic', 'minion');
  });
  // The nova mends only those it reaches: the character and the minions within its radius as it goes off.
  const reaches = (a: { x: number; y: number; r: number }) =>
    Math.hypot(a.x - relic.x, a.y - relic.y) <= r + a.r;
  const p = s.player;
  s.relicRegen = {
    name: c.skill.name,
    t: spec.seconds,
    me: reaches(p) ? levelValue(spec.regen, level) : 0,
    minions: levelValue(spec.minionRegen, level),
    reached: s.minions.filter((m) => m.alive && m !== relic && reaches(m)).map((m) => m.id),
  };
}

function tickRelicRegen(s: Side, dt: number): void {
  const g = s.relicRegen;
  g.t -= dt;
  const p = s.player;
  if (p.alive) {
    const l0 = p.life;
    p.life = Math.min(lifeCap(p), p.life + g.me * dt);
    noteRecover(p, 'life', p.life - l0);
    noteGain(p, g.name, p.life - l0);
  }
  for (const m of s.minions)
    if (m.alive && g.reached.includes(m.id))
      m.life = Math.min(m.def.maxLife, m.life + g.minions * dt);
}

// ---- Frost Ring: cast on the character's Glacier Dart projectiles

/** The spell is cast on the character's projectiles of the named skill, when there are any: a burst about each (up to the most). */
export function novaOnBolts(w: World, a: Actor, act: Action): boolean {
  const p = act.profile;
  const spec = p.skill.castOn!;
  const bolts = w.projectiles
    .filter((pr) => pr.owner === a.id && pr.profile.skill.id === spec.skill)
    .slice(0, spec.max);
  if (bolts.length === 0) return false;
  const b = p.skill.behaviour;
  const r = (b.kind === 'burst' ? b.radius : 2) * p.radiusMult * (1 - spec.areaLess / 100);
  const struck = new Set<number>();
  for (const pr of bolts) {
    w.events.push({
      t: 'explode',
      x: pr.x,
      y: pr.y,
      r,
      dtype: mainType(act),
      skill: p.skill.id,
    });
    for (const e of enemiesOf(w, a))
      if (!struck.has(e.id) && e.phaseT <= 0 && Math.hypot(e.x - pr.x, e.y - pr.y) <= r + e.r) {
        struck.add(e.id);
        hit(w, a, e, p, act.hand, Math.hypot(e.x - a.x, e.y - a.y));
      }
  }
  return true;
}

// ---- Mirror Quiver: a clone where the arrow ends

/** The arrow has ended: the character's clone stands there for a few seconds and fires with the character's bow. */
export function mirrorLanded(w: World, s: Side, pr: Projectile): void {
  const spec = pr.profile.skill.mirror;
  const c = s.char.actives.find((x) => x.skill.id === pr.profile.skill.id);
  if (!spec || !c) return;
  const m = summonAt(
    w,
    s,
    c,
    pr.profile,
    'clone',
    spec.seconds * pr.profile.skillDuration,
    pr.x,
    pr.y,
  );
  cloneOfPlayer(m, spec.more);
}

// ---- Rain of Steel: volleys that widen and weaken

/** The volleys land one after another, each a ring wider and weaker (and less likely to crit) than the one before, and a wave beyond it. */
export function fireVolleys(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.volleys!;
  const b = p.skill.behaviour;
  const r0 = (b.kind === 'burst' ? b.radius : 2) * p.radiusMult;
  const ang = Math.atan2(act.aimY - a.y, act.aimX - a.x);
  let along = 0;
  for (let k = 0; k <= spec.extra; k++) {
    const r = r0 * (1 + (spec.widen / 100) * k);
    const cx = act.aimX + Math.cos(ang) * along;
    const cy = act.aimY + Math.sin(ang) * along;
    // The next volley falls one width further on, so the waves meet.
    along += r * 0.9;
    const f = Math.pow(1 - spec.lessPer / 100, k);
    const q: SkillProfile = {
      ...p,
      hands: p.hands.map((h) => ({
        ...h,
        hitMult: h.hitMult * f,
        critChance: h.critChance * Math.max(0, 1 - (spec.critLessPer / 100) * k),
      })),
    };
    const spot = w.grid.collide(cx, cy, 0.3);
    a.side!.zones.push({
      id: w.nextId++,
      owner: a.id,
      profile: q,
      hand: act.hand,
      x: spot.x,
      y: spot.y,
      x2: undefined,
      y2: undefined,
      radius: r,
      delayT: spec.delay * k,
      interval: 1,
      pulseT: 0,
      pulsesLeft: 1,
      dtype: mainTypeOf(p),
    });
  }
}

// ---- Rime Drift: chilled ground that creeps toward enemies

/** The skull has burst: the chilled ground it leaves, at most so many patches at once. */
export function leaveCreeping(
  w: World,
  owner: Actor | undefined,
  pr: Projectile,
  x: number,
  y: number,
): void {
  const spec = pr.profile.skill.leaves;
  if (!spec || !owner || spec.creep === undefined) return;
  const mine = owner.side!.fields.filter(
    (f) => f.kind === 'chilling' && f.skill === pr.profile.skill.id,
  );
  if (spec.max && mine.length >= spec.max) {
    const oldest = mine.reduce((m, f) => (f.t < m.t ? f : m));
    owner.side!.fields.splice(owner.side!.fields.indexOf(oldest), 1);
  }
  const r = spec.radius * pr.profile.radiusMult;
  const t = spec.seconds * pr.profile.skillDuration;
  owner.side!.fields.push({
    id: w.nextId++,
    owner: owner.id,
    kind: 'chilling',
    x,
    y,
    r0: r,
    grow: spec.grow ?? 1,
    radius: r,
    t,
    total: t,
    profile: pr.profile,
    hand: pr.hand,
    pulseT: 0,
    interval: 0.5,
    dps: spec.dps ?? 0,
    dtype: 2,
    skill: pr.profile.skill.id,
    creep: spec.creep,
  });
}

/** Chilled ground of a team that creeps drifts toward the nearest enemy within reach: a monster, or the other side's character or minion. */
export function creepToward(w: World, team: number, f: Field, dt: number): void {
  let best: Actor | null = null;
  let bd = 7;
  for (const e of w.actors) {
    if (e.team === team || !e.alive || e.phaseT > 0) continue;
    const d = Math.hypot(e.x - f.x, e.y - f.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  for (const e of foeMinions(w, team)) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - f.x, e.y - f.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  if (!best || bd < 0.3) return;
  const step = Math.min(bd, (f.creep ?? 0) * dt);
  const spot = w.grid.collide(
    f.x + ((best.x - f.x) / bd) * step,
    f.y + ((best.y - f.y) / bd) * step,
    0.3,
  );
  f.x = spot.x;
  f.y = spot.y;
}
