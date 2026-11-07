import type { DamageType, Mod, SkillTag } from '../mods/types';
import type { TriggerDef } from './triggers';
import type { Strategy } from './strategy';
import type { RelicHoldings } from './runRewards';

export type Attrs = { str: number; dex: number; int: number };

export const WEAPON_CLASSES = [
  'sword',
  'axe',
  'mace',
  'sceptre',
  'dagger',
  'claw',
  'wand',
  'sword2',
  'axe2',
  'mace2',
  'staff',
  'bow',
] as const;
export type WeaponClass = (typeof WEAPON_CLASSES)[number];

export const ARMOUR_SLOTS = ['helmet', 'gloves', 'boots', 'body'] as const;
export type ArmourSlot = (typeof ARMOUR_SLOTS)[number];

export type ItemClass = WeaponClass | 'shield' | 'quiver' | ArmourSlot | 'ring' | 'amulet' | 'belt';

export const EQUIP_SLOTS = [
  'mainHand',
  'offHand',
  'helmet',
  'body',
  'gloves',
  'boots',
  'amulet',
  'ring1',
  'ring2',
  'belt',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export type DefenceType = 'ar' | 'ev' | 'es' | 'arev' | 'ares' | 'eves';

export type WeaponBaseStats = {
  min: number;
  max: number;
  aps: number;
  /** Percent, e.g. 5 = 5%. */
  crit: number;
  /** Melee reach in tiles (bows: unused). */
  range: number;
};

export type ItemBase = {
  id: string;
  name: string;
  itemClass: ItemClass;
  level: number;
  req: Attrs;
  implicits: Mod[];
  weapon?: WeaponBaseStats;
  defence?: { armour?: number; evasion?: number; es?: number; block?: number };
  defenceType?: DefenceType;
  /** Never drops on its own; only a unique uses it. */
  uniqueOnly?: boolean;
  /** Weapon tags contributed to skill uses ('mace', 'twoHand', ...). */
  tags: SkillTag[];
  hands?: 1 | 2;
  /** A weapon built for spells: it rolls the spell affixes (a wand, a sceptre, a staff, a rune dagger), and an attack weapon never does. */
  spellWeapon?: boolean;
  /** A weapon that rolls the minion affixes. */
  minionWeapon?: boolean;
  /** A jewellery base with sockets of its own (the slot has none otherwise). */
  sockets?: number;
};

export type Rarity = 'normal' | 'magic' | 'rare' | 'unique';

export type AffixRoll = {
  family: string;
  tier: number;
  mods: Mod[];
  /** Added at the Workbench for Bone Dust (one per item, removable for free). */
  bench?: boolean;
};

export type GemItem = { kind: 'gem'; uid: number; gemId: string };

export type Item = {
  kind: 'item';
  uid: number;
  baseId: string;
  rarity: Rarity;
  name: string;
  ilvl: number;
  /** Rolled implicit mods. */
  implicits: Mod[];
  /** Explicit affixes (magic and rare). */
  affixes: AffixRoll[];
  /** Unique id and its rolled mods. */
  uniqueId?: string;
  uniqueMods?: Mod[];
  /** Triggers the item carries (EXPANSION 5.5). */
  uniqueTriggers?: TriggerDef[];
  /** Attributes a unique needs beyond its base's. */
  uniqueReq?: Partial<Attrs>;
  /** The socket count is part of the unique's identity and cannot be changed. */
  fixedSockets?: boolean;
  /** Sealed: it can never be changed again (EXPANSION 8.2). */
  sealed?: boolean;
  /** Families of the affixes raised to their tier maximum (at most two). */
  polished?: string[];
  /** Socket contents; length = socket count. */
  sockets: (GemItem | null)[];
  /** A copy of an heirloom, brought into the run from a won one (docs/HEIRLOOM.md). */
  heirloom?: true;
};

export type FlaskItem = {
  kind: 'flask';
  uid: number;
  baseId: string;
  ilvl: number;
  name: string;
  affixes: AffixRoll[];
  /** Set on unique flasks. Their fixed mods are in `affixes`. */
  uniqueId?: string;
  /**
   * The share of its charges a dropped flask holds when found (0 to 1; absent, full). Read once, when the run takes the
   * flask (`noteFound`), into `RunState.vitals.flasks`; from then on the vitals are what it holds.
   */
  fill?: number;
};

/**
 * A currency drop: a stack of crafting currency, or tablets for a unique (id `tablet:<unique id>`).
 * It is picked up like an item but goes into the pouch, never the inventory (EXPANSION 8.4).
 */
export type CurrencyItem = { kind: 'currency'; uid: number; id: string; count: number };

/** What the inventory can hold. */
export type InventoryItem = Item | GemItem | FlaskItem;

/** Anything that can drop or be offered: an inventory item or currency. */
export type AnyItem = InventoryItem | CurrencyItem;

/** A character build: everything the calc engine needs. */
export type Build = {
  classId: string;
  level: number;
  allocated: number[];
  equipment: Partial<Record<EquipSlot, Item>>;
  flasks: (FlaskItem | null)[];
  /** uid of the primary active gem, if chosen. */
  primaryGem?: number;
  /** The primary was picked by the game (the strongest skill socketed), not starred by the player: it is picked again as gems move. */
  primaryAuto?: boolean;
  /** How the character mixes its skills and fights (the Strategy tab); unset parts take their defaults. */
  strategy?: Strategy;
  /** Relics held, by id (data/runRewards.ts): on the build, so the sheet and the sim see them. */
  relics?: RelicHoldings;
  /** The Surgeon's trades (docs/ATTRITION.md): permanent mods on the character, a gain and its price for each trade. */
  grafts?: Mod[];
  /** What the tree's relics have done (relics 7 to 13, data/tree/rules.ts). Replaced, never edited in place. */
  treeRelics?: TreeRelics;
};

/**
 * The tree's relics on a build (docs/ATTRITION.md, relics 7 to 13). How many uses of a relic are left is never stored: it is
 * the uses it gives less those recorded here.
 */
export type TreeRelics = {
  /** 7: refunded passives that still carry the paths through them (one taken back again leaves the list). */
  ghosts?: number[];
  /** 7: how many of its uses were spent. */
  ghostUses?: number;
  /** 8: a notable taken with no path to it (it is also in `allocated`). */
  floating?: number[];
  /** 9: a passive burned (refunded, never taken again, still carrying paths) and the passive it was linked to. */
  bridges?: { from: number; to: number }[];
  /** 10: small passives grown from as if they were starts. */
  anchors?: number[];
  /** 11: notables whose cluster's small passives burned; each is three times as strong. */
  hollowed?: number[];
  /** 12: other classes whose starts passives grow from. */
  roots?: string[];
  /** 13: other classes' starts can be taken as notables. */
  foreignStarts?: boolean;
};

export type ClassDef = {
  id: string;
  name: string;
  attrs: Attrs;
  color: number;
  /** How the class fights, in a few words, for its card on the class select. */
  style: string;
  startWeapons: string[];
  startOffHand?: string;
  /** Extra mods on the starting weapon and body armour only (the bases are shared with drops). */
  startMods?: { weapon?: Mod[]; body?: Mod[] };
};

export type DamageRange = { type: DamageType; min: number; max: number };
