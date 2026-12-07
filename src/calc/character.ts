import { passiveMods } from '../data/tree/rules';
import { hasRelic, relicBorrows, relicMods } from './relics';
import { LITANY_LEVELS } from '../data/runRewards';
import {
  DUAL_WIELD_BLOCK,
  DUAL_WIELD_MORE_PHYS,
  BASE_ACCURACY,
  BASE_EVASION,
  BASE_LIFE,
  BASE_MANA,
  BASE_MOVE_SPEED,
  DEFAULT_MAX_RES,
  FISTS,
  HARD_MAX_RES,
  STR_MELEE_PHYS_INC,
  SCATTER_HIT_SHARE,
} from '../data/constants';
import { MINIONS } from '../data/minions';
import { minionUptime } from './minion';
import {
  golemAdded,
  minionBlow,
  summonHit,
  relicNova,
  relicNovasPerSec,
  RELIC_BESIDE,
  summonCountOf,
  timedDuty,
} from './minionDps';
import {
  CHARGE_KINDS,
  chargeMods,
  chargeStat,
  hasChargeSource,
  maxChargesOf,
  noCharges,
  type ChargeCounts,
  type ChargeKind,
} from './charges';
import {
  ASSUMED_RAGE,
  BASE_MAX_RAGE,
  BUFFS,
  BUFF_IDS,
  BANNER_SHIFT,
  DYN_SHIFT,
  RAGE_MASK,
  hasRageSource,
  hasRecoverSource,
  rageMods,
  type BuffId,
} from '../data/buffs';
import { classDef } from '../data/classes';
import {
  ALL_HEX_IDS,
  BASE_HEX_LIMIT,
  HEXES,
  HEX_SECONDS,
  hexEffect,
  hexTotals,
  type HexId,
} from '../data/hexes';
import type { TriggerDef } from '../data/triggers';
import { PACK_WEIGHT, type SkillWhen } from '../data/strategy';
import { entryOf, ordered, tacticOf, type RotationEntry } from './strategy';
import { itemBase, isWeaponClass } from '../data/bases';
import {
  MAX_GEM_LEVEL,
  gemDef,
  type AuraGemDef,
  type GemDef,
  type SupportGemDef,
} from '../data/gems';
import { excludedBy, resolveSupports, typesAllow } from '../data/skillTypes';
import { weaponBar, type WeaponHold } from '../data/weaponFit';
import { supportLive } from './reach';
import {
  cloneDamage,
  ELEMENT_SHARE,
  groundHits,
  orbHits,
  ownDebuffMore,
  podHits,
  podsOver,
  shotgunHits,
  volleysHits,
} from './patterns';
import { getTree } from '../data/tree';
import { KEYSTONES } from '../data/tree/keystones';
import {
  EQUIP_SLOTS,
  type Attrs,
  type Build,
  type EquipSlot,
  type GemItem,
  type Item,
} from '../data/types';
import { attributeEffects, type AttrEffect } from './attributes';
import { CondIndex, ModDB, type ModCtx } from '../mods/modDb';
import { AURA_CONDS, WIELD_CONDS } from './staticConds';
import {
  mod,
  tagMask,
  type CondId,
  type Mod,
  type SkillTag,
  type StatId,
  maskAnd,
  maskOr,
  SKILL_TAGS,
  DAMAGE_TYPES,
} from '../mods/types';
import {
  expectedAilments,
  ailmentsFromHit,
  expectedHit,
  NO_SHIFT,
  shockTaken,
  type Defence,
  type TargetState,
} from './combat';
import { defenceFromDb } from './defence';
import { flaskSpec, type FlaskSpec } from './flasks';
import { flaskBase } from '../data/flasks';
import { armourReduction, effectiveRes, hitChance, monsterHit } from './formulas';
import {
  DEFAULT_ATTACK,
  DEFAULT_BOW_ATTACK,
  DEFAULT_WAND_ATTACK,
  gemLevel,
  gemMods,
  gemTagsOf,
  levelValue,
  resolveActive,
  type SkillDef,
} from './gems';
import {
  armourStats,
  grantedKeystones,
  itemGlobalMods,
  itemHasRule,
  itemMods,
  socketedGemBonus,
  socketedReservationReduction,
  weaponStats,
} from './items';
import { referenceMonster } from './monster';
import { LEGACY, statLevel, type Difficulty } from '../data/difficulty';
import {
  buildProfile,
  formedProfile,
  noDamageOf,
  type HandStats,
  type SkillProfile,
} from './skill';
import { TOTEM_FIRST_SHOT, deploySecondsOf, shotDistance, totemInterval } from './deploy';
import { deployedEffects, setStanding } from './deployed';
import { carriedSeconds, renewalGap } from './dot';
import { geyserHits } from './geyser';
import { exposureShift, sporeMult, standingHits, zapMult } from './channelFx';
import { afterHitTargetHits, TARGET_RADIUS, tornadoHits } from './afterHit';
import { strongestOf } from './ailmentMax';
import { planRotation, type Plan, type PlanSkill } from './rotation';
import { illusionRan, illusionStill, landsPerUse, ownBuffs } from './melee';

export type CalcConfig = {
  /** Conditions assumed true (calc engine toggles). */
  conds?: CondId[];
  /** Area level for the reference monster. */
  areaLevel?: number;
  /** The difficulty settings the reference monster is read under (docs/ENEMIES.md 8); the legacy curve when absent. */
  difficulty?: Difficulty;
  resistPenalty?: number;
  /** Distance to the target for distance-scaled skills. */
  targetDistance?: number;
  /**
   * Steady-state conditions for planning (EXPANSION 5.10), added to `conds`: what is true for most of a
   * fight. 'clearing' assumes recent kills, hits taken and flask use; 'boss' is the same without kills.
   */
  steady?: SteadyMode;
  /** Extra mods on the player (map affixes). */
  extraMods?: Mod[];
  /**
   * Charges held right now (the sim passes them). Without it the sheet assumes the maximum of every kind that has a
   * source, as it does for conditions.
   */
  charges?: ChargeCounts;
};

export type SteadyMode = 'clearing' | 'boss';

/** The incoming damage mix of the reference monster: shares of physical, lightning, cold, fire and chaos. */
export const DEFAULT_HIT_MIX: readonly number[] = [0.5, 0.14, 0.14, 0.14, 0.08];

export type SocketedGem = {
  gem: GemItem;
  def: GemDef;
  slot: EquipSlot;
  socket: number;
  level: number;
};

/** What a skill puts on the ground instead of casting: a totem or a brand (shoots on its own), a trap or a mine (goes off when enemies come). */
export type DeployKind = 'totem' | 'brand' | 'trap' | 'mine';

function deployKind(own: readonly string[], all: ReadonlySet<string>): DeployKind | undefined {
  for (const k of ['totem', 'brand', 'trap', 'mine'] as const)
    if (all.has(k) || own.includes(k)) return k;
  return undefined;
}

/** The Standing Curse support on a curse skill, if there is one: the curse is a standing aura, not a cast. */
export function curseAuraOf(c: SkillChoice): { reservePct: number } | undefined {
  if (c.skill.utility?.kind !== 'curse') return undefined;
  for (const s of c.supports) {
    const b = (s.def as SupportGemDef).curseAura;
    if (b) return b;
  }
  return undefined;
}

/** Seconds between casts of a banner skill, for the share of time it takes (one carried at a time, put down now and then). */
const BANNER_EVERY = 40;
/**
 * Seconds between the casts of a utility skill the policy casts when the fight calls for it (src/sim/utility.ts), for the
 * share of time and the mana it takes: a blink goes to a gap or a pack about once a pack, a guard when life runs low.
 */
const BLINK_EVERY = 8;
const GUARD_EVERY = 15;

export type SkillChoice = {
  key: string;
  gemUid: number | null;
  skill: SkillDef;
  supports: SocketedGem[];
  /**
   * Linked supports that could do nothing to this skill, and why: they are not in effect and cost nothing. `dup` marks a
   * second copy of a support already linked here.
   */
  inert?: { gem: SocketedGem; why: string; dup?: boolean }[];
  /** Skill tags the supports add (a totem support adds `totem`). */
  addedTags: SkillTag[];
  costMult: number;
  usable: boolean;
  reason?: string;
  /** The skill's cost is paid in life instead of mana. */
  costsLife: boolean;
  /** Cast only by a trigger: never the primary skill. */
  triggered?: boolean;
  /** The skill is put on the ground as a totem, brand, trap or mine (a support or the gem itself makes it so). */
  deploy?: DeployKind;
  /** The curses linked to a skill that applies them (Ruin Ritual): the gems of the same item. */
  linked?: PlayerHex[];
};

/** A trigger an equipped item carries, with the skills it can cast. */
export type TriggerSource = {
  /** Unique within the character: slot and index. */
  key: string;
  def: TriggerDef;
  slot: EquipSlot;
  /** The skills the trigger casts (for `castSocketed` and `castGranted` effects). */
  skills: SkillChoice[];
  /** Tags the triggering skill use must carry. */
  tagMask: number;
  /** The skill's own trigger (a counter-attack): it casts only that skill. */
  self?: boolean;
};

/** One triggered skill on the sheet: how often it fires and what it does. */
export type TriggeredSheet = {
  key: string;
  /** The slot of the item whose trigger casts it. */
  source: EquipSlot;
  skill: SkillSheet;
  usesPerSec: number;
  dps: number;
  manaPerSec: number;
};

/** One secondary skill on the sheet: how often it is cast and what it does. */
/** A hex the character applies on hit: which, at what gem level, and its effect after curse effect, in percent. */
export type PlayerHex = { id: HexId; level: number; effect: number };

export type SecondarySheet = {
  key: string;
  skill: SkillSheet;
  /** Seconds between casts: the cooldown, or the use time if that is longer. */
  cooldown: number;
  usesPerSec: number;
  dps: number;
  manaPerSec: number;
};

/** The DPS a character sheet reports: the primary skill, its triggered skills and its secondary casts. */
/** The damage of one sheet's rotation: the main skill, the periodic ones, what triggers cast and the minions. */
export function scenarioDps(s: CharacterSheet): number {
  return s.skill.totalDps + s.triggeredDps + s.secondaryDps + s.minionDps;
}

/** The damage comparisons use: against packs and against bosses, weighed by how often each is fought. */
export function sheetDps(s: CharacterSheet): number {
  if (!s.scenarios) return scenarioDps(s);
  return PACK_WEIGHT * s.scenarios.pack + (1 - PACK_WEIGHT) * s.scenarios.boss;
}

/** The two kinds of fight the sheet works a rotation out for. */
export type Scenario = 'pack' | 'boss';

/** Whether a skill's condition holds in a kind of fight (a boss fight has few enemies, a rare and a boss). */
export function whenFits(when: SkillWhen, scenario: Scenario): boolean {
  if (when === 'any') return true;
  return scenario === 'pack' ? when === 'pack' : when !== 'pack';
}

export type AuraState = {
  gem: SocketedGem;
  def: AuraGemDef;
  reserved: number;
  active: boolean;
};

/** What one source of minions deals a second: a summon skill's minions, or the clones a skill leaves. */
export type MinionPart = {
  key: string;
  name: string;
  kind: 'minion' | 'clone';
  dps: number;
  /** The same damage by type, in the order of `DAMAGE_TYPES`. */
  perType: number[];
};

export type SkillSheet = {
  name: string;
  id: string;
  isDefault: boolean;
  /** A line about how to read the figures (a skill that picks its element at random counts it as fire). */
  note?: string;
  avgHit: number;
  perType: number[];
  critChance: number;
  critMulti: number;
  hitChance: number;
  usesPerSec: number;
  stunChance: number;
  hitDps: number;
  igniteDps: number;
  bleedDps: number;
  poisonDps: number;
  /** Damage over time the skill (or a support) inflicts as debuffs of its own, and the burning of a Torch Arrow. */
  dotDps: number;
  ailmentDps: number;
  totalDps: number;
  /** Fraction of uses the mana (or life) regeneration alone can pay for (shown, never counted in the DPS). */
  sustain: number;
  cost: number;
  range: number;
};

export type CharacterSheet = {
  level: number;
  attrs: Attrs;
  life: number;
  mana: number;
  es: number;
  reservedMana: number;
  reservedLife: number;
  armour: number;
  evasion: number;
  blockAttack: number;
  blockSpell: number;
  res: number[];
  maxRes: number[];
  stunThreshold: number;
  stunAvoid: number;
  moveSpeed: number;
  lifeRegen: number;
  manaRegen: number;
  skill: SkillSheet;
  /** Skills cast by triggers, and their combined DPS (counted with the primary skill's). */
  triggered: TriggeredSheet[];
  triggeredDps: number;
  /** Hexes put on enemies that are hit. */
  hexes: PlayerHex[];
  /** Secondary casts (EXPANSION 5.5a): every other equipped active skill, cast when ready. */
  secondary: SecondarySheet[];
  secondaryDps: number;
  /** What the summoned minions add, in damage a second (they are assumed standing). */
  minionDps: number;
  ehp: number;
  auras: { name: string; reserved: number; active: boolean }[];
  /** The rotation's total damage against a pack and against a boss (`sheet()` without a scenario fills it in). */
  scenarios?: { pack: number; boss: number };
  warnings: string[];
};

/** A secondary skill with no cooldown of its own waits this many of its uses, and at least this long (tunable). */
export const SECONDARY_COOLDOWN_USES = 6;
export const SECONDARY_MIN_COOLDOWN = 3;

const GAIN_STAT = /^(buffOn|chargeOn|rageOn|recover|recoverPct)\./;
const DUAL_TAGS: SkillTag[] = ['dualWield'];
const SHIELD_TAGS: SkillTag[] = ['shield'];

/** Whether a support's rules allow it to support the skill (before other supports add their types). */
function supportApplies(s: SupportGemDef, skill: SkillDef): boolean {
  return typesAllow(s, new Set(skill.types));
}

/**
 * The calc engine (§8.1). Construct once per build change; query profiles and defences by
 * condition mask (cached) from the sim, or `sheet()` for the UI.
 */
export class Character {
  readonly build: Build;
  readonly config: Required<Omit<CalcConfig, 'steady' | 'extraMods' | 'charges'>> &
    Pick<CalcConfig, 'steady' | 'charges'> & { extraMods: Mod[] };
  readonly attrs: Attrs;
  /** What the attributes give to other stats (the Character tab shows them under each attribute). */
  readonly attrEffects: AttrEffect[];
  readonly db: ModDB;
  readonly gems: SocketedGem[] = [];
  readonly auras: AuraState[] = [];
  readonly reservedMana: number = 0;
  readonly reservedLife: number = 0;
  /** Rimeplate and Sour Herald, when their auras stand. */
  frostSpec: { seconds: number; slow: number; trail: number; radius: number } | null = null;
  agonySpec: { max: number; dmgPer: number; atkPer: number; level: number } | null = null;
  readonly actives: SkillChoice[] = [];
  readonly triggers: TriggerSource[] = [];
  readonly primary: SkillChoice;
  /** Charges held, and the most of each kind the character can hold. */
  readonly charges: ChargeCounts;
  readonly chargeMax: ChargeCounts;
  /** The hexes the character puts on the enemies it hits (EXPANSION 5.7), strongest effect first, within the hex limit. */
  readonly hexes: PlayerHex[] = [];
  /** How many of the hexes of the character a target holds at once. */
  hexLimit = BASE_HEX_LIMIT;
  /** A burning aura (Searing Mantle): fire damage to enemies near, and to the character, as a percent of maximum life a second. */
  /** A burning aura: a share of maximum life and a base fire damage a second on the enemies near, and the share the character takes. */
  readonly burn: { pct: number; base: number; self: number } = { pct: 0, base: 0, self: 0 };
  /** The utility skills (curses, buffs, warcries, blinks) the character casts by policy, not as damage. */
  readonly utilities: SkillChoice[] = [];
  /** The conditions of the summons whose minions the sheet assumes standing. */
  private readonly standingConds: CondId[] = [];
  /** Curse gems that Hexing Strikes applies on hit: they are not cast as well. */
  private readonly hexTouched = new Set<number>();
  /** Whether Hexing Strikes applies this curse gem on hit. */
  isHexTouched(uid: number): boolean {
    return this.hexTouched.has(uid);
  }
  /** The curses the character casts as skills (utility gems), strongest first. */
  readonly castCurses: PlayerHex[] = [];
  /** What the sheet assumes an enemy carries: the hit-applied hexes and the cast curses, within the hex limit. */
  readonly sheetHexes: PlayerHex[] = [];
  /** Which kinds of charge something can grant. */
  readonly chargeSource: Record<ChargeKind, boolean>;
  /** Which buffs something can grant (their effects are in the database, behind their conditions), and whether rage. */
  readonly buffSource: Record<BuffId, boolean>;
  /** Buffs only a banner's placing gives: brief, so the sheet does not count them as up. */
  readonly briefBuffs = new Set<BuffId>();
  readonly rageSource: boolean;
  /** Whether anything can grant a buff or rage (so the sim can skip rolling when nothing can). */
  readonly anyGain: boolean;
  /** The most rage the character can hold. */
  readonly rageMax: number;
  /** The dynamic state (rage) the sheet assumes when none is given: part of the cache key like active flasks. */
  private readonly defaultDyn: number;
  /** The main skills (fillers), in the order the strategy gives: the first is the primary skill. */
  readonly mains: RotationEntry<SkillChoice>[];
  /**
   * Whether a skill gem is among the main skills: a damage skill, or a summon cast like one (Call Furies), which leaves
   * `primary` the weapon's attack. The no-skill warnings read this, not `primary`.
   */
  private noDamage?: (type: number) => boolean;
  /** Whether the character's rules forbid it to deal damage of this type (`noDamageOf`): its explosions, auras and thorns too. */
  dealsNo(type: number): boolean {
    this.noDamage ??= noDamageOf(this.db, { tags: 0, ancestry: 0, conds: 0, statValue: () => 0 });
    return this.noDamage(type);
  }

  get hasMainSkill(): boolean {
    return this.mains.some((e) => e.choice.gemUid !== null);
  }
  /** The other skills the character casts, utility skills among them, in the order it considers them (see `rotation`). */
  private readonly rotationBase: RotationEntry<SkillChoice>[];
  private rotationCache: RotationEntry<SkillChoice>[] | null = null;
  /** The skills the strategy has switched off. */
  readonly unused: RotationEntry<SkillChoice>[];
  readonly defaultAttack: SkillChoice;
  /** The rotation plans made so far, by conditions and kind of fight. */
  private readonly plans = new Map<string, Plan>();
  /** What the utility skills, the other skills and the triggered skills come to against the reference monster, by conditions and fight. */
  private readonly utilityLoads = new Map<
    string,
    { choice: SkillChoice; rate: number; busy: number }[]
  >();
  private readonly secondaryMemo = new Map<string, SecondarySheet[]>();
  private readonly minionMemo = new Map<string, number>();
  private readonly cloneMemo = new Map<string, number>();
  private readonly triggerMemo = new Map<string, TriggeredSheet[]>();
  readonly hands: HandStats[];
  readonly dualWielding: boolean;
  /** Tags of the weapons held (staff, bow, twoHand, ...). */
  readonly weaponTags: Set<SkillTag>;
  readonly holdingShield: boolean;
  /** What is held, as a skill's weapon rules ask it (`weaponBar`). */
  weaponHold(): WeaponHold {
    return {
      tags: this.weaponTags,
      dualWielding: this.dualWielding,
      holdingShield: this.holdingShield,
    };
  }
  readonly flasks: FlaskSpec[];
  /** The bit of each condition this character's mods use; every ModDB of the character shares it. */
  readonly cond = new CondIndex();
  configConds: number;
  readonly warnings: string[] = [];
  private profiles = new Map<string, SkillProfile>();
  private skillDbs = new Map<string, ModDB>();
  private defences = new Map<string, Defence>();
  private flaskDbs = new Map<number, ModDB>();
  readonly statValue: (s: StatId) => number;

  constructor(build: Build, config: CalcConfig = {}) {
    this.build = build;
    this.config = {
      conds: config.conds ?? [],
      areaLevel: config.areaLevel ?? build.level,
      difficulty: config.difficulty ?? LEGACY,
      resistPenalty: config.resistPenalty ?? 0,
      targetDistance: config.targetDistance ?? 4,
      steady: config.steady,
      extraMods: config.extraMods ?? [],
      charges: config.charges,
    };
    let cc = 0;
    for (const c of this.config.conds) cc = maskOr(cc, this.cond.bit(c));
    this.configConds = cc;
    const cls = classDef(build.classId);
    const level = build.level;

    // Weapons and loadout.
    const main = build.equipment.mainHand;
    const off = build.equipment.offHand;
    const offBase = off ? itemBase(off.baseId) : null;
    this.dualWielding = !!(main && off && offBase && isWeaponClass(offBase.itemClass));
    this.holdingShield = offBase?.itemClass === 'shield';
    if (main) {
      this.hands = [weaponStats(main)];
      if (this.dualWielding) this.hands.push(weaponStats(off!));
    } else {
      this.hands = [
        {
          flats: [
            [FISTS.min, FISTS.max],
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
          ],
          aps: FISTS.aps,
          crit: FISTS.crit,
          range: 1.2,
          tags: ['unarmed'],
        },
      ];
    }
    this.weaponTags = new Set<SkillTag>(this.hands.flatMap((h) => h.tags));

    // 1. Static mods: class, level, tree, items.
    const mods: Mod[] = [
      mod('str', 'base', cls.attrs.str, { source: { kind: 'class', id: cls.id } }),
      mod('dex', 'base', cls.attrs.dex, { source: { kind: 'class', id: cls.id } }),
      mod('int', 'base', cls.attrs.int, { source: { kind: 'class', id: cls.id } }),
      mod('life', 'base', BASE_LIFE(level)),
      mod('mana', 'base', BASE_MANA(level)),
      mod('evasion', 'base', BASE_EVASION(level)),
      mod('accuracy', 'base', BASE_ACCURACY(level)),
      mod('moveSpeed', 'base', BASE_MOVE_SPEED),
    ];
    if (this.dualWielding) {
      // Dual wielding (as in the reference game): 20% more physical attack damage and 15% additional chance to block attacks.
      mods.push(
        mod('damage', 'more', DUAL_WIELD_MORE_PHYS, {
          damageTypes: ['physical'],
          tags: ['attack', 'dualWield'],
        }),
        mod('blockAttack', 'base', DUAL_WIELD_BLOCK),
      );
    }
    const tree = getTree();
    // The passives, with what the tree's relics change (data/tree/rules.ts).
    mods.push(...passiveMods(build, tree));
    for (const slot of EQUIP_SLOTS) {
      const it = build.equipment[slot];
      if (it) mods.push(...itemGlobalMods(it));
    }
    // "Increased defences from your shield": the shield's own defences, more by what the tree and the gear say.
    const shield = build.equipment.offHand;
    if (shield && itemBase(shield.baseId).itemClass === 'shield') {
      const sum = (stat: string) =>
        mods.reduce((t, m) => (m.stat === stat && m.kind === 'inc' ? t + m.value : t), 0) / 100;
      const all = sum('shieldDefences');
      const es = sum('shieldEs');
      const st = armourStats(shield);
      const src = { kind: 'item' as const, id: `shield.${shield.uid}` };
      if (all && st.armour)
        mods.push(mod('armour', 'base', Math.round(st.armour * all), { source: src }));
      if (all && st.evasion)
        mods.push(mod('evasion', 'base', Math.round(st.evasion * all), { source: src }));
      if ((all || es) && st.es)
        mods.push(mod('es', 'base', Math.round(st.es * (all + es)), { source: src }));
    }
    for (const m of this.config.extraMods)
      mods.push({ ...m, source: { kind: 'monster', id: 'map' } });
    // Relics and the Surgeon's trades (docs/ATTRITION.md).
    mods.push(...relicMods(build));
    // Items can grant a keystone (unless the tree already gave it).
    const have = new Set(build.allocated.map((id) => tree.nodes[id]?.name));
    const granted = new Set<string>();
    for (const slot of EQUIP_SLOTS) {
      const it = build.equipment[slot];
      if (it) for (const id of grantedKeystones(it)) granted.add(id);
    }
    for (const id of granted) {
      const k = KEYSTONES.find((x) => x.id === id);
      if (k && !have.has(k.name))
        for (const m of k.mods) mods.push({ ...m, source: { kind: 'item', id: `keystone.${id}` } });
    }
    // A socketed gem can be a source of charges, buffs, rage or recovery too (a support that grants them to its skill).
    const gemSources: Mod[] = [];
    for (const slot of EQUIP_SLOTS)
      for (const g of build.equipment[slot]?.sockets ?? []) {
        if (!g) continue;
        const gd = gemDef(g.gemId);
        if ('mods' in gd)
          for (const m of gd.mods)
            if (GAIN_STAT.test(m.stat)) gemSources.push({ ...m, value: levelValue(m.value, 20) });
      }
    // What can grant charges, buffs, rage or recovery: worked out once (the charge effects added below grant none).
    const gemsAndMods = [...mods, ...gemSources];
    const buffIdsGranted = new Set<string>();
    for (const m of gemsAndMods)
      if (m.value > 0 && m.stat.startsWith('buffOn.'))
        buffIdsGranted.add(m.stat.slice(m.stat.lastIndexOf('.') + 1));
    // Charges (EXPANSION 5.6): the count the sim reports, or the maximum where something can grant one.
    const held = noCharges();
    const cap = noCharges();
    for (const k of CHARGE_KINDS) {
      cap[k] = maxChargesOf(mods, k);
      held[k] = Math.min(
        cap[k],
        this.config.charges ? this.config.charges[k] : hasChargeSource(gemsAndMods, k) ? cap[k] : 0,
      );
      mods.push(...chargeMods(k, held[k]));
    }
    this.charges = held;
    this.chargeMax = cap;
    this.chargeSource = {
      grit: hasChargeSource(gemsAndMods, 'grit'),
      fervour: hasChargeSource(gemsAndMods, 'fervour'),
      insight: hasChargeSource(gemsAndMods, 'insight'),
    };
    // Buffs: their effects wait behind a condition, so they are only added when something can grant them.
    this.buffSource = Object.fromEntries(BUFF_IDS.map((id) => [id, false])) as Record<
      BuffId,
      boolean
    >;
    // A utility skill in a socket is a source of its buff (it casts it).
    const utilBuffs = new Set<BuffId>();
    const noteSource = (gd: ReturnType<typeof gemDef> | null) => {
      // A stance the character holds, and the buffs of a storm it can make.
      if (gd?.kind === 'aura' && gd.stance) {
        utilBuffs.add('bloodStance');
        utilBuffs.add('sandStance');
        if (!buffIdsGranted.has('sandStance')) this.briefBuffs.add('sandStance');
      }
      if (gd?.kind === 'active' && gd.ancestral) utilBuffs.add(gd.ancestral.buff);
      if (gd?.kind === 'active' && gd.hitBuff) utilBuffs.add(gd.hitBuff.buff);
      if (gd?.kind === 'active' && gd.utility?.kind === 'blink' && gd.utility.escape)
        utilBuffs.add(gd.utility.escape.buff);
      if (gd?.kind === 'active' && gd.stanceStorm) {
        for (const id of [gd.stanceStorm.blood, gd.stanceStorm.sand]) {
          utilBuffs.add(id);
          if (!buffIdsGranted.has(id)) this.briefBuffs.add(id);
        }
      }
      if (gd?.kind === 'active' && gd.utility?.kind === 'buff') {
        utilBuffs.add(gd.utility.buff);
        if (gd.utility.second) utilBuffs.add(gd.utility.second.buff);
        // What a banner gives when it is put down is brief: the sheet does not count it as always up.
        const pb = gd.utility.banner?.place.buff;
        if (pb) {
          utilBuffs.add(pb);
          if (!buffIdsGranted.has(pb)) this.briefBuffs.add(pb);
        }
      }
      // Penance: a melee hit on the cursed enemy grants a buff.
      if (gd?.kind === 'active' && gd.utility?.kind === 'curse') {
        const mb = HEXES[gd.utility.hex].meleeBuff;
        if (mb) utilBuffs.add(mb);
      }
    };
    for (const slot of EQUIP_SLOTS) {
      for (const g of build.equipment[slot]?.sockets ?? []) noteSource(g ? gemDef(g.gemId) : null);
      // A skill an item casts on a trigger is a source of its buff too.
      for (const t of build.equipment[slot]?.uniqueTriggers ?? [])
        if (t.effect.kind === 'castGranted') noteSource(gemDef(t.effect.skillId));
    }
    // A flask that holds a buff while it runs (the Onrush Draught) is a source of it too.
    for (const f of build.flasks) {
      const g = f ? flaskBase(f.baseId).grants : undefined;
      if (g) utilBuffs.add(g);
    }
    for (const id of BUFF_IDS) {
      this.buffSource[id] = buffIdsGranted.has(id) || utilBuffs.has(id);
      if (this.buffSource[id]) mods.push(...BUFFS[id].mods);
    }
    this.rageSource = hasRageSource(gemsAndMods);
    this.anyGain =
      this.rageSource ||
      hasRecoverSource(gemsAndMods) ||
      BUFF_IDS.some((id) => this.buffSource[id]);
    this.rageMax =
      BASE_MAX_RAGE + mods.reduce((n, m) => (m.stat === 'maxRage' ? n + m.value : n), 0);
    this.defaultDyn = this.rageSource ? ASSUMED_RAGE << DYN_SHIFT : 0;
    // Relics that make lines of one kind count for another, from everything gathered so far.
    mods.push(...relicBorrows(build, mods, this.weaponTags));
    const db0 = new ModDB(mods, this.cond);
    const ctx0: ModCtx = { tags: 0, ancestry: 0, conds: cc, statValue: () => 0 };

    // 2. Attributes.
    const all = db0.sum('base', 'allAttr', ctx0);
    const attr = (s: 'str' | 'dex' | 'int') =>
      Math.round((db0.sum('base', s, ctx0) + all) * db0.mult(s, ctx0));
    this.attrs = { str: attr('str'), dex: attr('dex'), int: attr('int') };
    const attrs = this.attrs;
    const resistPenalty = this.config.resistPenalty;
    const overcap = (t: string): number => {
      const res =
        db0.sum('base', `resist.${t}`, ctx0) +
        db0.sum('base', 'resist.allEle', ctx0) -
        resistPenalty;
      const max = Math.min(
        HARD_MAX_RES,
        DEFAULT_MAX_RES +
          db0.sum('base', `maxResist.${t}`, ctx0) +
          db0.sum('base', 'maxResist.allEle', ctx0),
      );
      return Math.max(0, res - max);
    };
    const shieldItem = build.equipment.offHand;
    const shieldStats =
      shieldItem && itemBase(shieldItem.baseId).itemClass === 'shield'
        ? armourStats(shieldItem)
        : { armour: 0, evasion: 0, es: 0 };
    this.statValue = (s: StatId) =>
      s === 'shieldDef'
        ? shieldStats.armour + shieldStats.evasion
        : s === 'shieldEs'
          ? shieldStats.es
          : s === 'str'
            ? attrs.str
            : s === 'dex'
              ? attrs.dex
              : s === 'int'
                ? attrs.int
                : s === 'level'
                  ? level
                  : // Maximum mana before anything scales with it (the tree's mana-scaled lines: spell damage per
                    // 100 mana, mana as extra energy shield); no mana mod may itself be per maxMana.
                    s === 'maxMana'
                    ? Math.max(
                        0,
                        Math.round(db0.calc('mana', { ...ctx0, statValue: this.statValue })),
                      )
                    : s === 'minAttr'
                      ? Math.min(attrs.str, attrs.dex, attrs.int)
                      : // Accuracy and increased armour as gear, tree and attributes give them (for The Marksman's Pulse and
                        // the Thirst of the Anvil); what a skill adds to its own accuracy is not counted.
                        s === 'accuracy'
                        ? Math.round(db0.sum('base', 'accuracy', ctx0) * db0.mult('accuracy', ctx0))
                        : s === 'incArmour'
                          ? db0.sum('inc', 'armour', ctx0)
                          : // Searing Excess: an element's resistance above its cap.
                            s.startsWith('overcap.')
                            ? overcap(s.slice('overcap.'.length))
                            : // The Cathedral's Chorus: auras standing now (each regenerates a little life).
                              s === 'auras'
                              ? this.auras.filter((a) => a.active).length
                              : s === 'charges.grit'
                                ? held.grit
                                : s === 'charges.fervour'
                                  ? held.fervour
                                  : s === 'charges.insight'
                                    ? held.insight
                                    : 0;
    const src = { kind: 'base' as const, id: 'attributes' };
    // Plated Hide and Strongarm both take dexterity's evasion bonus away.
    this.attrEffects = attributeEffects(
      attrs,
      {
        strongarm: db0.flag('strongarm', ctx0),
        noEvasion: db0.flag('evasionToArmour', ctx0) || db0.flag('dexNoEvasion', ctx0),
      },
      src,
    );
    const aMods: Mod[] = this.attrEffects.map((e) => e.mod);
    db0.addAll(aMods);
    // "Increased global defences" raises armour, evasion and energy shield alike.
    const globalDef = db0.sum('inc', 'globalDefences', ctx0);
    if (globalDef)
      db0.addAll(
        (['armour', 'evasion', 'es'] as const).map((st) =>
          mod(st, 'inc', globalDef, { source: src }),
        ),
      );

    // 3. Gems.
    for (const slot of EQUIP_SLOTS) {
      const it = build.equipment[slot];
      if (!it) continue;
      it.sockets.forEach((g, socket) => {
        if (!g) return;
        const def = gemDef(g.gemId);
        // Gem levels from the item the gem sits in, and from anything that raises every gem of its kind.
        const tags = gemTagsOf(def);
        const bonus =
          socketedGemBonus(it, tags, (st) => (st === 'level' ? level : 0)) +
          db0.sum('base', 'gemLevel', { tags: tagMask(tags), ancestry: 0, conds: 0 }) +
          // Relic 14: the primary skill is higher.
          (g.uid === build.primaryGem && hasRelic(build, 'litanyOfTheChosen') ? LITANY_LEVELS : 0);
        this.gems.push({ gem: g, def, slot, socket, level: gemLevel(def, level, attrs, bonus) });
      });
    }
    // "Socketed gems are supported by ...": the item links that support to every gem in it.
    for (const slot of EQUIP_SLOTS) {
      const it = build.equipment[slot];
      if (!it) continue;
      for (const m of itemMods(it)) {
        const granted = m.stat.startsWith('grantSkill.');
        if (!granted && !m.stat.startsWith('socketSupport.')) continue;
        const def = gemDef(m.stat.slice(m.stat.indexOf('.') + 1));
        if (granted ? def.kind === 'support' : def.kind !== 'support') continue;
        this.gems.push({
          gem: { kind: 'gem', uid: -1 - this.gems.length, gemId: def.id },
          def,
          slot,
          socket: -1,
          level: Math.max(1, Math.min(MAX_GEM_LEVEL, Math.round(m.value))),
        });
      }
    }
    const weaponTags = this.weaponTags;
    const costLifeAll = db0.flag('skillsCostLife', ctx0);
    // Gems in an item with the "socketed gems use life" rule pay and reserve life instead of mana.
    const usesLife = (slot: EquipSlot) =>
      costLifeAll || itemHasRule(build.equipment[slot]!, 'socketedGemsUseLife');
    for (const sg of this.gems) {
      if (sg.def.kind !== 'active') continue;
      let skill = formFor(resolveActive(sg.def, sg.level), weaponTags);
      // Supports can add types (a totem support makes the skill a totem), which change what the others may do.
      const linkedAll = this.gems.filter((o) => o.slot === sg.slot && o.def.kind === 'support');
      // Only one of each support works on a skill: the highest level, the first socketed on a tie (the owner, 2026-10-26).
      const keep = new Map<string, SocketedGem>();
      for (const o of linkedAll) {
        const k = keep.get(o.def.id);
        if (!k || o.level > k.level) keep.set(o.def.id, o);
      }
      // A support that works only with other weapons does nothing to the skill, which is used without it (the owner,
      // 2026-11-04): it neither adds its types nor costs anything.
      const offWeapon = (o: SocketedGem) => {
        const lw = (o.def as SupportGemDef).limitWeapon;
        return !!lw && !lw.some((t) => weaponTags.has(t));
      };
      const linked = linkedAll.filter((o) => keep.get(o.def.id) === o && !offWeapon(o));
      const resolved = resolveSupports(
        skill.types,
        linked.map((o) => ({ ...(o.def as SupportGemDef), gem: o })),
      );
      let supports = resolved.applied.map((r) => r.gem);
      // A support can raise the level of the skill it supports.
      const levelBonus = supports.reduce((n, s) => {
        const lb = (s.def as SupportGemDef).levelBonus;
        return lb === undefined ? n : n + Math.round(levelValue(lb, s.level));
      }, 0);
      if (levelBonus > 0)
        skill = formFor(
          resolveActive(sg.def, Math.min(MAX_GEM_LEVEL, sg.level + levelBonus)),
          weaponTags,
        );
      if (skill.behaviour.kind === 'melee' && skill.behaviour.range2h && weaponTags.has('twoHand'))
        skill = { ...skill, behaviour: { ...skill.behaviour, range: skill.behaviour.range2h } };
      // A support that can do nothing to this skill (no projectiles to add to, no area to widen) is not in effect and costs nothing.
      const inert: { gem: SocketedGem; why: string; dup?: boolean }[] = [];
      for (const o of linkedAll)
        if (keep.get(o.def.id) !== o)
          inert.push({
            gem: o,
            why: `${o.def.name} is already linked here, and only one of each support works`,
            dup: true,
          });
        else if (offWeapon(o)) {
          const lw = (o.def as SupportGemDef).limitWeapon!;
          inert.push({ gem: o, why: `${o.def.name} works only with ${lw.join(' or ')} weapons` });
        }
      // A support the skill fits but is barred from (a melee support that does not take a channelled skill) says so, rather than
      // looking as if the item had no skill for it.
      for (const o of linked) {
        if (resolved.applied.some((r) => r.gem === o)) continue;
        const bad = excludedBy(o.def as SupportGemDef, resolved.types);
        if (bad)
          inert.push({
            gem: o,
            why: `${skill.name} is a ${bad} skill, and ${o.def.name} cannot support those`,
          });
      }
      supports = supports.filter((s) => {
        const v = supportLive(s.def as SupportGemDef, skill, resolved.types);
        if (!v.live) inert.push({ gem: s, why: v.why });
        return v.live;
      });
      const addedTags = [...resolved.types].filter(
        (t): t is SkillTag =>
          (SKILL_TAGS as readonly string[]).includes(t) && !skill.tags.includes(t as SkillTag),
      );
      let costMult = 1;
      for (const s of supports) costMult *= (s.def as SupportGemDef).costMult;
      let usable = true;
      let reason: string | undefined;
      const barred = weaponBar(
        {
          id: skill.id,
          name: skill.name,
          requiresWeapon: skill.requiresWeapon,
          needsTwoHand: skill.needsTwoHand,
          needsDualWield: sg.def.needsDualWield,
          needsShield: sg.def.needsShield,
        },
        this.weaponHold(),
      );
      if (barred) {
        usable = false;
        reason = barred;
      }
      this.actives.push({
        key: `gem${sg.gem.uid}`,
        gemUid: sg.gem.uid,
        skill,
        supports,
        inert,
        addedTags,
        costMult,
        usable,
        reason,
        deploy: deployKind(skill.types, resolved.types),
        costsLife: usesLife(sg.slot),
      });
    }
    const dflt = weaponTags.has('bow')
      ? DEFAULT_BOW_ATTACK
      : weaponTags.has('wand')
        ? DEFAULT_WAND_ATTACK
        : DEFAULT_ATTACK;
    this.defaultAttack = {
      key: 'default',
      gemUid: null,
      skill: {
        ...dflt,
        behaviour:
          dflt.behaviour.kind === 'melee'
            ? { kind: 'melee', range: this.hands[0].range }
            : dflt.behaviour,
      },
      supports: [],
      addedTags: [],
      costMult: 1,
      usable: true,
      costsLife: costLifeAll,
    };
    this.buildTriggers(build);
    this.linkSelfTriggers();
    // What supports give beyond their own skill: mods for the whole character, and triggers.
    for (const a of this.actives) {
      if (!a.usable || a.gemUid === null) continue;
      for (const s of a.supports) {
        const sd = s.def as SupportGemDef;
        if (sd.global)
          db0.addAll(
            gemMods(sd.global, s.level, sd.id).map((m) => ({
              ...m,
              source: { kind: 'gem' as const, id: sd.id },
            })),
          );
        (sd.extraTriggers ?? []).forEach((t, i) =>
          this.triggers.push({
            key: `sup${s.gem.uid}:${i}`,
            def: t,
            slot: s.slot,
            skills: [],
            tagMask: tagMask(t.tags),
          }),
        );
      }
    }
    const chosen =
      this.actives.find((a) => a.gemUid === build.primaryGem && !a.triggered && !a.skill.utility) ??
      this.actives.find((a) => a.usable && !a.triggered && !a.skill.utility);
    if (chosen && !chosen.usable) this.warnings.push(chosen.reason ?? 'Primary skill unusable');
    const starred = chosen && chosen.usable ? chosen : this.defaultAttack;
    // Every skill the character casts itself, the starred one first: a utility once, a damage skill once for each set of
    // supports (two copies with different supports are two skills on the Strategy tab).
    const casting = new Set<string>();
    const cast: SkillChoice[] = [];
    const castKey = (a: SkillChoice) =>
      a.skill.utility
        ? a.skill.id
        : `${a.skill.id}|${a.supports
            .map((s) => s.def.id)
            .sort()
            .join(',')}`;
    for (const a of starred.gemUid === null ? this.actives : [starred, ...this.actives]) {
      if (!a.usable || a.triggered || a.gemUid === null || casting.has(castKey(a))) continue;
      casting.add(castKey(a));
      if (a !== starred && (curseAuraOf(a) || this.hexTouched.has(a.gemUid))) continue;
      cast.push(a);
    }
    // The strategy (the Strategy tab): each skill's role, and the order the character considers them in.
    const strat = build.strategy;
    // A summon cast like a damage skill (Call Furies) is the main skill when no damage skill is, else periodic.
    const castLike = (a: SkillChoice) =>
      a.skill.utility?.kind === 'summon' && a.skill.utility.perCast !== undefined;
    // Blind Fury takes the attacks' conditions away (relic 18): they are used on whatever is there.
    const blind = hasRelic(build, 'blindFury');
    const tactic = (a: SkillChoice) => {
      const t = tacticOf(strat, a.gemUid);
      return blind && a.skill.tags.includes('attack') ? { ...t, when: undefined } : t;
    };
    const entries = cast.map((a) =>
      entryOf(
        a,
        a.skill,
        tactic(a),
        castLike(a)
          ? starred.gemUid === null
            ? 'main'
            : 'periodic'
          : a.skill.utility
            ? 'auto'
            : a === starred
              ? 'main'
              : 'periodic',
      ),
    );
    const uidOf = (c: SkillChoice) => c.gemUid;
    const isMain = (e: RotationEntry<SkillChoice>) => e.role === 'main';
    this.mains = ordered(entries.filter(isMain), uidOf, strat?.order);
    this.rotationBase = entries.filter((e) => !isMain(e) && e.role !== 'off');
    this.unused = entries.filter((e) => e.role === 'off');
    // The primary skill is the first main damage skill (a summon among the mains is not one); with none, the weapon.
    this.primary = this.mains.find((e) => !e.choice.skill.utility)?.choice ?? this.defaultAttack;
    this.hexes = this.deriveHexes(db0, ctx0);
    this.linkCurses(db0, ctx0);
    this.castCurses = this.deriveCurses(db0, ctx0);
    this.sheetHexes = [
      ...this.hexes,
      ...this.castCurses.filter((c) => !this.hexes.some((h) => h.id === c.id)),
    ]
      .sort((a, b) => b.effect - a.effect)
      .slice(0, this.hexLimit);
    // The enemies the character hits are hexed (for the sheet; the sim tracks it per enemy).
    if (this.sheetHexes.length)
      this.configConds = maskOr(this.configConds, this.cond.peek('targetCursed'));
    for (const a of cast) if (a.skill.utility) this.utilities.push(a);

    // 4. Auras and reservation.
    const pre = defenceFromDb(db0, ctx0, { isPlayer: true, resistPenalty: 0 });
    const red = db0.sum('base', 'reducedReservation', ctx0) / 100;
    let reservedMana = 0;
    let reservedLife = 0;
    const auraEffect = db0.mult('auraEffect', ctx0);
    // A curse under Standing Curse stands as an aura that reserves mana.
    for (const a of this.actives) {
      const b = curseAuraOf(a);
      if (a.usable && b)
        reservedMana += Math.ceil((b.reservePct / 100) * pre.maxMana * (1 - Math.min(0.95, red)));
    }
    // Skitterbots hold a share of the mana while the skill stands.
    for (const a of this.actives) {
      const u = a.usable ? a.skill.utility : undefined;
      if (u?.kind === 'summon' && u.skitter)
        reservedMana += Math.ceil(
          (u.skitter.reserve / 100) * pre.maxMana * (1 - Math.min(0.95, red)),
        );
    }
    const loneVow = db0.flag('loneVow', ctx0);
    let aurasOn = 0;
    for (const sg of this.gems) {
      if (sg.def.kind !== 'aura') continue;
      const def = sg.def;
      // The same aura twice stands once (the owner, 2026-11-04): a second copy (on an item put on with it socketed, or in an
      // older save) reserves nothing and does nothing.
      const again = this.auras.some((a) => a.def.id === def.id);
      // The tree's Kept Vows: every aura reserves life instead of mana.
      const life = usesLife(sg.slot) || db0.flag('auraReserveLife', ctx0);
      const pool = life ? pre.maxLife : pre.maxMana;
      const base = def.reservePct
        ? (def.reservePct / 100) * pool
        : levelValue(def.reserveFlat ?? 0, sg.level);
      // Global reduced reservation, plus any this gem's item gives its own socketed gems.
      const itemRed = socketedReservationReduction(build.equipment[sg.slot]!) / 100;
      // Lone Vow: the first aura stands, reserves nothing, and no other aura does.
      const r = loneVow || again ? 0 : Math.ceil(base * (1 - Math.min(0.95, red + itemRed)));
      const active =
        !again && (loneVow ? aurasOn === 0 : (life ? reservedLife : reservedMana) + r <= pool);
      if (active) aurasOn++;
      if (active) {
        if (life) reservedLife += r;
        else reservedMana += r;
        if (def.frost)
          this.frostSpec = {
            seconds: def.frost.seconds,
            slow: def.frost.slow,
            trail: levelValue(def.frost.trail, sg.level),
            radius: def.frost.radius,
          };
        if (def.agony)
          this.agonySpec = {
            max: def.agony.max,
            dmgPer: levelValue(def.agony.dmgPer, sg.level),
            atkPer: levelValue(def.agony.atkPer, sg.level),
            level: sg.level,
          };
        // A stance holds a set of effects for each of its two stances, each behind the condition of its stance.
        const list = def.stance
          ? [
              ...gemMods(def.stance.blood.mods, sg.level, def.id).map((m) => ({
                ...m,
                condition: { id: 'bloodStance' as const },
              })),
              ...gemMods(def.stance.sand.mods, sg.level, def.id).map((m) => ({
                ...m,
                condition: { id: 'sandStance' as const },
              })),
            ]
          : gemMods(def.mods, sg.level, def.id);
        db0.addAll(
          list.map((m) => ({
            ...m,
            value: m.value * auraEffect,
            source: { kind: 'aura', id: def.id },
          })),
        );
      } else {
        this.warnings.push(
          again
            ? `${def.name} is socketed twice: the second does nothing`
            : `${def.name} is inactive: not enough ${life ? 'life' : 'mana'}`,
        );
      }
      this.auras.push({ gem: sg, def, reserved: r, active });
      if (active)
        (def.triggers ?? []).forEach((t, i) => {
          const key = `aura${sg.gem.uid}:${i}`;
          const e = t.effect;
          // What grows with the aura's level is read at it; a granted spell is the character's own, at the aura's level.
          const effect =
            e.kind === 'overkillBurn' && e.more !== undefined
              ? { ...e, pct: e.pct * (1 + levelValue(e.more, sg.level) / 100) }
              : e;
          const grant =
            e.kind === 'castGranted' ? e.skillId : e.kind === 'storm' ? e.skillId : undefined;
          const skills: SkillChoice[] = [];
          const gd = grant ? gemDef(grant) : null;
          if (gd?.kind === 'active') {
            const lv = e.kind === 'castGranted' && e.level !== undefined ? e.level : sg.level;
            skills.push(
              this.asTriggered(
                {
                  key: `granted:${grant}`,
                  gemUid: null,
                  skill: resolveActive(gd, lv),
                  supports: [],
                  addedTags: [],
                  costMult: 1,
                  usable: true,
                  costsLife: false,
                },
                `granted:${key}:${grant}`,
              ),
            );
          }
          this.triggers.push({
            key,
            def: { ...t, effect },
            slot: sg.slot,
            skills,
            tagMask: tagMask(t.tags),
          });
        });
    }
    // A skill whose hit gives the character a buff (Thunder Rebuke): the buff's mods are the gem's, by level, and hold while the buff lasts.
    for (const a of this.actives) {
      const hb = a.usable ? a.skill.hitBuff : undefined;
      if (!hb) continue;
      const bd = BUFFS[hb.buff];
      db0.addAll(
        gemMods(hb.mods, a.skill.level, a.skill.id).map((m) => ({
          ...m,
          condition: { id: bd.cond },
          source: { kind: 'gem' as const, id: a.skill.id },
        })),
      );
      this.cond.bit(bd.cond);
    }
    // A totem that is active while the character is near gives the character its buff (the Cairns); the sheet counts it as up.
    for (const a of this.actives) {
      const an = a.usable ? a.skill.ancestral : undefined;
      if (!an) continue;
      const bd = BUFFS[an.buff];
      db0.addAll(
        gemMods(an.mods, a.skill.level, a.skill.id).map((m) => ({
          ...m,
          condition: { id: bd.cond },
          source: { kind: 'gem' as const, id: a.skill.id },
        })),
      );
      this.cond.bit(bd.cond);
    }
    // A buff that only a trigger casts (an item's granted skill, a spell cast on a trigger) acts while its timer runs in the sim. The
    // sheet leaves it out: it is up when the trigger fires, not always (so it is a brief buff, and has no steady uptime either).
    const castBuffs = new Set<BuffId>();
    for (const a of this.utilities) {
      const u = a.skill.utility;
      if (u?.kind !== 'buff') continue;
      castBuffs.add(u.buff);
      if (u.second) castBuffs.add(u.second.buff);
    }
    const trigBuffSkills = new Map<string, SkillChoice>();
    for (const t of this.triggers)
      for (const c of t.skills)
        if (c.skill.utility?.kind === 'buff' && !trigBuffSkills.has(c.skill.id))
          trigBuffSkills.set(c.skill.id, c);
    for (const a of trigBuffSkills.values()) {
      const u = a.skill.utility;
      if (u?.kind !== 'buff') continue;
      const src = { kind: 'gem' as const, id: a.skill.id };
      for (const [id, ms] of [
        [u.buff, u.mods],
        ...(u.second ? [[u.second.buff, u.second.mods] as const] : []),
      ] as const) {
        const bd = BUFFS[id];
        // A warcry's buff is scaled by `warcryEffect`, as on a character that casts it (a guard is left alone).
        const cryEffect =
          a.skill.tags.includes('warcry') && u.policy !== 'guard'
            ? db0.mult('warcryEffect', ctx0)
            : 1;
        db0.addAll(
          gemMods(ms, a.skill.level, a.skill.id).map((m) => ({
            ...m,
            value: m.kind === 'flag' ? m.value : m.value * cryEffect,
            condition: { id: bd.cond },
            source: src,
          })),
        );
        this.cond.bit(bd.cond);
        if (!castBuffs.has(id) && !buffIdsGranted.has(id)) this.briefBuffs.add(id);
      }
    }
    // Utility buffs act while their timer runs (the sim) or, for the sheet, as if up; marks give their bonuses.
    for (const a of this.utilities) {
      const u = a.skill.utility!;
      if (u.kind === 'buff') {
        const bd = BUFFS[u.buff];
        const uptime = Math.min(
          1,
          (u.seconds * db0.mult('buffDuration', ctx0)) / (u.cooldown ?? u.seconds * 0.9),
        );
        const src = { kind: 'gem' as const, id: a.skill.id };
        // A warcry's buff is scaled by `warcryEffect` (the tree's "effect of your Warcries"), as an aura's is by `auraEffect`.
        // A guard with the warcry tag is left alone: its "less damage taken" is a different kind of number.
        const cryEffect =
          a.skill.tags.includes('warcry') && u.policy !== 'guard'
            ? db0.mult('warcryEffect', ctx0)
            : 1;
        const mods = gemMods(u.mods, a.skill.level, a.skill.id).map((m) =>
          cryEffect === 1 || m.kind === 'flag' ? m : { ...m, value: m.value * cryEffect },
        );
        // The sheet of a bot's build counts a buff that is only up part of the time by its uptime.
        if (this.config.steady && uptime < 0.5)
          db0.addAll(mods.map((m) => ({ ...m, value: m.value * uptime, source: src })));
        else db0.addAll(mods.map((m) => ({ ...m, condition: { id: bd.cond }, source: src })));
        this.cond.bit(bd.cond);
        if (u.second) {
          const sd = BUFFS[u.second.buff];
          db0.addAll(
            gemMods(u.second.mods, a.skill.level, a.skill.id).map((m) => ({
              ...m,
              value: m.kind === 'flag' ? m.value : m.value * cryEffect,
              condition: { id: sd.cond },
              source: src,
            })),
          );
          this.cond.bit(sd.cond);
        }
      } else if (u.kind === 'blink' && u.escape) {
        const bd = BUFFS[u.escape.buff];
        db0.addAll(
          gemMods(u.escape.mods, a.skill.level, a.skill.id).map((m) => ({
            ...m,
            condition: { id: bd.cond },
            source: { kind: 'gem' as const, id: a.skill.id },
          })),
        );
        this.cond.bit(bd.cond);
      } else if (u.kind === 'summon') {
        // What the minions give their owner holds while they stand (a colossus); the sheet assumes the first of a group up.
        db0.addAll(
          gemMods(u.ownerMods ?? [], a.skill.level, a.skill.id).map((m) => ({
            ...m,
            ...(u.standing ? { condition: { id: u.standing } } : {}),
            source: { kind: 'gem' as const, id: a.skill.id },
          })),
        );
        if (u.standing) {
          this.cond.bit(u.standing);
          const first = this.utilities.find(
            (o) => o.skill.utility?.kind === 'summon' && o.skill.utility.group === u.group,
          );
          if (!u.group || first === a) this.standingConds.push(u.standing);
        }
      } else if (u.kind === 'curse') {
        const hd = HEXES[u.hex];
        const t = Math.max(0, Math.min(1, (a.skill.level - 1) / 19));
        const mult = db0.mult('curseEffect', ctx0);
        for (const sm of hd.selfMods ?? []) {
          db0.add({
            stat: sm.stat,
            kind: sm.kind,
            value:
              (sm.low + (sm.high - sm.low) * t) *
              (sm.kind === 'base' && sm.stat === 'critMulti' ? 1 : mult),
            tags: sm.tags,
            damageTypes: sm.damageTypes,
            condition: { id: hd.selfCond ?? 'targetCursed' },
            source: { kind: 'gem', id: a.skill.id },
          });
        }
        this.cond.bit('targetCursed');
        if (hd.selfCond) this.cond.bit(hd.selfCond);
      }
    }
    // The sheet takes the target to carry the curses and marks the character casts.
    for (const h of this.sheetHexes) {
      const c = HEXES[h.id].selfCond;
      if (c) this.configConds = maskOr(this.configConds, this.cond.peek(c));
    }
    this.reservedLife = reservedLife;
    this.reservedMana = reservedMana;
    this.burn = {
      pct: Math.max(0, db0.sum('base', 'auraBurn', ctx0)),
      base: Math.max(0, db0.sum('base', 'auraBurnBase', ctx0)),
      self: Math.max(0, db0.sum('base', 'selfBurn', ctx0)),
    };
    this.db = db0;
    this.flasks = build.flasks.filter((f) => f !== null).map((f) => flaskSpec(f!, db0));
    // Register every condition any mod of this character can use up front (gems, flasks, rage), so a mask built before
    // a skill's database exists still means the same thing in it.
    const registerAll = (list: readonly { condition?: { id: CondId } }[]) => {
      for (const m of list) if (m.condition) this.cond.bit(m.condition.id);
    };
    for (const sg of this.gems) if ('mods' in sg.def) registerAll(sg.def.mods);
    for (const f of this.flasks) registerAll(f.buff);
    registerAll(rageMods(1));
    for (const id of ['onLowLife', 'overloadActive'] as const) this.cond.bit(id);
    // Conditions that never change in a fight: the sheet takes them as true from the start.
    for (const [id, gem] of AURA_CONDS)
      if (this.auras.some((a) => a.active && a.def.id === gem))
        this.configConds = maskOr(this.configConds, this.cond.peek(id));
    for (const [id, tag] of WIELD_CONDS)
      if (this.weaponTags.has(tag)) this.configConds = maskOr(this.configConds, this.cond.peek(id));
    // Two weapons or a shield in hand: the sheet takes them as held.
    if (this.dualWielding)
      this.configConds = maskOr(this.configConds, this.cond.peek('dualWielding'));
    if (this.holdingShield)
      this.configConds = maskOr(this.configConds, this.cond.peek('holdingShield'));
    // A skill that picks an element for each use: the sheet takes it as fire.
    if (this.actives.some((a) => a.usable && a.skill.element))
      this.configConds = maskOr(this.configConds, this.cond.peek('elemFire'));
    if (this.config.steady)
      this.configConds = maskOr(this.configConds, this.steadyMask(this.config.steady));
  }

  /** Collect the triggers of the equipped items and the skills they cast (EXPANSION 5.5). */
  private buildTriggers(build: Build): void {
    for (const slot of EQUIP_SLOTS) {
      const it = build.equipment[slot];
      (it?.uniqueTriggers ?? []).forEach((def, i) => {
        const key = `${slot}:${i}`;
        const skills: SkillChoice[] = [];
        const eff = def.effect;
        if (eff.kind === 'castSocketed') {
          // The spells socketed in this item become triggered-only.
          for (const sg of this.gems) {
            if (sg.slot !== slot || sg.def.kind !== 'active') continue;
            const idx = this.actives.findIndex((a) => a.gemUid === sg.gem.uid);
            const choice = this.actives[idx];
            if (!choice || choice.skill.type !== 'spell') continue;
            if (!(eff.spellTags ?? []).every((t) => choice.skill.tags.includes(t))) continue;
            const trig = choice.triggered ? choice : this.asTriggered(choice, `trig:${choice.key}`);
            this.actives[idx] = trig;
            skills.push(trig);
          }
        } else if (eff.kind === 'castGranted') {
          const gd = gemDef(eff.skillId);
          if (gd.kind === 'active')
            skills.push(
              this.asTriggered(
                {
                  key: `granted:${eff.skillId}`,
                  gemUid: null,
                  skill: resolveActive(gd, eff.level ?? 1),
                  supports: [],
                  addedTags: [],
                  costMult: 1,
                  usable: true,
                  costsLife: false,
                },
                `granted:${slot}:${i}:${eff.skillId}`,
              ),
            );
        }
        this.triggers.push({ key, def, slot, skills, tagMask: tagMask(def.tags) });
      });
    }
    // Trigger supports: the spells they are linked to (in the same item) are cast by the trigger.
    for (const sg of this.gems) {
      if (sg.def.kind !== 'support' || !sg.def.trigger) continue;
      const skills: SkillChoice[] = [];
      for (const other of this.gems) {
        if (other.slot !== sg.slot || other.def.kind !== 'active') continue;
        const idx = this.actives.findIndex((a) => a.gemUid === other.gem.uid);
        const choice = this.actives[idx];
        if (!choice || choice.skill.type !== 'spell' || !supportApplies(sg.def, choice.skill))
          continue;
        const trig = choice.triggered ? choice : this.asTriggered(choice, `trig:${choice.key}`);
        this.actives[idx] = trig;
        skills.push(trig);
      }
      const def = { ...sg.def.trigger, chance: levelValue(sg.def.trigger.chance, sg.level) };
      this.triggers.push({
        key: `${sg.slot}:s${sg.gem.uid}`,
        def,
        slot: sg.slot,
        skills,
        tagMask: tagMask(def.tags),
      });
    }
  }

  /** Skills that only a trigger of their own casts (a counter-attack when hit): never the primary skill. */
  private linkSelfTriggers(): void {
    for (const sg of this.gems) {
      if (sg.def.kind !== 'active' || !sg.def.selfTrigger) continue;
      const idx = this.actives.findIndex((a) => a.gemUid === sg.gem.uid);
      const choice = this.actives[idx];
      if (!choice) continue;
      const trig = choice.triggered ? choice : this.asTriggered(choice, `trig:${choice.key}`);
      this.actives[idx] = trig;
      const def = sg.def.selfTrigger;
      this.triggers.push({
        key: `${sg.slot}:self${sg.gem.uid}`,
        def,
        slot: sg.slot,
        skills: [trig],
        tagMask: tagMask(def.tags),
        self: true,
      });
    }
  }

  private asTriggered(c: SkillChoice, key: string): SkillChoice {
    return {
      ...c,
      key,
      triggered: true,
      skill: { ...c.skill, tags: [...c.skill.tags, 'triggered'] },
    };
  }

  /**
   * The conditions that hold in a typical fight (EXPANSION 5.10). Low life counts when reserved life
   * is at least 65% of the maximum, and recent crits when the primary skill crits at least 20%.
   */
  /**
   * The hexes applied on hit: the hex gems in the same item as the primary skill when Hexing Strikes is there too,
   * and any a unique grants. A hex's level sets its effect, curse effect scales it, and the hex limit caps how many.
   */
  private deriveHexes(db: ModDB, ctx: ModCtx): PlayerHex[] {
    const out: PlayerHex[] = [];
    const prim = this.gems.find((g) => g.gem.uid === this.primary.gemUid);
    if (
      prim &&
      this.gems.some((g) => g.slot === prim.slot && g.def.kind === 'support' && g.def.hexOnHit)
    )
      for (const g of this.gems)
        if (g.slot === prim.slot && g.def.kind === 'active' && g.def.utility?.kind === 'curse') {
          out.push({ id: g.def.utility.hex, level: g.level, effect: 0 });
          this.hexTouched.add(g.gem.uid);
        }
    for (const a of this.actives) {
      const u = a.skill.utility;
      if (a.usable && u?.kind === 'curse' && curseAuraOf(a))
        out.push({ id: u.hex, level: a.skill.level, effect: 0 });
    }
    for (const id of ALL_HEX_IDS) {
      const lv = db.sum('base', `hexOnHit.${id}`, ctx);
      if (lv > 0 && !out.some((h) => h.id === id)) out.push({ id, level: lv, effect: 0 });
    }
    const mult = db.mult('curseEffect', ctx);
    for (const h of out) h.effect = Math.round(hexEffect(h.id, h.level) * mult * 10) / 10;
    out.sort((a, b) => b.effect - a.effect);
    this.hexLimit = BASE_HEX_LIMIT + Math.floor(db.sum('base', 'hexLimit', ctx));
    return out.slice(0, this.hexLimit);
  }

  /**
   * A skill that applies the curses linked to it (Ruin Ritual) takes the curse gems of its own item; they are then applied by it and
   * not cast on their own.
   */
  private linkCurses(db: ModDB, ctx: ModCtx): void {
    const mult = db.mult('curseEffect', ctx);
    for (const a of this.actives) {
      if (!a.usable || !a.skill.dot?.perCurse) continue;
      const g = this.gems.find((x) => x.gem.uid === a.gemUid);
      if (!g) continue;
      const linked: PlayerHex[] = [];
      for (const o of this.gems)
        if (
          o.slot === g.slot &&
          o.gem.uid !== g.gem.uid &&
          o.def.kind === 'active' &&
          o.def.utility?.kind === 'curse'
        ) {
          linked.push({
            id: o.def.utility.hex,
            level: o.level,
            effect: Math.round(hexEffect(o.def.utility.hex, o.level) * mult * 10) / 10,
          });
          this.hexTouched.add(o.gem.uid);
        }
      a.linked = linked.sort((x, y) => y.effect - x.effect);
    }
  }

  /** The curses cast by utility gems: level sets the effect, curse effect scales it. */
  private deriveCurses(db: ModDB, ctx: ModCtx): PlayerHex[] {
    const out: PlayerHex[] = [];
    const mult = db.mult('curseEffect', ctx);
    for (const a of this.actives) {
      const u = a.skill.utility;
      if (!a.usable || a.triggered || u?.kind !== 'curse') continue;
      if (a.gemUid !== null && this.hexTouched.has(a.gemUid)) continue;
      out.push({
        id: u.hex,
        level: a.skill.level,
        effect: Math.round(hexEffect(u.hex, a.skill.level) * mult * 10) / 10,
      });
    }
    out.sort((a, b) => b.effect - a.effect);
    return out;
  }

  /** What the character's hexes do to a hit enemy: resistance shifts and physical vulnerability. */
  hexTarget(): {
    resShift: number[];
    vuln: number;
    vulnAll: number;
    damageMult: number;
    speedMult: number;
  } {
    const t = hexTotals(this.sheetHexes);
    return {
      resShift: NO_SHIFT.map((_, i) => -t.res[i]),
      vuln: t.vulnPhys,
      vulnAll: t.vulnAll,
      damageMult: t.damageMult,
      speedMult: t.speedMult,
    };
  }

  steadyMask(mode: SteadyMode): number {
    let m = maskOr(this.cond.peek('hitRecently'), this.cond.peek('usedFlaskRecently'));
    // A buff that something can grant is assumed up, as a charge is assumed held.
    for (const id of BUFF_IDS)
      if (this.buffSource[id] && !this.briefBuffs.has(id))
        m = maskOr(m, this.cond.peek(BUFFS[id].cond));
    // A summon's minions are assumed standing (the first of a group, the one the character keeps up).
    for (const c of this.standingConds) m = maskOr(m, this.cond.peek(c));
    if (this.sheetHexes.length) m = maskOr(m, this.cond.peek('targetCursed'));
    for (const h of this.sheetHexes) {
      const c = HEXES[h.id].selfCond;
      if (c) m = maskOr(m, this.cond.peek(c));
    }
    if (mode === 'clearing') m = maskOr(m, this.cond.peek('killedRecently'));
    const d = this.defence(m);
    if (this.reservedLife >= 0.65 * d.maxLife) m = maskOr(m, this.cond.peek('onLowLife'));
    const hand = this.profile(this.primary, m).hands[0];
    if (hand && hand.critChance >= 0.2) m = maskOr(m, this.cond.peek('critRecently'));
    return m;
  }

  private extraTags(): SkillTag[] {
    return [...(this.dualWielding ? DUAL_TAGS : []), ...(this.holdingShield ? SHIELD_TAGS : [])];
  }

  /** The profile of a skill for a condition mask and a bitmask of active flasks (cached). */
  profile(
    choice: SkillChoice,
    conds: number = this.configConds,
    flaskMask: number = this.defaultDyn,
    /** Without the buffs the skill's own blows keep up (the profile they are worked out from). */
    plain = false,
  ): SkillProfile {
    let c = maskAnd(conds, this.cond.all);
    // A skill whose hit gives a buff (Thunder Rebuke), or that stands in its own storm (Whirlwind Cleave), has the buff while it is used again and
    // again. That is the sheet's assumption, as it is for charges: the sim passes the charges it holds, and keeps its own buffs.
    if (
      !plain &&
      !this.config.charges &&
      !choice.triggered &&
      (choice.skill.hitBuff || choice.skill.stanceStorm)
    )
      for (const id of ownBuffs(
        this.profile(choice, c, flaskMask, true),
        this.db.mult('buffDuration'),
      ))
        c = maskOr(c, this.cond.peek(BUFFS[id].cond));
    // A war-cry totem's buff on its owner reaches the totem's own blows too: it strikes with the owner's stats (as in the
    // reference), and it is active only while the owner is near.
    if (choice.skill.ancestral)
      c = maskOr(c, this.cond.peek(BUFFS[choice.skill.ancestral.buff].cond));
    const k = `${choice.key}|${c}|${flaskMask}`;
    let p = this.profiles.get(k);
    if (p) return p;
    const supportMods: Mod[] = [];
    for (const s of choice.supports)
      supportMods.push(...gemMods((s.def as SupportGemDef).mods, s.level, s.def.id));
    // A support can give a skill the strength bonus of a keystone: Firm Hold for physical projectile attacks, Steel Resolve for spells.
    if (supportMods.some((m) => m.stat === 'ironGrip'))
      supportMods.push(
        mod('damage', 'inc', this.attrs.str * STR_MELEE_PHYS_INC, {
          damageTypes: ['physical'],
          tags: ['projectile', 'attack'],
        }),
      );
    if (supportMods.some((m) => m.stat === 'ironWill'))
      supportMods.push(
        mod('damage', 'inc', this.attrs.str * STR_MELEE_PHYS_INC, { tags: ['spell'] }),
      );
    const base = this.dbWith(flaskMask);
    let db = base;
    if (choice.skill.mods.length || supportMods.length) {
      // One database per skill and flask state, shared by every condition mask.
      const dk = `${choice.key}|${flaskMask}`;
      let sdb = this.skillDbs.get(dk);
      if (!sdb) this.skillDbs.set(dk, (sdb = base.extend([...choice.skill.mods, ...supportMods])));
      db = sdb;
    }
    const input = {
      skill: choice.skill,
      db,
      hands: choice.skill.type === 'attack' ? this.hands : [],
      extraTags: [...this.extraTags(), ...choice.addedTags],
      costMult: choice.costMult,
      conds: c,
      statValue: (s: StatId) =>
        s === 'rage'
          ? Math.min(this.rageMax, (flaskMask >> DYN_SHIFT) & RAGE_MASK)
          : this.statValue(s),
    };
    p = buildProfile(input);
    // What the skill and its supports give on events (charges, buffs, rage, recovery): rolled when the skill hits.
    p.gains = [...choice.skill.mods, ...supportMods].filter((m) => GAIN_STAT.test(m.stat));
    // What a strike sends out is not melee (an area about the one struck is the strike's own).
    const after = choice.skill.afterHit;
    if (after && after.kind !== 'area' && choice.skill.tags.includes('melee')) {
      const notMelee = (x: string) => x !== 'melee' && x !== 'strike';
      const f = buildProfile({
        ...input,
        skill: {
          ...choice.skill,
          tags: choice.skill.tags.filter(notMelee),
          types: choice.skill.types.filter(notMelee),
        },
      });
      f.gains = p.gains;
      p.followUp = f;
      p.followShare = handAverage(f) / Math.max(1e-9, handAverage(p));
    }
    // An aftershock that adds physical damage of its own hits harder than the slam by more than its share.
    const quake = choice.skill.aftershock?.added;
    if (quake) {
      const lv = choice.skill.level;
      const q = buildProfile({
        ...input,
        db: db.extend([
          mod('damage.min', 'base', levelValue(quake.min, lv), { damageTypes: ['physical'] }),
          mod('damage.max', 'base', levelValue(quake.max, lv), { damageTypes: ['physical'] }),
        ]),
      });
      q.gains = p.gains;
      p.quake = q;
      p.quakeShare = handAverage(q) / Math.max(1e-9, handAverage(p));
    }
    this.profiles.set(k, p);
    return p;
  }

  /** What a banner put down with this many stages adds to its character buff: the same mods again, for each percent of its effect per stage. */
  private bannerExtra(stages: number): Mod[] {
    const out: Mod[] = [];
    for (const a of this.utilities) {
      const u = a.skill.utility;
      if (u?.kind !== 'buff' || !u.banner) continue;
      const f = (u.banner.perStage.effect * stages) / 100;
      const cond = { id: BUFFS[u.buff].cond };
      for (const m of gemMods(u.mods, a.skill.level, a.skill.id))
        out.push({
          ...m,
          value: m.value * f,
          condition: cond,
          source: { kind: 'gem' as const, id: a.skill.id },
        });
    }
    return out;
  }

  /** The mod database with the flasks, the rage and the banner's stages in the dynamic mask added (cached). */
  dbWith(dyn: number): ModDB {
    if (!dyn) return this.db;
    let db = this.flaskDbs.get(dyn);
    if (!db) {
      const flasks = dyn & ((1 << DYN_SHIFT) - 1);
      const extra: Mod[] = rageMods(Math.min(this.rageMax, (dyn >> DYN_SHIFT) & RAGE_MASK));
      const stages = dyn >> BANNER_SHIFT;
      if (stages > 0) extra.push(...this.bannerExtra(stages));
      this.flasks.forEach((f, i) => {
        if (flasks & (1 << i)) extra.push(...f.buff);
      });
      db = this.db.extend(extra);
      this.flaskDbs.set(dyn, db);
    }
    return db;
  }

  /**
   * Defences for a condition mask and a bitmask of active flasks (cached). `lifeMult` multiplies maximum life and energy shield
   * (a duel's life curve, docs/DUEL-BALANCE.md 4.2): only the sim passes it, so the sheet shows the character as it is.
   */
  defence(
    conds: number = this.configConds,
    flaskMask: number = this.defaultDyn,
    lifeMult = 1,
  ): Defence {
    const c = maskAnd(conds, this.cond.all);
    const k = lifeMult === 1 ? `${c}|${flaskMask}` : `${c}|${flaskMask}|${lifeMult}`;
    let d = this.defences.get(k);
    if (!d) {
      const db = this.dbWith(flaskMask);
      d = defenceFromDb(
        db,
        { tags: 0, ancestry: 0, conds: c, statValue: this.statValue },
        {
          isPlayer: true,
          resistPenalty: this.config.resistPenalty,
          reservedLife: this.reservedLife,
          lifeMult,
        },
      );
      this.defences.set(k, d);
    }
    return d;
  }

  /** Expected-value skill stats against a target (default: the reference monster). */
  skillSheet(
    choice: SkillChoice = this.primary,
    target?: TargetState,
    conds: number = this.configConds,
    /** Uses per second; the default is the skill's own speed. Triggered skills pass their rate. */
    usesOverride?: number,
    /** Mana (or life) per second that triggered skills take from the same pool. */
    resourceTaken = 0,
    /** The share of the character's time the skill has: secondary casts take the rest. */
    timeShare = 1,
    /** What the rotation plan gives the skill (Character.plan): the times it fires a second, and the uses a second that are paid for. */
    planned?: { fires: number; acts: number },
  ): SkillSheet {
    // A projectile that changes form with distance has changed by the time it reaches a target that far (Frost Lance).
    const p0 = this.profile(choice, conds);
    let p =
      p0.skill.form && (this.config.targetDistance ?? 3) > p0.skill.form.after
        ? formedProfile(p0)
        : p0;
    const hexed = this.hexTarget();
    let t: TargetState = target ?? {
      def: referenceMonster(this.config.areaLevel, this.config.difficulty).defence,
      shock: 0,
      resShift: hexed.resShift,
      vuln: hexed.vuln,
      vulnAll: hexed.vulnAll,
    };
    const d = this.config.targetDistance;
    // A crystal exposes what stands near it before it bursts, so its burst lands on the exposed target (Rime Core).
    const ex = p.skill.crystal?.exposure;
    if (ex) {
      const cold = DAMAGE_TYPES.indexOf('cold');
      t = { ...t, resShift: t.resShift.map((r, i) => (i === cold ? r - ex : r)) };
    }
    // Deep Chill: the reference monster the skill keeps chilled takes more cold damage, as much as an average hit chills it.
    if (!target && p.chillTaken) {
      const ex = expectedHit(p, p.hands[0], t, d ?? 3);
      const chill = ailmentsFromHit(p, p.hands[0], ex.avgH, ex.avgHA, false, t, () => true).chill;
      if (chill > 0) t = { ...t, vulnType: [0, 0, chill, 0, 0] };
    }
    // A charge's bonus is for the run it makes; the sheet's fight is at the target, in reach, where nothing is left to run.
    if (p.distMore?.travel) p = { ...p, distMore: null };
    // A totem or brand shoots on its own, whatever the character does; traps and mines go off several at a time.
    const deployN = choice.deploy ? p.deployCount + p.deployExtra : 1;
    const standing = choice.deploy === 'totem' || choice.deploy === 'brand';
    // The mines laid together give the hits near them a chance to deal double damage (Heavy Charge).
    if (choice.deploy === 'mine' && p.mineDouble > 0)
      p = { ...p, doubleChance: Math.min(1, p.doubleChance + (p.mineDouble * deployN) / 100) };
    // A skill with a cooldown of its own is used as often as the cooldown (and the charges that skip it) allow; the weapon fills the rest.
    const cdRate =
      usesOverride === undefined && !planned && !choice.deploy && choice.gemUid !== null
        ? this.cooldownRate(choice, conds)
        : undefined;
    const usesPerSec =
      planned?.fires ??
      usesOverride ??
      (cdRate !== undefined
        ? Math.min(timeShare / p.useTime, cdRate)
        : standing
          ? deployN / p.useTime
          : (timeShare / p.useTime) *
            (choice.deploy ? deployN * (p.deployScatter ? SCATTER_HIT_SHARE : 1) : 1));
    const perType = [0, 0, 0, 0, 0];
    let perUse = 0;
    let hc = 0;
    let stun = 0;
    let cc = 0;
    let cm = 0;
    let ign = 0;
    let igs = 0;
    let bl = 0;
    let po = 0;
    const n = p.hands.length;
    // A skill whose use sets something going that deals the damage (circling blades, a mote that strikes) is worth those hits
    // instead (src/calc/channelFx.ts); a channel adds the thorns its release leaves, and ground that hurts adds its pulses.
    const setGoing = standingHits(p, usesPerSec);
    if (setGoing) p = setGoing.profile;
    // A totem's shots start a little toward the target, a trap's, a mine's and a brand's on it.
    // (A mortar's arrows are counted from the totem's place by `deployedEffects`.)
    const distance = p.skill.mortar
      ? (this.config.targetDistance ?? 3)
      : shotDistance(choice.deploy, this.config.targetDistance ?? 3);
    // What one shot, trap or mine of a deployed skill lands on the target, and what its mines add (src/calc/deployed.ts).
    const dep = deployedEffects(choice, p, t, this.config.targetDistance ?? 3, usesPerSec);
    // What a strike sends out after it has to hit too (src/calc/afterHit.ts).
    const followed = p.skill.afterHit ? expectedHit(p, p.hands[0], t, d) : null;
    const patches = usesPerSec * (choice.triggered ? 1 : 1 + p.repeats);
    const illusion =
      p.skill.orb?.kind === 'illusion'
        ? { distance: d ?? 3, speed: this.defence(conds).moveSpeed }
        : undefined;
    // Otherwise a barrage lands every projectile on one target; a shotgun some of them; a cone is a second hit with each shot;
    // a geyser blasts again and again while it stands; ground that hurts adds its pulses.
    const volley = setGoing
      ? setGoing.hitsPerSec /
        Math.max(1e-9, usesPerSec) /
        ((choice.triggered ? 1 : 1 + p.repeats) * p.pulses)
      : ((p.skill.mortar
          ? 1
          : volleyHits(
              p,
              distance,
              followed ? followed.hitChance * (1 - followed.blockChance) : 1,
            )) +
          groundHits(p, patches, distance)) *
          channelMult(p, illusion) *
          geyserHits(p, usesPerSec) *
          dep.hits +
        sporeMult(p, distance);
    const exs = p.hands.map((h) => expectedHit(p, h, t, d));
    // A repeating skill (Echoing Cast) lands several times per use; a triggered one does not repeat. A spin sweeps, a slam quakes,
    // a strike calls beams or puts charges on the enemy: the hits a use lands, in blows of the skill (src/calc/melee.ts).
    const lands = landsPerUse(p, {
      usesPerSec,
      triggered: !!choice.triggered,
      volley,
      land: exs.reduce((s, ex) => s + ex.hitChance * (1 - ex.blockChance), 0) / Math.max(1, n),
    });
    p.hands.forEach((h, i) => {
      const ex = exs[i];
      const w = p.bothHands ? 1 : 1 / n;
      for (let k = 0; k < 5; k++) perType[k] += ex.perType[k] / n;
      perUse += ex.perUse * w;
      hc += ex.hitChance / n;
      stun += ex.stunChance / n;
      cc += h.critChance / n;
      cm += h.critMulti / n;
      const land = ex.hitChance * (1 - ex.blockChance);
      const handUses = (p.bothHands ? usesPerSec : usesPerSec / n) * lands;
      // (A skill that picks its element for each use burns, and so ignites, in one use of three: the figures are for fire.)
      const ailUses = handUses * (p.skill.element ? ELEMENT_SHARE : 1);
      const ail = expectedAilments(p, h, t, d, ailUses, land);
      // Of the ignites (or bleeds) alive at once only the strongest burns (src/calc/ailmentMax.ts); a skill's burning debuffs
      // add up and go by the average ignite.
      const top = strongestOf(p, h, t, d, ailUses * land, ex.critGivenHit);
      ign = Math.max(ign, ail.igniteDps);
      igs = Math.max(igs, ail.igniteDps * top.ignite);
      bl = Math.max(bl, ail.bleedDps * top.bleed);
      po += ail.poisonDps;
    });
    // A chain of mines: each deals more than the one before it, so a set deals more on average.
    if (choice.deploy === 'mine' && p.mineChain > 0)
      perUse *= 1 + ((p.mineChain / 100) * (deployN - 1)) / 2;
    // The debuffs a skill leaves on its target make its own later hits hit harder (Snare Shot).
    perUse *= 1 + ownDebuffMore(p, usesPerSec * lands);
    let hitDps = perUse * usesPerSec * lands * dep.more + dep.add * usesPerSec * lands;
    if (cdRate !== undefined && timeShare - usesPerSec * p.useTime > 1e-6)
      hitDps +=
        this.skillSheet(this.defaultAttack, target, conds).hitDps *
        (timeShare - usesPerSec * p.useTime) *
        0.9;
    // While its totems and brands stand and shoot, the character itself fights with its weapon.
    if (standing && usesOverride === undefined && !planned && choice.gemUid !== null)
      hitDps += this.skillSheet(this.defaultAttack, target, conds).hitDps * 0.9;
    const dotDps = this.skillDotDps(choice, p, t, usesPerSec, ign);
    const ailmentDps = igs + bl + po + dotDps;
    const totalDps = hitDps + ailmentDps;
    // Sustain: the share of uses the resource regeneration alone can pay for. It is information only: the DPS above is
    // the skill at full rate, since flasks, uniques and the tree all change mana in ways a sheet cannot foresee.
    let sustain = 1;
    if (p.cost > 0 && choice.gemUid !== null && (usesOverride === undefined || planned)) {
      const d = this.defence(conds);
      const regen = Math.max(0, (choice.costsLife ? d.lifeRegen : d.manaRegen) - resourceTaken);
      // A deployed skill is paid for when it is put down, not at each of its shots.
      const paid = planned ? planned.acts : choice.deploy ? timeShare / p.useTime : usesPerSec;
      sustain = Math.min(1, regen / (p.cost * paid));
    }
    return {
      name: choice.skill.name,
      id: choice.skill.id,
      isDefault: choice.gemUid === null,
      note: choice.skill.element
        ? 'Each use picks fire, cold or lightning at random; the figures are for fire'
        : undefined,
      avgHit: perType.reduce((a, b) => a + b, 0),
      perType,
      critChance: cc,
      critMulti: cm,
      hitChance: hc,
      usesPerSec,
      stunChance: stun,
      hitDps,
      igniteDps: igs,
      bleedDps: bl,
      poisonDps: po,
      dotDps,
      ailmentDps,
      totalDps,
      sustain,
      cost: p.cost,
      range: skillRange(p),
    };
  }

  /**
   * What the debuffs of damage over time a skill inflicts deal a second to one target when it is used as the sheet says: a
   * renewed one all the time its uses keep up with its length, layers as many as the uses of its length fit, stages at the cap.
   */
  private skillDotDps(
    choice: SkillChoice,
    p: SkillProfile,
    t: TargetState,
    usesPerSec: number,
    igniteDps: number,
  ): number {
    const def = t.def;
    const taken = (type: number, shift = 0): number => {
      if (def.immune[type] || (type === 4 && def.immuneChaos)) return 0;
      const res =
        type === 0
          ? 0
          : effectiveRes(def.res[type] + (t.resShift[type] ?? 0) + shift, def.maxRes[type]);
      return (
        (1 - res / 100) * def.damageTakenMult * shockTaken(def, t.shock) * def.damageTakenType[type]
      );
    };
    let dps = 0;
    const sd = p.skillDot;
    if (sd) {
      const spec = sd.spec;
      let per = sd.dps;
      let seconds = sd.seconds;
      if (spec.perCurse) {
        const n = Math.min(choice.linked?.length ?? 0, this.hexLimit);
        per *= 1 + (levelValue(spec.perCurse.more, choice.skill.level) * n) / 100;
        seconds *= 1 + (spec.perCurse.longer * n) / 100;
      }
      // A projectile that carries its debuff renews it all the time it is near the target, on top of the debuff's own length.
      if (spec.stack === 'refresh') seconds += carriedSeconds(p, this.config.targetDistance ?? 3);
      const uptime = Math.min(1, seconds * usesPerSec);
      let exposed = 0;
      if (spec.stack === 'refresh') {
        // Ground that lingers holds the debuff for as long as it lasts; a patch is renewed as the arrows come.
        const ground = choice.skill.leaves ? choice.skill.leaves.seconds * usesPerSec : uptime;
        dps = per * Math.min(1, spec.ground ? ground : uptime);
        // Spore pods each hold their own on the target: as many as stand about it at once.
        if (choice.skill.pods)
          dps = per * podsOver(p) * usesPerSec * choice.skill.pods.seconds * p.skillDuration;
      } else if (spec.stack === 'layers') {
        dps = per * Math.min(spec.cap ?? 20, seconds * usesPerSec);
      } else {
        const stages = uptime >= 1 ? (spec.cap ?? 8) : 1;
        dps = per * (1 + ((spec.stagePct ?? 0) / 100) * (stages - 1)) * uptime;
        // At the top stage the debuff exposes the enemy, which lowers the resistance its own damage is taken after.
        if (uptime >= 1) exposed = exposureShift(spec, sd.type);
      }
      dps *= taken(sd.type, exposed);
    }
    if (p.decay) dps += p.decay.dps * taken(4) * Math.min(1, p.decay.seconds * usesPerSec);
    // A Torch Arrow's ignite also leaves burning debuffs, each worth a share of it, a few at once.
    const bn = choice.skill.burning;
    if (bn && igniteDps > 0) {
      // (A critical strike always ignites, so the share of hits that ignite is higher than the skill's chance.)
      const crit = p.hands[0]?.critChance ?? 0;
      const per = crit + (1 - crit) * p.ignite.chance;
      const stacks = Math.min(bn.cap, Math.max(1, per * usesPerSec * bn.seconds));
      dps += (igniteDps * levelValue(bn.pct, choice.skill.level) * stacks) / 100;
    }
    return dps;
  }

  /**
   * Effective HP against the reference monster's hit, split by damage type as `hitMix` says: shares of
   * physical, lightning, cold and fire (§8.1). The default is the typical mix of a map.
   */
  ehp(def: Defence = this.defence(), hitMix: readonly number[] = DEFAULT_HIT_MIX): number {
    const { hit, hc } = this.againstReference(def);
    const pool = def.maxLife - this.reservedLife + def.maxEs;
    let taken = 0;
    // (The Mountain's Hide: a share of armour meets elemental hits too.)
    const eleArmour = (t: number) =>
      t >= 1 && t <= 3 && def.armourVsEle > 0
        ? 1 - Math.min(0.9, armourReduction(def.armour * def.armourVsEle, hit))
        : 1;
    const resMult = (t: number) =>
      def.immune[t] ? 0 : eleArmour(t) * (1 - effectiveRes(def.res[t], def.maxRes[t]) / 100);
    for (const [t, w] of hitMix.entries()) {
      let m: number;
      if (t === 0) {
        // A share of physical damage may be taken as another type (and mitigated as that type).
        const physMult = 1 - Math.min(0.9, armourReduction(def.armour, hit) + def.physReduction);
        const moved = def.physTakenAs.reduce((x, y) => x + y, 0);
        m = (1 - moved) * physMult * def.damageTakenType[0];
        for (let u = 1; u < def.physTakenAs.length; u++)
          m += def.physTakenAs[u] * resMult(u) * def.damageTakenType[u];
      } else m = resMult(t) * def.damageTakenType[t];
      taken += w * m;
    }
    // Hexed monsters deal less damage and act more slowly.
    const hexed = this.hexTarget();
    taken *= hexed.damageMult * hexed.speedMult;
    const avoid = hc * (1 - def.blockAttack);
    return pool / Math.max(0.01, taken * def.damageTakenMult * avoid);
  }

  /**
   * The reference monster of the area: its hit, its accuracy and the chance its attacks hit the character (what `ehp` and the
   * sheet use; the Character tab's tips show the numbers).
   */
  againstReference(def: Defence = this.defence()): { hit: number; accuracy: number; hc: number } {
    const level = this.config.areaLevel;
    const d = this.config.difficulty;
    const hit = monsterHit(statLevel(level, d)) * Math.sqrt(d.base);
    const mon = referenceMonster(level, d);
    const accuracy = mon.defence.maxLife > 0 ? mon.profile(0).hands[0].accuracy : 0;
    const hc = def.cannotEvade ? 1 : hitChance(accuracy, def.evasion);
    return { hit, accuracy, hc };
  }

  /**
   * What armour and evasion are worth against the area's monsters, for the Character tab: the share of a typical physical hit
   * taken off (armour and flat reduction), and the chance to evade an attack.
   */
  mitigation(def: Defence = this.defence()): { physReduction: number; evade: number } {
    const { hit, hc } = this.againstReference(def);
    return {
      physReduction: Math.min(0.9, armourReduction(def.armour, hit) + def.physReduction),
      evade: 1 - hc,
    };
  }

  /**
   * The skills other than the main ones, in the order the character considers them (the Strategy tab): the order the strategy
   * gives, or by default the emergency skills, the utility skills, the other damage skills, and the periodic ones, the longest
   * pause first.
   */
  get rotation(): RotationEntry<SkillChoice>[] {
    if (!this.rotationCache) {
      const rank = (e: RotationEntry<SkillChoice>) =>
        e.role === 'emergency' || e.role === 'escape'
          ? 0
          : e.choice.skill.utility
            ? 1
            : e.role === 'periodic'
              ? 3
              : 2;
      const pause = new Map(
        this.rotationBase.map((e) => [e, e.role === 'periodic' ? this.cooldownOf(e.choice) : 0]),
      );
      const byDefault = [...this.rotationBase].sort(
        (a, b) => rank(a) - rank(b) || pause.get(b)! - pause.get(a)!,
      );
      this.rotationCache = ordered(byDefault, (c) => c.gemUid, this.build.strategy?.order);
    }
    return this.rotationCache;
  }

  /** What the strategy makes of a skill the character casts (undefined for one it does not, or the weapon). */
  entryOf(c: SkillChoice): RotationEntry<SkillChoice> | undefined {
    return (
      this.mains.find((e) => e.choice === c) ??
      this.rotationBase.find((e) => e.choice === c) ??
      this.unused.find((e) => e.choice === c)
    );
  }

  /**
   * The damage skills cast every so often (EXPANSION 5.5a): the periodic ones of the strategy. One with less reach than the main
   * skill fires when an enemy happens to be within its reach.
   */
  get secondaries(): SkillChoice[] {
    return this.rotation
      .filter((e) => e.role === 'periodic' && !e.choice.skill.utility)
      .map((e) => e.choice);
  }

  /** The main skill in a kind of fight: the first main skill whose condition fits it, or the weapon. */
  mainFor(scenario: Scenario): SkillChoice {
    return (
      this.mains.find((e) => !e.choice.skill.utility && whenFits(e.when, scenario))?.choice ??
      this.defaultAttack
    );
  }

  /** Whether any skill waits for a kind of fight: then a pack and a boss make different rotations. */
  get splitsByFight(): boolean {
    return [...this.mains, ...this.rotationBase].some((e) => e.when !== 'any');
  }

  /**
   * Uses a second that a skill's own cooldown allows, counting the charges that skip it: each use gains charges at the skill's
   * chance, and each charge spent buys one more use. Undefined for a skill with no cooldown.
   */
  cooldownRate(
    choice: SkillChoice,
    conds: number = this.configConds,
    capped = true,
  ): number | undefined {
    const cd0 = choice.skill.cooldown;
    if (cd0 === undefined) return undefined;
    const p = this.profile(choice, conds);
    let rate = Math.max(0.1, p.cooldownRecovery) / Math.max(0.05, cd0);
    const b = choice.skill.bypass;
    if (b) {
      let chance = 0;
      for (const ev of ['hit', 'meleeHit'] as const) {
        const stat = chargeStat(ev, b.charge);
        chance += this.db.sum('base', stat);
        for (const m of p.gains) if (m.stat === stat && m.kind === 'base') chance += m.value;
      }
      const gain = (chance / 100) * (1 + p.repeats);
      rate /= Math.max(0.05, 1 - gain / b.n);
    }
    return capped ? Math.min(rate, 1 / p.useTime) : rate;
  }

  /** Seconds before a secondary skill can be cast again (EXPANSION 5.5a). */
  cooldownOf(choice: SkillChoice, conds: number = this.configConds): number {
    const rate = this.cooldownRate(choice, conds);
    // The pause the strategy sets on a periodic skill: kept even when its own cooldown would allow it sooner.
    const every = this.entryOf(choice)?.every;
    if (every !== undefined)
      return Math.max(
        every,
        rate === undefined ? 0 : 1 / rate,
        this.profile(choice, conds).useTime,
      );
    return (
      (rate === undefined ? undefined : 1 / rate) ??
      Math.max(
        SECONDARY_MIN_COOLDOWN,
        SECONDARY_COOLDOWN_USES * this.profile(choice, conds).useTime,
      )
    );
  }

  /** What the rotation plan needs of a skill (docs/SHEET-AUDIT.md). */
  private planSkill(choice: SkillChoice, conds: number, pause: number): PlanSkill {
    const p = this.profile(choice, conds);
    const rate = this.cooldownRate(choice, conds, false);
    const stands = choice.deploy === 'totem' || choice.deploy === 'brand';
    // A debuff that is renewed, not stacked, is not cast again while it holds: it is used again as it runs low (src/calc/dot.ts).
    // Curses linked to the skill lengthen it (see skillDotDps).
    const spec = p.skillDot?.spec;
    const linked = Math.min(choice.linked?.length ?? 0, this.hexLimit);
    const renew = renewalGap(
      p,
      spec?.perCurse && p.skillDot
        ? p.skillDot.seconds * (1 + (spec.perCurse.longer * linked) / 100)
        : undefined,
    );
    return {
      key: choice.key,
      useTime: p.useTime,
      pause,
      cooldown:
        rate !== undefined
          ? { seconds: 1 / Math.max(1e-3, rate), uses: choice.skill.cooldownUses ?? 1 }
          : renew !== undefined
            ? { seconds: renew, uses: 1 }
            : undefined,
      standing: stands
        ? {
            count: p.deployCount,
            seconds: deploySecondsOf(choice, p),
            firstShot: TOTEM_FIRST_SHOT,
            interval: totemInterval(choice, p),
          }
        : choice.deploy
          ? setStanding(choice, p)
          : undefined,
    };
  }

  /**
   * What the character does with its time in a kind of fight (docs/SHEET-AUDIT.md): how many times a second it uses each skill and
   * the weapon, played out the way the sim chooses (`planRotation`). The utility skills come in their order at their own
   * intervals; the periodic damage skills with the reach of the main skill, by their pauses or cooldowns; the main skills that hold in
   * this fight; and the weapon where nothing else can be used.
   */
  plan(conds: number = this.configConds, scenario: Scenario = 'pack'): Plan {
    const k = `${conds}|${scenario}`;
    let plan = this.plans.get(k);
    if (plan) return plan;
    // The character stands where the main skill reaches, and the target stands where the sheet puts it: a periodic skill that
    // reaches as far as either is in reach (one that reaches less than both is counted as never cast).
    const reach = Math.min(
      skillRange(this.profile(this.mainFor(scenario), conds)),
      this.config.targetDistance ?? 3,
    );
    const gap = new Map(this.utilityLoad(conds, scenario).map((u) => [u.choice.key, 1 / u.rate]));
    const rotation: (PlanSkill & { utility: boolean })[] = [];
    for (const e of this.rotation) {
      if (!whenFits(e.when, scenario)) continue;
      const c = e.choice;
      if (c.skill.utility) {
        const every = gap.get(c.key);
        // A utility skill is cast at its own interval (a blink's cooldown is shorter than the pause the character keeps).
        if (every !== undefined)
          rotation.push({ ...this.planSkill(c, conds, every), cooldown: undefined, utility: true });
      } else if (e.role === 'periodic' || e.role === 'keepUp') {
        if (skillRange(this.profile(c, conds)) < reach - 0.05) continue;
        if (e.role === 'periodic') {
          rotation.push({
            ...this.planSkill(c, conds, this.cooldownOf(c, conds)),
            held: e.every !== undefined,
            utility: false,
          });
          continue;
        }
        // A skill kept up is cast again as what it keeps runs low: what it leaves standing (src/sim/ai.ts), or a debuff renewed
        // as it ends (planSkill); one with neither is not counted.
        const st = this.planSkill(c, conds, 0);
        const p = this.profile(c, conds);
        const keep = p.skill.stormOrb ?? p.skill.geyser ?? p.skill.vortex;
        if (keep) {
          // The sim casts it again with its use time and 0.3 s left on the one that ends first, so each of the `max` it holds
          // (one orb) is renewed 0.3 s before it ends.
          const n = 'max' in keep ? keep.max : 1;
          const gap = Math.max(p.useTime, (keep.seconds * p.skillDuration - 0.3) / n);
          rotation.push({ ...st, cooldown: { seconds: gap, uses: 1 }, utility: false });
        } else if (st.cooldown) rotation.push({ ...st, utility: false });
      }
    }
    const mains = this.mains
      .filter((e) => whenFits(e.when, scenario))
      .map((e) => this.planSkill(e.choice, conds, 0));
    plan = planRotation({
      rotation,
      mains,
      weapon: this.profile(this.defaultAttack, conds).useTime,
    });
    this.plans.set(k, plan);
    return plan;
  }

  /**
   * Why a socketed active skill is never cast by the rotation, in words after its name; null when it is cast (or it is a utility
   * skill, whose use is its own judgement). The Skills tab says this where a gem would otherwise show "no change".
   */
  unusedWhy(gemUid: number): string | null {
    const a = this.actives.find((x) => x.gemUid === gemUid);
    if (!a || a.triggered || a.skill.utility) return null;
    if (!a.usable) return a.reason ?? 'cannot be used';
    if (this.mains.some((e) => e.choice.gemUid === gemUid)) return null;
    if (this.unused.some((e) => e.choice.gemUid === gemUid))
      return 'set to Off on the Strategy tab';
    const e = this.rotation.find((x) => x.choice.gemUid === gemUid);
    if (e?.role !== 'periodic' && e?.role !== 'keepUp') return null;
    const main = this.mainFor('pack');
    const reach = Math.min(
      skillRange(this.profile(main, this.configConds)),
      this.config.targetDistance ?? 3,
    );
    return skillRange(this.profile(e.choice, this.configConds)) < reach - 0.05
      ? `never used: shorter reach than ${main.skill.name}`
      : null;
  }

  /** What the plan gives a skill, as `skillSheet` takes it: the times it fires a second, and the uses a second the character pays for. */
  planned(
    choice: SkillChoice,
    conds: number = this.configConds,
    scenario: Scenario = 'pack',
  ): { fires: number; acts: number } {
    const plan = this.plan(conds, scenario);
    if (choice.gemUid === null) return { fires: plan.weapon, acts: plan.weapon };
    const acts = plan.acts[choice.key] ?? 0;
    const p = this.profile(choice, conds);
    // A totem or a brand fires on its own for as long as it stands; a trap or a mine goes off as many times as it was set.
    if (choice.deploy === 'totem' || choice.deploy === 'brand')
      return { fires: plan.shots[choice.key] ?? 0, acts };
    if (choice.deploy)
      return { fires: acts * p.deployCount * (p.deployScatter ? SCATTER_HIT_SHARE : 1), acts };
    return { fires: acts, acts };
  }

  /**
   * Damage a second one target takes from the minions the character's summon skills keep standing, less the time they spend gone
   * (between one lot and the next, and fallen: `falls` is false for a training dummy that does not hit back). They are assumed in
   * reach. A single target: what a blow does to the enemies standing near its target is not counted. A relic (`nova`) deals its
   * nova when the character's attacks hit, so it needs the rotation of the kind of fight; a golem adds to the other minions.
   */
  minionDps(conds: number = this.configConds, scenario: Scenario = 'pack', falls = true): number {
    // What the minions deal does not depend on the target, and the map cards ask for it once for each monster.
    const k = `${conds}|${scenario}|${falls}`;
    let v = this.minionMemo.get(k);
    if (v === undefined) {
      v = 0;
      for (const part of this.summonParts(conds, scenario, falls)) v += part.dps;
      this.minionMemo.set(k, v);
    }
    return v;
  }

  /**
   * What the minions and clones deal, source by source (the Strategy tab's Damage details): one part for each summon skill, then
   * one for each skill that leaves clones. They add up to `minionDps` and `cloneDps`.
   */
  minionParts(conds: number = this.configConds, scenario: Scenario = 'pack'): MinionPart[] {
    return [...this.summonParts(conds, scenario, true), ...this.cloneParts(conds, scenario)];
  }

  private summonParts(conds: number, scenario: Scenario, falls: boolean): MinionPart[] {
    const distance = this.config.targetDistance ?? 3;
    const mainUse = this.profile(this.mainFor(scenario), conds).useTime;
    const rows = [];
    const groups = new Set<string>();
    for (const c of this.utilities) {
      const u = c.skill.utility;
      if (u?.kind !== 'summon') continue;
      // One of a group stands at a time (the colossi): the first, the one the character keeps up.
      if (u.group) {
        if (groups.has(u.group)) continue;
        groups.add(u.group);
      }
      const p = this.profile(c, conds);
      const cap = summonCountOf(u, c.skill.level, p.minionCount);
      // One that adds minions each cast stands as many as the casts in one of their lifetimes bring, up to the cap: the casts
      // the rotation gives it (as a main skill, back to back while nothing else is called for; as a periodic one, at its pause).
      const count =
        u.perCast !== undefined && u.seconds !== undefined
          ? Math.min(
              cap,
              u.perCast *
                u.seconds *
                p.skillDuration *
                (this.plan(conds, scenario).acts[c.key] ?? 0),
            )
          : cap;
      // Minions that last a while are gone between the end of one lot and the landing of the next.
      const duty =
        u.seconds === undefined || u.perCast !== undefined
          ? 1
          : timedDuty(u.seconds * p.skillDuration, p.useTime, mainUse);
      const fallen = falls
        ? minionUptime(u.minion, this.config.areaLevel, p.minionLife, p.minionTaken)
        : 1;
      rows.push({ c, u, p, def: MINIONS[u.minion], count, stand: duty * fallen });
    }
    // A golem that stands gives the other minions flat physical damage, and hits harder for each of them near.
    const golem = rows.find((r) => r.u.golem);
    const others = rows.reduce((n, r) => (r.u.golem ? n : n + r.count * r.stand), 0);
    const parts: MinionPart[] = [];
    for (const { c, u, p, def, count, stand } of rows) {
      const own = summonHit(u, c.skill.level);
      let blow = def.nova ? 0 : minionBlow(def, c.skill.curveLevel, p, distance, own);
      // The golem's flat physical damage, apart, for the types (the sum is the blow as before).
      let added = 0;
      if (u.golem) blow *= 1 + Math.min(u.golem.cap, others * u.golem.perNearby) / 100;
      else if (golem?.u.golem) {
        added = golemAdded(golem.u.golem, golem.c.skill.level, p) * golem.stand;
        blow += added;
      }
      let novas = 0;
      if (u.relic && def.nova && distance <= u.relic.radius * p.radiusMult + RELIC_BESIDE)
        novas =
          relicNova(def, c.skill.curveLevel, p, own) *
          relicNovasPerSec(this.attackUsesPerSec(conds, scenario), u.relic.cooldown);
      const dps = (count * blow * def.rate * p.minionSpeed + novas) * stand;
      const perType = DAMAGE_TYPES.map(() => 0);
      const per = count * def.rate * p.minionSpeed * stand;
      perType[DAMAGE_TYPES.indexOf(def.dtype)] += (blow - added) * per + novas * stand;
      perType[DAMAGE_TYPES.indexOf('physical')] += added * per;
      parts.push({ key: c.key, name: c.skill.name, kind: 'minion', dps, perType });
    }
    return parts;
  }

  /**
   * Damage a second of the clones the character's skills leave where their arrows land (Mirror Quiver): each use of the skill
   * leaves one, and every clone shoots at the target for as long as it stands.
   */
  cloneDps(conds: number = this.configConds, scenario: Scenario = 'pack'): number {
    const k = `${conds}|${scenario}`;
    let v = this.cloneMemo.get(k);
    if (v === undefined) {
      v = 0;
      for (const part of this.cloneParts(conds, scenario)) v += part.dps;
      this.cloneMemo.set(k, v);
    }
    return v;
  }

  private cloneParts(conds: number, scenario: Scenario): MinionPart[] {
    const parts: MinionPart[] = [];
    const hand = this.hands[0];
    for (const c of this.actives) {
      const spec = c.skill.mirror;
      if (!spec) continue;
      const fires = this.planned(c, conds, scenario).fires;
      if (fires <= 0) continue;
      const p = this.profile(c, conds);
      const dps = fires * (1 + p.repeats) * cloneDamage(hand, spec, p);
      // A clone strikes with the weapon's flat damage: its types are the weapon's.
      const flat = hand.flats.map(([lo, hi]) => (lo + hi) / 2);
      const all = flat.reduce((a, b) => a + b, 0);
      const perType = flat.map((f) => (all > 0 ? (dps * f) / all : 0));
      parts.push({
        key: `${c.key}:clones`,
        name: `${c.skill.name} clones`,
        kind: 'clone',
        dps,
        perType,
      });
    }
    return parts;
  }

  /**
   * How many times a second the character makes an attack (the skills of the rotation that are attacks, and the weapon). Each is
   * taken to land: the relic answers a hit, so against an enemy that is often missed this reads a little high.
   */
  private attackUsesPerSec(conds: number, scenario: Scenario): number {
    const plan = this.plan(conds, scenario);
    let n = 0;
    for (const c of [...this.actives, this.defaultAttack]) {
      if (c.skill.utility || c.deploy || c.skill.tags.includes('triggered')) continue;
      if (!this.profile(c, conds).isAttack) continue;
      n += c.gemUid === null ? plan.weapon : (plan.acts[c.key] ?? 0);
    }
    return n;
  }

  /** How the utility skills take the character's time: each is cast once per cooldown (or per buff or curse duration). */
  utilityLoad(
    conds: number = this.configConds,
    scenario: Scenario = 'pack',
  ): { choice: SkillChoice; rate: number; busy: number }[] {
    const k = `${conds}|${scenario}`;
    let r = this.utilityLoads.get(k);
    if (!r) this.utilityLoads.set(k, (r = this.utilityLoadFor(conds, scenario)));
    return r;
  }

  private utilityLoadFor(
    conds: number,
    scenario: Scenario,
  ): { choice: SkillChoice; rate: number; busy: number }[] {
    // A utility skill kept for emergencies is not counted: a fight that goes well never calls for it.
    const cast = this.rotation
      .filter(
        (e) =>
          e.choice.skill.utility &&
          e.role !== 'emergency' &&
          e.role !== 'escape' &&
          whenFits(e.when, scenario),
      )
      .map((e) => e.choice);
    return cast.map((choice) => {
      const u = choice.skill.utility!;
      const p = this.profile(choice, conds);
      const every =
        u.kind === 'buff'
          ? u.banner
            ? BANNER_EVERY
            : u.policy === 'guard'
              ? Math.max(u.cooldown ?? 0, GUARD_EVERY)
              : // An upkeep or rally buff is cast again as it ends, whatever pause the skill keeps after a cast.
                Math.max(u.cooldown ?? 0, u.seconds)
          : u.kind === 'blink'
            ? Math.max(u.cooldown, choice.skill.cooldown ?? 0, BLINK_EVERY)
            : u.kind === 'curse'
              ? HEX_SECONDS * 0.9
              : u.kind === 'summon'
                ? // One that adds minions each cast is cast at its periodic pause.
                  u.perCast !== undefined
                  ? this.cooldownOf(choice, conds)
                  : (u.seconds ?? 90)
                : u.kind === 'offering'
                  ? u.seconds
                  : u.cooldown;
      const rate = 1 / Math.max(every, p.useTime);
      return { choice, rate, busy: rate * p.useTime };
    });
  }

  /** The share of time the main skill of a kind of fight has, after the other skills and the weapon. */
  primaryShare(conds: number = this.configConds, scenario: Scenario = 'pack'): number {
    const main = this.mainFor(scenario);
    const plan = this.plan(conds, scenario);
    return Math.max(0.1, main.gemUid === null ? plan.busy.weapon : (plan.busy[main.key] ?? 0));
  }

  /** The mana (or life) a second that the rotation's other skills and the triggered ones take from the main skill's pool. */
  private resourceTaken(conds: number, scenario: Scenario, target?: TargetState): number {
    const main = this.mainFor(scenario);
    let taken = 0;
    for (const t of this.triggerSheets(conds, target, scenario)) taken += t.manaPerSec;
    for (const t of this.secondarySheets(conds, target, scenario)) taken += t.manaPerSec;
    for (const r of this.utilityLoad(conds, scenario))
      if (r.choice !== main) taken += this.profile(r.choice, conds).cost * r.rate;
    return taken;
  }

  /**
   * The damage a second of the whole rotation against a target in a kind of fight (what `scenarioDps` gives for `sheet`, without
   * the defences): the main skill, the other skills it uses, the triggered skills and the minions. For the map cards, which price
   * the character against many monsters.
   */
  rotationDps(
    conds: number = this.configConds,
    scenario: Scenario = 'pack',
    target?: TargetState,
  ): number {
    const main = this.mainFor(scenario);
    const sheet = this.skillSheet(
      main,
      target,
      conds,
      undefined,
      0,
      1,
      this.planned(main, conds, scenario),
    );
    let dps = sheet.totalDps + this.minionDps(conds, scenario) + this.cloneDps(conds, scenario);
    for (const t of this.secondarySheets(conds, target, scenario)) dps += t.dps;
    for (const t of this.triggerSheets(conds, target, scenario)) dps += t.dps;
    return dps;
  }

  /** The main skill of a kind of fight, at the rate the rotation gives it. */
  mainSheet(
    conds: number = this.configConds,
    scenario: Scenario = 'pack',
    target?: TargetState,
  ): SkillSheet {
    const main = this.mainFor(scenario);
    return this.skillSheet(
      main,
      target,
      conds,
      undefined,
      this.resourceTaken(conds, scenario, target),
      1,
      this.planned(main, conds, scenario),
    );
  }

  /**
   * The other skills the rotation uses in a kind of fight: the periodic damage skills, a second main skill that stands in while the
   * first waits, and the weapon where nothing else can be used.
   */
  secondarySheets(
    conds: number = this.configConds,
    target?: TargetState,
    scenario: Scenario = 'pack',
  ): SecondarySheet[] {
    // Against the reference monster (no target given) the sheet, the Skills tab and the main skill's mana all ask for the same thing.
    if (target) return this.secondarySheetsFor(conds, target, scenario);
    const k = `${conds}|${scenario}`;
    let r = this.secondaryMemo.get(k);
    if (!r) this.secondaryMemo.set(k, (r = this.secondarySheetsFor(conds, undefined, scenario)));
    return r;
  }

  private secondarySheetsFor(
    conds: number,
    target: TargetState | undefined,
    scenario: Scenario,
  ): SecondarySheet[] {
    const main = this.mainFor(scenario);
    const plan = this.plan(conds, scenario);
    const out: SecondarySheet[] = [];
    const add = (choice: SkillChoice, pause: number) => {
      const planned = this.planned(choice, conds, scenario);
      if (planned.acts < 1e-4 && planned.fires < 1e-4) return;
      const sheet = this.skillSheet(choice, target, conds, undefined, 0, 1, planned);
      out.push({
        key: choice.key,
        skill: sheet,
        cooldown: pause,
        usesPerSec: planned.acts,
        dps: sheet.totalDps,
        manaPerSec: this.profile(choice, conds).cost * planned.acts,
      });
    };
    for (const e of this.mains)
      if (e.choice !== main && !e.choice.skill.utility && whenFits(e.when, scenario))
        add(e.choice, 1 / Math.max(1e-3, plan.acts[e.choice.key] ?? 0));
    for (const e of this.rotation)
      if (e.role === 'periodic' && !e.choice.skill.utility && whenFits(e.when, scenario))
        add(e.choice, this.cooldownOf(e.choice, conds));
    if (main.gemUid !== null && plan.weapon > 0.01) add(this.defaultAttack, 1 / plan.weapon);
    return out;
  }

  /**
   * The skills the character's triggers cast, with how often each fires (EXPANSION 5.5). Kill, block and
   * hit-taken triggers depend on the fight and are not estimated here.
   */
  triggerSheets(
    conds: number = this.configConds,
    target?: TargetState,
    scenario: Scenario = 'pack',
  ): TriggeredSheet[] {
    if (target) return this.triggerSheetsFor(conds, target, scenario);
    const k = `${conds}|${scenario}`;
    let r = this.triggerMemo.get(k);
    if (!r) this.triggerMemo.set(k, (r = this.triggerSheetsFor(conds, undefined, scenario)));
    return r;
  }

  private triggerSheetsFor(
    conds: number,
    target: TargetState | undefined,
    scenario: Scenario,
  ): TriggeredSheet[] {
    const out: TriggeredSheet[] = [];
    if (this.triggers.length === 0) return out;
    const main = this.mainFor(scenario);
    const p = this.profile(main, conds);
    const prim = this.skillSheet(
      main,
      target,
      conds,
      undefined,
      0,
      1,
      this.planned(main, conds, scenario),
    );
    for (const src of this.triggers) {
      const d = src.def;
      if (!src.skills.length || (src.tagMask & ~p.tagMask) !== 0) continue;
      // The primary skill is used at regular intervals, and each use produces a triggering event with
      // some probability q. After a firing the trigger waits out its cooldown (k uses long) and then
      // fires on the first event that passes its chance.
      let q = 0;
      if (d.on === 'attack') q = p.isAttack ? 1 : 0;
      else if (d.on === 'hit') q = prim.hitChance;
      else if (d.on === 'crit') q = prim.hitChance * prim.critChance;
      const pass = (q * d.chance) / 100;
      if (pass <= 0) continue;
      const interval = 1 / prim.usesPerSec;
      const wait = Math.max(1, Math.ceil(d.cooldown / interval - 1e-9));
      const uses = 1 / (interval * (wait - 1 + 1 / pass));
      const each = uses / src.skills.length;
      for (const c of src.skills) {
        const sheet = this.skillSheet(c, target, conds, each);
        out.push({
          key: src.key,
          source: src.slot,
          skill: sheet,
          usesPerSec: each,
          dps: sheet.totalDps,
          // A triggered skill costs no mana (as in the reference game).
          manaPerSec: 0,
        });
      }
    }
    return out;
  }

  /**
   * The character sheet. The damage is that of the rotation against a pack; when some skill waits for a kind of fight, the
   * rotation against a boss is worked out too, and `scenarios` holds both totals (comparisons weigh them, see `sheetDps`).
   */
  sheet(
    conds: number = this.configConds,
    scenario?: Scenario,
    target?: TargetState,
  ): CharacterSheet {
    if (scenario) return this.sheetFor(conds, scenario, target);
    const pack = this.sheetFor(conds, 'pack', target);
    const packDps = scenarioDps(pack);
    const bossDps = this.splitsByFight
      ? scenarioDps(this.sheetFor(conds, 'boss', target))
      : packDps;
    return { ...pack, scenarios: { pack: packDps, boss: bossDps } };
  }

  private sheetFor(conds: number, scenario: Scenario, target?: TargetState): CharacterSheet {
    const d = this.defence(conds);
    const main = this.mainFor(scenario);
    const triggered = this.triggerSheets(conds, target, scenario);
    const secondary = this.secondarySheets(conds, target, scenario);
    const triggeredMana =
      triggered.reduce((a, t) => a + t.manaPerSec, 0) +
      secondary.reduce((a, t) => a + t.manaPerSec, 0) +
      this.utilityLoad(conds, scenario).reduce(
        (a, r) => a + this.profile(r.choice, conds).cost * r.rate,
        0,
      );
    const planned = this.planned(main, conds, scenario);
    return {
      level: this.build.level,
      attrs: this.attrs,
      life: d.maxLife,
      mana: d.maxMana,
      es: d.maxEs,
      reservedMana: this.reservedMana,
      reservedLife: this.reservedLife,
      armour: d.armour,
      evasion: d.evasion,
      blockAttack: d.blockAttack,
      blockSpell: d.blockSpell,
      res: d.res.map((r, i) => Math.min(r, d.maxRes[i])),
      maxRes: d.maxRes,
      stunThreshold: d.stunThreshold,
      stunAvoid: d.stunAvoid,
      moveSpeed: d.moveSpeed,
      lifeRegen: d.lifeRegen,
      manaRegen: d.manaRegen,
      skill: this.skillSheet(main, target, conds, undefined, triggeredMana, 1, planned),
      triggered,
      triggeredDps: triggered.reduce((a, t) => a + t.dps, 0),
      hexes: this.sheetHexes,
      secondary,
      secondaryDps: secondary.reduce((a, t) => a + t.dps, 0),
      minionDps: this.minionDps(conds, scenario) + this.cloneDps(conds, scenario),
      ehp: this.ehp(d),
      auras: this.auras.map((a) => ({ name: a.def.name, reserved: a.reserved, active: a.active })),
      warnings: this.warnings,
    };
  }
}

/**
 * How many hits of a projectile skill's one use land on a single target. The projectiles of a use cannot hit the same enemy
 * twice (in the reference game), so it is one, unless they are fired in sequence (all of them), or the skill is flagged to shotgun (those that
 * fly within the target's width at its distance); a cone burst with each shot is one more. What a strike sends out after it, a
 * Whirl Shot's scatter and an orb's bounces are counted in `afterHit.ts`; `hitChance` is the chance a hit lands (for the first).
 */
export function volleyHits(p: SkillProfile, distance: number, hitChance = 1): number {
  const scatter = tornadoHits(p);
  if (scatter !== null) return scatter;
  const b = p.skill.behaviour;
  let hits = 1;
  if (b.kind === 'projectile') {
    if (p.projMode.sequential) hits = p.projectiles;
    else if (p.projMode.shotgun && p.projectiles > 1) hits = shotgunHits(p, distance);
  }
  // A projectile that pierces and comes back hits a target in its path on both legs.
  if (b.kind === 'projectile' && b.returns && p.pierce > 0)
    hits *= 2 + (p.skill.returnMore ?? 0) / 100;
  if (p.skill.cone) hits += p.skill.cone.mult / 100;
  // A rain of stacking explosions: each is a share of the use, and every one lands on the same place. (A rain of rings hits an
  // enemy once however many arrows it has; the extra arrows only reach more ground.)
  if (b.kind === 'ground' && b.count !== undefined && b.spread === 'stack')
    hits *= Math.max(1, p.projectiles / b.count);
  // Pods fall in a scatter around the target: a standing target is inside the burst of some of them.
  if (p.skill.pods) hits = podHits(p);
  if (p.skill.volleys) hits *= volleysHits(p);
  if (p.skill.pulse) hits = orbHits(p, distance);
  // Bursts that travel along a line: the target is under those whose circle reaches it, of the pulses the use counts.
  if (b.kind === 'ground' && b.travels && b.line !== undefined && p.pulses > 0) {
    const n = p.pulses;
    const len = b.line * p.radiusMult;
    const r = b.radius * p.radiusMult + TARGET_RADIUS;
    let under = 0;
    for (let k = 0; k < n; k++)
      if (Math.abs((n > 1 ? (k * len) / (n - 1) : 0) - distance) <= r) under++;
    hits *= under / n;
  }
  return hits + afterHitTargetHits(p, hitChance);
}

/**
 * What a use of a channelled skill is worth on average over a whole channel: the hits as it builds its stages, and the release
 * at the end, shared out over the uses that built them (docs/SPIRIT.md S5).
 */
export function channelMult(
  p: SkillProfile,
  /** How far the target is and how fast the character runs (an illusion runs ahead of it): which waves come once the illusion has stopped. */
  run?: { distance: number; speed: number },
): number {
  const c = p.skill.channel;
  if (!c) return 1;
  // An orb's hits come from its own volleys and jumps, at the rate they have once the stages are built and while channelling.
  const o = p.skill.orb;
  if (o?.kind === 'frost')
    return (
      (o.count *
        (1 + (o.speedPerStage * c.cap) / 100) *
        (1 + o.channelMore / 100) *
        (p.skill.castTime ?? 0.5)) /
      o.interval
    );
  if (o?.kind === 'zap') return zapMult(p);
  // An illusion's waves are a hit each (the later ones, once it has stopped, are bigger), and the last wave grows with the stages.
  if (o?.kind === 'illusion') {
    // Stages are built only while the illusion runs: the uses before it has arrived (at least the first).
    let built = 0;
    for (let k = 1; k <= c.cap; k++)
      if (k === 1 || !illusionRan(o, p.useTime, k, c.cap, run)) built++;
    let total = (o.finalPerStage * built) / 100;
    const waves = Math.floor(c.cap / o.waveStages);
    for (let i = 1; i <= waves; i++)
      total += illusionStill(o, p.useTime, i, waves, run) ? 1 + o.stillMore / 100 : 1;
    return total / c.cap;
  }
  const per = (c.perStage ?? 0) / 100;
  // A use may hit for a share of the skill's hit (Judgement Tempest's zaps while it builds).
  const tick = (c.tickMult ?? 100) / 100;
  // A channel with nothing to release, or one that is held (Twister Blade, Blaze Stream), stays at its cap: over a fight it is the full
  // hit, the weak first one and the last wave aside.
  if (c.tick && (!c.release || c.hold)) return tick * (1 + per * c.cap);
  // The sheet's one target is a unique: a skill that builds more on one does so with every tick.
  const gain = 1 + (c.uniqueStage ?? 0);
  const ticks = Math.ceil(c.cap / gain);
  let total = 0;
  if (c.tick)
    for (let k = 0; k < ticks; k++)
      total += tick * (k === 0 && c.first !== undefined ? c.first / 100 : 1) * (1 + per * k * gain);
  if (c.release) {
    const r = c.release;
    total += r.repeat
      ? c.cap * (1 + per * c.cap)
      : Math.max(0, 1 + (r.base ?? 0) / 100 + (r.perStage * c.cap) / 100);
  }
  return total / ticks;
}

export function skillRange(p: SkillProfile): number {
  const r = skillReach(p) + (p.skill.travel ?? 0);
  // Projectiles that fall short (Arrows at the Throat): the AI closes in to where they land.
  return p.projRangeCap > 0 ? Math.min(r, p.projRangeCap) : r;
}

function skillReach(p: SkillProfile): number {
  const b = p.skill.behaviour;
  if (b.kind === 'melee') return b.range + p.rangeBonus;
  if (b.kind === 'chain') return b.range;
  if (b.kind === 'burst') return b.origin === 'self' ? b.radius * 0.9 : (b.reach ?? b.radius);
  if (b.kind === 'beam') return b.length * 0.9;
  if (b.kind === 'ground') return b.line ? b.line * 0.9 : (b.reach ?? 8);
  return b.range ?? 8;
}

/** Tags of a skill use (for UI and tests). */
export function useTags(p: SkillProfile): number {
  return p.tagMask;
}

export type { Item };

/** §8.1: pure, synchronous character sheet for a build. */
export function computeCharacter(build: Build, config: CalcConfig = {}): CharacterSheet {
  return new Character(build, config).sheet();
}

export type SheetDiff = {
  dps: number;
  life: number;
  es: number;
  mana: number;
  res: number[];
  ehp: number;
};

/** Item-compare deltas (§8.1): `b − a`. */
export function diffSheets(a: CharacterSheet, b: CharacterSheet): SheetDiff {
  return {
    dps:
      b.skill.totalDps +
      b.triggeredDps +
      b.secondaryDps +
      b.minionDps -
      (a.skill.totalDps + a.triggeredDps + a.secondaryDps + a.minionDps),
    life: b.life - a.life,
    es: b.es - a.es,
    mana: b.mana - a.mana,
    res: b.res.map((r, i) => r - a.res[i]),
    ehp: b.ehp - a.ehp,
  };
}

/**
 * A shot with a bow, a stab with a blade (`meleeUnless`): the form the weapon gives is the only one the skill has, so a shot is
 * not melee (no melee bonuses or supports) and a stab is not a projectile.
 */
function formFor(skill: SkillDef, weaponTags: ReadonlySet<string>): SkillDef {
  const b = skill.behaviour;
  if (b.kind !== 'projectile' || !b.meleeUnless) return skill;
  const shot = [b.meleeUnless].flat().some((t) => weaponTags.has(t));
  const drop: readonly string[] = shot ? ['melee', 'strike'] : ['projectile'];
  return {
    ...skill,
    tags: skill.tags.filter((t) => !drop.includes(t)),
    types: skill.types.filter((t) => !drop.includes(t)),
    behaviour: shot ? b : { kind: 'melee', range: b.meleeRange ?? 1.5 },
  };
}

/** The average hit of a profile's first hand before crits and defences. */
function handAverage(p: SkillProfile): number {
  const h = p.hands[0];
  if (!h) return 0;
  return h.chunks.reduce((s, c) => s + (c.min + c.max) / 2, 0) * h.hitMult;
}
