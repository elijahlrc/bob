import { levelValue } from '../calc/gems';
import { summonHit } from '../calc/minionDps';
import type { SkillChoice } from '../calc/character';
import type { Defence } from '../calc/combat';
import { minionBody } from '../calc/minion';
import type { SkillProfile } from '../calc/skill';
import { MINIONS, type MinionDef, type MinionId } from '../data/minions';
import { MONSTER_TYPES, type MonsterTypeId } from '../data/monsters';
import { newActor } from './actor';
import { lifeCap, rawHit, tickActor } from './combat';
import { hasRelic } from '../calc/relics';
import { TITHE_EXPIRED, TITHE_SLAIN } from '../data/runRewards';
import { noteRecover } from './recovery';
import { takeCorpse, type Corpse } from './factions';
import { auraNow, minionStrike, refreshMinionDef } from './minionFx';
import type { MinionSup } from './minionSup';
import { noteGain } from './ledger';
import type { Actor, World } from './types';
import { livingEnemiesOf } from './side';
import type { Side } from './side';

/**
 * Minions in the sim (COVERAGE C6, made mortal afterwards): see src/data/minions.ts. A minion is an actor of the
 * player's side that is kept in `w.minions`, not in `w.actors`: it has life and defences, and enemy attacks, projectiles
 * and area effects can hit and kill it. It follows the player, runs at the nearest enemy and strikes it; a time-limited
 * one ends when its time is up, and a fallen one is summoned again when the skill is cast again.
 */
export type Minion = Actor & {
  /** The summoning skill (its choice key). */
  key: string;
  kind: MinionId;
  /** Seconds left; Infinity until the map ends. */
  t: number;
  atkT: number;
  /** The level its blows are read at (the summoning gem's, or a spectre's), and the multipliers of the minion modifiers. */
  level: number;
  dmg: number;
  speed: number;
  /** Volatile Servants: it has burst already. */
  boomed?: boolean;
  /** A spectre: the kind of monster it was. */
  mtype?: MonsterTypeId;
  /** An animated weapon or a Guardian: what each blow deals before the minion modifiers, and how often it strikes. */
  fixedHit?: number;
  fixedRate?: number;
  /** What the supports of its skill give it. */
  sup: MinionSup;
  /** A Skitterbot: the aura it carries, and the seconds before it may set off a trap or mine again. */
  bot?: { kind: 'chill' | 'shock'; v: number; radius: number };
  botCd?: number;
  /** Warding Pack: it stays near the character, goes for the enemies near it, and hits those harder. */
  defensive?: boolean;
  nearMore?: number;
  /** A golem: the added physical damage it gives the other minions, and how much harder it hits for each of them near. */
  golem?: { min: number; max: number; perNearby: number; cap: number };
  /** Its defence before the offering, the supports and the gear, and the signature of what it has now. */
  bodyDef?: Defence;
  defKey?: string;
};

const SEEK = 14;
/** Volatile Servants: the share of life at which a minion bursts, and how far the burst reaches (tiles). */
const LOW_LIFE = 0.2;
const BURST_RADIUS = 2.5;
const FOLLOW = 3.5;
const FOLLOW_CLOSE = 2;
const DEFEND = 6;
const TELEPORT = 20;

/** The numbers of a minion's blows: its kind's, or, for a spectre, those of the monster it was. */
function statsOf(m: Minion): MinionDef {
  const base = MINIONS[m.kind];
  if (!m.mtype) return base;
  const t = MONSTER_TYPES[m.mtype];
  return {
    ...base,
    dmg: t.dmgMult,
    rate: 1 / Math.max(0.3, t.attackTime),
    reach: t.attack === 'melee' ? t.range + 0.3 : Math.min(8, t.range),
    speed: Math.max(2.5, Math.min(5, t.speed)),
    ranged: t.attack !== 'melee',
    r: t.radius,
  };
}

export function minionCount(s: Side, key: string): number {
  let n = 0;
  for (const m of s.minions) if (m.key === key && m.alive) n++;
  return n;
}

/** How many minions a summon skill keeps standing. */
export function summonCount(c: SkillChoice, prof: SkillProfile): number {
  const u = c.skill.utility;
  if (u?.kind !== 'summon') return 0;
  // A spectre: one at first, a second from the thirteenth level of the gem.
  if (u.corpse) return Math.max(1, (c.skill.level >= 13 ? 2 : 1) + prof.minionCount);
  return Math.max(1, Math.round(levelValue(u.count, c.skill.level)) + prof.minionCount);
}

/** Seconds a summon skill waits after a cast before it can be cast again. */
export function summonRespawn(c: SkillChoice): number {
  const u = c.skill.utility;
  if (u?.kind !== 'summon') return 1;
  // One that adds a minion a cast is cast again as soon as it can be.
  return u.perCast === undefined ? MINIONS[u.minion].respawn : 0;
}

type Make = {
  /** The level its body is made at (the map's by default) and the level its blows are read at (the gem's by default). */
  bodyLevel?: number;
  blowLevel?: number;
  lifeMult?: number;
  seconds?: number;
  mtype?: MonsterTypeId;
  r?: number;
  name?: string;
};

/** A minion of a skill, put down at a spot with the numbers of the skill's modifiers and supports. */
export function makeMinion(
  w: World,
  s: Side,
  c: SkillChoice,
  prof: SkillProfile,
  kind: MinionId,
  x: number,
  y: number,
  o: Make = {},
): Minion {
  const def = MINIONS[kind];
  const body = minionBody(
    kind,
    o.bodyLevel ?? w.plan.areaLevel,
    prof.minionLife * (o.lifeMult ?? 1),
    prof.minionTaken,
    prof.minionRegen,
    prof.minionPhysReduction,
    prof.minionBlock,
  );
  const r = o.r ?? def.r;
  const spot = w.grid.collide(x, y, r);
  const m = newActor(w.nextId++, false, spot.x, spot.y, r) as Minion;
  m.team = s.team;
  m.side = s;
  m.def = body.def;
  m.bodyDef = body.def;
  m.life = body.life;
  m.name = o.name ?? def.name;
  m.rarity = 'normal';
  m.noReward = true;
  // Always awake, so nothing treats it as a sleeping monster.
  m.state = 'chase';
  m.key = c.key;
  m.kind = kind;
  m.mtype = o.mtype;
  m.t = o.seconds === undefined ? Infinity : o.seconds * prof.skillDuration;
  m.atkT = 0;
  m.level = o.blowLevel ?? c.skill.curveLevel;
  // A gem that names its minion's strike (the reference's at its level) gives it that, not the curve's.
  const su = c.skill.utility;
  if (su?.kind === 'summon' && !MINIONS[kind].nova) {
    const own = summonHit(su, c.skill.level);
    if (own !== undefined) m.fixedHit = own;
  }
  m.dmg = prof.minionDamage;
  m.speed = prof.minionSpeed;
  m.sup = prof.minionSup;
  m.botCd = 0;
  m.defensive = prof.minionDefensive;
  m.nearMore = prof.minionNearMore;
  s.minions.push(m);
  w.events.push({ t: 'summon', id: m.id });
  refreshMinionDef(m, auraNow(s));
  return m;
}

/** The summon lands: the skill's minions that stand are renewed, and new ones fill the places of those that fell. */
export function summonMinions(w: World, s: Side, c: SkillChoice, prof: SkillProfile): void {
  const u = c.skill.utility;
  if (u?.kind !== 'summon') return;
  const cap = summonCount(c, prof);
  const have = minionCount(s, c.key);
  const seconds = u.seconds === undefined ? Infinity : u.seconds * prof.skillDuration;
  // A skill that adds a few each cast (Call Furies) leaves the ones standing their own time; the others renew theirs.
  const n = u.perCast === undefined ? cap : Math.min(cap, have + u.perCast);
  if (u.perCast === undefined)
    for (const m of s.minions) if (m.key === c.key && m.alive) m.t = seconds;
  const p = s.player;
  // The ring starts east on a map, as it always has. Where there are several sides it starts where the character faces (toward
  // the other one), so that two mirror characters get mirror minions: with a fixed east the one standing east had its first minion
  // behind it, where its own body held it (docs/DUEL.md 8.2, the symmetry test).
  const ang0 = w.sides.length > 1 ? p.facing : 0;
  for (let i = have; i < n; i++) {
    const ang = ang0 + (i / n) * Math.PI * 2;
    const g = u.golem;
    const m = makeMinion(
      w,
      s,
      c,
      prof,
      u.minion,
      p.x + Math.cos(ang) * 1.2,
      p.y + Math.sin(ang) * 1.2,
      {
        seconds: u.seconds,
        lifeMult: g ? 1 + levelValue(g.life, c.skill.level) / 100 : 1,
      },
    );
    if (u.skitter)
      m.bot = {
        kind: i % 2 === 0 ? 'chill' : 'shock',
        v: levelValue(i % 2 === 0 ? u.skitter.chill : u.skitter.shock, c.skill.level),
        radius: u.skitter.radius,
      };
    if (g)
      m.golem = {
        min: levelValue(g.addMin, c.skill.level),
        max: levelValue(g.addMax, c.skill.level),
        perNearby: g.perNearby,
        cap: g.cap,
      };
  }
}

/** Raise the corpse as a spectre: the monster it was, at the gem's level, with the minion modifiers of the skill. */
export function raiseSpectre(
  w: World,
  s: Side,
  c: SkillChoice,
  prof: SkillProfile,
  corpse: Corpse,
): void {
  const u = c.skill.utility;
  if (u?.kind !== 'summon' || !u.corpse) return;
  takeCorpse(w, corpse);
  const t = MONSTER_TYPES[corpse.spec.type];
  const level = Math.round(levelValue(u.corpse.level, c.skill.level));
  makeMinion(w, s, c, prof, u.minion, corpse.x, corpse.y, {
    bodyLevel: level,
    blowLevel: level,
    lifeMult: t.lifeMult,
    mtype: corpse.spec.type,
    r: t.radius,
    name: corpse.name,
  });
}

/** One minion put down at a spot (the clone a Shadow Quiver leaves where the character stood). */
export function summonAt(
  w: World,
  s: Side,
  c: SkillChoice,
  prof: SkillProfile,
  kind: MinionId,
  seconds: number,
  x: number,
  y: number,
): Minion {
  return makeMinion(w, s, c, prof, kind, x, y, { seconds });
}

/**
 * A clone of the character fights with the character's weapon: its blows are the weapon's damage (flat parts and all), at the
 * weapon's speed, and a share more (Mirror Quiver, Shadow Quiver: 75% more).
 */
export function cloneOfPlayer(m: Minion, morePct: number): void {
  const hand = m.side!.char.hands[0];
  if (!hand) return;
  let sum = 0;
  for (const [a, b] of hand.flats) sum += (a + b) / 2;
  m.fixedHit = sum * (1 + morePct / 100);
  m.fixedRate = hand.aps;
}

function step(w: World, m: Minion, tx: number, ty: number, dt: number, speed: number): void {
  const d = Math.hypot(tx - m.x, ty - m.y);
  if (d < 1e-6 || speed <= 0) return;
  const len = Math.min(d, speed * dt);
  const spot = w.grid.collide(m.x + ((tx - m.x) / d) * len, m.y + ((ty - m.y) / d) * len, m.r);
  m.x = spot.x;
  m.y = spot.y;
  m.moving = true;
}

/** Tithe of the Servants (an attribute relic): a minion gone heals its owner a share of its own maximum life. */
function tithe(s: Side, m: Minion, share: number): void {
  const p = s.player;
  if (!p.alive || !hasRelic(s.build, 'servantsTithe')) return;
  const l0 = p.life;
  p.life = Math.min(lifeCap(p), p.life + m.def.maxLife * share);
  noteRecover(p, 'life', p.life - l0);
  noteGain(p, 'Tithe of the Servants', p.life - l0);
}

export function tickMinions(w: World, s: Side, dt: number): void {
  if (s.minions.length === 0) return;
  const p = s.player;
  // What the minions go for: the awake monsters, and the other sides' characters and minions (a character's `state` is never
  // set: 'idle' is a sleeping monster's).
  const foes = livingEnemiesOf(w, s.team).filter(
    (e) => e.phaseT <= 0 && (e.isPlayer || e.state !== 'idle'),
  );
  const unstable = s.char.db.flag('minionInstability');
  const aura = auraNow(s);
  let j = 0;
  for (const m of s.minions) {
    m.t -= dt;
    if (!m.alive || m.t <= 0) {
      tithe(s, m, m.alive ? TITHE_EXPIRED : TITHE_SLAIN);
      continue;
    }
    // The offering, the golem and the supports show in its defence.
    refreshMinionDef(m, aura);
    // Damage over time, regeneration and ailment timers.
    tickActor(w, m, dt);
    if (!m.alive) {
      tithe(s, m, TITHE_SLAIN);
      continue;
    }
    // Volatile Servants: at low life a minion bursts for a third of its life as fire, once.
    if (unstable && !m.boomed && m.life <= m.def.maxLife * LOW_LIFE) {
      m.boomed = true;
      for (const e of foes)
        if (e.alive && Math.hypot(e.x - m.x, e.y - m.y) <= BURST_RADIUS + e.r)
          rawHit(w, e, m.def.maxLife / 3, 3, s, 'Minion burst', 'minion');
      w.events.push({ t: 'explode', x: m.x, y: m.y, r: BURST_RADIUS, dtype: 3 });
    }
    s.minions[j++] = m;
    const def = statsOf(m);
    m.moving = false;
    m.atkT -= dt;
    if (m.kind !== 'decoy' && Math.hypot(p.x - m.x, p.y - m.y) > TELEPORT) {
      m.x = p.x;
      m.y = p.y;
    }
    // A stunned or frozen minion does nothing; a chilled one is slow.
    if (m.stunT > 0 || m.ail.freezeT > 0) continue;
    let best = null as (typeof foes)[number] | null;
    let bd = SEEK;
    for (const e of foes) {
      // A defensive minion goes only for what is near its owner.
      if (m.defensive && Math.hypot(e.x - p.x, e.y - p.y) > DEFEND) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d < bd) {
        best = e;
        bd = d;
      }
    }
    const speed = def.speed * m.speed * (1 + aura.move / 100) * (1 - m.ail.chill);
    if (!best) {
      if (Math.hypot(p.x - m.x, p.y - m.y) > (m.defensive ? FOLLOW_CLOSE : FOLLOW))
        step(w, m, p.x, p.y, dt, speed);
      continue;
    }
    m.facing = Math.atan2(best.y - m.y, best.x - m.x);
    if (bd > def.reach + best.r) {
      step(w, m, best.x, best.y, dt, speed);
      continue;
    }
    if (m.atkT > 0 || def.dmg <= 0) continue;
    m.atkT = 1 / ((m.fixedRate ?? def.rate) * m.speed * (1 + aura.atk / 100) * (1 - m.ail.chill));
    minionStrike(w, m, def, best, foes, aura);
  }
  s.minions.length = j;
}
