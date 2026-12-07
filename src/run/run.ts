import { ACTIVE_GEMS, SUPPORT_GEMS, type ActiveGemDef } from '../data/gems';
import { typesAllow } from '../data/skillTypes';
import { supportLive } from '../calc/reach';
import { Rng } from '../core/rng';
import { DEFAULT, LEGACY, type Difficulty } from '../data/difficulty';
import { classDef } from '../data/classes';
import { factionOfSpec } from '../data/monsters';
import { TABLET_PREFIX } from '../data/currency';
import type {
  AnyItem,
  Build,
  CurrencyItem,
  FlaskItem,
  GemItem,
  InventoryItem,
  Item,
} from '../data/types';
import { flaskBase } from '../data/flasks';
import { rollCurrencyBundle, rollCurrencyDrops } from '../gen/currencyDrops';
import { makeFlask, makeItem } from '../gen/items';
import {
  gemWeight,
  mainAttr,
  inClassAttrs,
  rollChest,
  rollDrop,
  rollFlask,
  rollGem,
  rollMonsterDrops,
  rollUniqueOf,
  uniqueIdOf,
} from '../gen/loot';
import { Character } from '../calc/character';
import { gemStart } from '../calc/gems';
import { weaponBar } from '../data/weaponFit';
import { affixReward, mapAffixDef } from '../data/mapAffixes';
import { CRESCENDO_LOOT_PER_STEP, mapTypeDef } from '../data/mapTypes';
import { biomeFor } from '../data/biomes';
import { densityFor } from '../data/density';
import { makeMapPlan, type MapPlan } from '../gen/mapPlan';
import { offerNoise } from '../gen/population';
import { flaskMask, playerCtx } from '../sim/combat';
import { fullVitals, type DeathRecap, type Vitals, type MapOpts, type World } from '../sim/types';
import type { MapResult } from '../sim/runMap';
import { refillWorn, restAtCamp } from './camp';
import { noteFound, stampAll } from './found';
import {
  holdsFacetSister,
  holdsKnucklebone,
  holdsWayDown,
  makeOffer,
  rollOffers,
  type MapOffer,
} from './offers';
import type { KnuckleMeeting } from './knucklebone';
import type { SisterMeeting } from './facetSister';
import { DEPTH_THEME, type DangerId } from '../data/descent';
import type { BossId } from '../data/bosses';
import { grantRelic, heldReward, waysideOf, type Wayside } from './wayside';
import { payBounty, rollBossRelics, throneDraught } from './relics';
import type { RunRewardId } from '../data/runRewards';
import type { StopId } from '../data/stops';
import {
  addProvision,
  dropProvision,
  endProvisions,
  forage,
  heldReprieveIds,
  mapAffixList,
  glean,
  pouchRoom,
} from './provisions';
import { reprieveBlocker, spendReprieve } from './reprieves';
import { REPRIEVES } from '../data/reprieves';
import { PROVISIONS, type ProvisionId } from '../data/provisions';
import { CURRENCY_DROPS } from '../data/constants';
import { bossForMap } from '../data/bosses';
import { asHeirloom } from './heirloom';

export { rollThemes } from './offers';

export const SAVE_VERSION = 25;
/**
 * The passive tree's revision for runs in progress, apart from `SAVE_VERSION` (which also sorts the high scores and rivals):
 * a saved run of an older revision gets its passives back as unspent points when it loads (`refundOldTree` in save.ts), and
 * the rivals' builds are left as they are. 1 since 2026-11-05 (the owner): four energy shield clusters became crit and
 * burning clusters (docs/SUSTAIN.md section 7).
 */
export const TREE_REVISION = 1;
export const TOTAL_MAPS = 100;

export type MapRecord = {
  map: number;
  /** The level of the map that was played (differs from `map` once offers carry level offsets). */
  areaLevel: number;
  /** 'respite' is a level passed by resting, with no map; 'stop' a level spent at a stop (`stop` says which). */
  status: MapResult['status'] | 'respite' | 'stop';
  stop?: StopId;
  /** The Reprieve that fired on the map (docs/WAYSIDE.md 7): it saved the run, or pulled the character out. */
  saved?: string[];
  /** Crafts made at a Respite, or throws made at the Knucklebone Man, on a level passed without a map (docs/STOPS.md). */
  crafts?: number;
  /** The deepest depth of the Descent reached below the map (docs/DESCENT.md). */
  depth?: number;
  /** Crafts made with the Knucklebone Man met at the end of the map (docs/LOOT.md). */
  knuckle?: number;
  /** The gems bought from the Facet Sister met at the end of the map (docs/FACET-SISTER.md), in order. */
  sister?: string[];
  time: number;
  levelAfter: number;
  kills: number;
  stuck: number;
};

/**
 * A card of a reward pick that is not an item: a provision for the Pouch, or a Reprieve (docs/WAYSIDE.md 6.1 and 7.4). Pick cards
 * are the only place these appear beside items, so they are a separate kind and not part of what monsters drop.
 */
export type PouchCard = { kind: 'pouch'; uid: number; id: string };
/** A relic on a pick (a fallen boss's, docs/ATTRITION.md): `id` is the relic's (data/runRewards.ts). */
export type RelicCard = { kind: 'relic'; uid: number; id: string };
export type RewardCard = AnyItem | PouchCard | RelicCard;

/** A reforge whose three alternatives have been drawn and shown, and not yet picked (EXPANSION 8.1). */
export type PendingCraft = { itemUid: number; pinned: string[]; options: Item[] };

export type RunState = {
  version: number;
  /** The tree revision the run's passives were spent on (`TREE_REVISION`); absent before revision 1. */
  treeRevision?: number;
  seed: number;
  classId: string;
  /** The next map to play (1-based). */
  map: number;
  build: Build;
  xp: number;
  inventory: InventoryItem[];
  /** Items put aside with Discard: out of the bag and out of every craft, until they are put back or all salvaged at once. */
  discarded?: InventoryItem[];
  /** The Knucklebone Man met at the end of the last map, while he waits (docs/LOOT.md, run/knucklebone.ts). */
  knuckle?: KnuckleMeeting;
  /** The Facet Sister met at the end of the last map, while she waits (docs/FACET-SISTER.md, run/facetSister.ts). */
  sister?: SisterMeeting;
  nextUid: number;
  bonusPoints: number;
  refundPoints: number;
  /** The maps offered for the next level, rolled when the previous level ended (docs/MAPS.md 4.1). */
  offers: MapOffer[];
  phase: 'camp' | 'dead' | 'victory';
  history: MapRecord[];
  /** Pending reward offers (1 of 3), if earned. */
  reward: RewardCard[] | null;
  /** A second pick waiting behind `reward` (a fallen boss's relics after its usual pick); it opens when that one is taken. */
  nextReward?: RewardCard[] | null;
  /** Uids of the items, gems and flasks picked up that the player has not looked at yet (found.ts). */
  unseen: number[];
  /** The level (`run.map`) each item was found on, by uid: what "old" means for the clean-up. */
  acquired: Record<number, number>;
  /** Uids the player has starred: never offered by the clean-up, and pinned to the top of the list. */
  favourites: number[];
  /** Uids of the items, gems and flasks the last cleared map dropped (the Items "Last map" filter). */
  lastDrops: number[];
  /** Why the run ended, if the player died. */
  lastRecap?: DeathRecap;
  /** Crafting currency by id (EXPANSION section 8). Nothing carries over between runs. */
  currency: Record<string, number>;
  /** Bone Dust from salvage. */
  dust: number;
  /** Tablets collected, by unique id. */
  tablets: Record<string, number>;
  /** Rises with every craft that draws; craft rolls come from the run seed and this number. */
  craftSeq: number;
  pendingCraft: PendingCraft | null;
  /** What the character carries into the next map: life, mana, energy shield and flask charges (docs/MAPS.md 8). */
  vitals: Vitals;
  /** How hard the monsters are (docs/ENEMIES.md 8): fixed for the run unless changed from the debug panel at camp. */
  difficulty: Difficulty;
  /** Stops, provisions and the Reprieve (docs/WAYSIDE.md); read it with `waysideOf`. */
  wayside?: Wayside;
  /** The run started with an heirloom (docs/HEIRLOOM.md): the run record says so (the high scores mark only one worn). */
  heirloom?: boolean;
};

const BODY_FOR_CLASS: Record<string, string> = {
  vanguard: 'body_ar_1',
  strider: 'body_ev_1',
  mystic: 'body_es_1',
  reaver: 'body_arev_1',
  zealot: 'body_ares_1',
  shade: 'body_eves_1',
};

export function uidSource(run: RunState): () => number {
  return () => run.nextUid++;
}

/** A fresh run for a class (§5.2 starting kit). */
export function newRun(
  classId: string,
  seed: number,
  difficulty: Difficulty = DEFAULT,
  heirloom: Item | null = null,
): RunState {
  const cls = classDef(classId);
  const run: RunState = {
    version: SAVE_VERSION,
    treeRevision: TREE_REVISION,
    seed,
    classId,
    map: 1,
    build: {
      classId,
      level: 1,
      allocated: [],
      equipment: {},
      flasks: [null, null, null, null, null],
    },
    xp: 0,
    inventory: [],
    nextUid: 1,
    bonusPoints: 0,
    refundPoints: 0,
    offers: rollOffers(seed, 1),
    phase: 'camp',
    history: [],
    reward: null,
    unseen: [],
    acquired: {},
    favourites: [],
    lastDrops: [],
    currency: {},
    dust: 0,
    tablets: {},
    craftSeq: 0,
    pendingCraft: null,
    vitals: fullVitals(),
    difficulty: { ...difficulty },
  };
  const uid = uidSource(run);
  const main = makeItem(uid, cls.startWeapons[0], 1, 1);
  main.implicits.push(...(cls.startMods?.weapon ?? []).map((m) => ({ ...m })));
  run.build.equipment.mainHand = main;
  if (cls.startWeapons[1]) run.build.equipment.offHand = makeItem(uid, cls.startWeapons[1], 1, 1);
  else if (cls.startOffHand)
    run.build.equipment.offHand = makeItem(
      uid,
      cls.startOffHand,
      1,
      cls.startOffHand.startsWith('quiver') ? 0 : 1,
    );
  const body: Item = makeItem(uid, BODY_FOR_CLASS[classId], 1, 2);
  body.implicits.push(...(cls.startMods?.body ?? []).map((m) => ({ ...m })));
  run.build.equipment.body = body;
  // Two life flasks (docs/ATTRITION.md, the playtests: kills no longer refill the first) in the slots that drink at 50% and
  // 30%, and the mana flask in the last, at 15% (the owner, 2026-10-29): the early slots are left for the player to fill.
  run.build.flasks = [
    null,
    null,
    makeFlask(uid, 'flask_life_1', 1),
    makeFlask(uid, 'flask_life_1', 1),
    makeFlask(uid, 'flask_mana_1', 1),
  ];
  // An heirloom (docs/HEIRLOOM.md): a copy in the bag, its sockets empty, starred so it is not salvaged by accident.
  if (heirloom) {
    const copy: Item = { ...asHeirloom(heirloom), uid: uid(), heirloom: true };
    run.inventory.push(copy);
    run.favourites.push(copy.uid);
    run.heirloom = true;
  }
  stampAll(run, 1);
  return run;
}

/** Seed of an offered map: every offer has its own layout (docs/MAPS.md 4.1). */
export function mapSeed(run: RunState, offer: MapOffer): number {
  return new Rng(run.seed).fork(`map.${offer.id}`).nextU32();
}

/** Go to a given map number and roll its offers (a new level, and tests and demos that jump ahead). */
export function setMap(run: RunState, map: number): void {
  run.map = map;
  run.offers = rollOffers(run.seed, map);
}

/** The level is over: the counter advances by one and the next level's offers are rolled (every way out of a level ends here). */
export function advanceLevel(run: RunState): void {
  // The Gleaner's Hook leaves a provision for the level passed (relic 1.2); camp says so like a forage.
  const gleaned = glean(run);
  run.map += 1;
  run.offers = rollOffers(run.seed, run.map);
  waysideOf(run).found = gleaned;
  waysideOf(run).respite = null;
  waysideOf(run).relicDraws = {};
  waysideOf(run).stopVisit = null;
}

/**
 * The plan of an offered map. A theme id stands for a map of that theme as the offer in its slot (or
 * the first slot) would roll at the current map number; tests and tools use it to try a theme.
 */
export function planFor(
  run: RunState,
  offer: MapOffer | string,
  segment = 0,
  /** A depth of the Descent below this offer (docs/DESCENT.md): `segment` is then the depth, and these its hidden affixes. */
  depth?: {
    n: number;
    dangers: { id: DangerId; power: number }[];
    boss?: BossId;
    affixes: string[];
  },
): MapPlan {
  if (typeof offer !== 'string' && offer.kind !== 'map')
    throw new Error('a Respite or a stop has no map');
  if (typeof offer === 'string') {
    const slot = Math.max(
      0,
      run.offers.findIndex((o) => o.themeId === offer),
    );
    offer = makeOffer(run.seed, run.map, slot, offer);
  }
  // The later maps of a Crawl and the depths below a map have layouts of their own.
  const seed =
    segment === 0
      ? mapSeed(run, offer)
      : new Rng(mapSeed(run, offer)).fork(depth ? `depth${segment}` : `crawl${segment}`).nextU32();
  const type = depth ? 'depth' : offer.type;
  // The provisions burning on the map are hidden affixes on top of the offer's own (docs/WAYSIDE.md 6); a depth adds its own.
  const affixes = [...mapAffixList(run, offer, waysideOf(run).active), ...(depth?.affixes ?? [])];
  return makeMapPlan(
    seed,
    run.map,
    depth ? (DEPTH_THEME ?? offer.themeId) : offer.themeId,
    affixes,
    offer.areaLevel,
    type,
    segment,
    run.difficulty ?? LEGACY,
    offerNoise(run.seed, offer.id),
    biomeFor(run.seed, run.map, Number(offer.id.split('.')[1] ?? 0), type),
    densityFor(run.seed, offer.id, run.map, type),
    depth
      ? { depth: { n: depth.n, dangers: depth.dangers, boss: depth.boss } }
      : {
          wayDown: segment === 0 && holdsWayDown(run.seed, run.map, offer),
          knucklebone: segment === 0 && holdsKnucklebone(run.seed, run.map, offer),
          sister: segment === 0 && holdsFacetSister(run.seed, run.map, offer),
        },
  );
}

/** What a map's affixes add to its rewards on a map of this level, as fractions. */
export function affixRewards(
  affixes: string[],
  level: number,
): { quantity: number; rarity: number; experience: number; currency: number } {
  const sum = (k: 'quantity' | 'rarity' | 'experience' | 'currency') =>
    affixes.reduce((n, id) => n + (affixReward(mapAffixDef(id), level)[k] ?? 0), 0);
  return {
    quantity: sum('quantity'),
    rarity: sum('rarity'),
    experience: sum('experience'),
    currency: sum('currency'),
  };
}

/** The character's item quantity and rarity multipliers, with any flask active right now. */
export function lootMults(w: World): { quantity: number; rarity: number } {
  const db = w.sides[0].char.dbWith(flaskMask(w.sides[0]));
  // A mod may hold only on low life or while a flask is active: ask with the conditions that hold now.
  const ctx = playerCtx(w, w.sides[0]);
  return { quantity: db.mult('itemQuantity', ctx), rarity: db.mult('itemRarity', ctx) };
}

/** World hooks that generate loot with the run's uid counter. */
export function worldOptsFor(run: RunState, plan: MapPlan): MapOpts {
  const uid = uidSource(run);
  /** Item quantity and rarity right now: gear and any active flask, then the map's affixes and type. */
  const finds = (w: World) => {
    const mults = lootMults(w);
    // A depth's affixes make it harder and pay nothing: the depth pays its prize (docs/DESCENT.md).
    const affix = affixRewards(plan.depth ? [] : plan.affixes, plan.areaLevel);
    // The map type pays too; a Crescendo kill pays more the later in the map it is made (docs/MAPS.md 9.1).
    const type = mapTypeDef(plan.type);
    const quantity =
      affix.quantity +
      (type.reward.quantity ?? 0) +
      (plan.type === 'crescendo' ? CRESCENDO_LOOT_PER_STEP * w.surge : 0);
    return { mults, quantity, rarity: affix.rarity, currency: affix.currency };
  };
  return {
    // Draught Before the Throne fills every flask halfway for a boss (relic 4).
    start: { ...run.vitals, flasks: throneDraught(run, plan.map, run.vitals.flasks) },
    reprieves: heldReprieveIds(run),
    loot: (w, m): AnyItem[] => {
      if (!m.mon) return [];
      const { mults, quantity, rarity, currency } = finds(w);
      const faction = factionOfSpec(m.mon.spec);
      const items: AnyItem[] = rollMonsterDrops(w.rngLoot, uid, {
        ilvl: m.mon.spec.level,
        monster: m.mon.spec.rarity,
        theme: plan.theme,
        faction,
        classId: run.build.classId,
        hold: w.sides[0].char.weaponHold(),
        playerQuantity: mults.quantity * (1 + quantity) * (m.mon.kind.bonusLoot ?? 1),
        playerRarity: mults.rarity * (1 + rarity),
      });
      // A Quarry champion always drops a rare (sometimes a unique) and a stack of currency (while currency drops).
      if (plan.type === 'quarry' && m.mon.spec.rarity === 'miniboss') {
        const level = m.mon.spec.level;
        const unique = w.rngLoot.chance(0.15) ? rollUniqueOf(w.rngLoot, uid, level, faction) : null;
        items.push(
          unique ??
            rollDrop(w.rngLoot, uid, { ilvl: level, monster: 'rare', theme: plan.theme }, true),
        );
        if (CURRENCY_DROPS) items.push(rollCurrencyBundle(w.rngLoot, uid, plan.map));
      }
      // Currency does not drop while CURRENCY_DROPS is off (data/constants.ts).
      if (!CURRENCY_DROPS) return items;
      return items.concat(
        rollCurrencyDrops(w.rngLoot, uid, {
          map: plan.map,
          monster: m.mon.spec.rarity,
          faction,
          quantity:
            mults.quantity * (1 + quantity) * (1 + plan.theme.itemQuantity) * (1 + currency),
          essenceBonus: plan.theme.extraEssence,
          currencyBonus: plan.theme.extraCurrency,
          bonusCurrency: plan.theme.bonusCurrency,
        }),
      );
    },
    // A chest's finds take the character's item quantity and rarity, as a kill's do (docs/LOOT.md).
    chestLoot: (w) => {
      const { mults, quantity, rarity } = finds(w);
      return rollChest(w.rngLoot, uid, plan.areaLevel, {
        theme: plan.theme,
        playerQuantity: mults.quantity * (1 + quantity),
        playerRarity: mults.rarity * (1 + rarity),
      });
    },
  };
}

/** Take what a map's character picked up: items to the inventory, currency and tablets to the pouch. */
export function collectPicked(run: RunState, res: MapResult): void {
  run.lastDrops = [];
  for (const it of res.picked) {
    if (it.kind !== 'currency') run.lastDrops.push(it.uid);
    if (it.kind === 'currency') {
      stash(run, it);
      continue;
    }
    run.inventory.push(it);
    noteFound(run, it);
  }
}

/**
 * Apply a finished map's result to the run. A cleared map pays everything; an abandoned one keeps the
 * loot and XP already taken but earns no clear rewards, and the level counts as passed (docs/MAPS.md 7.2).
 */
export function finishMap(run: RunState, res: MapResult): void {
  // The Knucklebone Man met on this map (docs/LOOT.md): he took its finds into the bag already, and his crafts go on its record.
  // (A meeting without `crafts` is one of an older save, held at camp after its map: its map's finds are in the bag already.)
  const met =
    run.knuckle?.at === run.map && run.knuckle.crafts !== undefined ? run.knuckle : undefined;
  delete run.knuckle;
  // The Facet Sister met on this map: what she sold goes on its record.
  const sister = run.sister?.at === run.map ? run.sister : undefined;
  delete run.sister;
  endProvisions(run);
  run.history.push({
    map: run.map,
    areaLevel: res.areaLevel,
    status: res.status,
    time: res.time,
    levelAfter: res.level,
    kills: res.kills,
    stuck: res.stuck,
    ...(res.reprieves ? { saved: res.reprieves } : {}),
    ...(res.depth ? { depth: res.depth } : {}),
    ...(met ? { knuckle: met.crafts ?? 0 } : {}),
    ...(sister ? { sister: sister.sold } : {}),
  });
  for (const id of res.reprieves ?? []) spendReprieve(run, id);
  run.build = { ...run.build, level: res.level };
  run.xp = res.xp;
  if (res.status !== 'cleared' && res.status !== 'abandoned') {
    run.phase = 'dead';
    if (res.recap) run.lastRecap = res.recap;
    return;
  }
  if (!met) collectPicked(run, res);
  let found: ProvisionId | null = null;
  // Camp restores part of what the map cost (10 s of sitting still).
  run.vitals = restAtCamp(run.build, run.map, {
    ...res.vitals,
    flasks: keptFlasks(run, res.vitals),
  });
  // The Headsman's Tally pays for the rares slain, cleared or not (relic 2).
  payBounty(run, res.rares ?? 0);
  if (res.status === 'cleared') {
    run.refundPoints += 1;
    // A boss that falls refills every flask (docs/ATTRITION.md).
    if (bossForMap(run.map))
      run.vitals = { ...run.vitals, flasks: refillWorn(run.build, run.vitals.flasks) };
    // A cleared map may leave a provision in the pouch (docs/WAYSIDE.md 6.1); camp says so after the level advances.
    found = forage(run);
    if (run.map % 10 === 0 && run.map <= 80) run.bonusPoints += 3;
    if (run.map >= TOTAL_MAPS) {
      run.phase = 'victory';
      return;
    }
    // A Crawl pays one pick of its own (a unique among the three); otherwise a pick after every 5th map and every
    // mini-boss (§5.3).
    if (res.type === 'crawl') run.reward = rollCrawlReward(run);
    else if (run.map % 5 === 0) run.reward = rollRewards(run);
    else if (run.map <= EARLY_PICKS.length) run.reward = rollEarlyPick(run);
    // A boss that falls offers a pick of relics too (the owner, 2026-10-30), after its usual pick.
    if (bossForMap(run.map)) {
      const relics = rollBossRelics(run);
      if (relics.length) {
        if (run.reward) run.nextReward = relics;
        else run.reward = relics;
      }
    }
  }
  advanceLevel(run);
  waysideOf(run).found = found ?? waysideOf(run).found;
  run.phase = 'camp';
}

/**
 * The charges of every flask still owned, worn or not. Kills give no charges (FLASK_CHARGES_ON_KILL), so a flask taken
 * off and put back on keeps what it had; a flask never worn starts full.
 */
function keptFlasks(run: RunState, now: Vitals): Vitals['flasks'] {
  const owned = new Set<number>();
  for (const it of [...run.build.flasks, ...run.inventory])
    if (it?.kind === 'flask') owned.add(it.uid);
  const out: Vitals['flasks'] = {};
  for (const [uid, c] of Object.entries({ ...run.vitals.flasks, ...now.flasks }))
    if (owned.has(Number(uid))) out[Number(uid)] = c;
  return out;
}

/**
 * Take the Respite offer (docs/MAPS.md 9.3): no map is played, life, mana, energy shield and the worn flasks are full again,
 * and the level counts as passed with no XP, loot or clear rewards.
 */
export function takeRespite(run: RunState): void {
  if (run.phase !== 'camp' || run.map >= TOTAL_MAPS) return;
  run.history.push({
    map: run.map,
    areaLevel: run.map,
    status: 'respite',
    time: 0,
    levelAfter: run.build.level,
    kills: 0,
    stuck: 0,
  });
  run.vitals = { ...fullVitals(), flasks: refillWorn(run.build, run.vitals.flasks) };
  advanceLevel(run);
}

/** Put picked-up currency or tablets in the pouch. */
export function stash(run: RunState, it: CurrencyItem): void {
  if (it.id.startsWith(TABLET_PREFIX)) {
    const id = it.id.slice(TABLET_PREFIX.length);
    run.tablets[id] = (run.tablets[id] ?? 0) + it.count;
  } else run.currency[it.id] = (run.currency[it.id] ?? 0) + it.count;
}

/**
 * The picks after the first maps, one per map from map 1 (the owner, 2026-10-29): three skill gems, three flasks, three
 * support gems, then one of each. The other maps follow the every-fifth-map pick.
 */
export const EARLY_PICKS = ['skills', 'flasks', 'supports', 'mix'] as const;
/** Through this map a pick's gems are all of the class's corner of the attributes (`inClassAttrs`). */
export const OWN_ATTR_PICK_MAPS = 5;

/** The pick after an early map (`EARLY_PICKS`). */
export function rollEarlyPick(run: RunState): AnyItem[] {
  const uid = uidSource(run);
  // Flasks of different kinds, magic like a reward pick's flask.
  const flasks = (n: number): AnyItem[] => {
    const rng = new Rng(run.seed).fork(`flaskreward${run.map}`);
    const out: FlaskItem[] = [];
    for (let i = 0; i < n; i++)
      out.push(
        rollFlask(
          rng,
          uid,
          run.map,
          1,
          out.map((f) => flaskBase(f.baseId).kind),
        ),
      );
    return out;
  };
  switch (EARLY_PICKS[run.map - 1]) {
    case 'skills':
      return rollSkillRewards(run);
    case 'flasks':
      return flasks(3);
    case 'supports':
      return supportsForMain(run, uid, 3);
    case 'mix':
      return [...rollSkillRewards(run).slice(0, 1), ...flasks(1), ...supportsForMain(run, uid, 1)];
    default:
      return [];
  }
}

/** The gem ids the run holds, in the bag or socketed. */
function heldGems(run: RunState): Set<string> {
  const held = new Set<string>();
  for (const it of run.inventory) if (it.kind === 'gem') held.add(it.gemId);
  for (const it of Object.values(run.build.equipment))
    for (const g of it?.sockets ?? []) if (g) held.add(g.gemId);
  return held;
}

/**
 * Three different skill gems the run does not hold yet, that the weapons in hand can use (docs/NEWPLAYER.md N3) and that
 * need only the class's own attributes (`inClassAttrs`, through `OWN_ATTR_PICK_MAPS`): drawn as the drops are weighted
 * (nothing special on the first maps), and at least one of them a damage skill of the class's main attribute. As many as
 * are left, if fewer.
 */
export function rollSkillRewards(run: RunState): AnyItem[] {
  const rng = new Rng(run.seed).fork(`skillreward${run.map}`);
  const held = heldGems(run);
  const hold = new Character(run.build).weaponHold();
  const weight = (g: ActiveGemDef) => gemWeight(g, run.build.classId, run.map);
  const ownAttrs = (g: ActiveGemDef) =>
    run.map > OWN_ATTR_PICK_MAPS || inClassAttrs(g, run.build.classId);
  const open = (g: ActiveGemDef) => !held.has(g.id) && gemStart(g) <= run.map;
  const fits = (g: ActiveGemDef) => open(g) && !weaponBar(g, hold) && ownAttrs(g);
  // When the run holds most of what fits (a pure class has few gems of its own early), the three are topped up in turn
  // from the gems held back early, then those of its attributes its weapon cannot use, and last from every gem not held.
  const tiers = [
    (g: ActiveGemDef) => fits(g) && weight(g) > 0,
    fits,
    (g: ActiveGemDef) => open(g) && ownAttrs(g),
    open,
  ];
  const picks: ActiveGemDef[] = [];
  let pool: ActiveGemDef[] = [];
  for (const tier of tiers) {
    pool = ACTIVE_GEMS.filter((g) => tier(g) && !picks.includes(g));
    while (picks.length < 3 && pool.length) {
      const g = rng.weighted(pool, (x) => Math.max(weight(x), 0.01));
      picks.push(g);
      pool = pool.filter((x) => x !== g);
    }
    if (picks.length === 3) break;
  }
  const main = mainAttr(run.build.classId);
  const own = (g: ActiveGemDef) => !g.utility && g.attr.includes(main);
  const spare = pool.filter(own);
  if (picks.length === 3 && !picks.some(own) && spare.length)
    picks[2] = rng.weighted(spare, (x) => Math.max(weight(x), 0.01));
  const uid = uidSource(run);
  return picks.map((g): AnyItem => ({ kind: 'gem', uid: uid(), gemId: g.id }));
}

/** The map whose pick always holds a support gem for the main skill (docs/NEWPLAYER.md N7). */
export const FIRST_SUPPORT_MAP = 5;

/**
 * A support gem that does something for the main skill with the weapon in hand, drawn as the drops are weighted (from a
 * stream of its own); null with no skill socketed or none that fits.
 */
export function supportForMain(run: RunState, uid: () => number): GemItem | null {
  if (new Character(run.build).primary.gemUid === null) return null;
  const [g] = supportsForMain(run, uid, 1, true);
  return g ?? null;
}

/**
 * Up to n different support gems of the class's own attributes (through `OWN_ATTR_PICK_MAPS`) for the weapon in hand,
 * drawn as the drops are weighted. First those that do something for the main skill; unless `forMain`, the run's own are
 * left out, and when too few are left the rest come from its other supports, then those held back early, then (last)
 * those it holds.
 */
export function supportsForMain(
  run: RunState,
  uid: () => number,
  n: number,
  forMain = false,
): GemItem[] {
  const ch = new Character(run.build);
  const skill = ch.primary.gemUid === null ? null : ch.primary.skill;
  const types = new Set(skill?.types ?? []);
  const hold = ch.weaponHold();
  const held = heldGems(run);
  type Support = (typeof SUPPORT_GEMS)[number];
  const weight = (g: Support) => gemWeight(g, run.build.classId, run.map, hold);
  const usable = (g: Support) =>
    (run.map > OWN_ATTR_PICK_MAPS || inClassAttrs(g, run.build.classId)) &&
    (!g.limitWeapon || g.limitWeapon.some((t) => hold.tags.has(t)));
  const fits = (g: Support) => weight(g) > 0 && usable(g);
  const helps = (g: Support) => !!skill && typesAllow(g, types) && supportLive(g, skill).live;
  const fresh = (g: Support) => !held.has(g.id);
  const tiers = forMain
    ? [(g: Support) => fits(g) && helps(g)]
    : [
        (g: Support) => fits(g) && helps(g) && fresh(g),
        (g: Support) => fits(g) && fresh(g),
        (g: Support) => usable(g) && fresh(g),
        usable,
      ];
  const rng = new Rng(run.seed).fork(`rewardsupport${run.map}`);
  const picks: Support[] = [];
  for (const tier of tiers) {
    let pool = SUPPORT_GEMS.filter((g) => tier(g) && !picks.includes(g));
    while (picks.length < n && pool.length) {
      const g = rng.weighted(pool, (x) => Math.max(weight(x), 0.01));
      picks.push(g);
      pool = pool.filter((x) => x !== g);
    }
  }
  return picks.map((g) => ({ kind: 'gem', uid: uid(), gemId: g.id }));
}

/** Three reward offers drawn from the item, gem and flask pools. */
export function rollRewards(run: RunState): RewardCard[] {
  const rng = new Rng(run.seed).fork(`reward${run.map}`);
  const uid = uidSource(run);
  const ilvl = run.map;
  const out: RewardCard[] = [];
  // After maps 25, 50 and 75 the three offers are uniques the character can wear at its level.
  if (run.map % 25 === 0 && run.map < TOTAL_MAPS) {
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const u = rollUniqueOf(rng, uid, Math.min(ilvl, run.build.level), undefined, seen);
      if (!u) break;
      out.push(u);
      seen.add(uniqueIdOf(u) ?? '');
    }
    while (out.length < 3) out.push(rollDrop(rng, uid, { ilvl, monster: 'rare' }, true));
    keenEyeCards(run, out);
    return out;
  }
  for (let i = 0; i < 3; i++) {
    const pool = rng.weighted(['item', 'gem', 'flask', 'currency'] as const, [
      45,
      25,
      15,
      CURRENCY_DROPS ? 15 : 0,
    ]);
    if (pool === 'currency') out.push(rollCurrencyBundle(rng, uid, run.map));
    else if (pool === 'gem') {
      const roll = () =>
        rollGem(rng, uid, {
          classId: run.build.classId,
          ilvl,
          hold: new Character(run.build).weaponHold(),
          ownAttrs: run.map <= OWN_ATTR_PICK_MAPS,
        });
      // A pick never offers the same gem twice.
      const shown = new Set(out.flatMap((c) => (c.kind === 'gem' ? [c.gemId] : [])));
      let gem = roll();
      for (let k = 0; k < 6 && shown.has(gem.gemId); k++) gem = roll();
      out.push(gem);
    } else if (pool === 'flask') out.push(rollFlask(rng, uid, ilvl, 1));
    else out.push(rollDrop(rng, uid, { ilvl, monster: 'rare' }, rng.chance(0.7)));
  }
  // A pick may hold something for the Wayside in place of one of the three (docs/WAYSIDE.md 6.1 and 7.4): a reprieve (more often on a
  // boss level's pick), or a provision. They draw from a stream of their own, so the other cards are what they always were.
  const pr = new Rng(run.seed).fork(`rewardpouch${run.map}`);
  if (pouchRoom(run)) {
    if (pr.chance(run.map % 10 === 0 ? 0.6 : 0.3) && reprieveBlocker(run) === null) {
      const open = REPRIEVES.filter((r) => r.from <= run.map);
      out[2] = { kind: 'pouch', uid: uid(), id: pr.weighted(open, (r) => r.weight).id };
    } else if (pr.chance(0.4)) {
      const open = PROVISIONS.filter((p) => p.kind !== 'reprieve' && p.from <= run.map);
      out[1] = { kind: 'pouch', uid: uid(), id: pr.weighted(open, (p) => p.weight).id };
    }
  }
  // The first support a run is offered works with its main skill (docs/NEWPLAYER.md N7): it takes the first card that is
  // not for the Wayside.
  if (run.map === FIRST_SUPPORT_MAP) {
    const sup = supportForMain(run, uid);
    const at = out.findIndex((c) => c.kind !== 'pouch');
    if (sup && at >= 0) out[at] = sup;
  }
  keenEyeCards(run, out);
  return out;
}

/** A Second Glance (docs/ATTRITION.md) adds a choice to a pick: a rare item, from a stream of its own so the other cards stay put. */
function keenEyeCards(run: RunState, out: RewardCard[]): void {
  const n = heldReward(run, 'keenEye');
  if (!n) return;
  const rng = new Rng(run.seed).fork(`rewardkeen${run.map}`);
  const uid = uidSource(run);
  for (let i = 0; i < n; i++)
    out.push(rollDrop(rng, uid, { ilvl: run.map, monster: 'rare' }, true));
}

/** The pick at the end of a Crawl: three offers, the first a unique the character could wear. */
export function rollCrawlReward(run: RunState): RewardCard[] {
  const offers = rollRewards(run);
  const rng = new Rng(run.seed).fork(`crawlreward${run.map}`);
  const unique = rollUniqueOf(rng, uidSource(run), Math.min(run.map, run.build.level));
  if (
    unique &&
    !offers.some((o) => o.kind !== 'pouch' && o.kind !== 'relic' && uniqueIdOf(o) !== undefined)
  )
    offers[0] = unique;
  return offers;
}

/**
 * Take one reward offer (or none) into the inventory. A card for the Wayside may not fit any more (the pouch filled since
 * the pick appeared, as the Gleaner's Hook fills it when the level passes): `drop` names the provision thrown away to make
 * room, and without it the pick stays open.
 */
export function takeReward(run: RunState, uid: number | null, drop?: string): boolean {
  if (!run.reward) return false;
  const it = run.reward.find((x) => x.uid === uid);
  if (it) {
    if (it.kind === 'pouch') {
      if (!pouchRoom(run) && (!drop || !dropProvision(run, drop))) return false;
      if (!addProvision(run, it.id as ProvisionId)) return false;
    } else if (it.kind === 'relic') grantRelic(run, it.id as RunRewardId);
    else if (it.kind === 'currency') stash(run, it);
    else {
      run.inventory.push(it);
      noteFound(run, it);
    }
  }
  run.reward = run.nextReward ?? null;
  run.nextReward = null;
  return true;
}

/** Passive points available to spend (§5.3). */
export function passivePoints(run: RunState): number {
  return run.build.level - 1 + run.bonusPoints - run.build.allocated.length;
}
