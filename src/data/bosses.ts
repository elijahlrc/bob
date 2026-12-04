import type { MonsterModId, MonsterTypeId } from './monsters';

/**
 * The ten bosses (docs/BOSSES.md): one on every tenth map, and the last on map 100. Each asks the build one
 * question, and its brief says in a line or two what it does, so a player can get ready from five maps out.
 * The fights are `sim/bosses.ts`; the numbers that tune them are here.
 */
export type BossId =
  | 'tollkeeper'
  | 'siegeMarshal'
  | 'courser'
  | 'duellist'
  | 'magistrate'
  | 'bulwarkEngine'
  | 'prismWarden'
  | 'twins'
  | 'rotwife'
  | 'unmaker'
  | 'motherBelow';

export type BossDef = {
  id: BossId;
  /** The map it ends; 0 for a guardian met elsewhere (the Mother Below, at the bottom of the Descent: docs/DESCENT.md). */
  map: number;
  /** Its monster type (its body, its stats). */
  type: MonsterTypeId;
  /** The types that stand beside it from the start, each a boss in its own right (the Twins). */
  partners?: MonsterTypeId[];
  name: string;
  /** The question it asks, in a phrase. */
  test: string;
  /** The warning at camp: one to three lines that describe the boss and say nothing of how to fight it. */
  brief: string[];
  /** What it says to the character on first meeting it in its arena, a line each (shown over the fight for a few seconds). */
  says: string[];
  /** Its stun threshold, as a multiple of a normal monster's (bosses are 4 times). */
  stunMult: number;
  /** How much of a curse's effect it takes (the reference game's bosses take a third less). */
  curseEffect: number;
  /**
   * What its fight deals by type (physical, lightning, cold, fire, chaos; hits only, as the card's mix), for the boss
   * map's card (docs/NEWPLAYER.md N12). Measured: in bot fights by `scripts/boss-gauntlet.ts` where bots reached it four
   * times or more, alone in an arena by `scripts/boss-mix.ts` for the rest.
   */
  fightMix: number[];
};

/** The share of the damage taken on a boss map that comes in the boss fight (the bots' fights, 2026-10-25: 64% to 85%). */
export const BOSS_FIGHT_SHARE = 0.7;

export const BOSSES: Record<BossId, BossDef> = {
  tollkeeper: {
    id: 'tollkeeper',
    map: 10,
    type: 'tollkeeper',
    name: 'the Tollkeeper',
    test: 'Single-target damage: it grows stronger with every toll.',
    brief: [
      'Rings a bell every twelve seconds, and each ring is lightning.',
      'Behind his armour, he is never quite the same after.',
    ],
    says: ["“Every soul pays. You're overdue.”"],
    stunMult: 1.5,
    curseEffect: 0.67,
    fightMix: [0.71, 0.29, 0, 0, 0],
  },
  siegeMarshal: {
    id: 'siegeMarshal',
    map: 20,
    type: 'siegeMarshal',
    name: 'the Siege Marshal',
    test: 'Endurance: a long fight with no single spike.',
    brief: ['A general who has no wish to fight you himself.', 'He has an army for that.'],
    says: ['“Take this shade back to its cell.”'],
    stunMult: 4,
    curseEffect: 0.67,
    // His soldiers roll elements since 2026-11-04 (docs/ENEMY-DAMAGE.md): measured 30% physical in a theme of no element,
    // the rest split evenly between the elements (which one leads is the map's theme's).
    fightMix: [0.3, 0.23, 0.23, 0.24, 0],
  },
  courser: {
    id: 'courser',
    map: 30,
    type: 'courser',
    name: 'the Courser',
    test: 'Mobility and reach: it never stops moving.',
    brief: ['A rider that never stands still.', 'Fire follows its hooves.'],
    says: ["“Run, then. It's not like you have anywhere to go.”"],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [0.34, 0, 0, 0.66, 0],
  },
  duellist: {
    id: 'duellist',
    map: 40,
    type: 'duellist',
    name: 'the Veiled Duellist',
    test: 'Critical strikes, both ways.',
    brief: ['A swordsman who fights from behind a veil,', 'and lifts it only to strike.'],
    says: ['“Your face will never see the light.”'],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [1, 0, 0, 0, 0],
  },
  magistrate: {
    id: 'magistrate',
    map: 50,
    type: 'magistrate',
    name: 'the Magistrate',
    test: 'One huge hit, and clearing the room to make it smaller.',
    brief: [
      'Court is in session.',
      'The Magistrate passes sentence, and his witnesses stand to speak.',
    ],
    says: ['“Your sentence was passed long ago. There is no appeal.”'],
    stunMult: 4,
    curseEffect: 0,
    fightMix: [1, 0, 0, 0, 0],
  },
  bulwarkEngine: {
    id: 'bulwarkEngine',
    map: 60,
    type: 'bulwarkEngine',
    name: 'the Bulwark Engine',
    test: 'Hit size and stun, both ways.',
    brief: [
      'A machine of plates and pistons, built to outlast a siege.',
      'Its blows are slow, and they are not gentle.',
    ],
    says: ['“Return to your cell. Return to your cell. Return to your—”'],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [1, 0, 0, 0, 0],
  },
  prismWarden: {
    id: 'prismWarden',
    map: 70,
    type: 'prismWarden',
    name: 'the Prism Warden',
    test: 'All three elemental resistances, and more than one element.',
    brief: [
      'A warden in a shell of crystal.',
      'It turns from fire to frost to lightning, and back.',
    ],
    says: ['“Hot, cold, or quick, spirit?”'],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [0.01, 0.32, 0.32, 0.35, 0],
  },
  twins: {
    id: 'twins',
    map: 80,
    type: 'ash',
    partners: ['cinder'],
    name: 'the Sundered Twins',
    test: 'Defence and offence of two kinds at once.',
    brief: ['Two siblings, one in plate and one in flame.', "Each is changed by the other's loss."],
    says: ['The sound of hissing coals...'],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [0.52, 0, 0, 0.48, 0],
  },
  rotwife: {
    id: 'rotwife',
    map: 90,
    type: 'rotwife',
    name: 'the Rotwife',
    test: 'Ailments, and chaos resistance.',
    brief: ['She carries every affliction there is,', 'and she does not keep them to herself.'],
    says: ['“Come here, dear. I can help you.”'],
    stunMult: 4,
    curseEffect: 1,
    // Not measured since her blows went to 60% chaos (2026-11-09): her blows are 40% physical and 60% chaos.
    fightMix: [0.4, 0, 0, 0, 0.6],
  },
  unmaker: {
    id: 'unmaker',
    map: 100,
    type: 'unmaker',
    name: 'the Unmaker',
    test: 'Build depth: it steals the best of your build.',
    brief: ['It unmakes what you have made.', 'And it wears what it takes.'],
    says: ["“You made all that for me? You shouldn't have.”"],
    stunMult: 4,
    curseEffect: 0.67,
    fightMix: [1, 0, 0, 0, 0],
  },
  // Last in the list: with no map, it is never the boss of a map or the one ahead (`bossForMap`, `bossAhead`).
  motherBelow: {
    id: 'motherBelow',
    map: 0,
    type: 'motherBelow',
    name: 'the Mother Below',
    test: 'Breaking defences: plate, and the brood that wakes as it falls.',
    brief: [
      'A vast blind thing in plates, at the bottom of everything.',
      'Its brood is never far.',
    ],
    says: ['“Down here, nothing sees you come. Nothing sees you go.”'],
    stunMult: 4,
    curseEffect: 0.67,
    // Not measured: its slam is 70% physical and 30% chaos, and its brood adds both.
    fightMix: [0.7, 0, 0, 0, 0.3],
  },
};

export const BOSS_IDS = Object.keys(BOSSES) as BossId[];
const BOSS_LIST = BOSS_IDS.map((id) => BOSSES[id]);

/** The boss that ends a map, if one does. */
export function bossForMap(map: number): BossId | null {
  return BOSS_IDS.find((id) => BOSSES[id].map === map) ?? null;
}

/** The boss of a monster type, if it is one. */
export function bossOfType(type: MonsterTypeId): BossDef | undefined {
  return BOSS_LIST.find((b) => b.type === type || b.partners?.includes(type));
}

/** The camp shows the next boss's card from this many maps before its map. */
export const BOSS_CARD_AHEAD = 5;

/** The next boss at or after this map, and how many maps away it is, if it is near enough to show. */
export function bossAhead(map: number): { boss: BossDef; maps: number } | null {
  const id = BOSS_IDS.find((b) => BOSSES[b].map >= map);
  if (!id) return null;
  const maps = BOSSES[id].map - map;
  return maps <= BOSS_CARD_AHEAD ? { boss: BOSSES[id], maps } : null;
}

/** After a boss freezes or stuns the character, it cannot again for this long (docs/BOSSES.md rule 6). */
export const BOSS_LOCK_SECONDS = 4;

// The Siege Marshal (section 5a).
/**
 * The regiments march in for as long as the fight goes on (the three below, round and round). The next comes on its own
 * after this long, unless this many of his soldiers already stand.
 */
export const WAVE_PUSH_SECONDS = 22;
export const SOLDIERS_MAX = 10;
/** The horn sounds this long before a wave arrives. */
export const HORN_TELL = 1.6;
/** Each soldier standing takes this share off the damage the Marshal takes, up to the cap. */
export const COMMAND_PER = 0.06;
export const COMMAND_MAX = 0.6;
/**
 * When the last soldier of a regiment falls the Marshal is routed: he comes down and fights himself, and takes more, until
 * this long has gone and the horn sounds for the next regiment.
 */
export const ROUTED_SECONDS = 6;
export const ROUTED_TAKEN = 0.2;
/**
 * The regiments by wave: type and number. About half as many archers and mages as before 2026-11-03, the rest warriors (the
 * owner): a build whose strategy holds it on the Marshal left them standing, and they shot it down behind his command.
 */
export const REGIMENTS: { type: MonsterTypeId; n: number }[][] = [
  [
    { type: 'shieldbearer', n: 3 },
    { type: 'warrior', n: 2 },
  ],
  [
    { type: 'archer', n: 2 },
    { type: 'shieldbearer', n: 1 },
    { type: 'warrior', n: 2 },
  ],
  [
    { type: 'mage', n: 2 },
    { type: 'warrior', n: 3 },
  ],
];
/**
 * As he weakens, more warriors march with each regiment, so the battle ends in a rush (the owner, 2026-11-03): one more for
 * each fifth of his life gone, up to this many.
 */
export const RALLY_TYPE: MonsterTypeId = 'warrior';
/**
 * His soldiers deal this share of what their kind usually deals (the owner, 2026-11-09: map 20 killed about two in five of
 * the runs that reached it, nearly all to his mages and archers, so they were cut by a fifth).
 */
export const SOLDIER_DAMAGE = 0.8;
export const RALLY_MAX = 4;

/**
 * Each regiment marches under a banner (docs/ATTRITION.md, 2026-10-29): one mod its soldiers share, in turn, each a probe
 * at a way of lasting (regeneration, the shield's recharge, leech).
 */
export const REGIMENT_BANNERS: MonsterModId[] = ['withering', 'shieldbreaking', 'bloodless'];

// The Veiled Duellist (section 5b).
/**
 * His cycle: a light veil this long (nothing crits him, he takes this much less, he cannot be leeched from), then a full veil
 * this long (he takes nothing), then the open for the rest. The owner, 2026-11-09: he was too easy (none of the 155 runs that
 * reached him died to him), so 3 s of each, open only a third of the time; the light veil took 60% less until then and
 * there was no full veil.
 */
export const VEIL_SECONDS = 3;
export const FULL_VEIL_SECONDS = 3;
export const VEIL_CYCLE = 9;
export const VEIL_LESS = 0.7;
/** When the veil drops he lunges this many times, each fan aimed where the character then stands (the owner, 2026-11-09). */
export const FLURRY_LUNGES = 2;
/** His lunge: lanes of steel shown this long first, each a crit of this many of his blows. */
export const FLURRY_TELL = 0.9;
export const FLURRY_LANES = 3;
export const FLURRY_SPREAD = 0.45;
export const FLURRY_LENGTH = 7;
export const FLURRY_WIDTH = 1.2;
export const FLURRY_MULT = 1.7;
/** After the flurry he is bare: he takes more for a moment (until the veil rises, if sooner). */
export const BARE_SECONDS = 2.5;
export const BARE_TAKEN = 0.25;

// The Bulwark Engine (section 5c).
/** The armour bar, as a share of its life dealt in hits; a hit of at least BIG_HIT of its life counts in full, a smaller one by its size down to the floor. */
export const BAR_SHARE = 0.1;
export const BIG_HIT = 0.012;
export const BAR_FLOOR = 0.3;
/** Damage over time chips at this share of what it deals. */
export const BAR_DOT = 0.3;
/** While the bar stands it takes this much less from hits; broken, it is stunned and takes more. */
export const PLATED_LESS = 0.35;
export const BROKEN_SECONDS = 5;
export const BROKEN_TAKEN = 0.5;
/**
 * Its blows throw the character back this many tiles and stun it (once in the boss lock), and hold the recharge of energy
 * shield off this much longer. A blow that stuns brings the grind down the line it threw the character along. The owner,
 * 2026-11-09: it was a bag of life (about one death in the 95 runs that reached it), so its test is now stun: the stun was
 * 0.7 s, with no knockback and no grind after it.
 */
export const ENGINE_STUN = 1.5;
export const ENGINE_KNOCK = 3;
export const ENGINE_SHIELD_CRACK = 4;
/** Every so often it grinds: a pattern of pistons on the floor. */
export const GRIND_EVERY = 13;

// The Sundered Twins (section 5d).
/**
 * The survivor of a pair is faster and hits harder, and from time to time sends the dead twin's own kind of blow after the
 * character. The owner, 2026-11-09: grief should be deadly (it was 30% faster and 25% harder).
 */
export const GRIEF_SPEED = 0.5;
export const GRIEF_DAMAGE = 0.6;
/**
 * A fallen twin rises this long after, if the other still stands, with half the life it last rose with (half, then a
 * quarter, ...: the fight always ends), so the two must fall close together (the owner, 2026-11-09).
 */
export const TWIN_RISE_SECONDS = 10;
export const ECHO_EVERY = 6;
/** Cinder is living flame: leech from it is this share of the usual. Ash's blows scar (no life regeneration for a while). */
export const CINDER_LEECH = 0.5;

// The Tollkeeper (section 4).
export const TOLL_EVERY = 12;
export const TOLL_TELL = 2;
/** Its damage before the first toll (a multiple of the usual), then what each toll adds, for good: damage, speed, and a ring to the next toll's waves. */
export const TOLL_START = 0.5;
/** Its flail (the melee between tolls) hits for this much of what its stacks say; the toll's rings are not cut. Its blows scar. */
export const TOLL_FLAIL = 0.5;
export const TOLL_DAMAGE = 0.25;
export const TOLL_SPEED = 0.06;
export const TOLL_RINGS = 3;
/** The toll's rings: the first's radius, the gap between rings, how wide each is, and the time between them. */
export const TOLL_RING_START = 2;
export const TOLL_RING_STEP = 2.2;
export const TOLL_RING_WIDTH = 1.1;
export const TOLL_RING_DELAY = 0.45;
/** A toll's rings show on the floor this long before they strike (the bell comes down as the first one does). */
export const TOLL_WARN = 0.8;
/** A toll's ring hits for this many of its blows, and shocks. */
export const TOLL_RING_MULT = 1.2;
export const TOLL_SHOCK = 0.2;

// The Courser (section 5).
/** It circles the character this far out (inside melee reach), at a canter of this many tiles a second. */
export const CANTER_RADIUS = 2.1;
export const CANTER_SPEED = 4;
/** How long it canters, then gallops, and how far each gallop runs. */
export const CANTER_SECONDS = 5.5;
export const GALLOP_LENGTH = 16;
export const GALLOP_SPEED = 9;
/** The lane is shown this long before it runs, and burns this long after. */
export const GALLOP_TELL = 0.7;
export const LANE_BURN_SECONDS = 6;
export const LANE_WIDTH = 1.4;
/** Chill slows it twice as much as it slows anything else. */
export const COURSER_CHILL = 2;
/** Its charge back tramples: a hit knocks this many drinks' worth of charges out of every worn flask. */
export const TRAMPLE_DRINKS = 0.5;

// The Magistrate (section 6).
export const SENTENCE_EVERY = 15;
export const SENTENCE_TELL = 3;
/**
 * The Sentence is this many of its own blows, and each living Witness adds a share (0.15 until 2026-11-09, when the owner
 * made the Witnesses weigh more: the Magistrate killed 5 of the 118 runs that reached him).
 */
export const SENTENCE_MULT = 3.2;
export const WITNESS_WEIGHT = 0.25;
export const WITNESSES = 4;
/** Each Witness after the first adds this to the hex the character carries. */
export const WITNESS_HEX_STEP = 0.1;
export const SENTENCE_STUN = 1.2;
/** Each living Witness takes this share off the character's recovery: regeneration, leech, energy shield recharge, flasks. */
export const WITNESS_RECOVERY = 0.1;

// The Prism Warden (section 7).
export const ATTUNE_SECONDS = 8;
export const ATTUNE_SHIFT = 1.5;
export const FRACTURE_SECONDS = 3;
/**
 * Fractured, it takes this much more of the element it left, before its resistance: 1 (double) against its 30%, so 40% more
 * than an element it does not resist (0.4 until 2026-11-09, when it had no resistances).
 */
export const FRACTURE_TAKEN = 1;
export const PRISM_PATTERN_EVERY = 4.5;
/**
 * Every so often it bursts in all three elements, a wave of each, from the one it is attuned to on: a blast where the
 * character stands, then a ring round it, then the blast again. Each is this many of its blows (about a quarter of a
 * character's life and energy shield on the curve, before resistance). The owner, 2026-11-09: it
 * did too little damage to test the resistances (one death in the 70 runs that reached it).
 */
export const PRISM_BURST_EVERY = 12;
export const PRISM_BURST_MULT = 3;
export const PRISM_BURST_RADIUS = 2.6;
export const PRISM_BURST_OUTER = 5.5;
export const PRISM_BURST_WARN = 1;
export const PRISM_BURST_GAP = 0.9;
/** Attuned to cold it frostbites: the character's life and energy shield regeneration are this much less (Frostbitten). */
export const FROSTBITE = 75;

// The Rotwife (section 8).
export const ROT_REGEN = 0.004;
/** A boss that mends itself (the Rotwife's regrowth, the Unmaker's drink) does not while it is being hurt, nor for this long after. */
export const MEND_PAUSE = 2;
/** Map affixes a boss map never rolls: they would do nothing to a boss (a map's regeneration does not reach it). */
export const BOSS_MAP_NO_AFFIX = ['mending'];
/**
 * Her rot: a patch this often, lasting this long; each of her blows lays this many stacks of its ailment. The owner,
 * 2026-11-09: heavier (a patch every 1.4 s for 8 s, one stack a blow; none of the 32 runs that reached her died to her).
 */
export const ROT_PATCH_EVERY = 1;
export const ROT_PATCH_SECONDS = 12;
export const ROT_STACKS = 2;
export const ROT_ROTATION = ['bleed', 'poison', 'ignite', 'freeze', 'shock'] as const;
/** While the character is poisoned in her fight, flasks recover this much less. */
export const ROT_FLASK_LESS = 0.3;
export type RotAilment = (typeof ROT_ROTATION)[number];

// The Unmaker (section 9).
export const THEFT_AT = [0.8, 0.6, 0.4, 0.2];
export type TheftKind = 'resistance' | 'defence' | 'supports' | 'flasks';
export const THEFT_ORDER: TheftKind[] = ['resistance', 'defence', 'supports', 'flasks'];
export const THEFT_RES = 50;
/**
 * A shard's life as a share of the Unmaker's, and how long a new shard cannot be touched: a theft is lived with for a while
 * before it can be undone (the owner, 2026-11-09: shards were 4% of its life and could be broken at once).
 */
export const SHARD_LIFE = 0.08;
export const SHARD_SEALED_SECONDS = 6;
export const SHARD_ORBIT = 2.6;
export const STAGGER_SECONDS = 2;
export const EXPOSED_SECONDS = 4;
export const EXPOSED_TAKEN = 0.2;
export const ADAPT_WINDOW = 8;
export const ADAPT_MAX = 0.4;
/** While it holds the flasks it heals this share of its life a second. */
export const DRINK_REGEN = 0.008;
