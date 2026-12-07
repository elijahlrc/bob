import { clamp } from '../core/math';
import {
  BASE_CRIT_MULTI,
  BLEED_DURATION,
  CHILL_DURATION,
  DUAL_WIELD_MORE_APS,
  IMPALE_HITS,
  IMPALE_MAX,
  IMPALE_SHARE,
  IGNITE_DURATION,
  POISON_DURATION,
  SHOCK_DURATION,
} from '../data/constants';
import type { ModCtx, ModDB } from '../mods/modDb';
import {
  DAMAGE_TYPES,
  tagBit,
  tagMask,
  type DamageType,
  type Mod,
  type SkillTag,
  type StatId,
  maskAnd,
  maskOr,
} from '../mods/types';
import type { DotSpec } from '../data/gems';
import { levelValue, type SkillDef } from './gems';
import { projectileBase } from './reach';
import {
  FLEE_CHANCE,
  STATUSES,
  STATUS_IDS,
  statusChance,
  statusExtra,
  statusMagnitude,
  statusSeconds,
  type StatusId,
} from '../data/statuses';

/** A status a hit of a skill can inflict: how likely, how long, and how strong. */
export type StatusRoll = { id: StatusId; chance: number; seconds: number; v: number; x: number };

export const PHYS = 0;
export const LIGHT = 1;
export const COLD = 2;
export const FIRE = 3;
export const CHAOS = 4;
const NT = DAMAGE_TYPES.length;

/** A weapon resolved with its local mods. `flats[t]` = [min, max] for damage type index t. */
export type HandStats = {
  flats: [number, number][];
  aps: number;
  /** Percent. */
  crit: number;
  range: number;
  tags: SkillTag[];
  /** Local accuracy added by this weapon. */
  accuracy?: number;
};

/** A damage chunk: type index, ancestry bitmask, and a range. */
export type Chunk = { type: number; anc: number; min: number; max: number };

/**
 * A chunk's base damage before scaling, with the multiplier each damaging ailment applies to it. Ailments are
 * calculated from base damage separately from hits: attack, spell, melee, projectile, area and weapon modifiers never
 * reach them, only damage-over-time, ailment-tagged, damage-type and generic ones (as in the reference game; the mechanics audit).
 */
export type AilChunk = {
  type: number;
  min: number;
  max: number;
  /** Multipliers for ignite, bleed and poison (damage modifiers and the damage over time multiplier). */
  k: [number, number, number];
};

export type HandProfile = {
  /** Post-scaling ranges (step 4): the hit's damage "H" before crit and mitigation. */
  chunks: Chunk[];
  /** The same chunks as damaging ailments see them (parallel to `chunks`). */
  ailChunks: AilChunk[];
  /** Extra multiplier on hit damage only (mods tagged 'hit'). */
  hitMult: number;
  critChance: number;
  critMulti: number;
  accuracy: number;
  /** Seconds per use with this hand (before action-speed modifiers). */
  time: number;
  range: number;
};

export type AilmentSpec = { chance: number; dur: number };

/** A skill's own damage over time (docs/SPIRIT.md S7): what it deals a second once the character's modifiers are on it, and how long. */
export type SkillDotProfile = { spec: DotSpec; type: number; dps: number; seconds: number };

export type SkillProfile = {
  skill: SkillDef;
  /**
   * What a strike sends out after it (bolts, blades, balls, an element's follow-up) hits with: the skill without its melee tags,
   * so melee bonuses do not reach it (Character.profile). `followShare` is its hit over the strike's, for the sheet.
   */
  followUp?: SkillProfile;
  followShare?: number;
  /** A slam's aftershock, with the physical damage it adds of its own, and its hit over the slam's (Character.profile). */
  quake?: SkillProfile;
  quakeShare?: number;
  isAttack: boolean;
  tagMask: number;
  hands: HandProfile[];
  /** Average seconds per use. */
  useTime: number;
  /** Extra times the skill fires after each use (Echoing Cast): a use lands 1 + repeats times. A fraction is a chance (the sim rolls it). */
  repeats: number;
  /** Times one use hits a target that stays put: more than one for a zone that pulses (rain, a cloud). */
  pulses: number;
  /** Seconds between the pulses of a ground skill, at its level and (for a tower trap) its cast speed. */
  zoneInterval: number;
  /** What the character's minion modifiers do to minions this skill summons: damage and speed multipliers, extra minions. */
  minionDamage: number;
  /** Multiplier on how long a deployable, a timed minion or a zone lasts. */
  skillDuration: number;
  minionSpeed: number;
  /** Multipliers on their life and on the damage they take. */
  minionLife: number;
  minionTaken: number;
  /** Percent of its life a minion mends each second (minions have none of their own). */
  minionRegen: number;
  /** Percent of physical damage reduction and chance to block that the minions have. */
  minionPhysReduction: number;
  minionBlock: number;
  minionCount: number;
  /** What supports give the minions of the skill: resistances, elemental damage, exposure, a burning aura and the burn they take. */
  minionSup: {
    res: number;
    maxRes: number;
    eleMore: number;
    exposure: number;
    burn: number;
    selfBurn: number;
  };
  /** How many totems or brands can stand, or traps or mines go off, at once (1 and the support mods). */
  deployCount: number;
  /** Extra totems, traps or mines a use puts down on average, by chance (Double Set). */
  deployExtra: number;
  /** Traps and mines land at random over a wide place instead of in a tight ring (Snare Cluster). */
  deployScatter: boolean;
  cost: number;
  /** Ignite: `max` ignites can burn at once (the strongest count); `speed` makes them deal their damage faster. */
  ignite: AilmentSpec & { max: number; speed: number };
  bleed: AilmentSpec & { speed: number };
  poison: AilmentSpec & { speed: number };
  /** Percent off the fire resistance of an enemy that the skill ignites (Tinderbox). */
  igniteResShift: number;
  /** Percent more melee damage at point blank, falling to none at five tiles (Knife Range). */
  closeCombat: number;
  /** Every third use is a Ruthless Blow: percent more melee and bleed damage, and a stun of this many seconds. */
  ruthless: { more: number; bleed: number; stun: number } | null;
  /** The strike also hits this many other enemies near it at once (Echoing Blow). */
  extraTargets: number;
  /** A spell also lands on the ground before and behind the target (Flanking Cast). */
  cascade: boolean;
  /** Melee repeats go to random enemies, each with more damage than the one before, and share one critical roll (Triple Cadence). */
  multistrike: { ramp: number } | null;
  /** Each cast builds a stack: percent more area damage and less area for each (Swelling Blast). */
  intensify: { more: number; area: number; max: number } | null;
  /** The spell gains a seal while idle, and a cast spends them as repeats at this much less damage (Double Release). */
  unleash: { every: number; less: number } | null;
  /** A hit calls a mirage archer for some seconds that uses the skill at less damage and speed (Twin Shadow). */
  mirage: { less: number; slow: number; seconds: number } | null;
  /** A melee hit triggers a shockwave of so much of the base attack damage, with its own cooldown (Shattering Blows). */
  shockwave: { mult: number; cooldown: number } | null;
  /** Seconds of stun a hit gives an enemy on full life, always (Skyfall Leap); 0 for none. */
  stunFull: number;
  /** Mana the supported skills must spend for Arcane Tide, and 0 for a support that does not count it. */
  surgeThreshold: number;
  /** The skill's cooldown recovery speed, with its supports'. */
  cooldownRecovery: number;
  /** Enemies struck are thrown back this many tiles. */
  knockback: number;
  /** Percent more damage at the greatest distance (of the shot, or of the charge when `travel`), growing with the distance up to `dist` tiles. */
  distMore: { more: number; dist: number; travel: boolean } | null;
  /** Every third use freezes as if it dealt this percent more damage. */
  freezeThird: number;
  /** A frozen enemy on less than a third of its life is shattered by a hit. */
  shatter: boolean;
  /** Charged Breath: seconds of channelling before the Infusion, and the percent less damage taken from matching hits while channelling. */
  infuse: { after: number; barrier: number } | null;
  /** The minions of the skill stay near the character and do more damage to the enemies near it (Warding Pack). */
  minionDefensive: boolean;
  minionNearMore: number;
  /** The mana the supported skills may spend before the Inspiration charges are lost (0: none). */
  inspire: number;
  /** The share of the damage dealt of each type that is leeched as energy shield. */
  leechEs: number[];
  /** A Ruthless Blow stuns for this long (set on the blow's profile). */
  stunFixed?: number;
  /** Damage over time the skill inflicts as a debuff of its own, and Decay's flat damage over time on every hit. */
  skillDot: SkillDotProfile | null;
  decay: { dps: number; seconds: number } | null;
  /** More damage with hits for each poison on the target, in percent, up to this many poisons (Foul Brew). */
  perPoison: { per: number; max: number } | null;
  /** The tiles around an afflicted enemy to which its ignite, and its other elemental ailments, spread. */
  spreadAil: { ignite: number; ele: number };
  /** Seconds a support makes what the skill puts down stand (Blastchain and Heavy Charge: five). */
  deploySeconds: number;
  /** Percent more damage for each mine that has gone off before in the sequence (Chained Charges). */
  mineChain: number;
  /** The percent chance to deal double damage that each mine adds to hits against enemies near it (Heavy Charge). */
  mineDouble: number;
  /** Chance (fraction) that a hit deals double damage. */
  doubleChance: number;
  /** Percentage points (fraction) taken off the physical damage reduction of what the skill hits. */
  enemyPhysRed: number;
  /** The share (fraction) by which the skill lowers the chance of what it hits to block. */
  enemyBlockLess: number;
  /** The statuses a hit of the skill can inflict (docs/SPIRIT.md S3), with their chances, lengths and magnitudes. */
  statuses: StatusRoll[];
  /** How the projectiles go: one after another, each able to hit the same enemy, side by side, down in a ring, scattering, forking. */
  projMode: {
    sequential: boolean;
    shotgun: boolean;
    parallel: boolean;
    nova: boolean;
    tornado: boolean;
    fork: boolean;
  };
  /** Chance (fraction) that a hit exposes the enemy to the element it took the most damage from. */
  exposure: number;
  /** Chance (fraction) that a hit makes a monster flee. */
  fleeChance: number;
  shock: { chance: number; effect: number; dur: number };
  chill: { effect: number; dur: number };
  freeze: { chance: number; dur: number };
  cannotInflictEle: boolean;
  /**
   * Impale: the chance a hit impales, the share of its physical damage each impale records, how many hits each lasts, and
   * how many can be on one target (as in the reference game).
   */
  impale: { chance: number; share: number; hits: number; max: number };
  /** A hit that leaves the target at 10% life or less kills it. */
  culling: boolean;
  /** Damage types (indices) that can inflict each ailment: its own, plus any a rule allows. */
  ailmentFrom: { ignite: number[]; shock: number[]; chill: number[]; freeze: number[] };
  alwaysFreezeOnCrit: boolean;
  /** An enemy the skill chills takes more cold damage, as much as it is slowed (Deep Chill). */
  chillTaken: boolean;
  /** Leech from critical strikes is instant. */
  instantLeechOnCrit: boolean;
  /** All leech from this skill's hits is instant. */
  instantLeechAlways: boolean;
  /** Extra reach of melee skills, in tiles. */
  rangeBonus: number;
  /** How far a projectile flies at most, in tiles (Arrows at the Throat); 0 for no limit. */
  projRangeCap: number;
  /** Mods of the skill and its supports that give charges, buffs, rage or recovery on events (set by the Character). */
  gains: Mod[];
  leechLife: number[];
  leechMana: number[];
  lifeOnHit: number;
  manaOnHit: number;
  /** Energy shield gained for each hit. */
  esOnHit: number;
  /** Fraction of the target's armour this skill ignores (Sundering monsters). */
  armourIgnore: number;
  /** Percent of the target's maximum mana each hit drains (Siphoning monsters). */
  manaDrain: number;
  stunDamageMult: number;
  enemyStunThreshRed: number;
  stunDurMult: number;
  pen: number[];
  projectiles: number;
  pierce: number;
  chains: number;
  radiusMult: number;
  projSpeedMult: number;
  alwaysHit: boolean;
  closeQuarters: boolean;
  /** The tree's Long Shot: projectile attacks hit up to this much harder at eight tiles, and a fifth softer point blank. */
  farShot: number;
  overload: boolean;
  cruelAgony: boolean;
  woundDance: boolean;
  prismaticBalance: boolean;
  /** Sweep while dual wielding: each use hits with both weapons. */
  bothHands: boolean;
};

export type ProfileInput = {
  skill: SkillDef;
  /** Global mods plus the skill's and its supports' mods. */
  db: ModDB;
  /** Attacks: [main] or [main, off]. Spells: []. */
  hands: HandStats[];
  /** Tags contributed by the loadout ('dualWield', 'shield'). */
  extraTags: SkillTag[];
  costMult: number;
  conds: number;
  statValue: (s: StatId) => number;
};

const DOT_TAGS = tagBit('dot');
/** How long Decay lasts, in seconds (the reference game: eight). */
const DECAY_SECONDS = 8;
/** Skills that are put down or summoned rather than used by the character. */
const DEPLOYED_TAGS = tagMask(['totem', 'trap', 'mine', 'brand', 'minion']);

/**
 * The keywords of a skill that reach the damage of its ailments (as in the reference game): what kind of skill it is, the element it is, and
 * what it is put down or summoned as. The modifiers that scale hits (attack, spell, melee, projectile, area, and the
 * weapon held) are not among them; "ailment damage while wielding a sword" is a condition instead.
 */
const AILMENT_KEYWORDS = tagMask([
  'attackSkill',
  'totem',
  'trap',
  'mine',
  'brand',
  'minion',
  'aura',
  'curse',
  'warcry',
  'herald',
  'guard',
  'movement',
  'channelling',
  'fire',
  'cold',
  'lightning',
  'chaos',
  'physical',
]);

function ctxOf(tags: number, conds: number, statValue: (s: StatId) => number, anc = 0): ModCtx {
  return { tags, ancestry: anc, conds, statValue };
}

/** §6.5 step 3: conversion and gain with ancestry. */
/**
 * The damage types a character's rules forbid it to deal ("deals no chaos damage", "no physical damage", "no elemental
 * damage", Searing Avatar's fire only), in hits, ailments, damage over time and the effects it causes outside a skill.
 */
export function noDamageOf(db: ModDB, ctx: ModCtx): (type: number) => boolean {
  const avatar = db.flag('avatarOfFire', ctx);
  const noEle = db.flag('noElementalDamage', ctx);
  const noPhys = db.flag('noPhysicalDamage', ctx);
  const noChaos = db.flag('noChaosDamage', ctx);
  return (t) =>
    (avatar && t !== FIRE) ||
    (noEle && t !== PHYS && t !== CHAOS) ||
    (noPhys && t === PHYS) ||
    (noChaos && t === CHAOS);
}

export function convertChunks(base: Chunk[], db: ModDB, ctx: ModCtx): Chunk[] {
  const pending: Chunk[][] = Array.from({ length: NT }, () => []);
  for (const c of base) pending[c.type].push(c);
  const out: Chunk[] = [];
  for (let t = 0; t < NT; t++) {
    if (pending[t].length === 0) continue;
    const from = DAMAGE_TYPES[t];
    const skill: number[] = new Array(NT).fill(0);
    const other: number[] = new Array(NT).fill(0);
    const gain: number[] = new Array(NT).fill(0);
    let skillTotal = 0;
    let otherTotal = 0;
    for (let u = t + 1; u < NT; u++) {
      const to = DAMAGE_TYPES[u];
      skill[u] = Math.max(0, db.sum('base', `convertSkill.${from}.${to}`, ctx));
      other[u] = Math.max(0, db.sum('base', `convert.${from}.${to}`, ctx));
      gain[u] = Math.max(0, db.sum('base', `gain.${from}.${to}`, ctx));
      skillTotal += skill[u];
      otherTotal += other[u];
    }
    if (skillTotal > 100) {
      for (let u = t + 1; u < NT; u++) skill[u] *= 100 / skillTotal;
      skillTotal = 100;
    }
    const room = 100 - skillTotal;
    if (otherTotal > room) {
      for (let u = t + 1; u < NT; u++) other[u] *= otherTotal > 0 ? room / otherTotal : 0;
      otherTotal = room;
    }
    const keep = 1 - (skillTotal + otherTotal) / 100;
    for (const c of pending[t]) {
      for (let u = t + 1; u < NT; u++) {
        const conv = (skill[u] + other[u]) / 100;
        const g = gain[u] / 100;
        const anc = c.anc | (1 << u);
        if (conv > 0) pending[u].push({ type: u, anc, min: c.min * conv, max: c.max * conv });
        if (g > 0) pending[u].push({ type: u, anc, min: c.min * g, max: c.max * g });
      }
      if (keep > 0) out.push({ type: t, anc: c.anc, min: c.min * keep, max: c.max * keep });
    }
  }
  return out;
}

function addedFlats(db: ModDB, ctx: ModCtx, eff: number): [number, number][] {
  const out: [number, number][] = [];
  for (let t = 0; t < NT; t++) {
    const c = { ...ctx, ancestry: 1 << t };
    out.push([db.sum('base', 'damage.min', c) * eff, db.sum('base', 'damage.max', c) * eff]);
  }
  return out;
}

/** Build a skill profile (§6.5 steps 1–4, §6.7) for one condition mask. */
export function buildProfile(inp: ProfileInput): SkillProfile {
  const { skill, db, conds, statValue } = inp;
  const isAttack = skill.type === 'attack';
  const baseTags = maskOr(
    maskOr(tagMask(skill.tags), tagMask(inp.extraTags)),
    isAttack ? tagBit('attackSkill') : 0,
  );
  const baseCtx = ctxOf(baseTags, conds, statValue);
  const avatar = db.flag('avatarOfFire', baseCtx);
  const neverCrit = db.flag('neverCrit', baseCtx);
  const overload = db.flag('feverPitch', baseCtx);
  const noEle = db.flag('noElementalDamage', baseCtx);
  const noPhys = db.flag('noPhysicalDamage', baseCtx);
  const noChaos = db.flag('noChaosDamage', baseCtx);
  // These rules reach damage over time too: poison is chaos, bleeding physical, ignite fire.
  const dealsNo = noDamageOf(db, baseCtx);
  const spellBit = tagBit('spell');
  const idleHands = db.flag('idleHands', baseCtx);
  // An attack with the shield, not the weapon: only the skill's own damage counts.
  const shieldAttack = db.flag('shieldAttack', baseCtx);
  const spellIncOnAttacks = isAttack && db.flag('spellIncAppliesToAttacks', baseCtx);

  function handProfile(hand: HandStats | null): HandProfile {
    const tags = maskOr(baseTags, hand ? tagMask(hand.tags) : 0);
    const ctx = ctxOf(tags, conds, statValue);
    // Step 1: base damage.
    const base: Chunk[] = [];
    // An attack takes added damage at its base multiplier (step 2), or at its own share of it (`addedMult`).
    const eff = isAttack
      ? skill.addedMult !== undefined
        ? skill.addedMult / Math.max(1e-9, skill.baseMult)
        : 1
      : skill.effectiveness / 100;
    const added = addedFlats(db, ctx, eff);
    for (let t = 0; t < NT; t++) {
      let min = added[t][0];
      let max = added[t][1];
      if (hand && !shieldAttack) {
        min += hand.flats[t][0];
        max += hand.flats[t][1];
      }
      if (!isAttack) {
        for (const d of skill.spellDamage)
          if (DAMAGE_TYPES.indexOf(d.type) === t) {
            min += d.min;
            max += d.max;
          }
      }
      if (max > 0) base.push({ type: t, anc: 1 << t, min, max });
    }
    // Step 2: skill base multiplier (attacks).
    if (isAttack) {
      const m = skill.baseMult / 100;
      for (const c of base) {
        c.min *= m;
        c.max *= m;
      }
    }
    // Step 3: conversion and gain.
    let chunks = convertChunks(base, db, ctx);
    if (avatar) chunks = chunks.filter((c) => c.type === FIRE);
    // Idle Hands: only what is put down or summoned deals damage.
    if (idleHands && maskAnd(tags, DEPLOYED_TAGS) === 0) chunks = [];
    if (noEle) chunks = chunks.filter((c) => c.type === PHYS || c.type === CHAOS);
    if (noPhys) chunks = chunks.filter((c) => c.type !== PHYS);
    if (noChaos) chunks = chunks.filter((c) => c.type !== CHAOS);
    // Step 4: scaling.
    const hitTag = tagBit('hit');
    let hitMultAcc = 0;
    let hitW = 0;
    const ailChunks: AilChunk[] = [];
    // Only conditions about the player reach damage over time.
    const ownConds = maskAnd(conds, db.cond.all - db.cond.targetMask());
    const ailTags = (tag: SkillTag) =>
      maskOr(maskOr(DOT_TAGS, tagBit(tag)), maskAnd(tags, AILMENT_KEYWORDS));
    // "Damage over Time Multiplier": added to the ailment's damage as a share of it.
    // Brute Force also makes the bleed and poison of melee hits stronger (they take no melee tag of their own).
    const meleeAilments =
      baseTags & tagBit('melee') ? 1 + db.sum('base', 'meleeAilmentMore', baseCtx) / 100 : 1;
    const ak = (tag: SkillTag, type: number) => {
      if (dealsNo(type)) return 0;
      const c = ctxOf(ailTags(tag), ownConds, statValue, 1 << type);
      // The crown's rule reaches the ailments of an attack too (increases only, as on the hit).
      const dmg = spellIncOnAttacks
        ? Math.max(0, 1 + db.inc('damage', { ...c, tags: maskOr(c.tags, spellBit) })) *
          db.more('damage', c)
        : db.mult('damage', c);
      return (
        dmg *
        (1 + Math.max(-0.9, db.sum('base', 'dotMulti', c) / 100)) *
        (tag === 'bleed' || tag === 'poison' ? meleeAilments : 1)
      );
    };
    for (const c of chunks) {
      const cctx = { ...ctx, ancestry: c.anc };
      // An ailment takes the modifiers of the type it deals (ignite fire, bleed physical, poison chaos), whatever type
      // the hit was, and no condition on the target (as in the reference game).
      ailChunks.push({
        type: c.type,
        min: c.min,
        max: c.max,
        k: [ak('ignite', FIRE), ak('bleed', PHYS), ak('poison', CHAOS)],
      });
      let m = db.mult('damage', cctx);
      if (spellIncOnAttacks) {
        // Increases and reductions to spell damage also apply (not "more" mods).
        const inc = db.inc('damage', { ...cctx, tags: maskOr(tags, spellBit) });
        m = Math.max(0, 1 + inc) * db.more('damage', cctx);
      }
      c.min *= m * db.mult('minDamage', cctx);
      c.max *= m * db.mult('maxDamage', cctx);
      const hm = db.mult('damage', { ...cctx, tags: maskOr(tags, hitTag) }, hitTag);
      hitMultAcc += hm * (c.min + c.max);
      hitW += c.min + c.max;
    }
    // A chain's first hit is the strongest: each chain still to come adds to it.
    const ramp = skill.behaviour.kind === 'chain' ? (skill.behaviour.ramp ?? 0) : 0;
    const hitMult =
      (hitW > 0 ? hitMultAcc / hitW : 1) *
      (ramp > 0
        ? 1 +
          (ramp *
            (skill.behaviour.kind === 'chain'
              ? skill.behaviour.chains + db.sum('base', 'chains', baseCtx)
              : 0)) /
            100
        : 1) *
      firstMoreOf(skill);
    // Crit.
    const baseCrit = isAttack ? (shieldAttack ? 5 : (hand?.crit ?? 0)) : skill.crit;
    let critChance = 0;
    if (!neverCrit) {
      const c = (baseCrit + db.sum('base', 'critChance', ctx)) * db.mult('critChance', ctx);
      // 3.6 removed the 5% minimum and 95% maximum.
      critChance = clamp(c / 100, 0, 1);
      // Lucky: the better of two rolls (the Keen Draught).
      if (db.flag('critLucky', ctx)) critChance = 1 - (1 - critChance) * (1 - critChance);
    }
    const critMulti =
      overload || db.flag('critNoExtraDamage', ctx)
        ? 1
        : (BASE_CRIT_MULTI + db.sum('base', 'critMulti', ctx)) / 100;
    // Accuracy.
    const accuracy = db.calc('accuracy', ctx, hand?.accuracy ?? 0);
    // Speed.
    let time: number;
    if (isAttack) {
      // A skill may set its own time (a shield attack) or add to the weapon's (a leap); attack speed shortens both.
      const own = skill.attackTime ?? 1 / (hand?.aps ?? 1);
      const speed = db.mult('attackSpeed', ctx);
      const dw = inp.hands.length > 1 ? 1 + DUAL_WIELD_MORE_APS / 100 : 1;
      time = (own + (skill.addedAttackTime ?? 0)) / Math.max(0.01, speed * dw);
    } else {
      time = skill.castTime / Math.max(0.01, db.mult('castSpeed', ctx));
    }
    return {
      chunks,
      ailChunks,
      hitMult,
      critChance,
      critMulti,
      accuracy,
      time,
      range: hand?.range ?? 1.3,
    };
  }

  const hands = isAttack ? inp.hands.map((h) => handProfile(h)) : [handProfile(null)];
  const useTime = hands.reduce((s, h) => s + h.time, 0) / hands.length;

  const ailment = (chanceStat: string, durStat: string, baseDur: number) => ({
    chance: clamp(db.sum('base', chanceStat, baseCtx) / 100, 0, 1),
    dur: baseDur * db.mult(durStat, baseCtx),
  });

  /** Ignites can burn faster (more damage a second, for less time) and, rarely, more than one at once. */
  const igniteSpec = () => {
    const raw = ailment('chance.ignite', 'duration.ignite', IGNITE_DURATION);
    const speed = Math.max(0.1, 1 + db.inc('ignite.speed', baseCtx));
    return {
      ...raw,
      dur: raw.dur / speed,
      speed,
      max: 1 + Math.max(0, Math.floor(db.sum('base', 'ignite.extra', baseCtx))),
    };
  };

  /** Bleeding and poison can also deal their damage faster, for a shorter time. */
  const timed = (kind: 'bleed' | 'poison', raw: AilmentSpec) => {
    const speed = Math.max(0.1, 1 + db.inc(`${kind}.speed`, baseCtx));
    return { ...raw, dur: raw.dur / speed, speed };
  };

  // Damage over time of its own: the table's damage a second, scaled by damage over time, the skill's keywords and its type.
  const ownConds = maskAnd(conds, db.cond.all - db.cond.targetMask());
  const dotMult = (type: number, scales: number) => {
    const c = ctxOf(
      maskOr(maskOr(DOT_TAGS, maskAnd(baseTags, AILMENT_KEYWORDS)), scales),
      ownConds,
      statValue,
      1 << type,
    );
    return db.mult('damage', c) * (1 + Math.max(-0.9, db.sum('base', 'dotMulti', c) / 100));
  };
  const lasting = skill.tags.includes('duration') ? db.mult('skillDuration', baseCtx) : 1;
  const skillDot: SkillDotProfile | null = skill.dot
    ? {
        spec: skill.dot,
        type: DAMAGE_TYPES.indexOf(skill.dot.type),
        dps: dealsNo(DAMAGE_TYPES.indexOf(skill.dot.type))
          ? 0
          : levelValue(skill.dot.dps, skill.level, true) *
            dotMult(DAMAGE_TYPES.indexOf(skill.dot.type), tagMask(skill.dot.scales ?? [])),
        seconds: skill.dot.seconds * lasting,
      }
    : null;
  const decayBase = db.sum('base', 'dot.decay', baseCtx);
  const perPoisonPer = db.sum('base', 'perPoison.more', baseCtx);

  const perType = (stat: string, div = 100) =>
    DAMAGE_TYPES.map((_, t) => db.sum('base', stat, { ...baseCtx, ancestry: 1 << t }) / div);

  const beh = skill.behaviour;
  // A crystal bursts once, and a wall hurts what stands under it only as it goes up: one hit, whatever the ground behaviour says.
  const singleHit = !!(skill.crystal || skill.wall);
  // A ground skill pulses at its level's interval; cast speed quickens a tower trap's.
  const zoneInterval =
    beh.kind === 'ground'
      ? levelValue(beh.interval, skill.level) /
        (beh.castSpeedPulse ? Math.max(0.01, db.mult('castSpeed', baseCtx)) : 1)
      : 1;
  const aoeMult = db.mult('aoe', baseCtx);
  const ailEffect = db.inc('ailmentEffect', baseCtx);
  const cannotInflictEle = db.flag('cannotInflictEle', baseCtx);
  /** "Your physical damage can shock": the types, beyond its own, that can inflict an ailment. */
  const ailmentSources = (ail: string, own: number): number[] => {
    const out = [own];
    for (let t = 0; t < NT; t++)
      if (t !== own && db.flag(`can${ail}.${DAMAGE_TYPES[t]}`, baseCtx)) out.push(t);
    return out;
  };

  return {
    skill,
    isAttack,
    tagMask: baseTags,
    hands,
    useTime,
    // A chance to fire again (The Echoing Word) counts as part of a repeat; the sim rolls it on each use.
    repeats:
      Math.max(0, Math.round(db.sum('base', 'repeats', baseCtx))) +
      clamp(db.sum('base', 'repeatChance', baseCtx) / 100, 0, 1),
    // A crystal stands, then bursts once: it is a single hit, not a pulse of the ground each interval.
    pulses: singleHit
      ? 1
      : beh.kind === 'ground'
        ? Math.max(1, Math.floor((beh.duration * db.mult('skillDuration', baseCtx)) / zoneInterval))
        : skill.spin?.once
          ? 1
          : (skill.spin?.hits ?? 1),
    zoneInterval,
    deployCount: Math.max(1, Math.round(1 + db.sum('base', 'deployCount', baseCtx))),
    deployExtra: Math.max(0, db.sum('base', 'deployExtra', baseCtx)),
    deployScatter: db.flag('deployScatter', baseCtx),
    deploySeconds: db.sum('base', 'deploySeconds', baseCtx),
    mineChain: db.sum('base', 'mine.chain', baseCtx),
    mineDouble: db.sum('base', 'mine.double', baseCtx),
    minionDamage: db.mult('minionDamage', baseCtx),
    skillDuration: db.mult('skillDuration', baseCtx),
    minionSpeed: db.mult('minionSpeed', baseCtx),
    minionLife: db.mult('minionLife', baseCtx),
    minionTaken: db.mult('minionTaken', baseCtx),
    minionRegen: db.sum('base', 'minionRegen', baseCtx),
    minionPhysReduction: db.sum('base', 'minionPhysReduction', baseCtx),
    minionBlock: db.sum('base', 'minionBlock', baseCtx),
    minionCount: Math.round(db.sum('base', 'minionCount', baseCtx)),
    minionSup: {
      res: db.sum('base', 'minion.res', baseCtx),
      maxRes: db.sum('base', 'minion.maxRes', baseCtx),
      eleMore: db.sum('base', 'minion.eleMore', baseCtx),
      exposure: db.sum('base', 'minion.exposure', baseCtx),
      burn: db.sum('base', 'minion.burn', baseCtx) * db.mult('minionDamage', baseCtx),
      selfBurn: db.sum('base', 'minion.selfBurn', baseCtx),
    },
    cost: Math.max(
      0,
      Math.round(
        skill.cost * inp.costMult * db.mult('cost', baseCtx) + db.sum('base', 'costFlat', baseCtx),
      ),
    ),
    ignite: igniteSpec(),
    bleed: timed(
      'bleed',
      isAttack
        ? ailment(
            'chance.bleed',
            'duration.bleed',
            db.sum('base', 'bleed.baseDur', baseCtx) > 0
              ? db.sum('base', 'bleed.baseDur', baseCtx) * db.mult('skillDuration', baseCtx)
              : BLEED_DURATION,
          )
        : { chance: 0, dur: BLEED_DURATION },
    ),
    poison: timed(
      'poison',
      ailment(
        'chance.poison',
        'duration.poison',
        db.sum('base', 'poison.baseDur', baseCtx) > 0
          ? db.sum('base', 'poison.baseDur', baseCtx) * db.mult('skillDuration', baseCtx)
          : POISON_DURATION,
      ),
    ),
    doubleChance: clamp(db.sum('base', 'doubleDamage', baseCtx) / 100, 0, 1),
    enemyPhysRed: db.sum('base', 'enemyPhysReduction', baseCtx) / 100,
    enemyBlockLess: clamp(db.sum('base', 'enemyBlockReduction', baseCtx) / 100, 0, 1),
    statuses: STATUS_IDS.flatMap((id): StatusRoll[] => {
      const chance = db.sum('base', statusChance(id), baseCtx) / 100;
      if (chance <= 0) return [];
      const d = STATUSES[id];
      return [
        {
          id,
          chance: clamp(chance, 0, 1),
          seconds:
            (db.sum('base', statusSeconds(id), baseCtx) || d.seconds) *
            db.mult('statusDuration', baseCtx),
          v: db.sum('base', statusMagnitude(id), baseCtx) || d.v,
          x: db.sum('base', statusExtra(id), baseCtx),
        },
      ];
    }),
    exposure: clamp(db.sum('base', 'status.exposure.chance', baseCtx) / 100, 0, 1),
    projMode: {
      sequential: db.flag('projectilesSequential', baseCtx),
      shotgun: db.flag('projectilesShotgun', baseCtx),
      parallel: db.flag('projectilesParallel', baseCtx),
      nova: db.flag('arrowNova', baseCtx),
      tornado: db.flag('tornadoShot', baseCtx),
      fork: db.flag('projectilesFork', baseCtx),
    },
    fleeChance: clamp(db.sum('base', FLEE_CHANCE, baseCtx) / 100, 0, 1),
    shock: {
      chance: clamp(db.sum('base', 'chance.shock', baseCtx) / 100, 0, 1),
      effect: Math.max(0, 1 + db.inc('effect.shock', baseCtx) + ailEffect),
      dur: SHOCK_DURATION * db.mult('duration.shock', baseCtx),
    },
    chill: {
      effect: Math.max(0, 1 + db.inc('effect.chill', baseCtx) + ailEffect),
      dur: CHILL_DURATION * db.mult('duration.chill', baseCtx),
    },
    freeze: {
      chance: clamp(db.sum('base', 'chance.freeze', baseCtx) / 100, 0, 1),
      dur: db.mult('duration.freeze', baseCtx),
    },
    cannotInflictEle,
    skillDot,
    infuse:
      db.sum('base', 'infuse.after', baseCtx) > 0
        ? {
            after: db.sum('base', 'infuse.after', baseCtx),
            barrier: db.sum('base', 'infuse.barrier', baseCtx),
          }
        : null,
    minionDefensive: db.flag('minion.defensive', baseCtx),
    minionNearMore: db.sum('base', 'minion.nearMore', baseCtx),
    stunFull: db.sum('base', 'stun.full', baseCtx),
    surgeThreshold: db.sum('base', 'surge.threshold', baseCtx),
    cooldownRecovery: db.mult('cooldownRecovery', baseCtx),
    knockback: db.sum('base', 'knockback', baseCtx),
    distMore:
      db.sum('base', 'distMore', baseCtx) !== 0
        ? {
            more: db.sum('base', 'distMore', baseCtx),
            dist: Math.max(0.5, db.sum('base', 'distMax', baseCtx)),
            travel: db.flag('distTravel', baseCtx),
          }
        : null,
    freezeThird: db.sum('base', 'freeze.third', baseCtx),
    shatter: db.flag('shatter', baseCtx),
    inspire: db.sum('base', 'inspire.threshold', baseCtx),
    leechEs: perType('leech.es').map((v) => v * db.mult('leechRecovery', baseCtx)),
    igniteResShift: db.sum('base', 'ignite.resShift', baseCtx),
    closeCombat: db.sum('base', 'closeCombat.more', baseCtx),
    ruthless:
      db.sum('base', 'ruthless.more', baseCtx) > 0
        ? {
            more: db.sum('base', 'ruthless.more', baseCtx),
            bleed: db.sum('base', 'ruthless.bleed', baseCtx),
            stun: db.sum('base', 'ruthless.stun', baseCtx),
          }
        : null,
    extraTargets: Math.round(db.sum('base', 'extraTargets', baseCtx)),
    cascade: db.flag('cascade', baseCtx),
    multistrike: db.flag('repeatsRandom', baseCtx)
      ? { ramp: db.sum('base', 'repeatRamp', baseCtx) }
      : null,
    intensify:
      db.sum('base', 'intensify.more', baseCtx) > 0
        ? {
            more: db.sum('base', 'intensify.more', baseCtx),
            area: db.sum('base', 'intensify.area', baseCtx),
            max: Math.round(db.sum('base', 'intensify.max', baseCtx)),
          }
        : null,
    unleash:
      db.sum('base', 'unleash.every', baseCtx) > 0
        ? {
            every: db.sum('base', 'unleash.every', baseCtx),
            less: db.sum('base', 'unleash.less', baseCtx),
          }
        : null,
    mirage:
      db.sum('base', 'mirage.seconds', baseCtx) > 0
        ? {
            less: db.sum('base', 'mirage.less', baseCtx),
            slow: db.sum('base', 'mirage.slow', baseCtx),
            seconds: db.sum('base', 'mirage.seconds', baseCtx),
          }
        : null,
    shockwave:
      db.sum('base', 'shockwave.mult', baseCtx) > 0
        ? {
            mult: db.sum('base', 'shockwave.mult', baseCtx),
            cooldown: db.sum('base', 'shockwave.cooldown', baseCtx),
          }
        : null,
    decay:
      decayBase > 0 && !dealsNo(CHAOS)
        ? { dps: decayBase * dotMult(CHAOS, 0), seconds: DECAY_SECONDS * lasting }
        : null,
    perPoison:
      perPoisonPer > 0
        ? { per: perPoisonPer, max: Math.round(db.sum('base', 'perPoison.max', baseCtx)) }
        : null,
    spreadAil: {
      ignite: db.sum('base', 'spread.ignite', baseCtx),
      ele: db.sum('base', 'spread.ele', baseCtx),
    },
    impale: {
      chance: clamp(db.sum('base', 'chance.impale', baseCtx) / 100, 0, 1),
      share: IMPALE_SHARE * Math.max(0, 1 + db.inc('impaleEffect', baseCtx)),
      hits: IMPALE_HITS + Math.round(db.sum('base', 'impaleHits', baseCtx)),
      max: IMPALE_MAX + Math.round(db.sum('base', 'maxImpale', baseCtx)),
    },
    culling: db.flag('cullingStrike', baseCtx),
    ailmentFrom: {
      ignite: ailmentSources('Ignite', FIRE),
      shock: ailmentSources('Shock', LIGHT),
      chill: ailmentSources('Chill', COLD),
      freeze: ailmentSources('Freeze', COLD),
    },
    alwaysFreezeOnCrit: db.flag('alwaysFreezeOnCrit', baseCtx),
    chillTaken: db.flag('chillTaken', baseCtx),
    instantLeechOnCrit: db.flag('instantLeechOnCrit', baseCtx),
    instantLeechAlways: db.flag('instantLeechAlways', baseCtx),
    gains: [],
    rangeBonus: beh.kind === 'melee' ? db.sum('base', 'meleeRange', baseCtx) : 0,
    projRangeCap: skill.tags.includes('projectile')
      ? db.sum('base', 'projectileRangeCap', baseCtx)
      : 0,
    leechLife: perType('leech.life').map(
      (v) => v * db.mult('leechRecovery', baseCtx) * db.mult('leechRecoveryLife', baseCtx),
    ),
    leechMana: perType('leech.mana').map((v) => v * db.mult('leechRecovery', baseCtx)),
    lifeOnHit: db.sum('base', 'lifeOnHit', baseCtx),
    manaOnHit: db.sum('base', 'manaOnHit', baseCtx),
    esOnHit: db.sum('base', 'esOnHit', baseCtx),
    armourIgnore: clamp(db.sum('base', 'armourIgnore', baseCtx) / 100, 0, 1),
    manaDrain: db.sum('base', 'manaDrain', baseCtx),
    stunDamageMult: isAttack ? db.mult('stunDamage', baseCtx) : 1,
    enemyStunThreshRed: clamp(db.sum('base', 'enemyStunThreshold', baseCtx) / 100, 0, 0.9),
    stunDurMult: db.mult('stunDuration', baseCtx),
    pen: perType('penetration', 1),
    // What a skill can count is reach.ts's say: a fan of arrows, a rain, the bolts after a strike; one orb or one chain, not.
    projectiles: (() => {
      const base = projectileBase(skill);
      return base === null ? 1 : Math.max(1, base + db.sum('base', 'projectiles', baseCtx));
    })(),
    pierce: (beh.kind === 'projectile' ? (beh.pierce ?? 0) : 0) + db.sum('base', 'pierce', baseCtx),
    chains:
      (beh.kind === 'chain' ? beh.chains : beh.kind === 'projectile' ? (beh.chains ?? 0) : 0) +
      db.sum('base', 'chains', baseCtx),
    radiusMult: Math.sqrt(aoeMult),
    projSpeedMult: db.mult('projectileSpeed', baseCtx),
    alwaysHit: db.flag('alwaysHit', baseCtx),
    closeQuarters: db.flag('closeQuarters', baseCtx),
    farShot: db.sum('base', 'farShot', baseCtx),
    overload,
    cruelAgony: db.flag('cruelAgony', baseCtx),
    woundDance: db.flag('woundDance', baseCtx),
    prismaticBalance: db.flag('prismaticBalance', baseCtx),
    bothHands: !!skill.bothWeapons && inp.hands.length > 1,
  };
}

const formedCache = new WeakMap<SkillProfile, SkillProfile>();
/** A projectile that has changed form (Frost Lance): the same skill with its far better chance to crit and its bigger multiplier. */
export function formedProfile(p: SkillProfile): SkillProfile {
  const f = p.skill.form;
  if (!f) return p;
  let q = formedCache.get(p);
  if (!q) {
    const add = levelValue(f.critMulti, p.skill.level) / 100;
    q = {
      ...p,
      hands: p.hands.map((h) => ({
        ...h,
        critChance: Math.min(1, h.critChance * (1 + f.critMore / 100)),
        critMulti: h.critMulti + add,
      })),
    };
    formedCache.set(p, q);
  }
  return q;
}

/** Distance-based damage multiplier for projectile skills (Arm's Length, falloff). */
export function distanceMult(p: SkillProfile, d: number): number {
  let m = 1;
  const b = p.skill.behaviour;
  // Knife Range: the melee damage is higher near the character, and none higher at five tiles.
  if (p.closeCombat > 0 && p.skill.tags.includes('melee'))
    m *= 1 + (p.closeCombat / 100) * clamp((5.3 - d) / 3.3, 0, 1);
  // More damage the farther the shot has flown or the charge has run.
  if (p.distMore) m *= 1 + (p.distMore.more / 100) * clamp(d / p.distMore.dist, 0, 1);
  if (b.kind === 'projectile') {
    if (p.closeQuarters && p.isAttack) m *= 1.5 - (clamp(d, 1, 8) - 1) / 7;
    if (p.farShot > 0 && p.isAttack)
      m *= 0.8 + (0.2 + p.farShot / 100) * ((clamp(d, 1, 8) - 1) / 7);
    if (b.falloff !== undefined && b.range) m *= 1 - (1 - b.falloff) * clamp(d / b.range, 0, 1);
  }
  return m;
}

/** A projectile that fades with distance (falloff): the share of its chance to freeze left after flying this far, none at the end. */
export function fadeShare(p: SkillProfile, d: number): number {
  const b = p.skill.behaviour;
  if (b.kind !== 'projectile' || b.falloff === undefined || !b.range) return 1;
  return 1 - clamp(d / b.range, 0, 1);
}

export function typeIndex(t: DamageType): number {
  return DAMAGE_TYPES.indexOf(t);
}

/** The more damage a chain gives its first target only, as a multiplier (1 for any other skill). */
export function firstMoreOf(skill: SkillDef): number {
  const b = skill.behaviour;
  return b.kind === 'chain' && b.firstMore !== undefined
    ? 1 + levelValue(b.firstMore, skill.level) / 100
    : 1;
}
