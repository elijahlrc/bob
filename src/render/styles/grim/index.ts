import Phaser from 'phaser';
import { Rng } from '../../../core/rng';
import { HIT_AT } from '../../../data/constants';
import { beamMotifOf, motifOf } from '../../../calc/areaLook';
import { factionOfSpec, leavesBody } from '../../../data/monsters';
import { reprieveDef } from '../../../data/reprieves';
import { revealed } from '../../../sim/movement';
import { PULSE_RADIUS } from '../../../sim/reprieve';
import { telegraphs, type Telegraph } from '../../../sim/telegraph';
import type {
  Actor,
  Chest,
  Drop,
  GroundEffect,
  Projectile,
  SimEvent,
  World,
} from '../../../sim/types';
import { StyleBase, AnimTrack, figureOf, heroColor, type ActorView } from '../../style/base';
import { heldWeaponClass, holdsWand, isViewer } from '../../style/who';
import type { Side } from '../../../sim/side';
import type { MarkTheme } from '../../style/marks';
import { HERO_SIDE, isHero, type AnimName, type FigureKind } from '../../style/figure';
import { buildProps, FIG_PX, FRAMES, rasterFigure, type MonsterLook } from './paint';
import { MAP_RARITY, tone } from '../../../data/palette';
import { DROP_COLOR, dropLabel, dropRarity } from '../../dropLabel';
import {
  ensurePixelFonts,
  PIXEL_FONT,
  pixelFontSize,
  pixelSafe,
  type PixelFontKey,
} from '../../style/pixelFont';
import { CollapseFx } from './collapseFx';
import { MOTIF_DECAL } from './areaMotifs';
import { SkillFx, type FxHost } from './skillFx';
import { flaskLook } from './flaskFx';
import {
  EncounterFx,
  encounterSprite,
  projectileSpins,
  projectileTexture,
  sidearmStance,
} from './encounterFx';
import { BIOME_LOOKS, biomeColors, type PropSpec } from './biomeLook';
import {
  isoWallCube,
  ISO_H,
  ISO_W,
  LOW_HEIGHTS,
  paintFloorChunk,
  TALL_HEIGHTS,
  WALL_E,
  WALL_N,
  WALL_S,
  WALL_W,
} from './isoPaint';
import { BossFx } from './bossFx';
import { CURLED_COLOR, DTYPE_COLOR, HitFx, numberKind, WARDED_COLOR, WARDED_WORD } from './hitFx';
import { MonsterFlightFx } from './monsterFlight';
import { MoveFx } from './moveFx';
import { MonsterStateFx, stateSprite } from './monsterStateFx';
import {
  fadeOf,
  FLIGHT_HEIGHT,
  isLob,
  lobHeight,
  newProjectileState,
  weaponShapeOf,
  ProjectileFx,
  type ProjectileState,
} from './projectileFx';

/** Pixel zoom: 2x on wide windows, 1.5x on small ones, 1x on a phone (smaller pixels, wider view). */
export function pickZoom(width: number): number {
  // Dev builds: `window.__zoom = 5` close in on an effect (the VFX audit, scripts/vfx).
  const forced =
    import.meta.env.DEV && typeof window !== 'undefined'
      ? (window as unknown as { __zoom?: number }).__zoom
      : undefined;
  if (forced) return forced;
  return width >= 1100 ? 2 : width >= 640 ? 1.5 : 1;
}
const ELEMENT_LIGHT: Record<string, number> = {
  fire: 0xff7a2a,
  cold: 0x5aa8ff,
  lightning: 0xb070ff,
  chaos: 0x8ad040,
};
/** What a monster looks like: its type (the kit), faction (the palette) and element (the accent); heroes have none. */
function lookOf(a: Actor): MonsterLook | undefined {
  if (!a.mon) return undefined;
  return {
    type: a.mon.spec.type,
    faction: factionOfSpec(a.mon.spec),
    variant: a.mon.spec.variant,
    stance: sidearmStance(a),
  };
}
/** The colour of a monster's warning, by the damage type it will deal (physical, lightning, cold, fire, chaos). */
const TELEGRAPH_COLOR = [0xe0d0b0, 0xd0b0ff, 0x90d8ff, 0xff9a40, 0xa0e04a];
/** How lasting ground zones are drawn, by kind. */
const ZONE_LOOK: Record<string, { fill: number; edge: number }> = {
  caustic: { fill: 0x4a8a1a, edge: 0xa0e04a },
  burning: { fill: 0xa04010, edge: 0xff9a40 },
  chilling: { fill: 0x2a5a8a, edge: 0x9ad8ff },
  shocking: { fill: 0x4a2a8a, edge: 0xc8a0ff },
  sigil: { fill: 0x3a1050, edge: 0xd070ff },
  blight: { fill: 0x5a2a7a, edge: 0xe8dcff },
};
/** The gilded edge of a monster by rarity (docs/WORLD-LEAF.md 3.5); a boss has its ring and light instead. */
const RIM_COLOR: Record<string, number> = {
  magic: MAP_RARITY.magic,
  rare: MAP_RARITY.rare,
  miniboss: MAP_RARITY.miniboss,
};
/** The ring under a monster, by rarity: the map's rarity colours, a boss's an oxblood glow (docs/WORLD-LEAF.md 3.2). */
const RARITY_RING: Record<string, number> = {
  magic: MAP_RARITY.magic,
  rare: MAP_RARITY.rare,
  miniboss: MAP_RARITY.miniboss,
  boss: 0xb02a18,
};

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
type View = ActorView & {
  data: {
    sprite: Phaser.GameObjects.Image;
    shadow: Phaser.GameObjects.Image;
    ring: Phaser.GameObjects.Image | null;
    /** A magic or rare monster's gilded edge: its silhouette in the rarity colour, a pixel up and left, behind it. */
    rim: Phaser.GameObjects.Image | null;
    light: Phaser.GameObjects.Light | null;
    gone: boolean;
    last: string;
    acc: number;
    accent: number;
    variant: string;
  };
};

type Bolt = { pts: { x: number; y: number }[]; t: number; color: number };
type TempLight = { light: Phaser.GameObjects.Light; t: number; total: number; base: number };
/** A tile's hash in [0, 1), for choices that must not move when the random sequence does. */
function hashTile(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The player's lamp and the torches: warm, leaning to the menus' gold rather than orange (docs/WORLD-LEAF.md 3.4). */
const PLAYER_LIGHT = 0xf6bc6c;
const TORCH_LIGHT = 0xf4943e;
/** Lights a map's glowing props may use between them (the torches and braziers have theirs). */
const MAX_PROP_LIGHTS = 10;
/** Flash lights alive at once: past this a flash is only its particle (see `flash`). */
const FLASH_LIGHTS = 4;
/** How much each flash light already alive dims a new one: 1 / (1 + this * alive). */
const FLASH_CROWDING = 0.5;

type Torch = { light: Phaser.GameObjects.Light; seed: number; base: number; x: number; y: number };

export class GrimStyle extends StyleBase {
  private owned: Phaser.GameObjects.GameObject[] = [];
  private lightsOwned: Phaser.GameObjects.Light[] = [];
  private em!: Record<string, Emitter>;
  private gfx!: Phaser.GameObjects.Graphics;
  /** The ward of a character that cannot be hurt just after a Revive, drawn over the figures every frame. */
  private ward!: Phaser.GameObjects.Graphics;
  /** Enemies that a shatter just broke (the death that follows leaves no bones: the body is ice shards). */
  private shattered = new Set<number>();
  private bolts: Bolt[] = [];
  private fx!: SkillFx;
  private enc!: EncounterFx;
  private boss!: BossFx;
  private hitFx!: HitFx;
  private flight!: MonsterFlightFx;
  private move!: MoveFx;
  private states!: MonsterStateFx;
  private pfx!: ProjectileFx;
  private lastSimT = 0;
  private temps: TempLight[] = [];
  private torches: Torch[] = [];
  private decals: Phaser.GameObjects.Image[] = [];
  private byId = new Map<number, Actor>();
  /** A light on each side's character, in the order of the sides. */
  private playerLights: Phaser.GameObjects.Light[] = [];
  private portal: {
    a: Phaser.GameObjects.Image;
    b: Phaser.GameObjects.Image;
    light: Phaser.GameObjects.Light;
  } | null = null;
  private floaters: Phaser.GameObjects.BitmapText[] = [];
  private labelFrame = -1;
  private placed: { x: number; y: number; w: number; h: number }[] = [];
  private punch = 0;
  private zoom = 3;
  private rng = new Rng(7);
  private collapse: CollapseFx | null = null;

  project(x: number, y: number): { x: number; y: number } {
    return { x: ((x - y) * ISO_W) / 2, y: ((x + y) * ISO_H) / 2 };
  }

  /** A world-space radius in tiles -> the horizontal semi-axis in pixels. */
  private rpx(r: number): number {
    return r * ISO_W * 0.7071;
  }

  /** Height / width of a ground circle on screen. */
  private squash(): number {
    return 0.5;
  }

  /** Projected position as a spreadable [x, y] pair. */
  private xy(x: number, y: number): [number, number] {
    const p = this.project(x, y);
    return [p.x, p.y];
  }

  /** A world direction as a screen angle (radians). */
  private ang(vx: number, vy: number): number {
    const a = this.project(vx, vy);
    const o = this.project(0, 0);
    return Math.atan2(a.y - o.y, a.x - o.x);
  }

  // ---- Textures --------------------------------------------------------------------------------
  /**
   * Textures made for this map: the baked floor chunks, the wall atlas and every figure frame drawn. Removed with the map, or
   * they pile up in the GPU map after map: by map 30 of a long session on a phone the figures stopped drawing until a reload
   * (2026-11-08). The next map draws what it needs again.
   */
  private mapTextures: string[] = [];

  private addTex(key: string, cv: HTMLCanvasElement, nearest = true, perMap = false): void {
    if (this.scene.textures.exists(key)) return;
    const t = this.scene.textures.addCanvas(key, cv)!;
    if (nearest) t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (perMap) this.mapTextures.push(key);
  }

  private figKey(
    kind: FigureKind,
    accent: number,
    anim: AnimName,
    i: number,
    look?: MonsterLook,
    view: number = HERO_SIDE,
  ): string {
    const hero = isHero(kind);
    const acc = hero ? accent : 0;
    const who = look ? `${look.type}_${look.variant}${look.stance ? `_${look.stance}` : ''}` : '';
    const key = `gf_${kind}_${who}_${acc}_${anim}_${i}${hero ? `_v${view}` : ''}`;
    if (!this.scene.textures.exists(key))
      this.addTex(
        key,
        rasterFigure(kind, anim, i / FRAMES[anim], acc, FIG_PX, look, view),
        true,
        true,
      );
    return key;
  }

  private ensureProps(): void {
    ensurePixelFonts(this.scene);
    const props = buildProps();
    for (const [k, cv] of Object.entries(props))
      this.addTex('g_' + k, cv, k !== 'glow' && k !== 'smoke' && k !== 'beam');
  }

  /** The game area changed size: the camera follows `zoom` every frame, so setting it is enough. */
  resize(width: number): void {
    this.zoom = pickZoom(width);
    this.snapCamera();
  }

  // ---- World -----------------------------------------------------------------------------------
  buildWorld(world: World): void {
    const s = this.scene;
    this.ensureProps();
    const lab = world.plan.lab;
    const rng = new Rng(world.plan.seed ^ 0x51ed);
    this.buildIsoFloor(world, rng);

    // Lighting: a dark cold ambient, warm pools around torches and the player.
    s.lights.enable();
    s.lights.setAmbientColor(BIOME_LOOKS[world.plan.biome.id].ambient);

    const cam = s.cameras.main;
    this.zoom = pickZoom(cam.width);
    cam.setZoom(this.zoom);
    cam.setBounds(
      -(lab.h * ISO_W) / 2 - 300,
      -300,
      ((lab.w + lab.h) * ISO_W) / 2 + 600,
      ((lab.w + lab.h) * ISO_H) / 2 + 600,
    );
    cam.roundPixels = true;
    cam.setBackgroundColor(tone('bitumen', 0));
    this.setupFilters(cam);

    this.makeEmitters();
    this.gfx = s.add.graphics().setDepth(600);
    this.owned.push(this.gfx);
    this.ward = s.add.graphics().setDepth(95500).setBlendMode(Phaser.BlendModes.ADD);
    this.owned.push(this.ward);
    this.fx?.destroy();
    this.move?.destroy();
    this.states?.destroy();
    const host: FxHost = {
      project: (x, y) => this.project(x, y),
      rpx: (r) => this.rpx(r),
      squash: () => this.squash(),
      em: this.em,
      flash: (x, y, c, sc, i) => this.flash(x, y, c, sc, i),
      shake: (a) => {
        this.shake = Math.max(this.shake, a);
      },
      actorById: (id) =>
        this.byId.get(id) ??
        this.minionById(id) ??
        this.world.actors.find((a) => a.id === id) ??
        null,
      floater: (x, y, text, color, big) => this.floater(x, y, text, color, big),
    };
    this.fx = new SkillFx(host, s);
    this.enc = new EncounterFx(host);
    this.boss = new BossFx(host);
    this.hitFx?.destroy();
    this.hitFx = new HitFx(host);
    this.flight = new MonsterFlightFx(host, s);
    this.owned.push(...this.flight.objects());
    this.move = new MoveFx(
      {
        ...host,
        renderPos: (id) => {
          const t = (this.views.get(id) as View | undefined)?.track;
          return t && !Number.isNaN(t.rx) ? { x: t.rx, y: t.ry } : null;
        },
      },
      s,
    );
    this.states = new MonsterStateFx(host, s);
    this.pfx = new ProjectileFx(host, s);
    this.owned.push(...this.pfx.objects());
    this.placeProps(world, rng);
    this.collapse?.destroy();
    this.collapse =
      world.plan.type === 'collapse'
        ? new CollapseFx(this.scene, (x, y) => this.project(x, y), world)
        : null;

    // Each character has a light of its own: the rival's is redder.
    this.playerLights = world.sides.map((side, i) => {
      const at = this.project(side.player.x, side.player.y);
      return this.addLight(at.x, at.y, 320, i === 0 ? PLAYER_LIGHT : 0xff8060, 1.5);
    });
    // A duel's arena has no exit to show (its portal would stand there, faint, with the exit shut).
    this.portal = null;
    if (!world.opts.noExit) {
      const ex = this.project(lab.exit.x, lab.exit.y);
      // Over the walls and everyone (1000 + y), under the shots (79998 and up): a wall in front never hides the way out.
      const pa = s.add
        .image(ex.x, ex.y, 'g_portal')
        .setDepth(79000)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0x66ccff);
      const pb = s.add
        .image(ex.x, ex.y, 'g_portal')
        .setDepth(79000)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xaa88ff)
        .setScale(0.7);
      this.owned.push(pa, pb);
      this.portal = {
        a: pa,
        b: pb,
        light: this.addLight(ex.x, ex.y, 140, 0x66aaff, 0),
      };
      pa.setScale(1, 0.55);
      pb.setScale(0.7, 0.4);
    }
    // The Knucklebone Man (docs/LOOT.md) or the Facet Sister (docs/FACET-SISTER.md): a figure by the exit of a map that holds
    // one, swaying where it stands, a dim light on it (warm on him, pale on her). Drawn only: the fight never sees them.
    this.knuckle = null;
    const kb = world.plan.knucklebone ?? world.plan.sister;
    const kind = world.plan.knucklebone ? 'knucklebone' : 'sister';
    if (kb) {
      const at = this.project(kb.x, kb.y);
      // He faces into the end room, the way the character comes (she faces the viewer: no flip).
      const room = lab.rooms[lab.mainPath[lab.mainPath.length - 1]];
      const into = room ? this.project(room.cx, room.cy) : this.project(lab.exit.x, lab.exit.y);
      const fig = s.add
        .image(at.x, at.y, this.figKey(kind, 0, 'idle', 0))
        .setOrigin(0.5, 0.84)
        .setDepth(1000 + at.y)
        .setLighting(true)
        .setFlipX(kind === 'knucklebone' && into.x < at.x);
      const shadow = s.add
        .image(at.x, at.y + 1, 'g_shadow')
        .setDepth(500)
        .setAlpha(0.85)
        .setScale(0.75);
      this.owned.push(fig, shadow);
      const light = this.addLight(
        at.x,
        at.y - 14,
        70,
        kind === 'knucklebone' ? 0xffb060 : 0xffe6c0,
        0.7,
      );
      this.knuckle = { fig, light, kind };
    }
    // A way down (docs/DESCENT.md): a dark pit in the end room with a violet glow at its lip, there from the start.
    const down = world.plan.wayDown;
    if (down) {
      const at = this.project(down.x, down.y);
      const pit = s.add
        .image(at.x, at.y, 'g_portal')
        .setDepth(1000 + at.y - 2)
        .setTint(0x120818)
        .setScale(1.1, 0.6);
      const lip = s.add
        .image(at.x, at.y, 'g_portal')
        .setDepth(1000 + at.y - 1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0x8a4ad0)
        .setAlpha(0.55)
        .setScale(0.8, 0.42);
      this.owned.push(pit, lip);
      this.addLight(at.x, at.y, 110, 0x8a4ad0, 0.9);
    }
    this.scene.events.emit('gstyle-built');
  }

  /** Diamond floor slabs baked into chunks, plus pixel-art wall cubes sorted with the actors by screen y. */
  private buildIsoFloor(world: World, rng: Rng): void {
    const s = this.scene;
    const lab = world.plan.lab;
    const tid = world.plan.theme.id;
    const th = world.plan.theme;
    const look = BIOME_LOOKS[world.plan.biome.id];
    const col = biomeColors(look, th);
    const gilt = look.gilt;
    // One texture holds every wall cube: a lit sprite batch cannot span textures (Phaser 4 draws one texture per batch
    // when lighting is on), and walls of random variants side by side in depth order would be a draw call each. A cube
    // for each neighbour mask (16), height (3), variant (2), tall and low, in a grid of 16 columns.
    const wallAtlas = `gwa_${tid}_${world.plan.biome.id}`;
    if (!s.textures.exists(wallAtlas)) {
      const cubes: { name: string; c: HTMLCanvasElement }[] = [];
      for (const [tag, hs] of [
        ['t', TALL_HEIGHTS],
        ['l', LOW_HEIGHTS],
      ] as const)
        hs.forEach((height, hi) => {
          for (let variant = 0; variant < 2; variant++)
            for (let mask = 0; mask < 16; mask++)
              cubes.push({
                name: `gw${tag}${hi}_${variant}_${mask}`,
                c: isoWallCube({
                  wall: col.wall,
                  kind: look.wallKind,
                  height,
                  mask,
                  variant,
                  frieze: tag === 't' && !!gilt,
                }),
              });
        });
      const cw = ISO_W + 2;
      const ch = ISO_H + TALL_HEIGHTS[2] + 2;
      const cv = document.createElement('canvas');
      cv.width = cw * 16;
      cv.height = ch * Math.ceil(cubes.length / 16);
      const ctx = cv.getContext('2d')!;
      cubes.forEach(({ c }, i) => ctx.drawImage(c, (i % 16) * cw + 1, Math.floor(i / 16) * ch + 1));
      this.addTex(wallAtlas, cv, true, true);
      const tex = s.textures.get(wallAtlas);
      cubes.forEach(({ name, c }, i) =>
        tex.add(name, 0, (i % 16) * cw + 1, Math.floor(i / 16) * ch + 1, c.width, c.height),
      );
    }
    const isFloor = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < lab.w && y < lab.h && lab.tiles[y * lab.w + x] === 1;
    const CH = 8;
    for (let cy = 0; cy < Math.ceil(lab.h / CH); cy++)
      for (let cx = 0; cx < Math.ceil(lab.w / CH); cx++) {
        const minX = (cx * CH - (cy * CH + CH)) * (ISO_W / 2);
        const minY = (cx * CH + cy * CH) * (ISO_H / 2);
        const cnv = document.createElement('canvas');
        cnv.width = CH * ISO_W + ISO_W;
        cnv.height = CH * ISO_H + ISO_H;
        const c = cnv.getContext('2d')!;
        const pix = c.createImageData(cnv.width, cnv.height);
        const any = paintFloorChunk(
          pix,
          minX,
          minY,
          (x, y) => isFloor(x, y) && Math.floor(x / CH) === cx && Math.floor(y / CH) === cy,
          isFloor,
          {
            floor: col.floor,
            kind: look.floorKind,
            gilt: gilt?.stones ?? 0,
            seed: world.plan.seed,
          },
        );
        c.putImageData(pix, 0, 0);
        for (let y = cy * CH; y < Math.min(lab.h, cy * CH + CH); y++)
          for (let x = cx * CH; x < Math.min(lab.w, cx * CH + CH); x++) {
            if (!isFloor(x, y)) continue;
            const p = this.project(x, y);
            // Contact shadow in the corner under walls to the north-west.
            if (!isFloor(x - 1, y) || !isFloor(x, y - 1)) {
              c.save();
              c.globalAlpha = 0.35;
              c.fillStyle = '#000';
              c.beginPath();
              c.moveTo(p.x - minX, p.y - minY);
              c.lineTo(p.x + ISO_W / 4 - minX, p.y + ISO_H / 4 - minY);
              c.lineTo(p.x - minX, p.y + ISO_H / 2 - minY);
              c.lineTo(p.x - ISO_W / 4 - minX, p.y + ISO_H / 4 - minY);
              c.closePath();
              c.fill();
              c.restore();
            }
          }
        if (!any) continue;
        const key = `gc_${world.plan.seed}_${cx}_${cy}`;
        this.addTex(key, cnv, true, true);
        const img = s.add.image(minX, minY, key).setOrigin(0, 0).setDepth(0).setLighting(true);
        this.owned.push(img);
      }
    // The walls drawn: every non-floor tile next to a floor tile.
    const isWall = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= lab.w || y >= lab.h || isFloor(x, y)) return false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (isFloor(x + dx, y + dy)) return true;
      return false;
    };
    const salt = world.plan.seed | 0;
    for (let y = 0; y < lab.h; y++)
      for (let x = 0; x < lab.w; x++) {
        if (!isWall(x, y)) continue;
        const front = isFloor(x - 1, y) || isFloor(x, y - 1) || isFloor(x - 1, y - 1);
        const mask =
          (isWall(x, y - 1) ? WALL_N : 0) |
          (isWall(x - 1, y) ? WALL_W : 0) |
          (isWall(x + 1, y) ? WALL_E : 0) |
          (isWall(x, y + 1) ? WALL_S : 0);
        const hr = hashTile(x, y, salt);
        const hi = hr < 0.25 ? 0 : hr > 0.75 ? 2 : 1;
        // The frieze comes in stretches (four tiles square share a draw), the plain variants at random.
        const variant = gilt
          ? hashTile(x >> 2, y >> 2, salt + 1) < gilt.frieze
            ? 1
            : 0
          : rng.int(0, 1);
        const p = this.project(x + 1, y + 1);
        const img = s.add
          .image(p.x, p.y, wallAtlas, `gw${front ? 'l' : 't'}${hi}_${variant}_${mask}`)
          .setOrigin(0.5, 1)
          // Sorted by the middle of the footprint, like actors by their feet: a wall behind an actor must never draw over it
          // (the bottom corner, half a tile lower, did that to anyone in the half of a tile nearest a wall).
          .setDepth(1000 + p.y - ISO_H / 2)
          .setLighting(true);
        this.owned.push(img);
      }
  }

  private setupFilters(cam: Phaser.Cameras.Scene2D.Camera): void {
    try {
      cam.filters.external.addVignette(0.5, 0.5, 0.82, 0.55, tone('bitumen', 0));
    } catch {
      /* filters are optional */
    }
  }

  private addLight(
    x: number,
    y: number,
    r: number,
    color: number,
    intensity: number,
  ): Phaser.GameObjects.Light {
    const l = this.scene.lights.addLight(x, y, r * 0.8, color, intensity);
    this.lightsOwned.push(l);
    return l;
  }

  private dropLight(l: Phaser.GameObjects.Light | null): void {
    if (!l) return;
    this.scene.lights.removeLight(l);
    const i = this.lightsOwned.indexOf(l);
    if (i >= 0) this.lightsOwned.splice(i, 1);
  }

  private makeEmitters(): void {
    const s = this.scene;
    const mk = (tex: string, cfg: Record<string, unknown>, depth = 90000): Emitter => {
      const e = s.add.particles(0, 0, tex, { emitting: false, ...cfg } as never) as Emitter;
      e.setDepth(depth);
      this.owned.push(e);
      return e;
    };
    const ADD = Phaser.BlendModes.ADD;
    this.em = {
      blood: mk('g_px', {
        speed: { min: 25, max: 120 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 260, max: 560 },
        scale: { start: 1.3, end: 0.5 },
        alpha: { start: 1, end: 0.5 },
        color: [0xc01c20, 0x8a0e12, 0xd83030],
      }),
      spark: mk('g_spark', {
        speed: { min: 50, max: 190 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 180, max: 420 },
        scale: { start: 0.9, end: 0 },
        gravityY: 130,
        blendMode: ADD,
        color: [0xfff4c0, 0xffb040, 0xff6020],
      }),
      flame: mk('g_flame', {
        speed: { min: 4, max: 18 },
        angle: { min: 258, max: 282 },
        lifespan: { min: 380, max: 700 },
        scale: { start: 0.8, end: 0.1 },
        alpha: { start: 0.95, end: 0 },
        gravityY: -26,
        blendMode: ADD,
        color: [0xfff0a0, 0xff9a28, 0xd04418, 0x501208],
      }),
      smoke: mk(
        'g_smoke',
        {
          speed: { min: 4, max: 14 },
          angle: { min: 250, max: 290 },
          lifespan: { min: 900, max: 1500 },
          scale: { start: 0.5, end: 1.9 },
          alpha: { start: 0.35, end: 0 },
          rotate: { min: 0, max: 360 },
        },
        89000,
      ),
      bone: mk('g_bonechip', {
        speed: { min: 40, max: 150 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 600, max: 1000 },
        rotate: { min: 0, max: 360 },
        scale: { start: 1.1, end: 0.9 },
        alpha: { start: 1, end: 0 },
      }),
      dust: mk(
        'g_smoke',
        {
          speed: { min: 20, max: 60 },
          angle: { min: 0, max: 360 },
          lifespan: { min: 400, max: 800 },
          scale: { start: 0.4, end: 1.4 },
          alpha: { start: 0.4, end: 0 },
          tint: 0x8a7a68,
        },
        89000,
      ),
      pop: mk('g_glow', {
        lifespan: { min: 180, max: 300 },
        scale: { start: 0.2, end: 2.4 },
        alpha: { start: 0.95, end: 0 },
        blendMode: ADD,
      }),
      mote: mk('g_px', {
        speed: { min: 6, max: 20 },
        angle: { min: 240, max: 300 },
        lifespan: { min: 700, max: 1300 },
        scale: { start: 1.1, end: 0 },
        alpha: { start: 1, end: 0 },
        gravityY: -14,
        blendMode: ADD,
        color: [0xffe28a, 0xffffff],
      }),
      ice: mk('g_spark', {
        speed: { min: 30, max: 120 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 300, max: 600 },
        scale: { start: 1, end: 0 },
        gravityY: 60,
        blendMode: ADD,
        color: [0xffffff, 0xaee0ff, 0x6ab8ff],
      }),
      bolt: mk('g_spark', {
        speed: { min: 40, max: 160 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 120, max: 300 },
        scale: { start: 0.9, end: 0 },
        blendMode: ADD,
        color: [0xffffff, 0xd0a8ff, 0x9a70ff],
      }),
      poison: mk('g_px', {
        speed: { min: 4, max: 16 },
        angle: { min: 250, max: 290 },
        lifespan: { min: 600, max: 1000 },
        scale: { start: 1.4, end: 0.4 },
        alpha: { start: 0.9, end: 0 },
        gravityY: -12,
        color: [0x9ae05a, 0x5ab030],
      }),
      ember: mk(
        'g_px',
        {
          speed: { min: 4, max: 14 },
          angle: { min: 235, max: 305 },
          lifespan: { min: 2200, max: 3800 },
          scale: { start: 1.2, end: 0.3 },
          alpha: { start: 0.9, end: 0 },
          gravityY: -6,
          blendMode: ADD,
          color: [0xffd070, 0xff8a2a, 0xff5a1a],
          frequency: 70,
          quantity: 1,
          emitting: true,
        },
        91000,
      ),
    };
  }

  private placeProps(world: World, rng: Rng): void {
    const s = this.scene;
    const lab = world.plan.lab;
    const look = BIOME_LOOKS[world.plan.biome.id];
    let propLights = 0;
    const isFloor = (x: number, y: number) => lab.tiles[y * lab.w + x] === 1;
    const isFace = (x: number, y: number) =>
      x >= 0 &&
      y >= 0 &&
      x < lab.w &&
      y < lab.h &&
      !isFloor(x, y) &&
      y + 1 < lab.h &&
      isFloor(x, y + 1);
    for (const room of lab.rooms) {
      const r = room.rect;
      // Torches along the north wall.
      for (const tx of [r.x + 2, r.x + r.w - 3]) {
        const ty = r.y - 1;
        if (!isFace(tx, ty)) continue;
        if (look.torches < 1 && !rng.chance(look.torches)) continue;
        const tb = this.project(tx + 1, ty + 1);
        const wx = tb.x + 5;
        const wy = tb.y - 15;
        const td = 1000 + tb.y + 1;
        const img = s.add.image(wx, wy, 'g_torch').setDepth(td);
        this.owned.push(img);
        const light = this.addLight(wx, wy + 8, 190, TORCH_LIGHT, 1.5);
        this.torches.push({ light, seed: rng.next() * 100, base: 1.5, x: wx, y: wy });
        const fl = s.add.particles(wx, wy - 2, 'g_flame', {
          frequency: 85,
          quantity: 1,
          speed: { min: 2, max: 8 },
          angle: { min: 262, max: 278 },
          lifespan: { min: 300, max: 520 },
          scale: { start: 0.55, end: 0.05 },
          alpha: { start: 0.95, end: 0 },
          gravityY: -22,
          blendMode: Phaser.BlendModes.ADD,
          color: [0xfff0a0, 0xff9a28, 0xc03c10],
        } as never) as Emitter;
        fl.setDepth(td + 1);
        this.owned.push(fl);
        const g = s.add
          .image(wx, wy - 3, 'g_glow')
          .setDepth(td + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xff8a38)
          .setScale(0.55)
          .setAlpha(0.55);
        this.owned.push(g);
      }
      // A brazier in the corner of bigger rooms.
      if (room.kind === 'end' || (room.kind === 'main' && rng.chance(look.brazier))) {
        const bp = this.project(r.x + 1.6, r.y + 1.7);
        const bx = bp.x;
        const by = bp.y;
        const b = s.add
          .image(bx, by, 'g_brazier')
          .setDepth(1000 + by)
          .setLighting(true);
        this.owned.push(b);
        this.addLight(bx, by - 8, 190, 0xff7a30, 1.35);
        const fl = s.add.particles(bx, by - 12, 'g_flame', {
          frequency: 45,
          quantity: 1,
          speed: { min: 4, max: 14 },
          angle: { min: 255, max: 285 },
          lifespan: { min: 420, max: 800 },
          scale: { start: 0.9, end: 0.1 },
          alpha: { start: 0.95, end: 0 },
          gravityY: -32,
          blendMode: Phaser.BlendModes.ADD,
          color: [0xfff0a0, 0xff9a28, 0xc03c10, 0x401008],
        } as never) as Emitter;
        fl.setDepth(1000 + by + 1);
        this.owned.push(fl);
        const sm = s.add.particles(bx, by - 20, 'g_smoke', {
          frequency: 300,
          quantity: 1,
          speed: { min: 3, max: 10 },
          angle: { min: 260, max: 280 },
          lifespan: { min: 1200, max: 2000 },
          scale: { start: 0.5, end: 1.8 },
          alpha: { start: 0.25, end: 0 },
        } as never) as Emitter;
        sm.setDepth(89000);
        this.owned.push(sm);
      }
      // Props and marks of the biome on the floor.
      if (room.kind !== 'start') {
        const n = rng.int(look.perRoom[0], look.perRoom[1]);
        for (let i = 0; i < n; i++) {
          const spec = rng.weighted(look.props, (q) => q.weight);
          const x = rng.float(r.x + 1, r.x + r.w - 1);
          const y = rng.float(r.y + 1, r.y + r.h - 1);
          if (!isFloor(Math.floor(x), Math.floor(y))) continue;
          if (spec.light) propLights++;
          this.placeProp(
            spec,
            x,
            y,
            rng,
            spec.light !== undefined && propLights <= MAX_PROP_LIGHTS,
          );
          // A group: more of it close by, on floor.
          const more = spec.cluster ? rng.int(1, spec.cluster) : 0;
          for (let k = 0; k < more; k++) {
            const gx = x + rng.float(-2.6, 2.6);
            const gy = y + rng.float(-2.6, 2.6);
            if (
              gx > 1 &&
              gy > 1 &&
              gx < lab.w - 1 &&
              gy < lab.h - 1 &&
              isFloor(Math.floor(gx), Math.floor(gy))
            )
              this.placeProp({ ...spec, light: undefined }, gx, gy, rng, false);
          }
        }
      }
    }
  }

  /** One prop of a biome: a mark on the ground, or something standing, lit if it glows (and the map has lights to spare). */
  private placeProp(spec: PropSpec, wx: number, wy: number, rng: Rng, lit: boolean): void {
    const s = this.scene;
    const [x, y] = this.xy(wx, wy);
    const key = 'g_' + spec.tex;
    if (spec.flat) this.addDecal(x, y, key, rng.chance(0.5), 0.9, false);
    else {
      const img = s.add
        .image(x, y, key)
        .setOrigin(0.5, 0.85)
        .setFlipX(rng.chance(0.5))
        .setDepth(1000 + y)
        .setLighting(true);
      this.owned.push(img);
    }
    if (!spec.light && !spec.glow) return;
    if (lit && spec.light)
      this.addLight(x, y - 6, spec.light.radius, spec.light.color, spec.light.intensity);
    if (spec.glow !== undefined) {
      const g = s.add
        .image(x, y - (spec.flat ? 0 : 6), 'g_glow')
        .setDepth(spec.flat ? 6 : 1000 + y + 1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(spec.glow)
        .setScale(spec.flat ? 0.5 : 0.35)
        .setAlpha(0.5);
      this.owned.push(g);
    }
  }

  private addDecal(
    x: number,
    y: number,
    tex: string,
    flip = false,
    alpha = 1,
    fade = true,
  ): Phaser.GameObjects.Image {
    const d = this.scene.add
      .image(x, y, tex)
      .setDepth(5 + this.decals.length * 0.0001)
      .setFlipX(flip)
      .setAlpha(alpha)
      .setLighting(true);
    this.decals.push(d);
    if (fade && this.decals.length > 260) {
      const old = this.decals.shift()!;
      old.destroy();
    }
    return d;
  }

  // ---- Actors ----------------------------------------------------------------------------------
  protected createView(a: Actor, kind: FigureKind): View {
    const s = this.scene;
    const accent = a.isPlayer ? heroColor(this.world, a) : 0;
    const sprite = s.add
      .image(0, 0, this.figKey(kind, accent, 'idle', 0, lookOf(a), HERO_SIDE))
      .setOrigin(0.5, 0.84)
      .setLighting(true);
    const shadow = s.add.image(0, 0, 'g_shadow').setOrigin(0.5, 0.5);
    const variant = a.mon?.spec.variant ?? 'none';
    let ring: Phaser.GameObjects.Image | null = null;
    // The viewer's character has no ring; the rival of a duel wears a boss's, so that two characters of one class are told apart.
    const rc = a.isPlayer ? (isViewer(a) ? undefined : RARITY_RING.boss) : RARITY_RING[a.rarity];
    if (rc !== undefined) {
      ring = s.add
        .image(0, 0, 'g_groundring')
        .setTint(rc)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.85);
      ring.setScale((a.rarity === 'boss' ? 2.6 : a.r * 2.4) * 0.8);
    }
    // Magic, rare and minibosses catch the light on their upper-left edge in their rarity's colour (docs/WORLD-LEAF.md 3.5).
    const rimColor = a.isPlayer ? undefined : RIM_COLOR[a.rarity];
    const rim =
      rimColor === undefined
        ? null
        : s.add
            .image(0, 0, sprite.texture.key)
            .setOrigin(0.5, 0.84)
            .setTint(rimColor)
            .setTintMode(Phaser.TintModes.FILL)
            .setAlpha(0.75);
    let light: Phaser.GameObjects.Light | null = null;
    if (a.rarity === 'boss') light = this.addLight(0, 0, 260, 0xff4a28, 1.3);
    else if (a.rarity === 'miniboss') light = this.addLight(0, 0, 170, 0xff8a30, 1.1);
    else if (ELEMENT_LIGHT[variant]) light = this.addLight(0, 0, 90, ELEMENT_LIGHT[variant], 1.0);
    else if (a.rarity === 'rare') light = this.addLight(0, 0, 100, 0xffd860, 0.8);
    this.owned.push(sprite, shadow);
    if (ring) this.owned.push(ring);
    if (rim) this.owned.push(rim);
    return {
      id: a.id,
      track: new AnimTrack(),
      kind,
      data: {
        sprite,
        shadow,
        ring,
        rim,
        light,
        gone: false,
        last: '',
        acc: 0,
        accent,
        variant,
        ghost: !!a.mon && factionOfSpec(a.mon.spec) === 'hollow',
        noCorpse: !!a.mon && !leavesBody(a.mon.spec.type),
      },
    };
  }

  protected markTheme(): MarkTheme {
    return { unit: 2.6, outline: tone('ink', 0), squash: 0.5 };
  }

  protected updateView(v: View, a: Actor, dt: number): void {
    const d = v.data;
    if (d.gone) return;
    const t = v.track;
    const { x: px, y: py } = this.project(t.rx, t.ry);
    const st = t.state(a);
    const n = FRAMES[st.anim];
    const idx = Math.min(n - 1, Math.floor(st.t * n));
    const key = this.figKey(v.kind, d.accent, st.anim, idx, lookOf(a), t.view);
    if (key !== d.last) {
      d.sprite.setTexture(key);
      d.last = key;
    }
    // Recoil when hit.
    let ox = 0;
    let oy = 0;
    if (t.hitT < 0.12 && a.alive) {
      const k = (1 - t.hitT / 0.12) * (t.crit ? 5 : 2.5);
      const ha = this.ang(Math.cos(t.hitDir), Math.sin(t.hitDir));
      ox = Math.cos(ha) * k;
      oy = Math.sin(ha) * k;
    }
    // A leap carries the character up and over: it is in the air until the slam lands.
    const leap = a.isPlayer ? a.action : null;
    if (leap && !leap.fired && leap.profile.skill.run?.style === 'leap')
      oy -= Math.sin(Math.PI * Math.min(1, leap.elapsed / (HIT_AT * leap.duration))) * 26;
    // A monster's leap (a hound, a cat) rises and falls over its slide; its shadow stays on the floor.
    else if (!a.isPlayer && a.alive)
      oy -= this.flight.leapLift(a, (a.mon?.range ?? 1) + a.r + this.world.sides[0].player.r);
    d.sprite.setPosition(Math.round(px + ox), Math.round(py + oy));
    // Left and right on screen are the world's x - y on this camera: `faceIso`, not `face` (world x).
    d.sprite.setFlipX(t.faceIso < 0);
    d.sprite.setDepth(1000 + py);
    // Tinting: white flash on hit, icy when chilled, element colour otherwise.
    if (t.hitT < 0.07 && a.alive) d.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else {
      let tint = 0xffffff;
      if (a.ail.freezeT > 0) tint = 0x7ec8ff;
      else if (a.ail.chill > 0) tint = 0xb8dcff;
      else if (a.ail.poisons.length) tint = 0xc4f0a0;
      // The rest of the ailments show on the body too (docs/BOSSES.md 11.2).
      else if (a.ail.ignites.length) tint = 0xffc898;
      else if (a.ail.shock > 0) tint = 0xe4ccff;
      else if (a.ail.bleeds.length) tint = 0xffb4b4;
      else if (a.rhythm.enraged) tint = 0xff9a8a;
      // A monster's modes show on its body: stone, quenched, swollen, molten (docs/ENCOUNTERS.md 6).
      const look = a.enc ? encounterSprite(a) : null;
      // And a curled beetle or one of a Mirrored pair (monsterStateFx.ts).
      const state = a.mon ? stateSprite(a) : null;
      if (look?.tint !== undefined && (tint === 0xffffff || look.fill)) tint = look.tint;
      else if (state?.tint !== undefined && tint === 0xffffff) tint = state.tint;
      d.sprite.setScale((look?.scale ?? 1) * (state?.scale ?? 1));
      d.sprite
        .setTint(tint)
        .setTintMode(look?.fill ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
    }
    // The Unremembered fades out of sight while it phases; a sealed shard of the Unmaker's stays half seen.
    if (a.alive)
      d.sprite.setAlpha(
        a.phaseT > 0
          ? a.mon?.spec.type === 'shard'
            ? 0.5
            : 0.12
          : a.hold && a.state === 'idle'
            ? 0.4
            : !revealed(this.world, a)
              ? 0.15
              : d.ghost
                ? 0.8
                : 1,
      );
    d.shadow
      .setPosition(px, py + 1)
      .setDepth(500)
      .setAlpha(a.alive ? 0.85 : Math.max(0, 0.6 - t.deathT * 0.2))
      .setScale(Math.max(0.6, a.r * 2.1) * 0.8);
    if (d.rim) {
      if (d.rim.texture.key !== d.sprite.texture.key) d.rim.setTexture(d.sprite.texture.key);
      d.rim
        .setPosition(d.sprite.x - 1, d.sprite.y - 1)
        .setFlipX(d.sprite.flipX)
        .setScale(d.sprite.scaleX, d.sprite.scaleY)
        .setDepth(d.sprite.depth - 0.01)
        .setVisible(a.alive && d.sprite.alpha >= 0.8);
    }
    if (d.ring)
      d.ring
        .setPosition(px, py + 1)
        .setDepth(501)
        .setVisible(a.alive);
    if (d.light) {
      d.light.setPosition(px, py - 6);
      d.light.setIntensity(a.alive ? 0.9 + Math.sin(this.time * 9 + a.id) * 0.1 : 0);
    }
    // Corpse lifetime: stay down for a while, then fade out.
    if (!a.alive) {
      // A body that leaves nothing (a spectre) is gone as soon as it has unravelled.
      const fadeFrom = d.noCorpse ? 0.45 : 7;
      const life = d.noCorpse ? 0.9 : 9;
      if (t.deathT > fadeFrom)
        d.sprite.setAlpha(Math.max(0, 1 - (t.deathT - fadeFrom) / (life - fadeFrom)));
      d.sprite.setDepth(900 + py);
      if (t.deathT > life) {
        d.sprite.destroy();
        d.shadow.destroy();
        d.ring?.destroy();
        d.rim?.destroy();
        this.dropLight(d.light);
        d.gone = true;
      }
    }
    void dt;
  }

  protected destroyView(v: View): void {
    if (v.data.gone) return;
    v.data.sprite.destroy();
    v.data.shadow.destroy();
    v.data.ring?.destroy();
    v.data.rim?.destroy();
    this.dropLight(v.data.light);
  }

  // ---- Projectiles -----------------------------------------------------------------------------
  protected createProjectile(p: Projectile) {
    const s = this.scene;
    const col = DTYPE_COLOR[p.dtype];
    const state = newProjectileState(
      p,
      p.profile.skill.type === 'attack' && holdsWand(this.world, p.owner),
      weaponShapeOf(heldWeaponClass(this.world, p.owner)),
    );
    // A thrown thing of a monster's sidearm (docs/ENCOUNTERS.md 3) flies as itself, with a halo so it is seen coming.
    const look = p.profile.skill.look;
    if (look) {
      const img = s.add.image(0, 0, projectileTexture(look)).setDepth(80000);
      img.setScale(look === 'boulder' ? 1.3 : look === 'spear' ? 1.25 : 1);
      const glow = s.add
        .image(0, 0, 'g_glow')
        .setDepth(79999)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(p.dtype === 0 ? 0xffe8c0 : col)
        .setScale(look === 'boulder' ? 0.7 : 0.45)
        .setAlpha(0.55);
      const light = this.addLight(0, 0, 80, p.dtype === 0 ? 0xffd8a0 : col, 0.9);
      this.owned.push(img, glow);
      return { img, glow, light, acc: 0, spin: projectileSpins(look), state, col };
    }
    // Everything else is drawn by ProjectileFx: an arrow for an attack, an orb for a spell or a wand's bolt, and the odd flights
    // as themselves.
    const light =
      p.dtype === 0 && p.profile.skill.type === 'attack' && !state.bolt
        ? null
        : this.addLight(0, 0, 110, col, 1.2);
    return { img: null, glow: null, light, acc: 0, state, col };
  }
  protected updateProjectile(o: unknown, p: Projectile, dt: number): void {
    const q = o as {
      img: Phaser.GameObjects.Image | null;
      glow: Phaser.GameObjects.Image | null;
      light: Phaser.GameObjects.Light | null;
      acc: number;
      spin?: boolean;
      state: ProjectileState;
      col: number;
    };
    this.pfx.begin(this.time);
    const { x, y } = this.project(p.x, p.y);
    const lift = FLIGHT_HEIGHT + (isLob(p) ? lobHeight(p) : 0);
    if (q.img && q.glow) {
      // A thrown thing keeps its own picture; it too rides a hand's height over a shadow, with a trail behind it.
      q.img
        .setPosition(x, y - lift)
        .setRotation(q.spin ? this.time * 9 + p.id : this.ang(p.vx, p.vy));
      q.glow.setPosition(x, y - lift);
      this.pfx.shadow(p.x, p.y, lift - FLIGHT_HEIGHT, q.col);
    } else this.pfx.draw(p, q.state, q.col, this.time);
    q.light?.setPosition(x, y - lift);
    // A flight that fades (its damage falls with distance) dims its light and sheds fewer motes.
    const fade = fadeOf(p);
    if (q.light && fade < 1) q.light.setIntensity(1.2 * fade);
    // A few motes fall behind a spell, now and then: the trail itself is drawn, so the particles only add a little life.
    q.acc += dt;
    if (p.dtype !== 0 && q.acc > 0.09 && fade > 0.45) {
      q.acc = 0;
      const e =
        p.dtype === 3
          ? this.em.flame
          : p.dtype === 2
            ? this.em.ice
            : p.dtype === 1
              ? this.em.bolt
              : this.em.poison;
      const back = this.project(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
      e.emitParticleAt(
        back.x + (Math.random() - 0.5) * 3,
        back.y - lift + (Math.random() - 0.5) * 3,
        1,
      );
    }
  }
  protected destroyProjectile(o: unknown): void {
    const q = o as {
      img: Phaser.GameObjects.Image | null;
      glow: Phaser.GameObjects.Image | null;
      light: Phaser.GameObjects.Light | null;
    };
    q.img?.destroy();
    q.glow?.destroy();
    this.dropLight(q.light);
  }

  // ---- Drops, chests, exit ---------------------------------------------------------------------
  protected createDrop(d: Drop) {
    const s = this.scene;
    const rarity = dropRarity(d.item);
    const tint = DROP_COLOR[rarity] ?? 0xffffff;
    const img = s.add
      .image(0, 0, d.item.kind === 'gem' ? 'g_gem' : 'g_bag')
      .setTint(tint)
      .setDepth(2000)
      .setLighting(true);
    const glow = s.add
      .image(0, 0, 'g_glow')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(tint)
      .setDepth(1999)
      .setScale(0.45)
      .setAlpha(0.6);
    const big = rarity === 'rare' || rarity === 'unique' || rarity === 'gem';
    const beam =
      rarity === 'normal'
        ? null
        : s.add
            .image(0, 0, 'g_beam')
            .setOrigin(0.5, 1)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(tint)
            .setDepth(2001)
            .setAlpha(big ? 0.85 : 0.5)
            .setScale(1, big ? 0.9 : 0.5);
    // The name in the map's bitmap font on a dark plate, both on whole pixels.
    const font = PIXEL_FONT.text;
    const text = s.add
      .bitmapText(0, -1, font, pixelSafe(dropLabel(d.item), font), pixelFontSize(font))
      .setOrigin(0, 1)
      .setTint(tint);
    const tw = Math.round(text.width);
    const th = Math.round(text.height);
    text.setX(-Math.floor(tw / 2));
    const plate = s.add
      .rectangle(-Math.floor(tw / 2) - 1, 0, tw + 2, th, 0x0a0608, 0.72)
      .setOrigin(0, 1);
    const label = s.add
      .container(0, 0, [plate, text])
      .setSize(tw + 2, th)
      .setDepth(2002);
    this.owned.push(img, glow, label);
    if (beam) this.owned.push(beam);
    const o = {
      img,
      glow,
      beam,
      label,
      tint,
      rarity,
      ph: Math.random() * 6,
      light: big ? this.addLight(0, 0, 70, tint, 0.9) : null,
    };
    const p = this.project(d.x, d.y);
    this.em.pop.setParticleTint?.(tint);
    this.flash(p.x, p.y - 4, tint, 0.8);
    return o;
  }
  protected updateDrop(o: unknown, d: Drop): void {
    const q = o as {
      img: Phaser.GameObjects.Image;
      glow: Phaser.GameObjects.Image;
      beam: Phaser.GameObjects.Image | null;
      label: Phaser.GameObjects.Container;
      ph: number;
      tint: number;
      light: Phaser.GameObjects.Light | null;
    };
    const { x, y } = this.project(d.x, d.y);
    const bob = Math.sin(this.time * 3 + q.ph) * 1.5;
    q.img.setPosition(x, y - 4 + bob);
    q.glow.setPosition(x, y - 4);
    q.beam?.setPosition(x, y - 2).setAlpha(0.55 + Math.sin(this.time * 4 + q.ph) * 0.15);
    q.light?.setPosition(x, y - 6);
    this.placeLabel(q.label, x, y - 12);
    if (Math.random() < 0.04) this.em.mote.emitParticleAt(x + (Math.random() - 0.5) * 8, y - 4, 1);
  }
  protected destroyDrop(o: unknown, picked: boolean): void {
    const q = o as {
      img: Phaser.GameObjects.Image;
      glow: Phaser.GameObjects.Image;
      beam: Phaser.GameObjects.Image | null;
      label: Phaser.GameObjects.Container;
      light: Phaser.GameObjects.Light | null;
      tint: number;
    };
    if (picked) {
      this.em.spark.emitParticleAt(q.img.x, q.img.y, 8);
      this.flash(q.img.x, q.img.y, q.tint, 1.2, 0.25);
    }
    q.img.destroy();
    q.glow.destroy();
    q.beam?.destroy();
    q.label.destroy();
    this.dropLight(q.light);
  }

  /** Put a ground label at (x, y), nudged upward until it clears the labels already placed this frame. */
  private placeLabel(label: Phaser.GameObjects.Container, x: number, y: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (this.labelFrame !== this.time) {
      this.labelFrame = this.time;
      this.placed = [];
    }
    const w = label.width;
    const h = label.height;
    let ly = y;
    for (let tries = 0; tries < 12; tries++) {
      const hit = this.placed.find(
        (p) => Math.abs(p.x - x) < (p.w + w) / 2 + 1 && Math.abs(p.y - ly) < (p.h + h) / 2,
      );
      if (!hit) break;
      ly = hit.y - (hit.h + h) / 2 - 1;
    }
    this.placed.push({ x, y: ly, w, h });
    label.setPosition(x, ly);
  }

  protected createChest(c: Chest) {
    const cp = this.project(c.x, c.y);
    const img = this.scene.add
      .image(cp.x, cp.y + 4, 'g_chest')
      .setOrigin(0.5, 0.85)
      .setLighting(true)
      .setDepth(1000 + cp.y);
    this.owned.push(img);
    return { img, opened: false };
  }
  protected updateChest(o: unknown, c: Chest): void {
    const q = o as { img: Phaser.GameObjects.Image; opened: boolean };
    if (c.opened && !q.opened) {
      q.opened = true;
      q.img.setTexture('g_chestOpen');
      const cp = this.project(c.x, c.y);
      this.flash(cp.x, cp.y, 0xffd070, 2, 0.5);
      this.em.spark.emitParticleAt(cp.x, cp.y - 4, 18);
      this.em.mote.emitParticleAt(cp.x, cp.y - 4, 14);
    }
  }

  /** A warning on the ground, in the colour of the damage it will do; it fills as the blow gathers. */
  private drawTelegraph(g: Phaser.GameObjects.Graphics, t: Telegraph): void {
    const col = TELEGRAPH_COLOR[t.dtype] ?? 0xe0d0b0;
    const fill = 0.1 + 0.2 * t.progress;
    const pt = (x: number, y: number) => {
      const p = this.project(x, y);
      return new Phaser.Math.Vector2(p.x, p.y);
    };
    if (t.kind === 'ring') {
      const c = this.project(t.x, t.y);
      const r = this.rpx(t.radius);
      const sq = this.squash();
      g.fillStyle(0x000000, 0.18).fillEllipse(c.x, c.y, r * 2, r * 2 * sq);
      g.fillStyle(col, fill).fillEllipse(c.x, c.y, r * 2, r * 2 * sq);
      g.lineStyle(2, 0x000000, 0.27).strokeEllipse(c.x, c.y, r * 2, r * 2 * sq);
      g.lineStyle(1, col, 0.6).strokeEllipse(c.x, c.y, r * 2, r * 2 * sq);
      g.lineStyle(0.5, 0xffffff, 0.48).strokeEllipse(
        c.x,
        c.y,
        r * 2 * t.progress,
        r * 2 * t.progress * sq,
      );
      return;
    }
    const outline: Phaser.Math.Vector2[] = [];
    const inner: Phaser.Math.Vector2[] = [];
    if (t.kind === 'arc') {
      const steps = 10;
      outline.push(pt(t.x, t.y));
      inner.push(pt(t.x, t.y));
      for (let i = 0; i <= steps; i++) {
        const a = t.facing - t.half + (2 * t.half * i) / steps;
        outline.push(pt(t.x + Math.cos(a) * t.radius, t.y + Math.sin(a) * t.radius));
        inner.push(
          pt(t.x + Math.cos(a) * t.radius * t.progress, t.y + Math.sin(a) * t.radius * t.progress),
        );
      }
    } else {
      const ang = Math.atan2(t.y2 - t.y, t.x2 - t.x);
      const nx = -Math.sin(ang) * (t.width / 2);
      const ny = Math.cos(ang) * (t.width / 2);
      const f = t.progress;
      const ex = t.x + (t.x2 - t.x) * f;
      const ey = t.y + (t.y2 - t.y) * f;
      outline.push(
        pt(t.x + nx, t.y + ny),
        pt(t.x2 + nx, t.y2 + ny),
        pt(t.x2 - nx, t.y2 - ny),
        pt(t.x - nx, t.y - ny),
      );
      inner.push(
        pt(t.x + nx, t.y + ny),
        pt(ex + nx, ey + ny),
        pt(ex - nx, ey - ny),
        pt(t.x - nx, t.y - ny),
      );
    }
    g.fillStyle(0x000000, 0.18).fillPoints(outline, true);
    g.fillStyle(col, fill).fillPoints(outline, true);
    g.lineStyle(2, 0x000000, 0.27).strokePoints(outline, true, true);
    g.lineStyle(1, col, 0.6).strokePoints(outline, true, true);
    g.fillStyle(col, 0.1 + 0.25 * t.progress).fillPoints(inner, true);
  }

  protected updateGround(effects: GroundEffect[], dt: number, world: World): void {
    const g = this.gfx;
    g.clear();
    // Corpses: a dark smear that fades as it crumbles, with a green glint while a Shambler waits to rise.
    for (const c of world.corpses) {
      const { x, y } = this.project(c.x, c.y);
      const fade = Math.max(0, 1 - c.age / 10);
      g.fillStyle(0x1a1410, 0.5 * fade).fillEllipse(x, y + 1, 11, 5);
      if (c.spec.type === 'shambler' && c.age > 1)
        g.fillStyle(0x9fd07a, 0.35 * Math.sin(this.time * 6 + c.id) ** 2).fillEllipse(x, y, 7, 3);
    }
    // The warnings of monsters' area attacks: a wedge, a ring or a lane that fills as the blow gathers (sim/telegraph.ts).
    for (const t of telegraphs(world)) this.drawTelegraph(g, t);
    // Zones, deployables, minions, auras and every skill effect (src/render/styles/grim/skillFx.ts).
    // Effects keep the sim's pace: frozen while paused, slow when the game is slowed.
    const adv = world.t - this.lastSimT;
    this.lastSimT = world.t;
    const simDt = dt > 0 ? dt * Math.min(1, adv / dt) : 0;
    this.fx.frame(world, simDt, this.time, g);
    // Pattern blasts and windows (docs/ENCOUNTERS.md), drawn by their own module.
    this.enc.frame(world, simDt, this.time, g);
    // The bosses' tells (docs/BOSSES.md).
    this.boss.frame(world, simDt, this.time, g);
    this.hitFx.frame(simDt, this.time, g);
    // What monsters throw, loose and lunge, above the figures (monsterFlight.ts).
    this.flight.frame(world, simDt, this.time);
    // Hooks, pushes and charges: the move, seen coming and seen happening (moveFx.ts).
    this.move.frame(world, simDt, this.time, g);
    // Heals, buffs, wards and immunities of the monsters (monsterStateFx.ts).
    this.states.frame(world, simDt, this.time, g);
    for (const e of effects) {
      if (e.shape) continue;
      const { x, y } = this.project(e.x, e.y);
      const r = this.rpx(e.radius);
      const sq = this.squash();
      // Lasting zones: a coloured pool with a slow swirl, fading in the last second.
      const zone = ZONE_LOOK[e.kind];
      if (zone) {
        const fade = Math.min(1, e.t);
        g.fillStyle(zone.fill, 0.2 * fade).fillEllipse(x, y, r * 2, r * 2 * sq);
        g.lineStyle(1.5, 0x000000, 0.24 * fade).strokeEllipse(x, y, r * 2, r * 2 * sq);
        g.lineStyle(0.5, zone.edge, 0.54 * fade).strokeEllipse(x, y, r * 2, r * 2 * sq);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + this.time * 0.8;
          const rr = r * (0.35 + 0.45 * ((i * 0.37 + this.time * 0.15) % 1));
          g.fillStyle(zone.edge, 0.5 * fade).fillCircle(
            x + Math.cos(a) * rr,
            y + Math.sin(a) * rr * sq,
            1.5,
          );
        }
        continue;
      }
      const k = 1 - e.t / e.total;
      // A blast that is coming: in the colour of the damage it will do, as every other warning.
      const warn = TELEGRAPH_COLOR[e.dtype] ?? 0xff4020;
      g.fillStyle(0x000000, 0.2).fillEllipse(x, y, r * 2, r * 2 * sq);
      g.fillStyle(warn, 0.16 + 0.22 * k).fillEllipse(x, y, r * 2, r * 2 * sq);
      g.lineStyle(2, 0x000000, 0.27).strokeEllipse(x, y, r * 2, r * 2 * sq);
      g.lineStyle(1, warn, 0.6).strokeEllipse(x, y, r * 2, r * 2 * sq);
      g.lineStyle(0.5, 0xffffff, 0.48).strokeEllipse(x, y, r * 2 * k, r * 2 * k * sq);
      // Rune ticks rotating around the rim.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + this.time * 1.4;
        g.fillStyle(0xff7030, 0.9).fillRect(
          x + Math.cos(a) * (r - 3),
          y + Math.sin(a) * (r - 3) * sq,
          2,
          2,
        );
      }
    }
    // A pulse that throws the character back: arrows run outward inside its disc, on top of the disc.
    this.move.warnings(world, g, this.time);
    // Lightning bolts.
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t -= 1 / 60;
      if (b.t <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      const a = Math.min(1, b.t * 7);
      const soft = Phaser.Display.Color.IntegerToColor(b.color).lighten(35).color;
      for (const [w, col, al] of [
        [5, b.color, 0.2],
        [3, soft, 0.5],
        [1.2, 0xffffff, 1],
      ] as const) {
        g.lineStyle(w, col, al * a)
          .beginPath()
          .moveTo(b.pts[0].x, b.pts[0].y);
        for (const p of b.pts)
          g.lineTo(p.x + (Math.random() - 0.5) * 1.2, p.y + (Math.random() - 0.5) * 1.2);
        g.strokePath();
      }
    }
  }

  /** The Knucklebone Man or the Facet Sister by the exit, when the map holds one. */
  private knuckle: {
    fig: Phaser.GameObjects.Image;
    light: Phaser.GameObjects.Light;
    kind: 'knucklebone' | 'sister';
  } | null = null;

  protected updateExit(world: World): void {
    if (this.knuckle) {
      // The idle sway, a loop of about two seconds.
      const i = Math.floor(((this.time / 2) % 1) * FRAMES.idle);
      this.knuckle.fig.setTexture(this.figKey(this.knuckle.kind, 0, 'idle', i));
      this.knuckle.light.setIntensity(0.6 + Math.sin(this.time * 3) * 0.08);
    }
    if (!this.portal) return;
    const open = world.exitOpen;
    const { a, b, light } = this.portal;
    a.setRotation(this.time * 1.2).setAlpha(open ? 0.95 : 0.12);
    b.setRotation(-this.time * 1.9).setAlpha(open ? 0.8 : 0.08);
    light.setIntensity(open ? 1.2 + Math.sin(this.time * 4) * 0.2 : 0);
    if (open && Math.random() < 0.3) {
      const ang = Math.random() * Math.PI * 2;
      this.em.mote.emitParticleAt(a.x + Math.cos(ang) * 18, a.y + Math.sin(ang) * 18, 1);
    }
  }

  // ---- Effects ---------------------------------------------------------------------------------
  private flash(x: number, y: number, color: number, scale = 1, intensity = 0): void {
    this.em.pop.setParticleTint?.(color);
    const e = this.em.pop;
    e.particleTint = color;
    e.explode(1, x, y);
    void scale;
    if (intensity > 0) {
      // Lights add up, so a build that casts one skill many times at once would wash the floor and everyone on it out to white.
      // Each flash is dimmed by the flashes still alive and past FLASH_LIGHTS there are no more (the pop above still shows).
      const alive = this.temps.length;
      if (alive >= FLASH_LIGHTS) return;
      const k = 1 / (1 + FLASH_CROWDING * alive);
      const l = this.addLight(x, y, 130 * scale * Math.sqrt(k), color, 1.6 * k);
      this.temps.push({ light: l, t: intensity, total: intensity, base: 1.6 * k });
    }
  }

  /** A column of light rising from a character's feet that widens and fades (a reprieve). */
  private column(x: number, y: number, color: number, ms: number): void {
    const beam = this.scene.add
      .image(x, y, 'g_beam')
      .setOrigin(0.5, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(color)
      .setDepth(96000)
      .setScale(1.6, 2.4);
    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      scaleX: 3,
      duration: ms,
      onComplete: () => beam.destroy(),
    });
  }

  /** A ring on the ground that grows from a character to `r` tiles and fades. */
  private ringOut(x: number, y: number, r: number, color: number, ms: number): void {
    const g = this.scene.add.graphics().setDepth(700).setBlendMode(Phaser.BlendModes.ADD);
    g.setPosition(x, y);
    const w = this.rpx(r) * 2;
    g.lineStyle(3, color, 0.9).strokeEllipse(0, 0, w, w * this.squash());
    g.setScale(0.15);
    this.scene.tweens.add({
      targets: g,
      scale: 1,
      alpha: 0,
      duration: ms,
      ease: 'Cubic.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  /**
   * The ward of each character that cannot be hurt just after a Revive: a shell about the figure that thins as the seconds run
   * out. It is read from the side every frame, so a paused or a sped-up game shows it as it is.
   */
  private drawWards(world: World): void {
    const g = this.ward;
    g.clear();
    for (const side of world.sides) {
      const left = side.reprieve.invulnT;
      if (left <= 0 || !side.player.alive) continue;
      const last = side.reprieve.fired[side.reprieve.fired.length - 1];
      const total = (last && reprieveDef(last).invuln) || 1;
      const k = Math.min(1, left / total);
      const pp = this.sidePos(side);
      const { x, y } = this.project(pp.x, pp.y);
      const pulse = 0.85 + 0.15 * Math.sin(this.time * 10);
      g.fillStyle(0xfff2c0, 0.08 * k * pulse).fillEllipse(x, y - 11, 26, 30);
      g.lineStyle(1.5, 0xfff2c0, (0.25 + 0.5 * k) * pulse).strokeEllipse(x, y - 11, 26, 30);
      g.lineStyle(1, 0xffe8a0, 0.5 * k).strokeEllipse(x, y + 1, 22, 11);
    }
  }

  /** A minion of any side (minions are not in `world.actors`). */
  private minionById(id: number): Actor | null {
    for (const side of this.world.sides) {
      const m = side.minions.find((x) => x.id === id);
      if (m) return m;
    }
    return null;
  }

  /** The side an event is about, from the character it names (the first side when it is none that is known). */
  private sideOf(world: World, id: number): Side {
    return (this.byId.get(id) ?? world.actors.find((a) => a.id === id))?.side ?? world.sides[0];
  }

  private pxOf(id: number): { x: number; y: number } | null {
    const a = this.byId.get(id);
    return a ? this.project(a.x, a.y) : null;
  }

  private floater(x: number, y: number, text: string, color: number, big: boolean): void {
    if (this.floaters.length > 36) this.floaters.shift()!.destroy();
    // The map's bitmap font: bold for big hits and names, small digits for small hits. It is kept on whole pixels (and
    // never scaled) so it stays as crisp as the art round it.
    const font: PixelFontKey = big
      ? PIXEL_FONT.bold
      : /^[0-9+-]+$/.test(text)
        ? PIXEL_FONT.small
        : PIXEL_FONT.text;
    const t = this.scene.add
      .bitmapText(0, 0, font, pixelSafe(text, font), pixelFontSize(font))
      .setTint(color)
      .setDepth(95000);
    const x0 = Math.round(x + (Math.random() - 0.5) * 10 - t.width / 2);
    const y0 = Math.round(y - 12 - t.height / 2);
    t.setPosition(x0, y0);
    this.floaters.push(t);
    const rise = { v: 0 };
    this.scene.tweens.add({
      targets: rise,
      v: 1,
      duration: big ? 900 : 650,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        t.setY(Math.round(y0 - rise.v * (big ? 22 : 14)));
        t.setAlpha(1 - rise.v);
      },
      onComplete: () => t.destroy(),
    });
  }

  protected handleEvent(e: SimEvent, world: World): void {
    const em = this.em;
    this.fx.onEvent(e, world);
    this.enc.onEvent(e, world);
    this.boss.onEvent(e, world);
    this.hitFx.onEvent(e);
    this.move.onEvent(e, world);
    this.states.onEvent(e);
    switch (e.t) {
      case 'pull':
        // The sim drags the character in one step; the figure slides along the chain instead of jumping.
        (this.views.get(e.dst) as View | undefined)?.track.reel(0.3, 9);
        break;
      case 'push':
        (this.views.get(e.dst) as View | undefined)?.track.reel(0.25, 14);
        break;
      case 'hit': {
        const dst = this.byId.get(e.dst) ?? world.actors.find((a) => a.id === e.dst);
        if (!dst) break;
        const p = this.project(dst.x, dst.y);
        const src = e.src
          ? (this.byId.get(e.src) ?? world.actors.find((a) => a.id === e.src))
          : undefined;
        const amt = Math.round(e.amount);
        // A character that cannot be hurt just after a Revive: the hit glances off the ward.
        if (e.immune) {
          em.spark.explode(4, p.x, p.y - 8);
          this.floater(p.x, p.y - 14, 'Immune', 0xfff2c0, false);
          break;
        }
        // A Warden Pylon turned the blow aside: no wound, no bone, only the word.
        if (e.warded) {
          em.spark.explode(5, p.x, p.y - 10);
          this.floater(p.x, p.y - 14, WARDED_WORD, WARDED_COLOR, false);
          break;
        }
        // The viewer's own character: red numbers and the screen shakes; the rival of a duel bleeds without the shake.
        const own = isViewer(dst);
        if (dst.isPlayer) {
          em.blood.explode(6 + Math.min(10, Math.round(amt / 20)), p.x, p.y - 8);
          if (own) this.shake = Math.max(this.shake, 1.2);
          this.addDecal(
            p.x + (Math.random() - 0.5) * 8,
            p.y + 2,
            'g_blood' + this.rng.int(0, 2),
            Math.random() < 0.5,
            0.8,
          );
        } else {
          em.bone.explode(e.crit ? 7 : 3, p.x, p.y - 8);
          em.dust.explode(2, p.x, p.y - 4);
          if (e.dtype === 3) em.flame.explode(6, p.x, p.y - 6);
          else if (e.dtype === 2) em.ice.explode(8, p.x, p.y - 6);
          else if (e.dtype === 1) em.bolt.explode(8, p.x, p.y - 6);
          else if (e.dtype === 4) em.poison.explode(8, p.x, p.y - 6);
          else em.spark.explode(e.crit ? 7 : 3, p.x, p.y - 6);
          if (Math.random() < 0.18)
            this.addDecal(
              p.x + (Math.random() - 0.5) * 10,
              p.y + 3,
              'g_blood' + this.rng.int(0, 2),
              Math.random() < 0.5,
              0.55,
            );
        }
        if (e.crit) {
          this.shake = Math.max(this.shake, 3);
          this.punch = 0.05;
          em.pop.particleTint = 0xffffff;
          em.pop.explode(1, p.x, p.y - 8);
        }
        // A curled beetle: the blow rings off its shell.
        if (e.curled) em.spark.explode(4, p.x, p.y - 8);
        const kind = numberKind(e, !!src?.isPlayer, dst.isPlayer);
        if (kind === 'direct')
          this.floater(
            p.x,
            p.y - 14,
            String(amt),
            own ? 0xff5050 : e.curled ? CURLED_COLOR : DTYPE_COLOR[e.dtype],
            e.crit,
          );
        else if (kind === 'effect')
          this.hitFx.effectNumber(e.dst, amt, e.dtype, p.x, p.y - 14, this.time);
        break;
      }
      case 'miss': {
        const p = this.pxOf(e.dst);
        if (p) this.floater(p.x, p.y - 14, 'miss', 0xa0a0a0, false);
        break;
      }
      case 'block': {
        const p = this.pxOf(e.dst);
        if (p) {
          em.spark.explode(10, p.x, p.y - 8);
          this.floater(p.x, p.y - 14, 'blocked', 0xb0c0d0, false);
        }
        break;
      }
      case 'death': {
        const a = this.byId.get(e.id) ?? world.actors.find((x) => x.id === e.id);
        if (!a) {
          // A minion falls: a puff of dust where it stood.
          const f = this.minionById(e.id);
          if (f) {
            const q = this.project(f.x, f.y);
            em.dust.explode(3, q.x, q.y - 2);
          }
          break;
        }
        const p = this.project(a.x, a.y);
        if (a.isPlayer) break;
        // A frozen body that was shattered is ice shards (SkillFx draws them): no bones, no bone pile, and the figure is gone at once.
        if (this.shattered.delete(a.id)) {
          const v = this.views.get(a.id) as View | undefined;
          if (v) {
            v.data.noCorpse = true;
            v.data.sprite.setVisible(false);
          }
          em.dust.explode(2, p.x, p.y - 2);
          break;
        }
        const big = a.rarity === 'boss' || a.rarity === 'miniboss' || a.rarity === 'rare';
        em.bone.explode(big ? 22 : 10, p.x, p.y - 8);
        em.dust.explode(big ? 6 : 3, p.x, p.y - 2);
        em.mote.explode(big ? 14 : 6, p.x, p.y - 8);
        this.addDecal(p.x, p.y + 3, 'g_bonepile', Math.random() < 0.5, 1);
        if (big) {
          this.flash(p.x, p.y - 8, 0xbfe8ff, 1.4, 0.35);
          this.shake = Math.max(this.shake, 4);
        }
        break;
      }
      case 'explode': {
        // The mark a charge or a leap was aimed at going out: nothing was hit and nothing is thrown.
        if (e.dud) break;
        const { x, y } = this.project(e.x, e.y);
        if (e.skill) {
          // A skill's own area: what it does there is drawn by its motif (skillFx.ts); the ground keeps its mark.
          const decal = MOTIF_DECAL[motifOf(e.skill, e.dtype, !!e.strip)];
          if (decal && !e.pulse && e.r >= 0.6) {
            if (decal === 'scorch') this.addDecal(x, y + 2, 'g_scorch', false, 0.9);
            else this.addDecal(x, y, 'g_crack', Math.random() < 0.5, 1);
          }
          break;
        }
        if (e.dtype === 3) {
          this.flash(x, y, 0xff9a40, 2.2, 0.5);
          em.flame.explode(10, x, y);
          em.spark.explode(8, x, y);
          em.smoke.explode(3, x, y);
          this.addDecal(x, y + 2, 'g_scorch', false, 0.9);
        } else if (e.dtype === 2) {
          this.flash(x, y, 0x9ad8ff, 1.8, 0.4);
          em.ice.explode(10, x, y);
        } else if (e.dtype === 1) {
          this.flash(x, y, 0xc8a0ff, 1.8, 0.35);
          em.bolt.explode(10, x, y);
        } else {
          em.dust.explode(8, x, y);
          em.bone.explode(4, x, y);
          this.addDecal(x, y, 'g_crack', Math.random() < 0.5, 1);
          this.shake = Math.max(this.shake, 5);
        }
        break;
      }
      case 'beam': {
        // A straight line of light from the caster, coloured by the damage it deals.
        const from = this.project(e.x, e.y);
        const to = this.project(e.x2, e.y2);
        const color = [0xd8d0c0, 0xc8a0ff, 0x9ad8ff, 0xff9a40, 0x9be07a][e.dtype] ?? 0xffffff;
        // A monster's lance is a bolt, a lash, an eye-beam or a hook by what fires it; only lightning keeps the jagged bolt.
        if (this.flight.onBeam(e, world)) {
          this.flash(to.x, to.y - 8, color, 1, 0.12);
          break;
        }
        // A stream of fire, of frost, of rot or of force is drawn as what it is (skillFx.ts), not as a bolt of lightning.
        if (e.skill && e.width && beamMotifOf(e.skill, e.dtype)) {
          this.flash(to.x, to.y - 8, color, 1, 0.12);
          break;
        }
        const pts: { x: number; y: number }[] = [];
        const n = 8;
        for (let i = 0; i <= n; i++)
          pts.push({
            x:
              from.x + ((to.x - from.x) * i) / n + (i > 0 && i < n ? (Math.random() - 0.5) * 4 : 0),
            y:
              from.y -
              8 +
              ((to.y - from.y) * i) / n +
              (i > 0 && i < n ? (Math.random() - 0.5) * 4 : 0),
          });
        this.bolts.push({ pts, t: 0.2, color });
        this.flash(to.x, to.y - 8, color, 1, 0.12);
        break;
      }
      case 'chain': {
        // From an actor, its chest; from a point (a Tempest Mote's orb), the orb as it is drawn, 14 px up.
        const p0 = e.at ? this.project(e.at.x, e.at.y) : this.pxOf(e.from);
        const a = p0 && { x: p0.x, y: p0.y - (e.at ? 14 : 8) };
        const b = this.pxOf(e.to);
        if (a && b) {
          const pts: { x: number; y: number }[] = [{ x: a.x, y: a.y }];
          const n = 7;
          for (let i = 1; i < n; i++)
            pts.push({
              x: a.x + ((b.x - a.x) * i) / n + (Math.random() - 0.5) * 9,
              y: a.y + ((b.y - 8 - a.y) * i) / n + (Math.random() - 0.5) * 9,
            });
          pts.push({ x: b.x, y: b.y - 8 });
          const col = DTYPE_COLOR[e.dtype ?? 1] ?? 0xb890ff;
          this.bolts.push({ pts, t: 0.28, color: col });
          const spray =
            e.dtype === 3 ? em.flame : e.dtype === 2 ? em.ice : e.dtype === 4 ? em.poison : em.bolt;
          spray.explode(8, b.x, b.y - 8);
          this.flash(b.x, b.y - 8, col, 1, 0.15);
        }
        break;
      }
      case 'stun': {
        const p = this.pxOf(e.dst);
        if (p) em.spark.explode(8, p.x, p.y - 22);
        break;
      }
      case 'reprieve': {
        const side = this.sideOf(world, e.src);
        const pp = this.sidePos(side);
        const p = this.project(pp.x, pp.y);
        const def = reprieveDef(e.id);
        if (e.how === 'retreat') {
          // A Retreat: the figure leaves in a column of pale light.
          this.flash(p.x, p.y - 10, 0xbfe8ff, 2.4, 0.9);
          em.mote.explode(40, p.x, p.y - 8);
          this.column(p.x, p.y, 0xbfe8ff, 1400);
          const v = this.views.get(side.player.id) as View | undefined;
          if (v) this.scene.tweens.add({ targets: v.data.sprite, alpha: 0, duration: 700 });
        } else {
          // A Revive: a pale burst, motes rising, a short ring; Last Spark's ring reaches as far as it throws monsters back.
          this.flash(p.x, p.y - 10, 0xfff2c0, 2.6, 0.9);
          em.mote.explode(36, p.x, p.y - 8);
          em.spark.explode(24, p.x, p.y - 8);
          this.column(p.x, p.y, 0xfff2c0, 900);
          this.ringOut(p.x, p.y, 1.6, 0xfff2c0, 450);
          if (def.pulse) this.ringOut(p.x, p.y, PULSE_RADIUS, 0xffd27a, 650);
          this.shake = Math.max(this.shake, 2.5);
        }
        this.floater(p.x, p.y - 30, def.name, 0xfff2c0, true);
        break;
      }
      case 'levelUp': {
        const who = this.sideOf(world, e.src).player;
        const p = this.project(who.x, who.y);
        em.mote.explode(30, p.x, p.y - 8);
        em.spark.explode(20, p.x, p.y - 8);
        this.flash(p.x, p.y - 10, 0xffe070, 2.2, 0.8);
        const beam = this.scene.add
          .image(p.x, p.y, 'g_beam')
          .setOrigin(0.5, 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffe070)
          .setDepth(96000)
          .setScale(2.2, 2.2);
        this.scene.tweens.add({
          targets: beam,
          alpha: 0,
          scaleX: 3.5,
          duration: 1100,
          onComplete: () => beam.destroy(),
        });
        this.floater(p.x, p.y - 30, `Level ${e.level}`, 0xffe070, true);
        break;
      }
      case 'flaskUsed': {
        const side = this.sideOf(world, e.src);
        const f = side.flasks[e.idx];
        const p = this.project(side.player.x, side.player.y);
        // The light and the motes are the flask's own colour; what it is drawn as (drops, a ward, a rush, an edge) is flaskFx.ts.
        this.flash(p.x, p.y - 8, flaskLook(f?.spec).color, 1.4, 0.3);
        em.mote.explode(f?.spec.kind === 'utility' ? 6 : 10, p.x, p.y - 10);
        break;
      }
      case 'blink': {
        const p = this.project(e.x, e.y);
        // A monster's travel spell flashes in its element (fire, cold, lightning); a plain blink keeps the blue.
        const tint =
          e.dtype === 3 ? 0xff8a40 : e.dtype === 2 ? 0x8ad8ff : e.dtype === 1 ? 0xfff070 : 0;
        this.flash(p.x, p.y - 6, tint || (e.end ? 0xb0e0ff : 0x6a8cff), 1.4, 0.3);
        em.smoke.explode(e.end ? 6 : 4, p.x, p.y);
        break;
      }
      case 'summon': {
        const p = this.pxOf(e.id);
        if (p) {
          this.flash(p.x, p.y - 6, 0xb070ff, 1.3, 0.3);
          em.smoke.explode(4, p.x, p.y);
        }
        break;
      }
      case 'exitOpen':
        if (this.portal) this.flash(this.portal.a.x, this.portal.a.y, 0x66ccff, 2.4, 0.8);
        break;
      case 'ailment': {
        const p = this.pxOf(e.dst);
        if (p && e.kind === 'freeze') em.ice.explode(14, p.x, p.y - 8);
        break;
      }
      case 'shatter':
        // The `death` that follows in the same step reads this.
        this.shattered.add(e.id);
        break;
    }
  }

  // ---- Per-frame -------------------------------------------------------------------------------
  protected frame(world: World, dt: number): void {
    this.pfx.settle(world.projectiles.length);
    this.byId = new Map(world.actors.map((a) => [a.id, a]));
    this.collapse?.update(world, dt);
    const cam = this.scene.cameras.main;
    // Each character carries its light (the rival's flickers out of step with the first's).
    world.sides.forEach((side, i) => {
      const light = this.playerLights[i];
      if (!light) return;
      const pp = this.sidePos(side);
      const p = this.project(pp.x, pp.y);
      light.setPosition(p.x, p.y - 8);
      light.setIntensity(
        1.6 + Math.sin(this.time * 11 + i * 2) * 0.06 + Math.sin(this.time * 4.3 + i * 3) * 0.05,
      );
    });
    for (const t of this.torches)
      t.light.setIntensity(
        t.base *
          (0.82 +
            0.18 * Math.sin(this.time * 12 + t.seed) * Math.sin(this.time * 5.3 + t.seed * 2)),
      );
    for (let i = this.temps.length - 1; i >= 0; i--) {
      const t = this.temps[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.dropLight(t.light);
        this.temps.splice(i, 1);
      } else t.light.setIntensity((t.base * t.t) / t.total);
    }
    // Ambient embers drift across the visible area.
    const ember = this.em.ember;
    ember.setPosition(cam.worldView.centerX, cam.worldView.centerY);
    ember.clearEmitZones?.();
    ember.addEmitZone({
      type: 'random',
      source: new Phaser.Geom.Rectangle(
        -cam.width / 2 / cam.zoom,
        -cam.height / 2 / cam.zoom,
        cam.width / cam.zoom,
        cam.height / cam.zoom,
      ),
    } as never);
    this.drawWards(world);
    // Ailment effects on actors.
    for (const a of world.actors) {
      if (!a.alive) continue;
      const v = this.views.get(a.id) as View | undefined;
      if (!v || v.data.gone) continue;
      v.data.acc += dt;
      if (v.data.acc < 0.07) continue;
      v.data.acc = 0;
      const { x, y } = this.project(a.x, a.y);
      if (a.ail.ignites.length)
        this.em.flame.emitParticleAt(x + (Math.random() - 0.5) * 8, y - 6 - Math.random() * 10, 1);
      if (a.ail.shock > 0 && Math.random() < 0.6)
        this.em.bolt.emitParticleAt(x + (Math.random() - 0.5) * 12, y - 6 - Math.random() * 14, 1);
      if (a.ail.chill > 0 || a.ail.freezeT > 0)
        this.em.ice.emitParticleAt(x + (Math.random() - 0.5) * 10, y - 4 - Math.random() * 12, 1);
      if (a.ail.poisons.length)
        this.em.poison.emitParticleAt(x + (Math.random() - 0.5) * 8, y - 6, 1);
      if (a.ail.bleeds.length && Math.random() < 0.5) this.em.blood.emitParticleAt(x, y - 6, 1);
      // A skill's damage over time (a rot, a burn): the particles of its element, a little thinner than an ailment's (its pip is in the marks).
      if (a.sdots.length > 0 && Math.random() < 0.6) {
        const d = a.sdots[(a.id + Math.floor(this.time * 3)) % a.sdots.length];
        const em =
          d.type === 3
            ? this.em.flame
            : d.type === 2
              ? this.em.ice
              : d.type === 1
                ? this.em.bolt
                : d.type === 4
                  ? this.em.poison
                  : this.em.spark;
        em.emitParticleAt(x + (Math.random() - 0.5) * 9, y - 5 - Math.random() * 10, 1);
      }
      if (a.stunT > 0) {
        const ang = this.time * 8;
        this.em.spark.emitParticleAt(x + Math.cos(ang) * 7, y - 24 + Math.sin(ang) * 2, 1);
      }
    }
    // Camera punch on crits.
    if (this.punch > 0.001) {
      this.punch *= Math.pow(0.0005, dt);
      cam.setZoom(this.zoom * (1 + this.punch));
    } else if (cam.zoom !== this.zoom) cam.setZoom(this.zoom);
  }

  protected destroyAll(): void {
    for (const o of this.owned) o.destroy();
    this.owned = [];
    // The images are gone, so the floor textures under them can go too (a long session on a phone ran out of GPU memory).
    for (const k of this.mapTextures)
      if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
    this.mapTextures = [];
    for (const d of this.decals) d.destroy();
    this.decals = [];
    for (const f of this.floaters) f.destroy();
    this.floaters = [];
    for (const l of [...this.lightsOwned]) this.dropLight(l);
    this.fx?.destroy();
    this.hitFx?.destroy();
    this.move?.destroy();
    this.states?.destroy();
    this.collapse?.destroy();
    this.collapse = null;
    this.torches = [];
    this.temps = [];
    this.bolts = [];
    this.shattered.clear();
    this.portal = null;
    this.knuckle = null;
    this.playerLights = [];
    this.scene.lights.disable();
    const cam = this.scene.cameras.main;
    cam.setZoom(1);
    cam.roundPixels = false;
    try {
      cam.filters.external.clear();
    } catch {
      /* ignore */
    }
    void figureOf;
  }
}
