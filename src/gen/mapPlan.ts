import { Rng } from '../core/rng';
import { biomeDef, type BiomeDef } from '../data/biomes';
import { densityDef, type DensityDef, type DensityId } from '../data/density';
import { LEGACY, type Difficulty } from '../data/difficulty';
import { affixesConflict, affixReward, MAP_AFFIXES, mapAffixDef } from '../data/mapAffixes';
import { CRAWL_SEGMENTS, mapTypeDef, THRONG_AFFIX, type MapTypeId } from '../data/mapTypes';
import { themeDef, type ThemeDef } from '../data/themes';
import { generateArena } from './arena';
import { attachArena } from './bossArena';
import { BOSSES, bossForMap, type BossId } from '../data/bosses';
import { DEPTH_ROOMS, type DangerId } from '../data/descent';
import { FLOOR, generateLabyrinth, type Labyrinth } from './labyrinth';
import { LAYOUTS } from './layouts';
import { populate, type EndKind, type Population } from './population';

/** Everything needed to play one map (§5.3). */
export type MapPlan = {
  seed: number;
  map: number;
  areaLevel: number;
  resistPenalty: number;
  theme: ThemeDef;
  /** How the map is laid out and looks (docs/MAP-VARIETY.md), whatever its theme. */
  biome: BiomeDef;
  /** How the monsters are spread over the map. */
  density: DensityDef;
  /** Ids of the map affixes (EXPANSION 7.5). */
  affixes: string[];
  /** The map type (docs/MAPS.md section 9). */
  type: MapTypeId;
  /** The difficulty settings the monsters were made under (docs/ENEMIES.md 8). */
  difficulty: Difficulty;
  /** Which map of a Crawl this is (0 for any other map), and how many there are. */
  segment: number;
  segments: number;
  /** XP multiplier of the map: the theme's bonus and the affixes' experience rewards. */
  xpMult: number;
  endKind: EndKind;
  lab: Labyrinth;
  pop: Population;
  /** Where a way down lies in the end room (docs/DESCENT.md), when this map holds one. */
  wayDown?: { x: number; y: number };
  /** Where the Knucklebone Man stands, by the exit, when this map holds him (docs/LOOT.md): drawn only, never in the fight. */
  knucklebone?: { x: number; y: number };
  /** Where the Facet Sister stands, by the exit, when this map holds her (docs/FACET-SISTER.md): drawn only, as he is. */
  sister?: { x: number; y: number };
  /** A depth of the Descent: which (1 to 7) and the dangers on it, each with its strength (0 to 1). */
  depth?: { n: number; dangers: { id: DangerId; power: number }[] };
};

/** What makes a map a part of the Descent (docs/DESCENT.md): a way down in its end room, or a depth with its dangers. */
export type DescentPlan = {
  wayDown?: boolean;
  /** The map holds the Knucklebone Man (not a part of the Descent, but placed the same way: by the exit). */
  knucklebone?: boolean;
  /** The map holds the Facet Sister (placed where the Knucklebone Man would stand). */
  sister?: boolean;
  depth?: { n: number; dangers: { id: DangerId; power: number }[]; boss?: BossId };
};

/** The size of a map grows steadily with the map number: 4 rooms on the first, 9 on the hundredth (docs/MAP-VARIETY.md W2). */
export function roomsForMap(n: number): number {
  return Math.round(4 + (5 * (Math.min(100, Math.max(1, n)) - 1)) / 99);
}

/** How far a map's size may stray from the one its number gives. */
export const SIZE_SPREAD = 0.15;

/** The rooms of one map: the steady size for its number, within the spread, drawn from the map's own seed. */
export function roomsForPlan(n: number, rng: Rng): number {
  const nominal = 4 + (5 * (Math.min(100, Math.max(1, n)) - 1)) / 99;
  return Math.max(3, Math.round(nominal * (1 + rng.float(-SIZE_SPREAD, SIZE_SPREAD))));
}

/** The smallest side of an ordinary room: rooms grow a little in the late maps. */
export function minRoomSide(n: number): number {
  return n >= 75 ? 8 : n >= 40 ? 7 : 6;
}

export function resistPenaltyForMap(n: number): number {
  return n <= 30 ? 0 : n <= 60 ? 30 : 60;
}

/**
 * How a map ends: a boss on the boss maps (docs/BOSSES.md: 10, 30, 50, 70, 90 and 100), the theme's champion on the other
 * tenth maps, a rare otherwise.
 */
export function endKindForMap(n: number): EndKind {
  return bossForMap(n) ? 'boss' : n % 10 === 0 ? 'miniboss' : 'rare';
}

/** How many affixes a map carries, by map number (docs/MAPS.md 6.1): none on the first four maps, then more as the run goes on. */
export function affixCountRange(map: number): [number, number] {
  return map < 5 ? [0, 0] : map < 20 ? [0, 1] : map < 40 ? [1, 2] : map < 60 ? [2, 3] : [3, 4];
}

/**
 * The affixes an offered map carries. Rolled from the run seed, the map and which offer it is, so the offer
 * is fixed. Affixes that conflict (the same stat, or the same element) never share a map.
 */
export function rollMapAffixes(
  seed: number,
  map: number,
  offer: number,
  /** Affixes this map never rolls (a boss map's). */
  exclude: readonly string[] = [],
): string[] {
  const [lo, hi] = affixCountRange(map);
  if (hi === 0) return [];
  const rng = new Rng(seed).fork(`affixes${map}.${offer}`);
  const want = rng.int(lo, hi);
  const picked: string[] = [];
  for (const id of rng.shuffle(
    MAP_AFFIXES.filter((a) => !a.chalkOnly && !exclude.includes(a.id)).map((a) => a.id),
  )) {
    if (picked.length >= want) break;
    if (picked.every((p) => !affixesConflict(p, id))) picked.push(id);
  }
  return picked.sort();
}

/**
 * `map` is the map number (rooms, end room, resist tier); `areaLevel` is the level of the monsters and
 * loot: the map number plus the offer's offset (docs/MAPS.md section 5).
 */
export function makeMapPlan(
  seed: number,
  map: number,
  themeId: string,
  affixes: string[] = [],
  areaLevel: number = map,
  type: MapTypeId = 'plain',
  /** A Crawl is three maps in a row: which of them this is (0 to 2). */
  segment = 0,
  /** The difficulty settings, and the map's own draw of the variance (`offerNoise`). */
  difficulty: Difficulty = LEGACY,
  mapNoise = 0,
  biomeId = 'crypt',
  densityId: DensityId = 'standard',
  descent: DescentPlan = {},
): MapPlan {
  const root = new Rng(seed);
  const genRng = root.fork('mapgen');
  const crawl = type === 'crawl';
  const depth = type === 'depth' ? descent.depth : undefined;
  const drawn = map <= 4 ? 0 : genRng.int(0, 2);
  // A Quarry is a short hunt and a Collapse a race: neither has side branches.
  const biome = biomeDef(biomeId);
  const layout = LAYOUTS[biome.layout];
  const sideBranches =
    type === 'quarry' || type === 'collapse' || crawl || depth
      ? 0
      : drawn + (map <= 4 ? 0 : layout.extraBranches);
  // A Crawl's maps are short: three rooms, and the last of the three ends on a mini-boss.
  const rooms =
    type === 'quarry'
      ? 4
      : depth
        ? DEPTH_ROOMS
        : crawl
          ? 3
          : Math.max(3, Math.round(roomsForPlan(map, root.fork('size')) * layout.rooms));
  const theme = themeDef(themeId);
  // A depth ends on a rare, or on its guardian at the bottom.
  const endKind: EndKind = depth
    ? depth.boss
      ? 'boss'
      : 'rare'
    : crawl && segment === CRAWL_SEGMENTS - 1
      ? 'miniboss'
      : endKindForMap(map);
  // A boss is fought in an arena past the last room (docs/BOSSES.md 12).
  const boss = endKind === 'boss' ? (depth?.boss ?? bossForMap(map)) : null;
  const maze =
    type === 'holdout'
      ? generateArena()
      : generateLabyrinth(genRng, {
          rooms,
          sideBranches,
          minSide: layout.minSide ?? minRoomSide(map),
          style: layout.style,
        });
  const lab = boss ? attachArena(maze) : maze;
  const xpMult =
    theme.xpMult *
    (1 +
      (depth
        ? 0
        : affixes.reduce(
            (n, id) => n + (affixReward(mapAffixDef(id), areaLevel).experience ?? 0),
            0,
          )) +
      (mapTypeDef(type).reward.experience ?? 0));
  const pop = populate(root.fork('monsters'), lab, {
    areaLevel,
    endKind,
    theme,
    map,
    // A Throng's monsters carry its own hidden affix; the player-facing affix list does not show it.
    affixes: type === 'throng' ? [...affixes, THRONG_AFFIX] : affixes,
    type,
    difficulty,
    mapNoise,
    density: densityId,
    boss: boss ? BOSSES[boss].type : undefined,
  });
  return {
    seed,
    map,
    areaLevel,
    resistPenalty: resistPenaltyForMap(map),
    theme,
    biome,
    density: densityDef(densityId),
    affixes,
    type,
    difficulty,
    segment,
    segments: crawl ? CRAWL_SEGMENTS : 1,
    xpMult,
    endKind,
    lab,
    pop,
    ...(descent.wayDown && !boss ? { wayDown: wayDownSpot(lab) } : {}),
    ...(descent.knucklebone ? { knucklebone: knuckleSpot(lab) } : {}),
    ...(descent.sister ? { sister: knuckleSpot(lab) } : {}),
    ...(depth ? { depth: { n: depth.n, dangers: depth.dangers } } : {}),
  };
}

/**
 * Where the Knucklebone Man (or the Facet Sister) stands: a floor tile of the end room beside the exit (about two steps off it, to its side as the camera sees it), so the character
 * reaching the way out reaches him. Fixed by the layout alone, with no random draw: the map plays out as it would without him.
 */
function knuckleSpot(lab: Labyrinth): { x: number; y: number } {
  const free = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < lab.w && y < lab.h && lab.tiles[y * lab.w + x] === FLOOR;
  const ex = Math.floor(lab.exit.x);
  const ey = Math.floor(lab.exit.y);
  // In the end room, the exit's (never behind a wall in the room beside it); any floor near the exit if it has none.
  const end = lab.rooms[lab.mainPath[lab.mainPath.length - 1]];
  const inEnd = (x: number, y: number) =>
    !end ||
    (x >= end.rect.x &&
      y >= end.rect.y &&
      x < end.rect.x + end.rect.w &&
      y < end.rect.y + end.rect.h);
  let best: { x: number; y: number } | null = null;
  let score = Infinity;
  for (let y = ey - 3; y <= ey + 3; y++)
    for (let x = ex - 3; x <= ex + 3; x++) {
      if (!free(x, y) || (x === ex && y === ey)) continue;
      const dx = x + 0.5 - lab.exit.x;
      const dy = y + 0.5 - lab.exit.y;
      // About two steps off, beside the portal as the camera sees it (x - y is across the screen, so not straight above or
      // below it, where the character at the portal would cover him), on open floor.
      const open = [free(x + 1, y), free(x - 1, y), free(x, y + 1), free(x, y - 1)].filter(
        Boolean,
      ).length;
      const s =
        Math.abs(Math.hypot(dx, dy) - 2) -
        Math.abs(dx - dy) * 0.35 -
        open * 0.15 +
        (inEnd(x, y) ? 0 : 10);
      if (s < score) {
        score = s;
        best = { x, y };
      }
    }
  const at = best ?? { x: ex + 1, y: ey };
  return { x: at.x + 0.5, y: at.y + 0.5 };
}

/** Where the way down lies: a floor tile of the end room, a few steps from the exit. */
function wayDownSpot(lab: Labyrinth): { x: number; y: number } {
  const end = lab.rooms[lab.mainPath[lab.mainPath.length - 1]];
  const free = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < lab.w && y < lab.h && lab.tiles[y * lab.w + x] === FLOOR;
  let best = { x: Math.floor(end.cx), y: Math.floor(end.cy) };
  let far = -1;
  for (let y = end.rect.y; y < end.rect.y + end.rect.h; y++)
    for (let x = end.rect.x; x < end.rect.x + end.rect.w; x++) {
      if (!free(x, y) || !free(x + 1, y) || !free(x, y + 1) || !free(x - 1, y) || !free(x, y - 1))
        continue;
      const d = Math.hypot(x - lab.exit.x, y - lab.exit.y);
      if (d > far && d <= 4) {
        far = d;
        best = { x, y };
      }
    }
  return { x: best.x + 0.5, y: best.y + 0.5 };
}
