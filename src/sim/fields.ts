import type { SkillProfile } from '../calc/skill';
import { profileElement } from '../calc/skillLook';
import { spellBaseDamage } from '../data/constants';
import type { ChargeKind } from '../calc/charges';
import { fallField, segmentDist } from './actions';
import { tickStanceStorm } from './stances';
import { corpseNear, takeCorpse } from './factions';
import { applySkillDot } from './skillDots';
import { applyStatus } from './statuses';
import { gainCharge } from './charges';
import { hit, lifeCap, rawHit } from './combat';
import { creepToward } from './skillFx';
import { noteRecover } from './recovery';
import { scaleProfile } from './shots';
import { FLOOR } from '../gen/labyrinth';
import { ICE } from './grid';
import { noteGain } from './ledger';
import type { Action, Actor, World } from './types';
import { enemiesWithin, hunted, livingEnemiesOf } from './side';
import type { Side } from './side';

/**
 * Lasting ground the player's skills leave, and the things that stand in the world and do their work from there
 * (docs/SPIRIT.md S6): consecrated ground (life back for the character in it, a better chance to crit what stands on it), chilling
 * ground that burns with cold and gives a Fervour charge to a kill inside it, a frost crystal that exposes what is near and then
 * bursts, a storm of bolts that follows the character, a wall of ice that blocks the way.
 */

export type FieldKind =
  | 'consecrated'
  | 'chilling'
  | 'caustic'
  | 'burning'
  | 'pod'
  | 'crystal'
  | 'storm'
  | 'wall'
  | 'orb'
  | 'zap'
  | 'trail'
  | 'ghost'
  | 'stanceStorm'
  | 'geyser'
  | 'smoke';

export type Field = {
  id: number;
  owner: number;
  kind: FieldKind;
  x: number;
  y: number;
  /** The radius it began with, how many times larger it ends, and the radius now. */
  r0: number;
  grow: number;
  radius: number;
  t: number;
  total: number;
  profile?: SkillProfile;
  hand: number;
  pulseT: number;
  /** A zap: the jumps it has made (it makes one for every jump its time holds). An illusion: the uses that fed it. */
  jumps?: number;
  uses?: number;
  interval: number;
  /** Chilling ground: the share of a hit it deals in a second. A storm: the damage of a bolt. */
  dps: number;
  killCharge?: { kind: ChargeKind; chance: number };
  /** A storm: the enemies it has struck lately (so none is struck twice within 0.4 s). */
  recent?: Map<number, number>;
  dtype: number;
  /** A wall: the tiles it holds shut. */
  tiles?: number[];
  /** An orb: the skill it belongs to, the stages built, and how fast they fade once the channel has ended. A zap: the place it jumps about. */
  skill?: string;
  /** A trail: the far end of the segment it lies along. A ghost: how far it has run. */
  x2?: number;
  y2?: number;
  moved?: number;
  /** Chilling ground that creeps toward the nearest enemy: tiles a second. */
  creep?: number;
  /** Chilling ground with no skill behind it (a flask's): the chill it applies. */
  chill?: number;
  /** A stanceStorm: the way it drifts, and the stance it was made in. */
  vx?: number;
  vy?: number;
  stance?: 'blood' | 'sand';
  stages?: number;
  decay?: number;
  tx?: number;
  ty?: number;
};

/**
 * The share of maximum life consecrated ground restores a second. 0.005 since 2026-11-05 (was 0.06; the owner, after the
 * leaderboard recovery audit): in line with the best life regeneration of the top builds, as the sustain pass cut regeneration.
 */
const REGEN_CONSECRATED = 0.005;
const CRIT_ON_CONSECRATED = 2;

const dominantType = (p: SkillProfile): number => profileElement(p);

/** A skill that leaves ground behind it does so where it lands. */
export function leaveGround(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.leaves;
  // Ground that creeps is left where the projectile bursts, not at the aim.
  if (!spec || !a.isPlayer || spec.creep !== undefined) return;
  const b = p.skill.behaviour;
  const atSelf = (b.kind === 'burst' && b.origin === 'self') || b.kind === 'melee';
  const x = atSelf ? a.x : act.aimX;
  const y = atSelf ? a.y : act.aimY;
  const r = spec.radius * p.radiusMult;
  a.side!.fields.push({
    id: w.nextId++,
    owner: a.id,
    kind: spec.kind,
    x,
    y,
    r0: r,
    grow: spec.grow ?? 1,
    radius: r,
    t: spec.seconds * p.skillDuration,
    total: spec.seconds * p.skillDuration,
    profile: p,
    hand: act.hand,
    pulseT: 0,
    interval: spec.kind === 'caustic' || spec.kind === 'burning' ? 0.25 : 0.5,
    dps: spec.dps ?? 0,
    killCharge: spec.killCharge,
    dtype: dominantType(p),
  });
  // (The burst the use made, and the shockwave, may already have marked this very ground.)
  const marked = w.events.some(
    (e) => e.t === 'explode' && Math.hypot(e.x - x, e.y - y) < 0.2 && Math.abs(e.r - r) < 0.05,
  );
  if (!marked) w.events.push({ t: 'explode', x, y, r, dtype: dominantType(p), skill: p.skill.id });
}

/** Arrows fall around the target and each leaves a spore pod (Venom Shower). */
export function placePods(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.pods!;
  const n = Math.max(1, p.projectiles);
  // More arrows spread the pods over a wider place rather than piling them up.
  const spread = spec.spread * Math.sqrt(n / 5) * p.radiusMult;
  for (let i = 0; i < n; i++) {
    const ang = w.rngTrig.float(0, Math.PI * 2);
    const d = spread * Math.sqrt(w.rngTrig.float(0, 1));
    const spot = w.grid.collide(act.aimX + Math.cos(ang) * d, act.aimY + Math.sin(ang) * d, 0.3);
    const r = spec.radius * p.radiusMult;
    // The arrow hits what is about the spot where it lands, and leaves its pod there (the pod bursts later).
    const landR = spec.burstRadius * p.radiusMult;
    for (const e of enemiesIn(w, a.team, spot.x, spot.y, landR))
      hit(w, a, e, p, act.hand, Math.hypot(e.x - a.x, e.y - a.y));
    a.side!.fields.push({
      id: w.nextId++,
      owner: a.id,
      kind: 'pod',
      x: spot.x,
      y: spot.y,
      r0: r,
      grow: 1,
      radius: r,
      t: spec.seconds * p.skillDuration,
      total: spec.seconds * p.skillDuration,
      profile: p,
      hand: act.hand,
      pulseT: 0,
      interval: 0.25,
      dps: 0,
      dtype: dominantType(p),
    });
  }
  w.events.push({
    t: 'explode',
    x: act.aimX,
    y: act.aimY,
    r: spread,
    dtype: dominantType(p),
    skill: p.skill.id,
    ...fallField(p.skill),
  });
}

/** A frost crystal: it stands for a moment, exposing what is near it, and bursts when its time is up. */
export function placeCrystal(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.crystal!;
  const r = spec.radius * p.radiusMult;
  a.side!.fields.push({
    id: w.nextId++,
    owner: a.id,
    kind: 'crystal',
    x: act.aimX,
    y: act.aimY,
    r0: r,
    grow: 1,
    radius: r,
    t: spec.seconds * p.skillDuration,
    total: spec.seconds * p.skillDuration,
    profile: p,
    hand: act.hand,
    pulseT: 0,
    interval: spec.interval,
    dps: 0,
    dtype: dominantType(p),
  });
}

/** A storm of bolts that follows the character (Storm Herald after a kill). */
export function startStorm(
  w: World,
  s: Side,
  seconds: number,
  interval: number,
  radius: number,
  effectiveness: number,
  dtype: number,
  /** The spell each bolt hits as; without it, a raw share of the curve at the area's level. */
  profile?: SkillProfile,
): void {
  const level = Math.max(1, Math.min(20, 1 + Math.floor(w.plan.areaLevel / 5)));
  s.fields.push({
    id: w.nextId++,
    owner: s.player.id,
    kind: 'storm',
    x: s.player.x,
    y: s.player.y,
    r0: radius,
    grow: 1,
    radius,
    t: seconds,
    total: seconds,
    hand: 0,
    pulseT: 0,
    interval,
    dps: (spellBaseDamage(level) * effectiveness) / 100,
    dtype,
    profile,
    recent: new Map(),
  });
}

/** An orb skill is used while channelling: a frost orb is made or fed, a storm orb is made at a spot near the target place. */
export function orbUse(w: World, a: Actor, act: Action, stage: number): void {
  const p = act.profile;
  const spec = p.skill.orb;
  if (!spec || !a.isPlayer) return;
  const dur = a.side!.char.db.mult('skillDuration');
  if (spec.kind === 'frost') {
    const total = spec.seconds * dur * (1 + (spec.secondsPerStage * stage) / 100);
    const have = a.side!.fields.find((f) => f.kind === 'orb' && f.skill === p.skill.id);
    if (have) {
      have.stages = stage;
      have.t = have.total = total;
      have.profile = p;
      have.decay = undefined;
      return;
    }
    a.side!.fields.push({
      id: w.nextId++,
      owner: a.id,
      kind: 'orb',
      x: a.x,
      y: a.y,
      r0: spec.radius * p.radiusMult,
      grow: 1,
      radius: spec.radius * p.radiusMult,
      t: total,
      total,
      profile: p,
      hand: act.hand,
      pulseT: 0.3,
      interval: spec.interval,
      dps: 0,
      dtype: dominantType(p),
      skill: p.skill.id,
      stages: stage,
    });
    return;
  }
  if (spec.kind === 'illusion') {
    let g = a.side!.fields.find((f) => f.kind === 'ghost' && f.skill === p.skill.id);
    if (!g) {
      const r = spec.radius * p.radiusMult;
      g = {
        id: w.nextId++,
        owner: a.id,
        kind: 'ghost',
        x: a.x,
        y: a.y,
        tx: act.aimX,
        ty: act.aimY,
        r0: r,
        grow: 1,
        radius: r,
        t: 60,
        total: 60,
        profile: p,
        hand: act.hand,
        pulseT: 0,
        interval: 1,
        dps: 0,
        dtype: dominantType(p),
        skill: p.skill.id,
        moved: 0,
        stages: 0,
      };
      a.side!.fields.push(g);
    }
    g.tx = act.aimX;
    g.ty = act.aimY;
    g.profile = p;
    const still =
      (g.moved ?? 0) >= spec.distance || Math.hypot((g.tx ?? 0) - g.x, (g.ty ?? 0) - g.y) < 0.3;
    // Stages are built only while the illusion still runs (the last wave grows with them); the waves come on as the channel does.
    if (!still) g.stages = (g.stages ?? 0) + 1;
    g.uses = (g.uses ?? 0) + 1;
    // A wave of damage for each so many uses, harder once the illusion has stopped.
    if (g.uses % spec.waveStages === 0) {
      // A wave is one hit of the skill (the reference game: only the final wave grows with the stages), more once the illusion has stopped.
      const q = scaleProfile(p, still ? 1 + spec.stillMore / 100 : 1);
      blast(w, a.side!, { ...g, profile: q }, g.x, g.y, g.radius);
    }
    return;
  }
  const ang = w.rngTrig.float(0, Math.PI * 2);
  const d = spec.spread * Math.sqrt(w.rngTrig.float(0, 1));
  const spot = w.grid.collide(act.aimX + Math.cos(ang) * d, act.aimY + Math.sin(ang) * d, 0.3);
  const total = spec.seconds * dur;
  a.side!.fields.push({
    id: w.nextId++,
    owner: a.id,
    kind: 'zap',
    x: spot.x,
    y: spot.y,
    tx: act.aimX,
    ty: act.aimY,
    r0: spec.radius * p.radiusMult,
    grow: 1,
    radius: spec.radius * p.radiusMult,
    t: total,
    total,
    profile: p,
    hand: act.hand,
    pulseT: spec.jump,
    interval: spec.jump,
    dps: 0,
    dtype: dominantType(p),
    skill: p.skill.id,
  });
}

/** The channel of a storm-orb skill ends: every orb that is left explodes, harder for each jump it still had. */
export function releaseZaps(w: World, s: Side, skill: string): void {
  const p = s.player;
  let j = 0;
  for (const f of s.fields) {
    if (f.kind !== 'zap' || f.skill !== skill || !f.profile) {
      s.fields[j++] = f;
      continue;
    }
    const spec = f.profile.skill.orb;
    if (spec?.kind !== 'zap') continue;
    const left = Math.max(0, Math.floor(f.t / spec.jump + 1e-6));
    const q = scaleProfile(f.profile, 1 + (spec.releaseMore * left) / 100);
    const r = spec.releaseRadius * f.profile.radiusMult;
    w.events.push({ t: 'explode', x: f.x, y: f.y, r, dtype: f.dtype, skill: f.profile.skill.id });
    for (const e of enemiesIn(w, s.team, f.x, f.y, r))
      hit(w, p, e, q, f.hand, Math.hypot(e.x - p.x, e.y - p.y));
  }
  s.fields.length = j;
}

/**
 * The channel of an illusion skill ends. Let go, the character joins the illusion and a last wave breaks there, harder for each
 * stage built; stunned or frozen, the illusion is just gone.
 */
export function releaseGhost(w: World, s: Side, skill: string, interrupted: boolean): void {
  const i = s.fields.findIndex((f) => f.kind === 'ghost' && f.skill === skill);
  if (i < 0) return;
  const g = s.fields[i];
  s.fields.splice(i, 1);
  const spec = g.profile?.skill.orb;
  if (interrupted || spec?.kind !== 'illusion' || !g.profile) return;
  const a = s.player;
  const spot = w.grid.collide(g.x, g.y, a.r);
  w.events.push({ t: 'blink', id: a.id, x: a.x, y: a.y, end: false });
  a.x = spot.x;
  a.y = spot.y;
  w.events.push({ t: 'blink', id: a.id, x: a.x, y: a.y, end: true });
  const f = (spec.finalPerStage * (g.stages ?? 0)) / 100;
  blast(w, s, { ...g, profile: scaleProfile(g.profile, f) }, a.x, a.y, g.radius * 1.3);
}

/**
 * Pyre Burst: the corpse nearest the target bursts for a share of its life as fire, and becomes a geyser that sends projectiles
 * down about it for a while. Three at most; the oldest gives way. With no corpse nothing happens.
 */
export function placeGeyser(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.geyser;
  if (!spec || !a.isPlayer) return;
  const corpse = corpseNear(w, act.aimX, act.aimY, 6);
  if (!corpse) return;
  takeCorpse(w, corpse);
  const r = spec.explodeRadius * p.radiusMult;
  w.events.push({ t: 'explode', x: corpse.x, y: corpse.y, r, dtype: 3, skill: p.skill.id });
  for (const e of enemiesIn(w, a.team, corpse.x, corpse.y, r))
    rawHit(w, e, (corpse.life * spec.explodePct) / 100, 3, a.side!, 'Corpse');
  const mine = a.side!.fields.filter((f) => f.kind === 'geyser');
  if (mine.length >= spec.max) {
    const oldest = mine.reduce((x, y) => (x.t < y.t ? x : y));
    a.side!.fields.splice(a.side!.fields.indexOf(oldest), 1);
  }
  const reach = spec.radius * p.radiusMult;
  a.side!.fields.push({
    id: w.nextId++,
    owner: a.id,
    kind: 'geyser',
    x: corpse.x,
    y: corpse.y,
    r0: reach,
    grow: 1,
    radius: reach,
    t: spec.seconds * p.skillDuration,
    total: spec.seconds,
    profile: p,
    hand: act.hand,
    pulseT: spec.interval,
    interval: spec.interval,
    dps: 0,
    dtype: dominantType(p),
  });
}

/** Blasts at a spot: the enemies in its radius are hit. */
function blast(
  w: World,
  s: Side,
  f: Pick<Field, 'dtype' | 'profile' | 'hand'>,
  x: number,
  y: number,
  r: number,
  pulse = false,
): void {
  const p = s.player;
  w.events.push({
    t: 'explode',
    x,
    y,
    r,
    dtype: f.dtype,
    skill: f.profile?.skill.id,
    ...(pulse ? { pulse: true } : {}),
  });
  for (const e of enemiesIn(w, s.team, x, y, r))
    hit(w, p, e, f.profile!, f.hand, Math.hypot(e.x - p.x, e.y - p.y));
}

/** A blast thrown from above that has not landed yet (a shard of a frost orb): it goes off where it lands, `at` seconds in. */
export type PendingBlast = {
  at: number;
  x: number;
  y: number;
  r: number;
  profile: SkillProfile;
  hand: number;
  dtype: number;
};

/** A shard of ice flies from the orb to its spot in this long, in seconds: further spots take longer. */
const SHARD_FLIGHT = { min: 0.15, max: 0.25, perTile: 0.03 };
/** How high over the character the orb hangs, in pixels on the screen (the renderer draws it there). */
const ORB_HEIGHT = 26;
/** How high a geyser throws its fire from, in the same pixels. */
const GEYSER_HEIGHT = 40;

/**
 * Throw a blast from a point `high` pixels up to a spot on the ground. The shard flies (the renderer draws it, from the event) and
 * the blast goes off where it lands, a moment later. The spot is fixed at the throw.
 */
function throwBlast(
  w: World,
  s: Side,
  f: Field,
  from: { x: number; y: number },
  high: number,
  x: number,
  y: number,
  r: number,
): void {
  const dur = Math.max(
    SHARD_FLIGHT.min,
    Math.min(
      SHARD_FLIGHT.max,
      SHARD_FLIGHT.min + SHARD_FLIGHT.perTile * Math.hypot(x - from.x, y - from.y),
    ),
  );
  w.events.push({
    t: 'hurl',
    x: from.x,
    y: from.y,
    x2: x,
    y2: y,
    dur,
    high,
    dtype: f.dtype,
  });
  s.lobbed.push({ at: w.t + dur, x, y, r, profile: f.profile!, hand: f.hand, dtype: f.dtype });
}

/** The shards in the air whose time has come land and burst. */
export function tickLobbed(w: World, s: Side): void {
  if (s.lobbed.length === 0) return;
  let j = 0;
  for (const b of s.lobbed) {
    if (b.at > w.t) {
      s.lobbed[j++] = b;
      continue;
    }
    // The orb may have gone since the throw: the shard lands all the same.
    if (!s.player.alive) continue;
    blast(w, s, b, b.x, b.y, b.r, true);
  }
  s.lobbed.length = j;
}

/** One run of a frost orb: a volley of ice thrown from the orb onto the ground near the character, where the enemies are. */
function volley(w: World, s: Side, f: Field): void {
  const spec = f.profile!.skill.orb;
  if (spec?.kind !== 'frost') return;
  const p = s.player;
  const near = enemiesIn(w, s.team, p.x, p.y, spec.range);
  for (let i = 0; i < spec.count; i++) {
    let x: number;
    let y: number;
    if (near.length) {
      const e = near[w.rngTrig.int(0, near.length - 1)];
      x = e.x + w.rngTrig.float(-0.6, 0.6);
      y = e.y + w.rngTrig.float(-0.6, 0.6);
    } else {
      const ang = w.rngTrig.float(0, Math.PI * 2);
      const d = spec.range * Math.sqrt(w.rngTrig.float(0, 1)) * 0.6;
      x = p.x + Math.cos(ang) * d;
      y = p.y + Math.sin(ang) * d;
    }
    throwBlast(w, s, f, p, ORB_HEIGHT, x, y, f.radius);
  }
}

function enemiesIn(w: World, team: number, x: number, y: number, r: number): Actor[] {
  return enemiesWithin(w, team, x, y, r, true);
}

/** Whether a point is on consecrated ground of the player's. */
export function consecratedAt(s: Side, x: number, y: number): boolean {
  for (const f of s.fields)
    if (f.kind === 'consecrated' && Math.hypot(x - f.x, y - f.y) <= f.radius) return true;
  return false;
}

/** An enemy dies on chilling ground that gives charges: roll the chance. */
export function fieldKill(w: World, dead: Actor): void {
  for (const f of hunted(w, dead).side!.fields)
    if (
      f.killCharge &&
      Math.hypot(dead.x - f.x, dead.y - f.y) <= f.radius + dead.r &&
      w.rngTrig.chance(f.killCharge.chance / 100)
    )
      gainCharge(w, hunted(w, dead).side!, f.killCharge.kind);
}

/** Run the fields: they pulse, they grow, they end. */
export function tickFields(w: World, s: Side, dt: number): void {
  if (s.fields.length === 0) return;
  const p = s.player;
  let j = 0;
  for (const f of s.fields) {
    f.t -= dt;
    f.radius = f.r0 * (1 + (f.grow - 1) * (1 - Math.max(0, f.t) / f.total));
    if (f.kind === 'storm') {
      f.x = p.x;
      f.y = p.y;
    }
    if (f.creep) creepToward(w, s.team, f, dt);
    if (f.kind === 'orb') {
      f.x = p.x;
      f.y = p.y;
      // Stages hold while the channel goes on and then fade over what is left of the orb's time.
      const live = s.channel?.key === f.skill;
      if (live) f.stages = s.channel!.stage;
      else {
        f.decay ??= (f.stages ?? 0) / Math.max(0.5, f.t);
        f.stages = Math.max(0, (f.stages ?? 0) - f.decay * dt);
      }
      const spec = f.profile!.skill.orb;
      if (spec?.kind === 'frost') {
        // Cast speed quickens the volleys too.
        const cast = (f.profile!.skill.castTime ?? 0.5) / Math.max(0.05, f.profile!.useTime);
        const rate =
          (1 + (spec.speedPerStage * (f.stages ?? 0)) / 100) *
          (live ? 1 + spec.channelMore / 100 : 1) *
          cast;
        f.pulseT -= dt * rate;
        if (f.pulseT <= 0) {
          f.pulseT += spec.interval;
          volley(w, s, f);
        }
      }
      if (f.t > 0) s.fields[j++] = f;
      continue;
    }
    if (f.kind === 'ghost') {
      const spec = f.profile!.skill.orb;
      if (spec?.kind !== 'illusion' || s.channel?.key !== f.skill) continue;
      // It runs ahead toward the target place, faster than the character, and stops where it has run far enough.
      const dx = (f.tx ?? f.x) - f.x;
      const dy = (f.ty ?? f.y) - f.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(
        d,
        p.def.moveSpeed * spec.speed * dt,
        Math.max(0, spec.distance - (f.moved ?? 0)),
      );
      if (step > 1e-6) {
        const spot = w.grid.collide(f.x + (dx / d) * step, f.y + (dy / d) * step, 0.3);
        f.moved = (f.moved ?? 0) + Math.hypot(spot.x - f.x, spot.y - f.y);
        f.x = spot.x;
        f.y = spot.y;
      }
      s.fields[j++] = f;
      continue;
    }
    if (f.kind === 'geyser') {
      // One projectile after another comes down somewhere about the geyser, and bursts.
      const spec = f.profile!.skill.geyser!;
      f.pulseT -= dt;
      while (f.pulseT <= 0) {
        f.pulseT += f.interval;
        const ang = w.rngTrig.float(0, Math.PI * 2);
        const d = f.radius * Math.sqrt(w.rngTrig.float(0, 1));
        // Fire is thrown up out of the geyser and comes down on the spot.
        throwBlast(
          w,
          s,
          f,
          f,
          GEYSER_HEIGHT,
          f.x + Math.cos(ang) * d,
          f.y + Math.sin(ang) * d,
          spec.blast * f.profile!.radiusMult,
        );
      }
      if (f.t > 0) s.fields[j++] = f;
      continue;
    }
    if (f.kind === 'stanceStorm') {
      tickStanceStorm(w, s, f, dt);
      if (f.t > 0) s.fields[j++] = f;
      continue;
    }
    if (f.kind === 'trail') {
      f.pulseT -= dt;
      if (f.pulseT <= 0 && f.t > 0) {
        f.pulseT += f.interval;
        for (const e of livingEnemiesOf(w, s.team))
          if (e.phaseT <= 0 && segmentDist(e.x, e.y, f.x, f.y, f.x2!, f.y2!) <= f.radius + e.r)
            applySkillDot(w, e, f.profile!, { seconds: 0.5, by: s });
      }
      if (f.t > 0) s.fields[j++] = f;
      continue;
    }
    if (f.kind === 'zap') {
      f.pulseT -= dt;
      // The jump that falls due as the orb's time ends still comes: an orb blasts at every jump of its life.
      const most = Math.floor(f.total / f.interval + 1e-6);
      if (f.pulseT <= 1e-6 && (f.jumps ?? 0) < most) {
        f.pulseT += f.interval;
        f.jumps = (f.jumps ?? 0) + 1;
        const spec = f.profile!.skill.orb;
        if (spec?.kind === 'zap') {
          // It jumps to a new spot near the target place and blasts there.
          const ang = w.rngTrig.float(0, Math.PI * 2);
          const d = spec.spread * Math.sqrt(w.rngTrig.float(0, 1));
          const spot = w.grid.collide(f.tx! + Math.cos(ang) * d, f.ty! + Math.sin(ang) * d, 0.3);
          f.x = spot.x;
          f.y = spot.y;
          blast(w, s, f, f.x, f.y, f.radius, true);
        }
      }
      if (f.t > 0 || (f.jumps ?? 0) < most) s.fields[j++] = f;
      continue;
    }
    f.pulseT -= dt;
    const pulse = f.pulseT <= 0;
    if (pulse) f.pulseT += f.interval;
    if (f.kind === 'consecrated') {
      if (p.alive && Math.hypot(p.x - f.x, p.y - f.y) <= f.radius + p.r) {
        const l0 = p.life;
        p.life = Math.min(lifeCap(p), p.life + p.def.maxLife * REGEN_CONSECRATED * dt);
        noteRecover(p, 'life', p.life - l0);
        noteGain(p, 'Consecrated ground', p.life - l0);
      }
    } else if (f.kind === 'pod' && f.profile) {
      const spec = f.profile.skill.pods!;
      if (pulse)
        for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius)) {
          // Each pod puts its own on the enemy: the pods about it add up.
          applySkillDot(w, e, f.profile, { seconds: 0.5, by: s, source: f.id });
          // Each pod that reaches it slows it a little, up to a limit.
          const reached = s.fields.filter(
            (o) => o.kind === 'pod' && Math.hypot(e.x - o.x, e.y - o.y) <= o.radius + e.r,
          ).length;
          applyStatus(w, e, 'hinder', {
            seconds: 0.5,
            v: Math.min(spec.slowMax, spec.slow * reached),
          });
        }
      if (f.t <= 0) {
        const r = spec.burstRadius * f.profile.radiusMult;
        w.events.push({
          t: 'explode',
          x: f.x,
          y: f.y,
          r,
          dtype: f.dtype,
          skill: f.profile.skill.id,
        });
        for (const e of enemiesIn(w, s.team, f.x, f.y, r))
          hit(w, p, e, f.profile, f.hand, Math.hypot(e.x - p.x, e.y - p.y));
      }
    } else if ((f.kind === 'caustic' || f.kind === 'burning') && pulse && f.profile) {
      // Caustic (or burning) ground renews the debuff of whoever stands in it, in short spans: patches do not add up.
      for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius))
        applySkillDot(w, e, f.profile, { seconds: 0.5, by: s });
    } else if (f.kind === 'chilling' && pulse && f.dps <= 0) {
      // Chilled ground chills what stands on it; a skill's own (Sudden Frost) also renews its damage over time on it, one patch
      // at a time however many overlap. Without one (Rime Step, a flask's) it only chills.
      const effect = f.profile?.chill.effect ?? f.chill ?? 0;
      for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius)) {
        if (f.profile?.skillDot?.spec.ground)
          applySkillDot(w, e, f.profile, { seconds: 0.5, by: s });
        if (e.def.cannotBeChilled || effect <= 0) continue;
        e.ail.chill = Math.max(e.ail.chill, effect);
        e.ail.chillT = Math.max(e.ail.chillT, f.interval * 2);
        if (f.profile?.chillTaken)
          applyStatus(w, e, 'rimed', { seconds: f.interval * 2, v: e.ail.chill * 100 });
      }
    } else if (f.kind === 'chilling' && pulse && f.profile) {
      // Chilled ground that hurts: one patch of a skill at a time on an enemy, however many overlap (as a damage over time).
      const q = scaleProfile(f.profile, f.dps * f.interval);
      const id = f.profile.skill.id;
      for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius)) {
        const at = (e.groundAt ??= {});
        if (w.t - (at[id] ?? -Infinity) < f.interval - 1e-6) continue;
        at[id] = w.t;
        hit(w, p, e, q, f.hand, Math.hypot(e.x - p.x, e.y - p.y));
      }
    } else if (f.kind === 'smoke' && pulse) {
      // Smoke blinds what stands in it.
      for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius))
        applyStatus(w, e, 'blind', { seconds: f.interval * 2, v: f.dps });
    } else if (f.kind === 'crystal' && f.profile) {
      const spec = f.profile.skill.crystal!;
      if (pulse)
        for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius)) {
          applyStatus(w, e, 'exposedCold', { seconds: spec.debuffSeconds, v: spec.exposure });
          applyStatus(w, e, 'regenLess', { seconds: spec.debuffSeconds, v: spec.regenLess });
        }
      if (f.t <= 0) {
        w.events.push({
          t: 'explode',
          x: f.x,
          y: f.y,
          r: f.radius,
          dtype: f.dtype,
          skill: f.profile.skill.id,
        });
        for (const e of enemiesIn(w, s.team, f.x, f.y, f.radius))
          hit(w, p, e, f.profile, f.hand, Math.hypot(e.x - p.x, e.y - p.y));
      }
    } else if (f.kind === 'storm' && pulse && f.recent) {
      const near = enemiesIn(w, s.team, p.x, p.y, f.radius).filter(
        (e) => (f.recent!.get(e.id) ?? -1) < w.t - 0.4,
      );
      if (near.length) {
        const e = near[w.rngTrig.int(0, near.length - 1)];
        f.recent.set(e.id, w.t);
        w.events.push({
          t: 'beam',
          x: e.x,
          y: e.y - 3,
          x2: e.x,
          y2: e.y,
          dtype: f.dtype,
          skill: f.profile?.skill.id,
        });
        if (f.profile) hit(w, p, e, f.profile, 0, Math.hypot(e.x - p.x, e.y - p.y));
        else rawHit(w, e, f.dps * (0.5 + w.rngTrig.float(0, 1)), f.dtype, s, 'Herald');
      }
    }
    if (f.t > 0) s.fields[j++] = f;
    else if (f.kind === 'wall') endWall(w, f);
  }
  s.fields.length = j;
}

// ---- walls

/** Half the width of the band a wall hurts when it goes up: the blocks stand a tile wide, and the line wanders across a tile. */
export const WALL_HALF = 0.75;

/** Raise a wall of ice: the tiles across the way become wall, and what stands there is pushed back. */
export function raiseWall(w: World, a: Actor, act: Action): void {
  const p = act.profile;
  const spec = p.skill.wall!;
  const len = spec.length * p.radiusMult;
  const ang = Math.atan2(act.aimY - a.y, act.aimX - a.x) + Math.PI / 2;
  const tiles: number[] = [];
  const steps = Math.max(1, Math.round(len / 0.5));
  // A fixed training dummy keeps its tile (it cannot be moved, and walled in it could not be seen); every other body is moved clear below.
  const fixedOn = (tx: number, ty: number) =>
    w.actors.some(
      (e) => e.alive && e.dummy && e.stationary && Math.floor(e.x) === tx && Math.floor(e.y) === ty,
    );
  const add = (tx: number, ty: number) => {
    const idx = ty * w.grid.w + tx;
    if (!tiles.includes(idx) && w.grid.tiles[idx] === FLOOR && !fixedOn(tx, ty)) tiles.push(idx);
  };
  let prevX = NaN;
  let prevY = NaN;
  for (let i = 0; i <= steps; i++) {
    const off = (i / steps - 0.5) * len;
    const tx = Math.floor(act.aimX + Math.cos(ang) * off);
    const ty = Math.floor(act.aimY + Math.sin(ang) * off);
    // A line that steps across a corner would leave a gap between two tiles that only touch there: close it.
    if (tx !== prevX && ty !== prevY && !Number.isNaN(prevX)) {
      if (w.grid.tiles[prevY * w.grid.w + tx] === FLOOR) add(tx, prevY);
      else add(prevX, ty);
    }
    add(tx, ty);
    prevX = tx;
    prevY = ty;
  }
  // Blocks rise where the ground is open (not where the last wall still stands); the rise hurts along the whole line either way.
  if (tiles.length > 0) {
    for (const idx of tiles) w.grid.tiles[idx] = ICE;
    w.grid.refreshOpen();
  }
  const f: Field = {
    id: w.nextId++,
    owner: a.id,
    kind: 'wall',
    x: act.aimX,
    y: act.aimY,
    r0: len / 2,
    grow: 1,
    radius: len / 2,
    t: spec.seconds * p.skillDuration,
    total: spec.seconds * p.skillDuration,
    profile: p,
    hand: act.hand,
    pulseT: 0,
    interval: 1,
    dps: 0,
    dtype: dominantType(p),
    tiles,
  };
  // The band the wall hurts, outlined (the renderer draws the wall itself, tile by tile, from the field).
  const ex = Math.cos(ang) * (len / 2);
  const ey = Math.sin(ang) * (len / 2);
  w.events.push({
    t: 'explode',
    x: act.aimX,
    y: act.aimY,
    r: WALL_HALF,
    dtype: f.dtype,
    strip: [act.aimX - ex, act.aimY - ey, act.aimX + ex, act.aimY + ey],
  });
  // What stood on the line of blocks takes the hit (a band the width of the blocks, along the whole wall), and is thrown back from it.
  const p1x = act.aimX - ex;
  const p1y = act.aimY - ey;
  const p2x = act.aimX + ex;
  const p2y = act.aimY + ey;
  const onWall = enemiesIn(w, a.team, act.aimX, act.aimY, len / 2 + WALL_HALF + 1).filter(
    (e) => segmentDist(e.x, e.y, p1x, p1y, p2x, p2y) <= WALL_HALF + e.r,
  );
  for (const e of onWall) hit(w, a, e, p, act.hand, Math.hypot(e.x - a.x, e.y - a.y));
  // Every body the rise moves (an enemy thrown back from the line, and whatever still touches the ice: the character, a minion) is
  // set down only where it stands whole on floor, reached in a straight line over floor or ice: never in rock, from where it would
  // be rescued far off and put down (`tickStranded`). It goes to the side it stood on (on the line itself, the character's side),
  // an enemy thrown back as near the full push as there is room for; the other side only when its own has none. One with no room
  // on either side keeps its ground, and the ice under it gives way.
  const px = Math.cos(ang - Math.PI / 2);
  const py = Math.sin(ang - Math.PI / 2);
  const touches = (x: number, y: number, r: number, test: (tx: number, ty: number) => boolean) => {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++)
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
        const cx = Math.max(tx, Math.min(x, tx + 1));
        const cy = Math.max(ty, Math.min(y, ty + 1));
        if ((x - cx) ** 2 + (y - cy) ** 2 < r * r && test(tx, ty)) return true;
      }
    return false;
  };
  const inIce = (e: Actor) =>
    touches(e.x, e.y, e.r, (tx, ty) => tiles.includes(ty * w.grid.w + tx));
  const fits = (x: number, y: number, r: number) =>
    !touches(x, y, r, (tx, ty) => !w.grid.isFloor(tx, ty));
  const overRock = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (let i = 1; i <= n; i++) {
      const tx = Math.floor(x0 + ((x1 - x0) * i) / n);
      const ty = Math.floor(y0 + ((y1 - y0) * i) / n);
      if (!w.grid.seeThrough(tx, ty)) return true;
    }
    return false;
  };
  const thrown = new Set(onWall.map((e) => e.id));
  for (const e of w.actors) {
    // A training dummy that is fixed (src/sim/dummy.ts) stands fast, as it does against a knockback.
    if (!e.alive || (e.dummy && e.stationary)) continue;
    const push = thrown.has(e.id) ? spec.push : 0;
    if (push === 0 && !inIce(e)) continue;
    const across = (e.x - act.aimX) * px + (e.y - act.aimY) * py;
    const toCaster = (a.x - act.aimX) * px + (a.y - act.aimY) * py;
    const side = Math.sign(across) || Math.sign(toCaster) || 1;
    // Where it would go on a side, as near `want` tiles from the line as fits.
    const place = (dir: number, want: number): { x: number; y: number } | null => {
      let best: { x: number; y: number; off: number } | null = null;
      for (let d = 0; d <= want + 3; d += 0.25) {
        const x = e.x + px * (dir * d - across);
        const y = e.y + py * (dir * d - across);
        if (!fits(x, y, e.r) || overRock(e.x, e.y, x, y)) continue;
        const off = Math.abs(d - want);
        if (!best || off < best.off) best = { x, y, off };
      }
      return best;
    };
    const spot = place(side, Math.abs(across) + push) ?? place(-side, 0);
    if (spot) {
      e.x = spot.x;
      e.y = spot.y;
    } else {
      for (let i = tiles.length - 1; i >= 0; i--) {
        const tx = tiles[i] % w.grid.w;
        const ty = (tiles[i] - tx) / w.grid.w;
        if (touches(e.x, e.y, e.r, (x, y) => x === tx && y === ty)) {
          w.grid.tiles[tiles[i]] = FLOOR;
          tiles.splice(i, 1);
        }
      }
    }
  }
  w.grid.refreshOpen();
  if (tiles.length > 0) a.side!.fields.push(f);
}

function endWall(w: World, f: Field): void {
  // A tile goes back to floor only while it is still this wall's ice.
  for (const idx of f.tiles ?? []) if (w.grid.tiles[idx] === ICE) w.grid.tiles[idx] = FLOOR;
  w.grid.refreshOpen();
}

export { CRIT_ON_CONSECRATED };
