import { mod } from '../mods/types';
import type { MapAffixDef } from './mapAffixes';

/**
 * The Descent (docs/DESCENT.md, the owner 2026-12-03): a way down found inside some maps, and below it up to seven small,
 * hard-hitting depths within the same level, each paying a prize. These are the numbers; `src/run/descent.ts` is the rules.
 * Every number here is a first guess, to be tuned in play.
 */

/** How often a map holds a way down: about one map in fifteen. */
export const DESCENT_CHANCE = 1 / 15;
/** The first level a way down can be found on (as the stops: the first levels teach the game). */
export const DESCENT_FROM = 6;
/** The deepest depth: the seventh pays a relic, and its guardian waits there. */
export const DESCENT_DEPTHS = 7;
/** The theme of every depth: the Lightless Deep, the Lightless alone (data/themes.ts; null would keep the map's own). */
export const DEPTH_THEME: string | null = 'lightlessDeep';
/** A depth is a small floor: this many rooms, no side branches. */
export const DEPTH_ROOMS = 2;

/** From the second depth, each depth adds one more of the ordinary monster affixes, drawn once for the way down. */
export const DEPTH_STACK_FROM = 2;

/**
 * How much harder each depth is: its monsters deal this much more damage and have this much more life, as percentages, for
 * every depth (so the seventh has seven times this). Small floors that hit hard (the owner): damage climbs fastest.
 */
export const DEPTH_DAMAGE = 22;
export const DEPTH_LIFE = 18;

/** What each depth pays (the owner): one prize a depth, a relic only at the bottom. */
export type DepthPrize =
  | { kind: 'dust' }
  | { kind: 'rare' }
  | { kind: 'gems'; choices: number }
  | { kind: 'jewellery' }
  | { kind: 'unique' }
  | { kind: 'uniques'; choices: number }
  | { kind: 'relics'; choices: number };

/** The prize ladder, depth 1 first. */
export const DEPTH_PRIZES: DepthPrize[] = [
  { kind: 'dust' },
  { kind: 'rare' },
  { kind: 'gems', choices: 4 },
  { kind: 'jewellery' },
  { kind: 'unique' },
  { kind: 'uniques', choices: 3 },
  { kind: 'relics', choices: 3 },
];

/** The first prize's Bone Dust, before the level factor (`priceAt`): about what a few maps of salvage pay. */
export const DEPTH_DUST = 80;

/**
 * The dangers of the depths (the owner): each depth adds one more, in an order drawn for each way down, and each grows with
 * the depth it is met at. They test the build, not reflexes (the game plays itself).
 */
export type DangerId = 'ground' | 'drain' | 'choke' | 'wards' | 'tremors' | 'restless';

/** `from`: the first depth a danger may come at (tremors never on the first). */
export const DANGERS: { id: DangerId; name: string; text: string; from?: number }[] = [
  {
    id: 'ground',
    name: 'Spreading ground',
    text: 'Patches of blighted ground open, widen and burn harder over time.',
  },
  { id: 'drain', name: 'Flask drain', text: 'Flasks lose charges over time and gain fewer.' },
  {
    id: 'choke',
    name: 'Choked recovery',
    text: 'Less life and mana regeneration, leech and replenish.',
  },
  { id: 'wards', name: 'Eroding wards', text: 'Lower maximum resistances.' },
  {
    id: 'tremors',
    name: 'Tremors',
    text: 'Blasts marked across the floor now and then.',
    from: 2,
  },
  { id: 'restless', name: 'Restless dead', text: 'The slain may rise once more.' },
];

export const dangerDef = (id: string) => {
  const d = DANGERS.find((x) => x.id === id);
  if (!d) throw new Error(`unknown danger ${id}`);
  return d;
};

/**
 * How strong a danger is at a depth, from about a third at the depth it first appears towards full at the seventh: a
 * danger met first at depth 5 starts stronger than one met at depth 1.
 */
export const dangerPower = (depth: number): number => Math.min(1, 0.25 + depth / 8);

/** The numbers of each danger at full power (`dangerPower` 1). */
export const DANGER = {
  /** Spreading ground: a patch every this many seconds, starting at this radius and widening to that one, its damage a second a share of maximum life. */
  groundEvery: 6,
  groundStart: 0.8,
  groundMax: 3.2,
  groundGrowSeconds: 12,
  groundLifePerSecond: 0.06,
  /** Flask drain: each flask loses this share of its charges a second, and gains this share less. */
  drainPerSecond: 0.012,
  drainGainLess: 0.6,
  /** Choked recovery: regeneration, leech and replenish this much less (a percentage). */
  chokeLess: 60,
  /** Eroding wards: maximum resistances this much lower (percentage points). */
  wardsMaxRes: 15,
  /**
   * Tremors: a round of blasts every this many seconds, this many marked at once at random within `tremorSpread` tiles of
   * the character and apart from each other, each of its own size between these radii, each dealing this share of life and
   * energy shield. They grow with the square of their power, so they are mild where they first appear. None is aimed at the
   * character: one may fall on it, mostly off its middle, and a short step gets it out.
   */
  tremorEvery: 5,
  tremorBlasts: 5,
  tremorSpread: 6,
  tremorRadiusMin: 0.8,
  tremorRadiusMax: 2.4,
  tremorLife: 0.3,
  tremorWarn: 1.1,
  /** Restless dead: the chance a slain monster rises once more (at half its life, as any raised monster), this long after. */
  restlessChance: 0.35,
  restlessDelay: 2.5,
} as const;

/**
 * The hidden map affixes of the depths (fixed, never rolled): `depthN` is the Nth depth's own strength, and the dangers that
 * are plain modifiers come as `depthWardsN` and `depthChokeN`, at the power they have at depth N. `MAP_AFFIXES` lists them,
 * so the world, the threat preview and the map's card read them with no new machinery.
 */
const depths = Array.from({ length: DESCENT_DEPTHS }, (_, i) => i + 1);
const pct = (v: number) => Math.round(v);

export const DEPTH_AFFIXES: MapAffixDef[] = [
  ...depths.map((n): MapAffixDef => ({
    id: `depth${n}`,
    name: `Depth ${n}`,
    text: `Monsters deal ${DEPTH_DAMAGE * n}% more damage and have ${DEPTH_LIFE * n}% more life`,
    monsterMods: [mod('damage', 'more', DEPTH_DAMAGE * n), mod('life', 'more', DEPTH_LIFE * n)],
    reward: {},
    chalkOnly: true,
    fixed: true,
  })),
  ...depths.map((n): MapAffixDef => {
    const v = pct(DANGER.wardsMaxRes * dangerPower(n));
    return {
      id: `depthWards${n}`,
      name: 'Eroding wards',
      text: `Players have -${v}% to maximum resistances`,
      playerMods: [mod('maxResist.allEle', 'base', -v), mod('maxResist.chaos', 'base', -v)],
      reward: {},
      chalkOnly: true,
      fixed: true,
    };
  }),
  ...depths.map((n): MapAffixDef => {
    const v = pct(DANGER.drainGainLess * 100 * dangerPower(n));
    return {
      id: `depthDrain${n}`,
      name: 'Flask drain',
      text: `Flasks gain ${v}% fewer charges`,
      playerMods: [mod('flaskCharges', 'more', -v)],
      // What the threat model cannot weigh from the mods: flasks that empty (as Draining's 1.1 at its 40% less).
      pressure: 1 + 0.08 * dangerPower(n),
      reward: {},
      chalkOnly: true,
      fixed: true,
    };
  }),
  ...depths.map((n): MapAffixDef => {
    const v = pct(DANGER.chokeLess * dangerPower(n));
    return {
      id: `depthChoke${n}`,
      name: 'Choked recovery',
      text: `Players have ${v}% less life and mana regeneration, leech and replenish`,
      playerMods: [
        mod('lifeRegen', 'more', -v),
        mod('manaRegen', 'more', -v),
        mod('leechRecovery', 'more', -v),
        mod('replenishShare', 'more', -v),
      ],
      pressure: 1 + 0.12 * dangerPower(n),
      reward: {},
      chalkOnly: true,
      fixed: true,
    };
  }),
];
