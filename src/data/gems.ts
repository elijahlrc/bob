import type { CondId, DamageType, Mod, SkillTag } from '../mods/types';
import type { TriggerDef } from './triggers';
import type { BuffId } from './buffs';
import type { MinionId } from './minions';
import type { HexId } from './hexes';
import type { StatusId } from './statuses';
import type { SkillType } from './skillTypes';
import { GEN_ACTIVE_GEMS, GEN_AURA_GEMS, GEN_SUPPORT_GEMS } from './gemsGen';
import { RETIRED_GEMS } from './retiredGems';
import { sustainDeep } from './sustain';
import { RELIC_MEND_SCALE } from './constants';

/**
 * A value authored at gem level 1 and level 20 (DESIGN.md §11.5), or a table with one entry for each gem level from the first
 * (`table`), for numbers that follow a reference damage table the two ends cannot rebuild.
 */
export type LevelValue = number | readonly [number, number] | LevelTable;
export type LevelTable = { readonly table: readonly number[] };

export type GemMod = Omit<Mod, 'value'> & {
  value: LevelValue;
  /** The value grows from the first level to the last as a curve (damage tables), not a line. */
  geo?: boolean;
};

/**
 * Damage a skill does over time as a debuff of its own (docs/SPIRIT.md S7): not an ailment, so the ailment modifiers do not reach it,
 * but damage over time, the skill's keywords and its type do. The base damage a second is the reference game's table for the level.
 */
export type DotSpec = {
  type: DamageType;
  /** Base damage a second at gem level 1 and 20. */
  dps: LevelValue;
  /** Seconds it lasts, before duration modifiers (which reach it only if the skill has the duration keyword). */
  seconds: number;
  /**
   * 'refresh': one at a time, renewed by each application. 'layers': each application adds a layer with its own time, up to `cap`.
   * 'stages': one that gains a stage with each application up to `cap`, each stage after the first adding `stagePct` of the base.
   */
  stack: 'refresh' | 'layers' | 'stages';
  cap?: number;
  stagePct?: number;
  /** The skill deals no hit of its own: it only inflicts this on whatever it reaches. */
  hitless?: boolean;
  /** A projectile of the skill puts it on every enemy within this many tiles of it, all the way it flies (Spirit Saw). */
  carried?: number;
  /** A burst of the skill puts it on at most this many enemies, the nearest. */
  maxTargets?: number;
  /** It comes only from the ground the skill leaves (`leaves`), not from the hit. */
  ground?: boolean;
  /** Skill keywords beyond its own damage-over-time ones whose modifiers reach it (spell, projectile, area). */
  scales?: SkillTag[];
  /** A hit also puts it on the enemies within this many tiles of the target. */
  splash?: number;
  /** When the enemy dies it passes on to those near it with the time it had left; 'carry' only goes along with one that spreads. */
  spread?: boolean | 'carry';
  /** The caster mends this percent of the debuff's damage a second, for each enemy that carries it. */
  regen?: number;
  /** An enemy that did not carry it is slowed by this percent for this long. */
  hinder?: { v: number; seconds: number };
  /** At the cap of stages the enemy is exposed to the element. */
  exposure?: StatusId;
  /** More damage for each curse the skill applies from its link (Ruin Ritual), in percent, and the percent longer each makes it last. */
  perCurse?: { more: LevelValue; longer: number };
};

export type GemAttr = 'str' | 'dex' | 'int' | 'dexint' | 'strint' | 'strdex';

export type SkillBehaviour =
  | { kind: 'melee'; range: number; range2h?: number; arc?: number; radius?: number }
  | {
      kind: 'projectile';
      count: number;
      countPer5?: number;
      spread: number;
      pierce?: number;
      explodeRadius?: number;
      range?: number;
      falloff?: number;
      /** How the flight is drawn when it is not the usual orb or arrow: a heavy crystal, or a thin sliver that fades as its damage falls. */
      shape?: 'crystal' | 'sliver';
      /** The projectile turns around at the end of its range and flies back, hitting again on the way. */
      returns?: boolean;
      /** Chains the projectile makes on its own, as with the chains support (Storm Arrow). */
      chains?: number;
      /** With a weapon that does not have this tag the skill is a melee strike of this reach instead (Gouge Shot). */
      meleeUnless?: SkillTag | SkillTag[];
      meleeRange?: number;
    }
  | {
      kind: 'chain';
      range: number;
      chains: number;
      chainsPer5?: number;
      chainRange: number;
      /** Percent more damage for each chain still to come (the first hit is the strongest). */
      ramp?: number;
      /** Each chain also reaches a second enemy near the one it jumps to, which does not chain further. */
      fork?: boolean;
      /** Percent more damage to the first enemy hit only (a brand's to the enemy it is attached to). */
      firstMore?: LevelValue;
    }
  /**
   * An instant area. `origin` 'target' (the default) centres it on the target (slams, item-granted skills; `reach` is how
   * close the caster must be, default the radius); 'self' is a nova around the caster.
   */
  | {
      kind: 'burst';
      radius: number;
      origin?: 'target' | 'self';
      /** A nova only in front of the caster, toward the target: the angle in degrees (Crackle Ring's half circle). */
      arc?: number;
      reach?: number;
      /** A monster's burst that also leaves a lasting zone where it lands (a lob), by kind, seconds and damage a second. */
      zone?: {
        kind: 'caustic' | 'burning' | 'chilling' | 'shocking';
        seconds: number;
        dps: number;
      };
    }
  /** An instant line from the caster toward the target that hits everything on it (a beam, a channelled ray's tick). */
  | { kind: 'beam'; length: number; width: number }
  /**
   * A zone on the ground that hits what stands in it every `interval` seconds for `duration` seconds, after an optional
   * `delay` (rain, storm, cascade, a cloud). It lands on the target within `reach` of the caster; with `line` it is a
   * strip of that length from the caster toward the target instead (a wall, a stream).
   */
  | {
      kind: 'ground';
      radius: number;
      duration: number;
      /** Seconds between pulses, by gem level. */
      interval: LevelValue;
      /** Cast speed quickens the pulses (the tower traps). */
      castSpeedPulse?: boolean;
      delay?: number;
      reach?: number;
      line?: number;
      /** The pulses of a line burst one after another along it, from the caster out, each in its own circle (Rime Spires). */
      travels?: boolean;
      /**
       * A rain of this many arrows (the skill's number of projectiles). The default shower has `count` of them, and supports that
       * add projectiles add more. 'rings': the extra arrows land on outer rings and widen the shower, each enemy hit once (Rain of
       * Arrows). 'stack': they land on the same place, and every one hits (Ember Downpour).
       */
      count?: number;
      spread?: 'rings' | 'stack';
    };

/**
 * A spell's base damage in one type: explicit numbers (hand-tuned gems), or a `spread` (the lowest and highest roll as a
 * share of the average) taken from the shared curve `spellBaseDamage(level)` times the gem's `effectiveness`.
 */
export type SpellDamageDef =
  | { type: DamageType; min: LevelValue; max: LevelValue }
  | { type: DamageType; spread: readonly [number, number]; share?: number };

/**
 * What a utility skill does instead of damage (COVERAGE 5.1): the character casts it by a policy, not on the player's say.
 * 'upkeep' recasts a buff when it ends and enemies are near; 'guard' casts when life is low or a big hit lands;
 * 'rally' casts when a pack or a rare enemy is near. A curse is cast on a target and the enemies around it; a blink
 * closes a gap to a target that is out of reach.
 */
export type UtilityDef =
  | {
      kind: 'buff';
      buff: BuffId;
      seconds: number;
      policy: 'upkeep' | 'guard' | 'rally' | 'banner';
      cooldown?: number;
      /** Spends charges when cast: up to `max` of them, each lengthening the buff and cutting the physical damage taken. */
      consume?: {
        charge: 'grit' | 'fervour' | 'insight';
        max: number;
        durationPct: number;
        physLess: number;
      };
      /** A banner (docs/SPIRIT.md S6): cast once to carry it, cast again to put it down. */
      banner?: {
        /** Radius of its aura in tiles, before area modifiers. */
        radius: number;
        /** The share of maximum mana held while it is carried. */
        reservePct: number;
        /** Seconds it stands once put down, before the stages. */
        placedSeconds: number;
        stageOn: 'kill' | 'impale';
        maxStages: number;
        /** What each stage adds once it is down: area, aura effect (percent) and seconds. */
        perStage: { area: number; effect: number; seconds: number };
        /** Put on the enemies in the aura: the status and its magnitude. */
        enemy: { id: StatusId; v: LevelValue };
        /** Put down: a buff for so many seconds a stage, its effect rising by `effectPerStage` percent a stage. */
        place: { buff: BuffId; secondsPerStage: number };
      };
      /**
       * A shell (Slag Carapace): `absorb` percent of the damage from hits is taken from a pool as big as `capPct` percent of the armour
       * (at most `capMax`); when the buff ends or the pool is spent, `reflect` percent of what it took goes out as fire to the enemies
       * within `radius` tiles.
       */
      shell?: {
        absorb: number;
        capPct?: number;
        capMax?: number;
        /** A pool of a fixed size by gem level (on the damage table's curve) instead of a share of the armour (Iron Hide). */
        capFlat?: LevelValue;
        /** What goes out as fire when it ends; none without it. */
        reflect?: LevelValue;
        radius?: number;
      };
      /**
       * A second buff given with the first for the same time, with its own mods; the first skill used ends the first buff and cuts the
       * second to `keep` seconds (Slipstream Run: the speed ends with the first skill, the melee damage stays a moment).
       */
      second?: { buff: BuffId; mods: GemMod[]; keep: number };
      /** Needs this much rage to start, spends rage while it lasts (more each second) and ends when it is gone (Rampage Call). */
      rage?: { min: number; drain: number; accel: number };
      /**
       * Charges given on cast for the enemies within the skill's radius: `perHundred` charges for every hundred of them (so many
       * for each enemy, rounded), at least `min` (Steadfast Bellow).
       */
      charges?: { kind: 'grit' | 'fervour' | 'insight'; perHundred: LevelValue; min: number };
      /** The percent of maximum life and energy shield lost a second while it lasts (Surge of Blood), and a kill renews it. */
      degen?: number;
      refreshOnKill?: boolean;
      /** What the buff does while it lasts (the buff's condition is added to each). */
      mods: GemMod[];
    }
  | { kind: 'curse'; hex: HexId; radius: number }
  | {
      kind: 'blink';
      distance: number;
      cooldown: number;
      /** The skill's damage lands in a burst around the point left or the point reached. */
      burst?: 'depart' | 'arrive' | 'both';
      /** Goes to a corpse in preference to an enemy (Shadow Swap): the burst is this percent larger in area, the corpse bursts for a share of its life, and the character adds a share of its own life to the burst. */
      corpse?: { areaMore: number; explodePct: number; lifePct: number };
      /** Burning ground along the way across (it afflicts with the skill's damage over time), and chilling ground where it left. */
      trail?: { seconds: number; radius: number };
      chill?: { seconds: number; radius: number };
      /** The teleport comes after a delay: the time the run would take (less by a percent), or an arrow's flight (times the usual arrow speed); bursts at both ends. */
      warp?: { lessDuration: LevelValue } | { speed: number };
      /** Elusive for the character, and the enemies that come within the radius are withered (stacks, seconds) until it does something else. */
      elusive?: { stacks: LevelValue; seconds: number; radius: LevelValue };
      /** A clone is left where the character stood. */
      clone?: { minion: MinionId; seconds: number };
      /**
       * The character goes to the safest spot within reach, not to the target; smoke at both ends blinds what stands in it, and a buff
       * (with the gem's mods) follows (Smoke Charge). It is used to get away: when life is low or a pack is near.
       */
      escape?: {
        smoke: { radius: number; seconds: number; blind: number };
        buff: BuffId;
        mods: GemMod[];
      };
    }
  /** A shout that puts statuses on the enemies around the character (a hinder that grows with the crowd, a death blast). */
  | {
      kind: 'shout';
      radius: number;
      cooldown: number;
      /** 'rally' (the default) waits for a pack or a rare enemy; 'upkeep' goes on as long as an enemy is within the radius. */
      policy?: 'rally' | 'upkeep';
      statuses: {
        id: StatusId;
        seconds: number;
        v: LevelValue;
        /** More of the main magnitude for each other enemy in the radius, in percent points. */
        perNearby?: LevelValue;
        x?: number;
      }[];
    }
  /** Summons minions (COVERAGE C6): `count` of them at once, for `seconds` if they are time-limited. `ownerMods` is what the character gains while they stand. */
  | {
      kind: 'summon';
      minion: MinionId;
      count: LevelValue;
      /** A minion's strike (a relic's nova) at the gem level before minion modifiers, the reference's; without it, the kind's share of the curve. */
      hit?: LevelValue;
      seconds?: number;
      ownerMods?: GemMod[];
      /**
       * Minions each cast adds, each with its own time, up to `count` (Call Furies: one a cast, cast again and again like a main
       * skill). Without it a cast brings the whole `count` at once and renews them.
       */
      perCast?: number;
      /** One summon of the group stands at a time (a single golem): another of the group waits while one stands. */
      group?: 'golem';
      /** The condition that holds while its minions stand; `ownerMods` hold only under it. */
      standing?: CondId;
      /** Enemies within this many tiles of it go for it instead of the character (Lure Totem). */
      taunt?: number;
      /**
       * A relic that stays near the character: when the character hits with an attack it sets off a nova of `radius` tiles (at most
       * once in `cooldown` s) that hurts the enemies, and the character and the minions regenerate life for `seconds` s.
       */
      relic?: {
        radius: number;
        cooldown: number;
        regen: LevelValue;
        minionRegen: LevelValue;
        seconds: number;
      };
      /** Skitterbots: the first is a chilling bot, the second a shocking one; their auras reach `radius` tiles at these strengths (percent), and the skill holds `reserve` percent of the mana. */
      skitter?: { radius: number; chill: LevelValue; shock: LevelValue; reserve: number };
      /** Uses up a corpse near the character for each cast, whatever the minions are (Raise Husk). */
      corpseCost?: boolean;
      /** Raised from a corpse: the minion is that monster, at this level (Bind Shade). */
      corpse?: { level: LevelValue };
      /** A golem: the other minions deal this much added physical damage while it stands; it deals more for each of them near, and has more life. */
      golem?: {
        addMin: LevelValue;
        addMax: LevelValue;
        perNearby: number;
        cap: number;
        life: LevelValue;
      };
    }
  /**
   * An offering (docs/SPIRIT.md S12): uses up a corpse and up to four more about it, and for a time (longer for each corpse) gives
   * the minions the effects below. Only one stands at a time; a new one replaces it.
   */
  | {
      kind: 'offering';
      buff: BuffId;
      seconds: number;
      perCorpse: number;
      maxCorpses: number;
      atkInc?: LevelValue;
      moveInc?: LevelValue;
      castInc?: LevelValue;
      blockAtk?: LevelValue;
      blockSpell?: LevelValue;
      /** Life a minion recovers each time it blocks. */
      healOnBlock?: LevelValue;
      /** Percent of its life a minion gains as energy shield for each corpse used. */
      esPerCorpse?: number;
      physAsChaos?: LevelValue;
      res?: LevelValue;
    };

/**
 * What single skills do beyond the common machinery (docs/SPIRIT.md S13): each field is one skill's own way, read by src/sim/skillFx.ts.
 * Level-dependent numbers stay as they are written; the sim reads them at the skill's level.
 */
export type SkillFx = {
  /** A hit with the skill gives this buff (Thunder Rebuke); the buff's mods are the gem's, by level. */
  hitBuff?: { buff: BuffId; mods: GemMod[] };
  /** A line wave from the caster toward the target; then, around each enemy it struck (or about the target), a shockwave (Rupture Line, Cleansing Blaze). */
  wave?: {
    length: number;
    width: number;
    /** An area about the target hit as hard as the wave, by enemies the wave did not strike. */
    burst?: number;
    shockRadius: number;
    shockAt: 'hit' | 'target';
    /** The shockwave's damage as a percentage of the hit's. */
    shockMult: number;
  };
  /** Each use picks fire, cold or lightning, as the conditions elemFire, elemCold and elemLightning (Primal Strike, Prime Splash). */
  element?: { noRepeat: boolean };
  /**
   * A hit gives a stack of a timed buff (up to `max`, each with its own `seconds`); while it lasts beams of lightning strike up to
   * `count` enemies within `radius` tiles of the character every `interval` seconds, faster by `perStack` percent for each stack,
   * for less damage while standing still or moving (Charged Blow).
   */
  beams?: {
    count: LevelValue;
    interval: number;
    perStack: number;
    lessStill: LevelValue;
    lessMoving: LevelValue;
    radius: number;
    seconds: number;
    max: number;
  };
  /**
   * Each hit puts a charge on the enemy (up to `max`, lasting `seconds`); at the most, when it runs out, or when the enemy dies,
   * the charges go off in an area of `radius` for `perCharge` percent of the hit's damage each; an enemy that dies with it bursts
   * for `deathPct` percent of its life as fire (Cinder Blow).
   */
  charge?: { max: number; seconds: number; perCharge: number; radius: number; deathPct: number };
  /**
   * One projectile that does not pierce; where it ends (on an enemy, a wall, or the end of its way) it shatters into `shards`
   * (and one more for each extra projectile the skill has) that fly out all round, pierce, and deal `less` percent less damage
   * (Ghost Shard).
   */
  shield?: { shards: LevelValue; less: number };
  /** The projectile turns toward the nearest enemy within `radius` tiles of it ahead, at most `turn` radians a second (Spirit Saw). */
  homing?: { turn: number; radius: number };
  /**
   * Each cast adds a blade that circles the caster for `seconds` (at most `max`, the oldest replaced); every `spin` seconds, shortened
   * by `hitRate` percent for each blade, everything within `radius` is hit together, for `more` percent more damage and `crit`
   * percent more critical chance for each blade; the ring's radius is `grow` percent larger for each blade (Orbiting Blades).
   */
  vortex?: {
    seconds: number;
    max: number;
    spin: number;
    hitRate: number;
    more: number;
    crit: number;
    radius: number;
    grow: number;
  };
  /** The character keeps walking while it uses the skill, at this share of its speed (Orbiting Blades). */
  castMoving?: number;
  /** A cast sets a marker; `delay` seconds later it is struck for area damage, and every other marker with it (Skyfall). */
  markers?: { delay: number; radius: number };
  /**
   * A cast puts an orb by the caster for `seconds`, in place of the last; every `interval` seconds it strikes the nearest enemy within
   * `radius`, and the bolt splits to `split` more within `reach`; a lightning skill cast inside it makes it strike once more
   * (Tempest Mote).
   */
  stormOrb?: {
    seconds: number;
    interval: LevelValue;
    radius: number;
    split: LevelValue;
    reach: number;
  };
  /** After the first burst the orb bounces on the same way `chains` times, `spacing` tiles apart, bursting again each `delay` seconds later (Slag Lob). */
  bounces?: { spacing: number; chains: LevelValue; delay: number };
  /**
   * The arrow sticks in what it hits and explodes `seconds` later; the others that stick in the same enemy join that explosion, which
   * widens by `radiusPer` tiles for each (up to `maxExtra`) and makes the ignite `ignitePer` percent stronger for each (Fuse Arrow).
   */
  fuse?: {
    seconds: number;
    radius: number;
    radiusPer: number;
    maxExtra: LevelValue;
    ignitePer: number;
  };
  /** The released arrow leaves a pod for each stage along its way; `delay` seconds later each blooms into `arrows` thorns (Blight Hail). */
  sporePods?: { arrows: number; less: number; range: number; delay: number };
  /** The spell is cast on up to `max` of the character's projectiles of this skill instead of the character, with `areaLess` percent less area (Frost Ring on Glacier Dart). */
  castOn?: { skill: string; max: number; areaLess: number };
  /**
   * The projectile wanders: it turns about at random as it flies, and bounces off walls (Skitter Flash). It lasts `seconds` (longer
   * with skill duration), not a range, and is gone once it is `leash` tiles from the character.
   */
  wander?: { turn: number; seconds: number; leash: number };
  /** The projectile is a slow orb that hurts every enemy within `radius` of it every `interval` seconds as it drifts, and does not stop on one (Drifting Storm). */
  pulse?: { radius: number; interval: number; speed: number };
  /** The arrow flies to the target place (or the first enemy) and leaves a clone of the character there for `seconds`, which fires with the character's bow and deals `more` percent more damage (Mirror Quiver). */
  mirror?: { seconds: number; more: number };
  /**
   * A sequence of `extra` + 1 volleys over ground that widens, each `delay` seconds after the last, each wider (by `widen` percent a
   * volley), `lessPer` percent less damaging and `critLessPer` percent less likely to crit than the one before (Rain of Steel).
   */
  volleys?: { extra: number; lessPer: number; critLessPer: number; delay: number; widen: number };
  /** The character regains life and mana a second while enemies carry the skill's debuff: a flat amount, and more for each of them (Drain Trap). */
  siphon?: { life: LevelValue; lifeEach: LevelValue; mana: LevelValue; manaEach: LevelValue };
};
export const FX_KEYS = [
  'hitBuff',
  'wave',
  'element',
  'beams',
  'charge',
  'shield',
  'homing',
  'vortex',
  'castMoving',
  'markers',
  'stormOrb',
  'bounces',
  'fuse',
  'sporePods',
  'siphon',
  'castOn',
  'wander',
  'pulse',
  'mirror',
  'volleys',
] as const satisfies readonly (keyof SkillFx)[];

export type ActiveGemDef = SkillFx & {
  kind: 'active';
  id: string;
  name: string;
  attr: GemAttr;
  skillType: 'attack' | 'spell';
  tags: SkillTag[];
  /** Skill types beyond the tags (what supports can do with it): `totemable`, `trappable`, `triggerable`, ... */
  types?: SkillType[];
  behaviour: SkillBehaviour;
  /** Attacks: "deals N% of base damage". */
  baseMult?: LevelValue;
  /**
   * Attacks: the percent at which flat added damage (the gem's own and the character's) is taken, where it is not the base
   * multiplier (Fuse Arrow's explosion deals half the bow's damage and all of its own fire).
   */
  addedMult?: LevelValue;
  /** Spells: base damage per type. */
  spellDamage?: SpellDamageDef[];
  /** Added damage effectiveness for spells, percent. */
  effectiveness?: number;
  castTime?: number;
  /** Spell base crit, percent. */
  crit?: number;
  cost: LevelValue;
  mods: GemMod[];
  /** Attacks: weapon tags, any of which must be present. */
  requiresWeapon?: SkillTag[];
  /** Sweep: dual wielding hits with both weapons. */
  bothWeapons?: boolean;
  /** Only usable while dual wielding. */
  needsDualWield?: boolean;
  /** Only usable with a two-handed weapon. */
  needsTwoHand?: boolean;
  /** Only usable while holding a shield. */
  needsShield?: boolean;
  /** A utility skill (a curse, a buff, a warcry, a blink): it does not deal damage and is never the primary skill. */
  utility?: UtilityDef;
  /** A damaging skill that also moves the caster this far toward the target (a leap, a charge). */
  travel?: number;
  /** An attack's own seconds per use in place of the weapon's (a shield attack: the skill sets its off-hand time). */
  attackTime?: LevelValue;
  /** Seconds an attack adds to the weapon's time per use (a leap, a dash), before attack speed. */
  addedAttackTime?: number;
  /** Seconds before the skill can be used again; a use lost to the wait is regained one at a time (docs/SPIRIT.md S2). */
  cooldown?: LevelValue;
  /** How many uses the cooldown stores (default one). */
  cooldownUses?: number;
  /** Charges that can be spent to use the skill while it waits on its cooldown. */
  bypass?: { charge: 'grit' | 'fervour' | 'insight'; n: number };
  /**
   * A channelled skill (docs/SPIRIT.md S5): used again and again, building a stage each time, and released when the channel ends.
   */
  channel?: {
    /** The stages it builds before it is released. */
    cap: number;
    /** Whether each use hits as it goes (Flurry of Edges, Blaze Stream) or only builds a stage (Furnace Roar). */
    tick: boolean;
    /** The damage of a use's own hit as a percentage of the skill's (Judgement Tempest's zaps while channelling deal half). */
    tickMult?: number;
    /** The channelling character cannot be stunned (Twister Blade). */
    stunImmune?: boolean;
    /** Held at the cap instead of released there: it goes on until the fight pauses, and the release (if any) is the last thing it does (Blaze Stream). */
    hold?: boolean;
    /** Percent more damage per stage built, on the hits as it goes. */
    perStage?: number;
    /** The damage of the first use, as a percentage of the others (Twister Blade's first hit deals half). */
    first?: number;
    /** Percent more area per stage built, on the hits as it goes. */
    tickRadiusPerStage?: number;
    /** A use also builds an extra stage while this many enemies are within the radius (a crowd charges Judgement Tempest faster). */
    crowdStage?: { min: number; radius: number };
    /** Extra stages for each rare or unique enemy a tick hits (Judgement Tempest: one). */
    uniqueStage?: number;
    /** What the release does: percent more damage in all and per stage, more area per stage, another shape, one strike per stage. */
    release?: {
      perStage: number;
      base?: number;
      radiusPerStage?: number;
      behaviour?: SkillBehaviour;
      repeat?: boolean;
      /** The release always ignites, for this percent more ignite damage (Blaze Stream's final wave). */
      ignite?: number;
    };
  };
  /** A strike that, when it lands, sends more out: bolts from the weapon, blades from behind the enemy, balls that land and burst. */
  /** Arrows that fall around the target and each leave a spore pod: it afflicts and slows what is near, then bursts (Venom Shower). */
  pods?: {
    /** Seconds before a pod bursts, the radius of its cloud and of its burst, and how far from the target the pods land (before more arrows widen it). */
    seconds: number;
    radius: number;
    burstRadius: number;
    spread: number;
    /** The percent each pod slows the enemies near it, and the most the pods can slow them together. */
    slow: number;
    slowMax: number;
  };
  /** A debuff of damage over time the skill inflicts (docs/SPIRIT.md S7). */
  dot?: DotSpec;
  /** An arrow that ignites also inflicts a burning debuff worth a share of the ignite's damage, up to `cap` at once. */
  burning?: { pct: LevelValue; seconds: number; cap: number };
  /** Seconds what the skill puts down stands (a trap, a mine, a totem), where it differs from the kind's usual. */
  deploySeconds?: number;
  /** A ballista: its totems attack at half speed. */
  ballista?: boolean;
  /** Arrows fired into the air that land in a line toward the target and burst where they land (Mortar Bow). */
  mortar?: { radius: number; from: number };
  /** A totem that is active only while the character is near, and gives the character a buff while it is (the Cairns). */
  ancestral?: { buff: BuffId; range: number; mods: GemMod[] };
  /** Totems that cast a beam of damage over time at the character and at each other, in the range given (Cinder Bond). */
  bond?: { width: number; range: number; end: number };
  /**
   * A mine or trap that, going off, also sends smaller blasts down around it (`radius` a share of its own, over `spread` tiles; a
   * mine's later in a set send one more for every `perPrior` before it); and a mine's aura that adds fire damage to hits near it.
   */
  mineRain?: { count: LevelValue; perPrior?: number; radius: number; spread: number };
  mineAura?: {
    min: LevelValue;
    max: LevelValue;
    cap: LevelValue;
    radius: number;
    /** Percent more damage an enemy near each mine takes from the character's hits, and the most. */
    taken?: number;
    takenCap?: number;
  };
  /** Seconds between a mine being set off and its going (0.25 by default). */
  detonation?: number;
  /** The character dashes through its target: everything within a body of the way is hit once on the way. */
  travelThrough?: boolean;
  /**
   * A spin that takes the whole of a use: the character moves toward the target (up to `travel` tiles) and hits everything within
   * `radius` of itself `hits` times as it goes, then spins on where it stands (Spinning Dash). `baseMult` is one hit.
   */
  /** `once`: each enemy is hit by one sweep of a use, however many it makes (a dash through enemies). */
  spin?: { hits: number; radius: number; once?: boolean };
  /**
   * The skill's travel takes time: over the wind-up the character runs at the target (a `leap` hops, a `charge` hits what it runs
   * into, a `hook` is dragged along a chain, a `run` just runs), and the blow lands on arrival.
   */
  run?: { style: 'run' | 'leap' | 'charge' | 'hook' };
  /** The skill cannot be used without a corpse (Pyre Burst). */
  needsCorpse?: boolean;
  /** A corpse made into a geyser that fires projectiles for a while, after exploding for a share of the corpse's life (Pyre Burst). */
  geyser?: {
    seconds: number;
    radius: number;
    interval: number;
    blast: number;
    max: number;
    explodePct: number;
    explodeRadius: number;
  };
  /** A storm the skill leaves in the stance the character is in: it hits for a time, and the character in it gains a buff (Whirlwind Cleave). */
  stanceStorm?: {
    seconds: number;
    radius: number;
    /** Seconds between its hits; without it, the skill's attack time (it hits as often as the character attacks). */
    interval?: number;
    /** Percent more (less, when negative) damage than the skill's own hit. */
    more: number;
    max: number;
    /** The buffs the character in the storm gains, in the Blood stance and in the Sand stance; and how fast the Sand storm drifts ahead (tiles a second). */
    blood: BuffId;
    sand: BuffId;
    drift: number;
  };
  /** A projectile that changes form after flying a way: faster, piercing, critical (Frost Lance). */
  form?: { after: number; speed: number; critMore: number; critMulti: LevelValue };
  /** A skill whose cooldown recovers faster for the enemies near the character (Rime Step). */
  recoverNear?: { normal: LevelValue; rare: LevelValue; radius: number };
  /** The skill's cooldown does not run while this buff lasts. */
  pausedBy?: BuffId;
  /** The percent more damage a returning projectile deals on the way back. */
  returnMore?: number;
  /** A returning projectile that the character catches on its way back, this many at most (Toxin Circle); a skill that releases what was caught. */
  catches?: number;
  releasesCaught?: boolean;
  /** Orbs a channelled skill leaves standing (docs/SPIRIT.md S6). */
  orb?:
    | {
        /** An orb over the character that pelts the ground around with explosions; the stages built lengthen it and quicken it. */
        kind: 'frost';
        seconds: number;
        /** Percent longer for each stage built. */
        secondsPerStage: number;
        /** Seconds between volleys at no stages, the percent faster for each stage, and the percent more often while channelling. */
        interval: number;
        speedPerStage: number;
        channelMore: number;
        /** Explosions in a volley, the radius of each, and how far from the character they land. */
        count: number;
        radius: number;
        range: number;
      }
    | {
        /** An illusion that runs ahead while channelling (waves of damage along its path) and the character joins it at the end (Storm Rush). */
        kind: 'illusion';
        /** Times the character's movement speed, and the most tiles it runs. */
        speed: number;
        distance: number;
        radius: number;
        /** A wave for each so many stages, one hit each; the final wave deals this percent of a hit for each stage; waves deal this percent more once the illusion has stopped. */
        waveStages: number;
        finalPerStage: number;
        stillMore: number;
      }
    | {
        /** An orb for each use that jumps about the target place, exploding after each jump; when the channel ends the rest explode, harder. */
        kind: 'zap';
        seconds: number;
        /** Seconds between jumps, the radius of a jump's blast and of the final one, how far from the target place an orb lands. */
        jump: number;
        radius: number;
        releaseRadius: number;
        spread: number;
        /** Percent more damage on the final blast for each jump the orb still had left. */
        releaseMore: number;
      };
  /** Ground the skill leaves where it lands (docs/SPIRIT.md S6). */
  leaves?: {
    /** Caustic and burning ground pulse the skill's own damage over time (`dot.ground`) on what stands in it. */
    kind: 'consecrated' | 'chilling' | 'caustic' | 'burning';
    seconds: number;
    radius: number;
    /** How many times larger the ground ends than it began. */
    grow?: number;
    /** Chilling ground: the share of a hit it deals each second. */
    dps?: number;
    killCharge?: { kind: 'grit' | 'fervour' | 'insight'; chance: number };
    /** Chilling ground that drifts toward the nearest enemy at this many tiles a second; at most `max` patches of the skill at once (Rime Drift). */
    creep?: number;
    max?: number;
  };
  /** A crystal that stands a moment, exposes what is near, and bursts (Rime Core). */
  crystal?: {
    radius: number;
    seconds: number;
    interval: number;
    exposure: number;
    regenLess: number;
    debuffSeconds: number;
  };
  /** A wall of ice across the way, that holds the tiles shut for a while and pushes what stands there back (Glacier Wall). */
  wall?: { length: number; seconds: number; push: number };
  /** The ground erupts `delay` s after a slam, `more`% harder and `radius`% wider; `added` is physical damage of its own (Faultline). */
  aftershock?: {
    delay: number;
    more: number;
    radius: number;
    added?: { min: LevelValue; max: LevelValue };
  };
  /** A chance to spend a charge to make the use a Charged Slam (Magma Crack). */
  chargedSlam?: {
    chance: number;
    charge: 'grit' | 'fervour' | 'insight';
    more: number;
    radius: number;
  };
  /** A skill that grows with use: each use that hits adds a stage (more area), and they fade when it stops hitting (Sweeping Cut). */
  stacks?: { cap: number; areaPer: number; fadeAfter: number };
  afterHit?: {
    /** 'area' hits the enemies about the one struck; 'element' does what the element of the use says (fire: an area, cold: a wave of three, lightning: a chain). */
    kind: 'bolts' | 'blades' | 'balls' | 'area' | 'element';
    count: LevelValue;
    /** Their damage as a percentage of the strike's. */
    mult: number;
    arc?: number;
    range: number;
    explodeRadius?: number;
    /** The percent larger the area is about an enemy suffering the ailment of the use's element. */
    ailmentRadius?: number;
    /** Chains of the lightning of an element strike. */
    chains?: LevelValue;
  };
  /** A burst in a cone in front of the shooter with each shot (Storm Quill), its damage a percentage of the shot's. */
  cone?: { angle: number; length: number; mult: number };
  /** The skill cannot be used directly: this trigger casts it (a counter-attack when the character is hit). */
  selfTrigger?: TriggerDef;
  /** The skill spends every charge the character holds when it lands (its damage grew with them); it waits for at least `min`. */
  consumeCharges?: { min: number };
  description: string;
};

export type SupportGemDef = {
  kind: 'support';
  id: string;
  name: string;
  attr: GemAttr;
  /** The supported skill must have at least one of these types (empty: any). */
  supports: SkillType[];
  /** ... and all of these. */
  needs?: SkillType[];
  /** The skill must have none of these. */
  excludes?: SkillType[];
  /** Types the support adds to the skill (a totem support makes it a totem). */
  adds?: SkillType[];
  costMult: number;
  mods: GemMod[];
  /** Raises the level of the skill it supports, by gem level (only the retired Exalted Focus, in a rival's build). */
  levelBonus?: LevelValue;
  /** Trigger supports: the linked spells are cast by this trigger instead of by the player (its chance may grow with the level). */
  trigger?: Omit<TriggerDef, 'chance'> & { chance: LevelValue };
  /** Hexing Strikes: the hex gems in the same item are applied to enemies the supported skill hits. */
  hexOnHit?: boolean;
  /** Mods that act on the whole character while a skill the support applies to is socketed (not only on that skill). */
  global?: GemMod[];
  /** Triggers the support gives the character while it applies to a socketed skill (a kill spreads ignites). */
  extraTriggers?: TriggerDef[];
  /** Standing Curse: the supported curse is always on every enemy the character hits, and reserves mana instead of being cast. */
  curseAura?: { reservePct: number };
  /** It works only with weapons of these kinds: with others it does nothing, and the skill is used without it. */
  limitWeapon?: SkillTag[];
  description: string;
};

/** What a stance does: mods on the character, a status on the enemies near, and less damage taken from the ones that are not. */
export type StanceSide = {
  mods: GemMod[];
  enemies?: { id: StatusId; seconds: number; v: LevelValue; x?: LevelValue };
  farLess?: LevelValue;
};

export type AuraGemDef = {
  kind: 'aura';
  id: string;
  name: string;
  attr: GemAttr;
  /** Percent of unreserved mana, or a flat amount by level. */
  reservePct?: number;
  reserveFlat?: LevelValue;
  mods: GemMod[];
  /**
   * A stance (docs/SPIRIT.md S9): effects for the Blood stance and for the Sand stance, and how far its effects on enemies reach.
   * The character is in one stance at a time, shared by every stance gem.
   */
  stance?: {
    radius: number;
    blood: StanceSide;
    sand: StanceSide;
  };
  /** What the aura does on events while it is active (a herald's explosions). */
  triggers?: TriggerDef[];
  /** Rimeplate: the enemies that hit the character are chilled (`seconds`, `slow` percent), and while it moves the ground it crosses chills for `trail` seconds. */
  frost?: { seconds: number; slow: number; trail: LevelValue; radius: number };
  /** Sour Herald: poisoning builds Virulence (up to `max`) and calls a crawler whose strength grows with it (percent per point). */
  agony?: { max: number; dmgPer: LevelValue; atkPer: LevelValue };
  description: string;
};

export type GemDef = ActiveGemDef | SupportGemDef | AuraGemDef;

export const ACTIVE_GEMS: ActiveGemDef[] = [
  {
    kind: 'active',
    id: 'crushingBlow',
    name: 'Crushing Blow',
    attr: 'str',
    skillType: 'attack',
    tags: ['attack', 'melee', 'strike'],
    behaviour: { kind: 'melee', range: 1.4, range2h: 1.7 },
    baseMult: [176, 222],
    cost: [1, 8],
    mods: [
      { stat: 'stunDuration', kind: 'inc', value: 25 },
      { stat: 'stunDamage', kind: 'inc', value: 25 },
      { stat: 'knockback', kind: 'base', value: 1.2 },
      { stat: 'doubleDamage', kind: 'base', value: 20 },
      { stat: 'attackSpeed', kind: 'more', value: -15 },
    ],
    requiresWeapon: ['sword', 'axe', 'mace', 'sceptre', 'staff'],
    description:
      'A single heavy blow that staggers its target, throws it back, and sometimes hits twice as hard.',
  },
  {
    kind: 'active',
    id: 'reapingArc',
    name: 'Reaping Arc',
    attr: 'str',
    skillType: 'attack',
    tags: ['attack', 'melee', 'area'],
    behaviour: { kind: 'melee', range: 2.2, arc: 120, radius: 2.2 },
    baseMult: [125, 170],
    cost: [1, 9],
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            2, 2, 3, 4, 5, 7, 9, 11, 14, 16, 20, 24, 28, 33, 39, 45, 52, 61, 68, 75, 81, 87, 93,
            100, 107,
          ],
        },
        damageTypes: ['physical'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            3, 3, 4, 6, 8, 11, 13, 17, 20, 25, 30, 35, 42, 49, 58, 68, 79, 91, 102, 113, 122, 130,
            140, 150, 160,
          ],
        },
        damageTypes: ['physical'],
      },
      { stat: 'attackSpeed', kind: 'more', value: -20 },
      { stat: 'damage', kind: 'more', value: -40, condition: { id: 'dualWielding' } },
    ],
    requiresWeapon: ['sword', 'axe'],
    bothWeapons: true,
    description: 'A wide arc that strikes every enemy in front of you.',
  },
  {
    kind: 'active',
    id: 'splitVolley',
    name: 'Split Volley',
    attr: 'dex',
    skillType: 'attack',
    tags: ['attack', 'projectile'],
    behaviour: { kind: 'projectile', count: 3, countPer5: 1, spread: 30, range: 9 },
    baseMult: [90, 120],
    cost: [1, 9],
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            1, 2, 2, 3, 4, 5, 7, 8, 10, 12, 15, 18, 21, 25, 29, 34, 39, 45, 51, 56, 60, 65, 70, 75,
            80,
          ],
        },
        damageTypes: ['physical'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            2, 3, 3, 4, 6, 8, 10, 12, 15, 18, 22, 26, 31, 37, 43, 50, 59, 68, 76, 85, 91, 97, 104,
            112, 120,
          ],
        },
        damageTypes: ['physical'],
      },
    ],
    requiresWeapon: ['bow'],
    description: 'Looses a fan of arrows.',
  },
  {
    kind: 'active',
    id: 'venomCut',
    name: 'Venom Cut',
    attr: 'dex',
    skillType: 'attack',
    tags: ['attack', 'melee', 'strike'],
    behaviour: { kind: 'melee', range: 1.4 },
    baseMult: [90, 135],
    cost: [1, 7],
    bothWeapons: true,
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            5, 5, 6, 8, 11, 16, 20, 25, 30, 37, 44, 53, 63, 74, 86, 101, 117, 136, 152, 169, 181,
            195, 209, 224, 239,
          ],
        },
        damageTypes: ['chaos'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            7, 8, 10, 12, 17, 24, 30, 37, 46, 55, 66, 79, 94, 111, 130, 151, 176, 204, 228, 254,
            272, 292, 313, 335, 359,
          ],
        },
        damageTypes: ['chaos'],
      },
      { stat: 'convertSkill.physical.chaos', kind: 'base', value: 50 },
      { stat: 'chance.poison', kind: 'base', value: 60 },
      { stat: 'poison.baseDur', kind: 'base', value: 4 },
      { stat: 'damage', kind: 'more', value: -20, condition: { id: 'dualWielding' } },
      { stat: 'attackSpeed', kind: 'more', value: -30, condition: { id: 'dualWielding' } },
    ],
    requiresWeapon: ['dagger', 'claw', 'sword'],
    description: 'A quick cut that poisons; with two weapons it strikes with both.',
  },
  {
    kind: 'active',
    id: 'flameBolt',
    name: 'Flame Bolt',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'projectile', 'area', 'fire'],
    behaviour: { kind: 'projectile', count: 1, spread: 0, explodeRadius: 1.2, range: 9 },
    spellDamage: [
      {
        type: 'fire',
        min: {
          table: [
            9, 10, 13, 18, 26, 40, 54, 72, 95, 124, 159, 204, 258, 326, 410, 513, 640, 795, 934,
            1095, 1217, 1352, 1501, 1665, 1846,
          ],
        },
        max: {
          table: [
            14, 16, 20, 27, 40, 60, 81, 109, 143, 186, 239, 305, 388, 490, 615, 770, 960, 1193,
            1401, 1643, 1826, 2028, 2251, 2497, 2769,
          ],
        },
      },
    ],
    effectiveness: 180,
    castTime: 0.75,
    crit: 6,
    cost: [3, 22],
    mods: [
      { stat: 'chance.ignite', kind: 'base', value: [20, 39] },
      { stat: 'damage', kind: 'more', value: [50, 88], tags: ['ignite'] },
    ],
    description: 'Hurls a bolt of flame that bursts on impact and sets its victims burning.',
  },
  {
    kind: 'active',
    id: 'arcChain',
    name: 'Arc Chain',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'chaining', 'lightning'],
    behaviour: {
      kind: 'chain',
      range: 7,
      chains: 3,
      chainsPer5: 1,
      chainRange: 4,
      ramp: 15,
      fork: true,
    },
    spellDamage: [
      {
        type: 'lightning',
        min: {
          table: [
            6, 7, 9, 12, 16, 20, 25, 29, 34, 39, 46, 53, 61, 70, 81, 93, 102, 111, 122, 133, 145,
            159, 173, 189, 206,
          ],
        },
        max: {
          table: [
            33, 41, 54, 70, 89, 112, 139, 163, 191, 223, 258, 299, 346, 399, 458, 526, 577, 631,
            690, 754, 824, 900, 982, 1070, 1167,
          ],
        },
      },
    ],
    effectiveness: 80,
    castTime: 0.7,
    crit: 5,
    cost: [3, 22],
    mods: [{ stat: 'chance.shock', kind: 'base', value: 10 }],
    description: 'A crackling bolt that leaps between enemies.',
  },
  {
    kind: 'active',
    id: 'frostLance',
    name: 'Frost Lance',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'projectile', 'cold'],
    behaviour: { kind: 'projectile', count: 2, spread: 6, range: 9 },
    form: { after: 3, speed: 4, critMore: 600, critMulti: [30, 49] },
    spellDamage: [
      {
        type: 'cold',
        min: {
          table: [
            22, 28, 36, 45, 56, 69, 85, 98, 113, 129, 148, 169, 192, 218, 247, 279, 302, 327, 354,
            383, 415, 448, 484, 522, 563,
          ],
        },
        max: {
          table: [
            33, 41, 53, 68, 84, 104, 127, 147, 169, 194, 222, 253, 288, 327, 370, 418, 453, 491,
            532, 575, 622, 672, 726, 783, 845,
          ],
        },
      },
    ],
    effectiveness: 80,
    castTime: 0.7,
    crit: 7,
    cost: [8, 23],
    mods: [{ stat: 'projectilesSequential', kind: 'flag', value: 1 }],
    description:
      'Two spears of ice in a row, slow at first and then, far from you, fast, piercing and critical.',
  },
];

export const SUPPORT_GEMS: SupportGemDef[] = [
  {
    kind: 'support',
    id: 'bruteForce',
    name: 'Brute Force',
    attr: 'str',
    supports: ['melee'],
    costMult: 1.4,
    mods: [
      { stat: 'damage', kind: 'more', value: [30, 49], damageTypes: ['physical'], tags: ['melee'] },
      { stat: 'meleeAilmentMore', kind: 'base', value: [30, 49] },
    ],
    description: 'More melee physical damage, and more bleed and poison damage from melee hits.',
  },
  {
    kind: 'support',
    id: 'swiftAssault',
    name: 'Swift Assault',
    attr: 'dex',
    supports: ['attack'],
    costMult: 1.15,
    mods: [{ stat: 'attackSpeed', kind: 'inc', value: [25, 44] }],
    description: 'Increased attack speed.',
  },
  {
    kind: 'support',
    id: 'quickCast',
    name: 'Quick Cast',
    attr: 'int',
    supports: ['spell'],
    costMult: 1.2,
    mods: [{ stat: 'castSpeed', kind: 'inc', value: [20, 39] }],
    description: 'Increased cast speed.',
  },
  {
    kind: 'support',
    id: 'emberInfusion',
    name: 'Ember Infusion',
    attr: 'str',
    supports: ['attack'],
    costMult: 1.2,
    mods: [{ stat: 'gain.physical.fire', kind: 'base', value: [25, 44] }],
    description: 'Gain physical damage as extra fire damage.',
  },
  {
    kind: 'support',
    id: 'channelledElements',
    name: 'Channelled Elements',
    attr: 'int',
    supports: [],
    costMult: 1.3,
    mods: [
      { stat: 'damage', kind: 'more', value: [30, 49], damageTypes: ['fire', 'cold', 'lightning'] },
      { stat: 'cannotInflictEle', kind: 'flag', value: 1 },
    ],
    description: 'More elemental damage, but no elemental ailments.',
  },
  {
    kind: 'support',
    id: 'focusedRuin',
    name: 'Focused Ruin',
    attr: 'int',
    supports: ['spell'],
    costMult: 1.3,
    mods: [
      { stat: 'damage', kind: 'more', value: [30, 49], tags: ['spell'] },
      { stat: 'critChance', kind: 'inc', value: -100 },
    ],
    description: 'More spell damage; critical strikes are suppressed.',
  },
  {
    kind: 'support',
    id: 'echoingCast',
    name: 'Echoing Cast',
    attr: 'int',
    supports: ['spell'],
    // A totem or a brand that "repeats" is put in the same place again: it gains nothing, and the sheet would count a repeat of every shot.
    // A repeated trap or mine is another set laid, which does add shots.
    excludes: ['totem', 'brand'],
    costMult: 1.4,
    mods: [
      { stat: 'repeats', kind: 'base', value: 1 },
      { stat: 'castSpeed', kind: 'more', value: -20 },
      { stat: 'damage', kind: 'more', value: -10 },
    ],
    description: 'The spell is cast a second time, a moment after the first.',
  },
  {
    kind: 'support',
    id: 'volleySplit',
    name: 'Volley Split',
    attr: 'dex',
    supports: ['projectile'],
    costMult: 1.5,
    mods: [
      { stat: 'projectiles', kind: 'base', value: 4 },
      { stat: 'damage', kind: 'more', value: [-35, -26], tags: ['projectile'] },
    ],
    description: 'Four additional projectiles at reduced damage.',
  },
  {
    kind: 'support',
    id: 'piercingShot',
    name: 'Piercing Shot',
    attr: 'dex',
    supports: ['projectile'],
    costMult: 1.2,
    mods: [
      {
        stat: 'pierce',
        kind: 'base',
        value: {
          table: [2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 5],
        },
      },
      { stat: 'damage', kind: 'more', value: [0, 19], tags: ['projectile'] },
    ],
    description: 'Projectiles pass through enemies.',
  },
  {
    kind: 'support',
    id: 'denseBlast',
    name: 'Dense Blast',
    attr: 'int',
    supports: ['area'],
    costMult: 1.4,
    mods: [
      { stat: 'damage', kind: 'more', value: [35, 54], tags: ['area'] },
      { stat: 'aoe', kind: 'more', value: -30 },
    ],
    description: 'Smaller, more damaging areas.',
  },
  {
    kind: 'support',
    id: 'wideBlast',
    name: 'Wide Blast',
    attr: 'int',
    supports: ['area'],
    costMult: 1.4,
    mods: [{ stat: 'aoe', kind: 'inc', value: [30, 49] }],
    description: 'Larger areas of effect.',
  },
  {
    kind: 'support',
    id: 'precisionStrikes',
    name: 'Precision Strikes',
    attr: 'int',
    supports: [],
    costMult: 1.2,
    mods: [
      { stat: 'critChance', kind: 'inc', value: [50, 88] },
      { stat: 'critChance', kind: 'base', value: [1, 1.9] },
    ],
    description: 'Better critical strikes.',
  },
  {
    kind: 'support',
    id: 'rendingEdge',
    name: 'Rending Edge',
    attr: 'str',
    supports: ['attack'],
    costMult: 1.2,
    mods: [
      { stat: 'chance.bleed', kind: 'base', value: 25 },
      { stat: 'damage', kind: 'more', value: [10, 29], tags: ['bleed'] },
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            1, 1, 2, 2, 3, 3, 4, 5, 6, 8, 10, 12, 14, 17, 21, 24, 29, 34, 39, 44, 48, 52, 56, 61,
            66,
          ],
        },
        damageTypes: ['physical'],
        tags: ['attack'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            2, 3, 3, 4, 4, 5, 6, 8, 10, 12, 15, 18, 21, 26, 31, 37, 44, 52, 58, 66, 71, 77, 84, 91,
            98,
          ],
        },
        damageTypes: ['physical'],
        tags: ['attack'],
      },
    ],
    description: 'Hits cause stronger bleeding.',
  },
  {
    kind: 'support',
    id: 'toxinCoat',
    name: 'Toxin Coat',
    attr: 'dex',
    supports: [],
    costMult: 1.2,
    mods: [
      { stat: 'chance.poison', kind: 'base', value: 40 },
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            1, 1, 2, 2, 2, 4, 5, 7, 9, 11, 14, 18, 23, 29, 36, 45, 56, 69, 81, 94, 104, 116, 128,
            142, 157,
          ],
        },
        damageTypes: ['chaos'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            2, 3, 3, 4, 5, 5, 7, 10, 13, 17, 21, 27, 34, 43, 54, 67, 83, 103, 121, 141, 156, 173,
            192, 213, 235,
          ],
        },
        damageTypes: ['chaos'],
      },
    ],
    description: 'Hits poison their targets.',
  },
  {
    kind: 'support',
    id: 'kindle',
    name: 'Kindle',
    attr: 'str',
    supports: [],
    costMult: 1.2,
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            42, 47, 52, 58, 64, 71, 79, 87, 96, 106, 117, 129, 141, 155, 163, 171, 179, 187, 196,
            205, 225, 246, 270, 295, 323,
          ],
        },
        damageTypes: ['fire'],
        condition: { id: 'targetIgnited' },
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            63, 70, 78, 87, 97, 107, 118, 131, 144, 159, 175, 193, 212, 233, 244, 256, 268, 281,
            294, 308, 337, 370, 405, 443, 484,
          ],
        },
        damageTypes: ['fire'],
        condition: { id: 'targetIgnited' },
      },
    ],
    description: 'Adds fire damage to the skill against enemies that burn.',
  },
  {
    kind: 'support',
    id: 'bloodthirst',
    name: 'Bloodthirst',
    attr: 'str',
    supports: [],
    costMult: 1.3,
    mods: [{ stat: 'leech.life', kind: 'base', value: 2 }],
    description: 'Damage the skill deals is replenished as life.',
  },
  {
    kind: 'support',
    id: 'staggeringForce',
    name: 'Staggering Force',
    attr: 'str',
    supports: ['attack'],
    costMult: 1.15,
    mods: [
      { stat: 'stunDuration', kind: 'inc', value: [30, 49] },
      { stat: 'enemyStunThreshold', kind: 'base', value: 20 },
    ],
    description: 'Longer stuns, easier to stun.',
  },
];

/** Trigger supports (EXPANSION 5.5): the supported spells fire from a trigger. */
SUPPORT_GEMS.push(
  {
    kind: 'support',
    id: 'criticalRelay',
    name: 'Critical Relay',
    attr: 'int',
    supports: ['spell'],
    costMult: 1.3,
    mods: [{ stat: 'damage', kind: 'more', value: [20, 39] }],
    trigger: {
      on: 'crit',
      tags: ['attack'],
      chance: 100,
      cooldown: 0.15,
      effect: { kind: 'castSocketed' },
    },
    description:
      'Linked spells are cast when you critically strike with an attack, and deal more damage.',
  },
  {
    kind: 'support',
    id: 'woundedRetort',
    name: 'Wounded Retort',
    attr: 'int',
    supports: ['spell'],
    costMult: 1.3,
    mods: [{ stat: 'damage', kind: 'more', value: [-70, 6] }],
    trigger: {
      on: 'hitTaken',
      threshold: 30,
      chance: 100,
      cooldown: 0.25,
      effect: { kind: 'castSocketed' },
    },
    description: 'Linked spells are cast whenever you have taken a large amount of damage.',
  },
);

export const AURA_GEMS: AuraGemDef[] = [
  {
    kind: 'aura',
    id: 'kindlingHalo',
    name: 'Kindling Halo',
    attr: 'str',
    reservePct: 50,
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            16, 19, 22, 25, 29, 33, 37, 42, 48, 52, 56, 60, 65, 70, 76, 82, 88, 94, 101, 109, 117,
            125, 134, 143, 154,
          ],
        },
        damageTypes: ['fire'],
        tags: ['attack'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            23, 27, 31, 36, 41, 47, 53, 60, 68, 74, 80, 86, 93, 100, 108, 116, 125, 135, 145, 155,
            167, 179, 191, 205, 219,
          ],
        },
        damageTypes: ['fire'],
        tags: ['attack'],
      },
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            15, 17, 20, 23, 26, 30, 34, 39, 44, 47, 51, 55, 60, 64, 69, 75, 80, 86, 93, 99, 107,
            114, 122, 131, 140,
          ],
        },
        damageTypes: ['fire'],
        tags: ['spell'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            21, 24, 28, 32, 37, 42, 48, 54, 61, 66, 72, 78, 84, 90, 97, 105, 113, 121, 130, 140,
            150, 161, 172, 184, 197,
          ],
        },
        damageTypes: ['fire'],
        tags: ['spell'],
      },
    ],
    description: 'Adds fire damage to attacks and spells.',
  },
  {
    kind: 'aura',
    id: 'stormHalo',
    name: 'Storm Halo',
    attr: 'int',
    reservePct: 50,
    mods: [
      {
        stat: 'damage.min',
        kind: 'base',
        value: {
          table: [
            2, 3, 3, 4, 4, 5, 5, 6, 7, 7, 8, 9, 9, 10, 11, 12, 13, 13, 14, 16, 17, 18, 19, 20, 22,
          ],
        },
        damageTypes: ['lightning'],
        tags: ['attack'],
      },
      {
        stat: 'damage.max',
        kind: 'base',
        value: {
          table: [
            37, 43, 50, 57, 66, 75, 85, 97, 109, 118, 128, 138, 149, 161, 173, 186, 200, 215, 231,
            248, 267, 286, 306, 328, 351,
          ],
        },
        damageTypes: ['lightning'],
        tags: ['attack'],
      },
      {
        stat: 'damage',
        kind: 'more',
        value: [15, 21],
        damageTypes: ['lightning'],
        tags: ['spell'],
      },
    ],
    description: 'Adds lightning damage to attacks; spells deal more lightning damage instead.',
  },
  {
    kind: 'aura',
    id: 'frostHalo',
    name: 'Frost Halo',
    attr: 'dexint',
    reservePct: 50,
    mods: [
      { stat: 'gain.physical.cold', kind: 'base', value: [16, 25] },
      { stat: 'damage', kind: 'more', value: [14, 18], damageTypes: ['cold'] },
    ],
    description: 'Gain physical damage as extra cold damage, and deal more cold damage.',
  },
  {
    kind: 'aura',
    id: 'veilOfGrace',
    name: 'Veil of Grace',
    attr: 'dex',
    reservePct: 50,
    mods: [{ stat: 'evasion', kind: 'base', value: [150, 1700] }],
    description: 'Grants evasion rating.',
  },
  {
    kind: 'aura',
    id: 'ironBastion',
    name: 'Iron Bastion',
    attr: 'str',
    reservePct: 50,
    mods: [{ stat: 'armour', kind: 'more', value: [20, 39] }],
    description: 'More armour.',
  },
  {
    kind: 'aura',
    id: 'arcaneWard',
    name: 'Arcane Ward',
    attr: 'int',
    reservePct: 35,
    mods: [
      { stat: 'es', kind: 'base', value: [60, 217] },
      { stat: 'esRechargeRate', kind: 'inc', value: 30 },
    ],
    description: 'Grants energy shield and faster energy shield recharge.',
  },
  {
    kind: 'aura',
    id: 'clearMind',
    name: 'Clear Mind',
    attr: 'int',
    reserveFlat: [35, 100],
    mods: [{ stat: 'manaRegenFlat', kind: 'base', value: [1.8, 8] }],
    description: 'Regenerates mana.',
  },
];

export const HEXING_STRIKES: SupportGemDef = {
  kind: 'support',
  id: 'hexingStrikes',
  name: 'Hexing Strikes',
  attr: 'int',
  supports: [],
  costMult: 1.3,
  mods: [],
  hexOnHit: true,
  description: 'Hexes in the same item are applied to enemies the skill hits.',
};

/**
 * Skills that exist only through items (EXPANSION 5.4). They never drop as gems; a unique's trigger
 * casts them.
 */
export const GRANTED_GEMS: ActiveGemDef[] = [
  {
    kind: 'active',
    id: 'cinderTread',
    name: 'Cinder Tread',
    attr: 'str',
    skillType: 'spell',
    tags: ['spell', 'area', 'fire'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1.2, origin: 'self' },
    spellDamage: [{ type: 'fire', min: 50, max: 75 }],
    effectiveness: 100,
    castTime: 0,
    crit: 5,
    cost: [0, 0],
    mods: [],
    description: 'Fire bursts about you with each step.',
  },
  {
    kind: 'active',
    id: 'galeTwister',
    name: 'Gale Twister',
    attr: 'dex',
    skillType: 'spell',
    tags: ['spell', 'projectile', 'duration', 'physical'],
    types: ['triggerable'],
    behaviour: { kind: 'projectile', count: 1, spread: 0, range: 9, pierce: 99 },
    pulse: { radius: 0.8, interval: 0.5, speed: 0.35 },
    wander: { turn: 3, seconds: 2.5, leash: 17 },
    spellDamage: [{ type: 'physical', min: 280, max: 420 }],
    effectiveness: 100,
    castTime: 0.65,
    crit: 6,
    cost: [0, 0],
    mods: [],
    description: 'A twister wanders about, cutting what it passes again and again.',
  },
  {
    kind: 'active',
    id: 'packHounds',
    name: 'Pack of Hounds',
    attr: 'str',
    skillType: 'spell',
    tags: ['spell', 'duration'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1, origin: 'self' },
    castTime: 0.5,
    cost: [0, 0],
    mods: [],
    utility: { kind: 'summon', minion: 'wolf', count: 20, seconds: 30, perCast: 1, hit: 488 },
    description: 'A spectral hound joins you for a while, one for each kill it is called on.',
  },
  {
    kind: 'active',
    id: 'broodSpiders',
    name: 'Brood of Spiders',
    attr: 'dex',
    skillType: 'spell',
    tags: ['spell', 'duration'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1, origin: 'self' },
    castTime: 0.5,
    cost: [0, 0],
    mods: [],
    utility: { kind: 'summon', minion: 'spider', count: 20, seconds: 30, perCast: 2, hit: 1135 },
    description: 'Spiders crawl out of a corpse and fight for you for a while.',
  },
  {
    kind: 'active',
    id: 'skyBolt',
    name: 'Sky Bolt',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'area', 'lightning'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1.6 },
    spellDamage: [
      {
        type: 'lightning',
        min: {
          table: [
            10, 11, 14, 18, 25, 36, 47, 60, 76, 94, 116, 142, 173, 209, 251, 301, 359, 428, 486,
            552, 601, 653, 709, 770, 835,
          ],
        },
        max: {
          table: [
            29, 33, 41, 54, 75, 109, 141, 180, 227, 282, 348, 426, 518, 626, 754, 903, 1078, 1283,
            1459, 1657, 1802, 1959, 2127, 2310, 2506,
          ],
        },
      },
    ],
    effectiveness: 150,
    castTime: 1,
    crit: 6,
    cost: [0, 0],
    mods: [],
    description: 'A bolt of lightning strikes the area about the target.',
  },
  {
    kind: 'active',
    id: 'slagSpray',
    name: 'Slag Spray',
    attr: 'str',
    skillType: 'attack',
    tags: ['attack', 'area', 'projectile'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1.6 },
    baseMult: 115,
    cost: [0, 0],
    mods: [],
    description: 'Molten gobs fly from the struck enemy and burst where they land.',
  },
  {
    kind: 'active',
    id: 'pyreDecree',
    name: 'Pyre Decree',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'area', 'fire'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 3 },
    spellDamage: [{ type: 'fire', min: 3324, max: 5263 }],
    effectiveness: 100,
    castTime: 1,
    crit: 5,
    cost: [0, 0],
    mods: [],
    description: 'Fire rains down on the area about the target.',
  },
  {
    kind: 'active',
    id: 'rimeBurst',
    name: 'Rime Burst',
    attr: 'dex',
    skillType: 'attack',
    tags: ['attack', 'projectile', 'cold'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 3 },
    baseMult: 100,
    cost: [0, 0],
    mods: [{ stat: 'convertSkill.physical.cold', kind: 'base', value: 100 }],
    description: 'Icy shards fly out in a ring from where a frozen enemy died.',
  },
  {
    kind: 'active',
    id: 'marrowNova',
    name: 'Marrow Nova',
    attr: 'str',
    skillType: 'attack',
    tags: ['attack', 'projectile', 'physical'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 3.5, origin: 'self' },
    baseMult: 100,
    cost: [0, 0],
    mods: [],
    description: 'Bones burst out in a ring around you.',
  },
  {
    kind: 'active',
    id: 'heraldShatter',
    name: 'Rime Shatter',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'area', 'cold'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 2.5 },
    spellDamage: [
      {
        type: 'cold',
        min: {
          table: [
            18, 23, 30, 38, 45, 53, 62, 73, 85, 99, 115, 134, 154, 178, 195, 214, 235, 257, 282,
            308, 337, 368, 402, 438, 478,
          ],
        },
        max: {
          table: [
            26, 35, 45, 57, 67, 80, 94, 110, 128, 149, 173, 200, 232, 267, 293, 321, 352, 386, 422,
            462, 505, 552, 603, 658, 717,
          ],
        },
      },
    ],
    effectiveness: 80,
    castTime: 0,
    crit: 5,
    cost: [0, 0],
    mods: [],
    description: 'A frozen enemy that dies shatters, hurting those about it.',
  },
  {
    kind: 'active',
    id: 'heraldBolt',
    name: 'Herald Bolt',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'lightning'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 0.5 },
    spellDamage: [
      {
        type: 'lightning',
        min: {
          table: [
            1, 1, 1, 2, 2, 3, 3, 4, 5, 6, 8, 9, 11, 13, 15, 17, 19, 21, 24, 27, 31, 34, 38, 43, 48,
          ],
        },
        max: {
          table: [
            34, 47, 65, 87, 108, 135, 166, 203, 248, 301, 363, 436, 522, 623, 708, 803, 908, 1026,
            1157, 1303, 1451, 1615, 1796, 1995, 2215,
          ],
        },
      },
    ],
    effectiveness: 120,
    castTime: 0,
    crit: 5,
    cost: [0, 0],
    mods: [],
    description: 'A bolt from the storm a shocked enemy leaves as it dies.',
  },
  {
    kind: 'active',
    id: 'aspectOfPrey',
    name: 'Prowler’s Veil',
    attr: 'dex',
    skillType: 'spell',
    tags: ['spell', 'duration'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1, origin: 'self' },
    castTime: 0.4,
    cost: [0, 0],
    mods: [],
    utility: {
      kind: 'buff',
      buff: 'catStealth',
      seconds: 6,
      policy: 'upkeep',
      cooldown: 9,
      mods: [
        { stat: 'evasion', kind: 'inc', value: [20, 60] },
        { stat: 'critChance', kind: 'inc', value: [20, 60] },
        { stat: 'moveSpeed', kind: 'inc', value: 10 },
      ],
    },
    description: 'A veil of stealth that sharpens your evasion and crits for a few seconds.',
  },
  {
    kind: 'active',
    id: 'aspectOfWing',
    name: 'Feathered Boon',
    attr: 'dex',
    skillType: 'spell',
    tags: ['spell', 'duration'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 1, origin: 'self' },
    castTime: 0.4,
    cost: [0, 0],
    mods: [],
    utility: {
      kind: 'buff',
      buff: 'avianBoon',
      seconds: 8,
      policy: 'upkeep',
      cooldown: 12,
      mods: [
        { stat: 'damage', kind: 'more', value: [10, 25] },
        { stat: 'moveSpeed', kind: 'inc', value: [15, 30] },
      ],
    },
    description: 'A boon of wings that makes you hit harder and move faster for a while.',
  },
  {
    kind: 'active',
    id: 'aspectOfWeb',
    name: 'Weaver’s Lash',
    attr: 'dex',
    skillType: 'spell',
    tags: ['spell', 'curse', 'area', 'duration'],
    types: ['triggerable'],
    behaviour: { kind: 'burst', radius: 3, reach: 9 },
    castTime: 0.5,
    cost: [0, 0],
    mods: [],
    utility: { kind: 'curse', hex: 'hardTimes', radius: 3 },
    description: 'Spins webs about the enemies near the target: they take more damage.',
  },
  {
    kind: 'active',
    id: 'emberBurst',
    name: 'Ember Burst',
    attr: 'int',
    skillType: 'spell',
    tags: ['spell', 'area', 'fire'],
    behaviour: { kind: 'burst', radius: 2 },
    spellDamage: [{ type: 'fire', min: [7, 420], max: [11, 630] }],
    effectiveness: 200,
    castTime: 0.7,
    crit: 6,
    cost: [2, 16],
    mods: [{ stat: 'chance.ignite', kind: 'base', value: 20 }],
    description: 'A nova of flame around the target.',
  },
];

// The coverage plan's gems (reference/coverage/gems, generated).
ACTIVE_GEMS.push(...GEN_ACTIVE_GEMS);
SUPPORT_GEMS.push(...GEN_SUPPORT_GEMS);
AURA_GEMS.push(...GEN_AURA_GEMS);
// The sustain pass (data/sustain.ts): a gem's recovery that heals to full is cut, its "while leeching" lines grow.
for (const list of [ACTIVE_GEMS, SUPPORT_GEMS, AURA_GEMS, GRANTED_GEMS] as GemDef[][])
  for (let i = 0; i < list.length; i++) list[i] = sustainDeep(list[i], 'gem');
// A relic's mending is a field of the summon, not a line the pass reads: its own cut (RELIC_MEND_SCALE).
for (let i = 0; i < ACTIVE_GEMS.length; i++) {
  const g = ACTIVE_GEMS[i];
  const u = g.utility;
  if (u?.kind !== 'summon' || !u.relic) continue;
  const cut = (v: LevelValue): LevelValue =>
    typeof v === 'number'
      ? v * RELIC_MEND_SCALE
      : Array.isArray(v)
        ? [v[0] * RELIC_MEND_SCALE, v[1] * RELIC_MEND_SCALE]
        : { table: (v as LevelTable).table.map((x) => x * RELIC_MEND_SCALE) };
  ACTIVE_GEMS[i] = {
    ...g,
    utility: {
      ...u,
      relic: { ...u.relic, regen: cut(u.relic.regen), minionRegen: cut(u.relic.minionRegen) },
    },
  } as ActiveGemDef;
}

/** Every gem that can drop. */
export const ALL_GEMS: GemDef[] = [...ACTIVE_GEMS, ...SUPPORT_GEMS, HEXING_STRIKES, ...AURA_GEMS];
const GEM_BY_ID = new Map<string, GemDef>(
  [...ALL_GEMS, ...GRANTED_GEMS, ...RETIRED_GEMS].map((g) => [g.id, g]),
);
const RETIRED_IDS = new Set(RETIRED_GEMS.map((g) => g.id));

/** Gems that were folded into another: a saved run may still hold the old id. */
const GEM_ALIASES: Record<string, string> = { cindering: 'kindle' };

/**
 * Whether a run may hold the gem: this version has it and it is not retired. A saved run may hold one that is neither
 * (`dropRetiredGems`); a retired gem still resolves with `gemDef`, for a rival's posted build.
 */
export function isGem(id: string): boolean {
  const key = GEM_ALIASES[id] ?? id;
  return GEM_BY_ID.has(key) && !RETIRED_IDS.has(key);
}

export function gemDef(id: string): GemDef {
  const g = GEM_BY_ID.get(GEM_ALIASES[id] ?? id);
  if (!g) throw new Error(`unknown gem ${id}`);
  return g;
}

export const MAX_GEM_LEVEL = 25;
