import { enviousSeed, markDuel, visitShade } from './stops';
import type { ShadeStatus } from './shades';
import type { MonsterTypeId } from '../data/monsters';
import { Emitter } from '../core/events';
import { DT } from '../data/constants';
import { clampDifficulty, DEFAULT, type Difficulty } from '../data/difficulty';
import { worldResult, type MapResult } from '../sim/runMap';
import type { SimEvent, World } from '../sim/types';
import { cancelAbandon, requestAbandon } from '../sim/abandon';
import { createWorld, stepWorld } from '../sim/world';
import {
  createDuelWorld,
  duelEnd,
  duelResult,
  duelWatch,
  type DuelEnd,
  type DuelOpts,
  type DuelResult,
  type DuelWatch,
} from '../sim/duel';
import { buildReport, type MapReport } from '../sim/ledger';
import { CRAWL_SEGMENTS } from '../data/mapTypes';
import type { Build, EquipSlot } from '../data/types';
import { keepHeirloom, listHeirlooms, removeHeirloom, type Heirloom } from './heirloom';
import type { Vitals } from '../sim/types';
import { CLASSES, classDef } from '../data/classes';
import { botCamp } from './bot';
import { settlePrimary } from './primary';
import { enterStop, leaveStop, takeStop, type StopChoice } from './stops';
import { craftAtRespite, restAtRespite, viewRespite } from './respite';
import { waysideOf } from './wayside';
import {
  addProvision,
  armProvision,
  disarmProvision,
  readyReprieves,
  startProvisions,
} from './provisions';
import type { ProvisionId } from '../data/provisions';
import type { CraftResult } from './craft';
import { holdsWayDown, type MapOffer } from './offers';
import { combineCrawl, grantPrize } from './play';
import { combineDescent, deeper, depthPlan, rollPrize } from './descent';
import { meetKnucklebone } from './knucklebone';
import { meetFacetSister } from './facetSister';
import { galleryEntries, galleryRun, galleryWorld, type GalleryEntry } from './gallery';
import { pruneFound } from './found';
import { loadFound, recordFound } from './codex';
import { finishMap, newRun, planFor, setMap, takeReward, worldOptsFor, type RunState } from './run';
import {
  deleteSlot,
  listSlots,
  newSlot,
  savedJson,
  saveSlot,
  slotKey,
  type KeyValueStore,
  type SlotId,
  type SlotSummary,
} from './save';
import { RivalBook } from './rivalRecord';
import { drawRivals, duelSeedFor, RIVALS_SHOWN, type MySnapshot, type Rival } from './rivals';

export type Screen =
  | 'title'
  | 'classSelect'
  | 'camp'
  | 'map'
  | 'summary'
  | 'victory'
  | 'codex'
  | 'patchNotes'
  | 'duelResult'
  | 'rivals'
  | 'highScores';

/** A duel against a rival the player picked on the Rivals screen (docs/DUEL.md 6.5). */
export type RivalFight = {
  rivalId: string;
  /** The snapshot of the player's own character that is fighting: the `a` of the rated pair. */
  myId: string;
  /** The rated fight of the pair: the first, on the pair's own seed. "Again" and the fights after it are practice. */
  rated: boolean;
  /** Where Back from the result goes: the run's summary or victory screen. */
  home: Screen;
};

/** A duel being fought on the map screen (docs/DUEL.md 5): the two builds, the seed of this fight and where Leave goes back to. */
export type DuelMode = {
  /** The two characters as they were handed over (each fight is played on copies). `a` is side 0, the viewer's. */
  a: Build;
  b: Build;
  opts: DuelOpts;
  /** The seed of this fight: `base` for the first, one more for each `againDuel`. */
  seed: number;
  base: number;
  /** How many fights have been fought with these two builds before this one. */
  fought: number;
  /** What the two characters are called. */
  names: [string, string];
  /** The screen Leave and Back return to. */
  from: Screen;
  /** The end rules' state across frames (`duelEnd`). */
  watch: DuelWatch;
  /** Set for a fight against a rival (`startRivalDuel`); null for the Debug panel's. */
  rival: RivalFight | null;
  /** Set for the Envious Dead's fight (`startShadeDuel`): the stop's slot. One fight only, and its end is the stop's. */
  stop?: { slot: number } | null;
  /** The game's speed and pause before the duel: every fight starts at 1× (people watch them), and leaving puts these back. */
  runSpeed: { speed: number; paused: boolean };
};

/**
 * What came of the report of a rated fight: `sending` until the server answers, then `rated` (both ratings moved), `already` (this
 * pair was rated before), `refused` (a check violation: `message` is the server's reason) or `failed` (offline). A practice fight
 * has none.
 */
export type RivalOutcome = {
  rivalId: string;
  myId: string;
  rated: boolean;
  report: 'sending' | 'rated' | 'already' | 'refused' | 'failed' | null;
  message?: string;
  /** The player's rating before the rated fight and after it, once the ladder has moved. */
  rating?: { before: number; after: number };
};

/** What a finished duel shows on the result screen: the result and what each side dealt and took (the numbers are what landed). */
export type DuelOutcome = {
  result: DuelResult;
  /** Side 0's report and side 1's. */
  reports: [MapReport, MapReport];
  names: [string, string];
  seed: number;
  /** Set for a fight against a rival. */
  rival: RivalOutcome | null;
};

/**
 * The Rivals screen's state (docs/DUEL.md 6.5), kept beside the duel because a duel comes and goes: "Another rival" returns to the same
 * five cards. It belongs to the run that ended and goes with it. The screen fills it from the network (`src/rivals.ts`); the controller
 * only holds it.
 */
export type RivalsSession = {
  /** The run's summary or victory screen: where Back goes. */
  home: Screen;
  /**
   * `loading` while the fetches run, `ready` with five cards, `empty` when no rival is near the map, `offline` when the rivals could
   * not be reached, `unsent` when the character is not on the table (the post failed).
   */
  status: 'loading' | 'ready' | 'empty' | 'offline' | 'unsent';
  /** Why a character is `unsent`: the name was refused, or the rivals could not be reached. */
  why?: 'name' | 'unreachable';
  /** Set once the fetches have begun, so that a screen drawn twice does not start them twice. */
  started: boolean;
  /** The player's own snapshot (its id is the `a` of a rated fight; its rating is what the result shows moving). */
  mine: MySnapshot | null;
  /** The twenty the draw is made from, and the five on the cards. */
  pool: Rival[];
  shown: Rival[];
  /** How many draws have been made: "Show others" adds one. */
  counter: number;
};

export type BusEvents = {
  /** The inspected enemy changed (click on the map; null clears). */
  select: { id: number | null };
  /** Run or screen state changed (UI re-renders). */
  state: null;
  /** A map started; the renderer builds its scene from the world. */
  mapStart: { world: World };
  /** The current map ended; the renderer tears down. */
  mapEnd: null;
  /** The renderer's frame tick; the controller steps the sim. */
  frame: { dtMs: number };
  /** Sim events produced during the last frame (renderer and HUD). */
  ticked: { world: World; events: SimEvent[] };
};

export const SPEEDS = [1, 2, 4, 8] as const;

/** Seconds of game time each skill gets in the gallery before the next one comes up. */
const GALLERY_SECONDS = 14;

/** Drives screens and the in-map sim. Headless: talks to render and UI only through the bus. */
export class Controller {
  readonly bus = new Emitter<BusEvents>();
  screen: Screen = 'title';
  run: RunState | null = null;
  world: World | null = null;
  lastResult: MapResult | null = null;
  speed = 1;
  paused = false;
  /** The difficulty a new run starts with (set from the debug panel on the title screen; docs/ENEMIES.md 8.3). */
  startDifficulty: Difficulty = { ...DEFAULT };
  /** Enemy picked for inspection on the map. */
  selectedId: number | null = null;
  /** Paints a monster type as a picture (a data URL) for the menus; set by main.ts from the renderer, null headless. */
  portrait: ((type: MonsterTypeId) => string) | null = null;
  private acc = 0;

  private store: KeyValueStore | null;
  /** The gems and uniques this browser has found (the Codex). */
  found(): Set<string> {
    return loadFound(this.store);
  }

  /** The heirlooms this browser keeps from won runs (docs/HEIRLOOM.md). */
  heirlooms(): Heirloom[] {
    return listHeirlooms(this.store);
  }

  /** The name of the piece the run just won passed on as its heirloom, once it has: one per win. */
  keptHeirloom: string | null = null;

  /** Keep a worn piece of the run just won as an heirloom (once per win). */
  keepHeirloom(slot: EquipSlot): void {
    const item = this.run?.build.equipment[slot];
    if (this.run?.phase !== 'victory' || this.keptHeirloom !== null || !item) return;
    if (keepHeirloom(this.store, item)) this.keptHeirloom = item.name;
    this.changed();
  }

  /** Remove an heirloom from this browser's collection. */
  removeHeirloom(id: number): void {
    removeHeirloom(this.store, id);
    this.changed();
  }

  /** Called once when a run ends, by a death or a win (anonymous run statistics: docs/TELEMETRY.md). */
  onRunEnd: ((run: RunState, res: MapResult) => void) | null = null;
  /**
   * Called once when a fight against a rival has ended, after the record has it and the result screen is up: the report of a rated
   * fight is posted from here (`src/rivals.ts`; the controller does no network). Nothing it does can reach the fight.
   */
  onDuelEnd: ((d: DuelMode, out: DuelOutcome) => void) | null = null;

  /** What this browser's characters have done against the rivals they fought (docs/DUEL.md 6.5). */
  readonly book: RivalBook;

  /** The saved runs found at boot, the most recently saved first (§5.5). */
  saves: SlotSummary[] = [];
  /** The slot the current run is saved in; null for showcase, gallery and runs without a store. */
  private slot: SlotId | null = null;
  /** The slot of the run in progress, if it has one. */
  get currentSlot(): SlotId | null {
    return this.slot;
  }
  /** True when the last save did not fit in the browser's storage (the camp warns about it). */
  saveFailed = false;

  constructor(store: KeyValueStore | null = null) {
    this.store = store;
    this.book = new RivalBook(store);
    this.refreshSaves();
    this.bus.on('frame', ({ dtMs }) => this.onFrame(dtMs));
    this.bus.on('select', ({ id }) => (this.selectedId = id));
  }

  private refreshSaves(): void {
    this.saves = this.store ? listSlots(this.store) : [];
  }

  private changed(): void {
    // The game saves on entering camp and on any camp change (§5.5), into the run's own slot.
    if (this.screen === 'camp') this.persist();
    this.bus.emit('state', null);
  }

  /** Save the run into its slot now, wherever the game is (camp saves by itself; the Envious Dead's result must not wait). */
  private persist(): void {
    if (this.store && this.run) {
      try {
        // A run whose slot could not be reserved when it began tries again here.
        this.slot ??= newSlot(this.store);
        saveSlot(this.store, this.slot, this.run);
        this.saveFailed = false;
      } catch {
        this.saveFailed = true;
      }
      recordFound(this.store, this.run);
    }
  }

  /** Showcase mode: an endless, invulnerable demo that cycles classes (for comparing visual styles). */
  showcase: { classIdx: number; boss: boolean; runs: number } | null = null;

  startShowcase(boss = false): void {
    this.showcase = { classIdx: 0, boss, runs: 0 };
    this.launchShowcase();
  }

  /** Next class in the showcase (also used when a showcase map ends). */
  nextShowcaseClass(): void {
    if (!this.showcase) return;
    this.showcase.classIdx = (this.showcase.classIdx + 1) % CLASSES.length;
    this.launchShowcase();
  }

  private launchShowcase(): void {
    const sc = this.showcase!;
    this.duel = null;
    if (this.world) this.bus.emit('mapEnd', null);
    const cls = CLASSES[sc.classIdx];
    const run = newRun(cls.id, 1000 + sc.classIdx * 17 + sc.runs++ * 101);
    run.build.level = sc.boss ? 100 : 45;
    setMap(run, sc.boss ? 100 : 30);
    botCamp(run);
    this.run = run;
    const plan = planFor(run, run.offers[0]);
    this.world = createWorld({
      plan,
      build: run.build,
      xp: 0,
      opts: {
        ...worldOptsFor(run, plan),
        godMode: true,
        freeResources: true,
        maxTime: 900,
        autoAbandonAt: Infinity,
      },
    });
    this.acc = 0;
    this.screen = 'map';
    this.bus.emit('select', { id: null });
    this.bus.emit('mapStart', { world: this.world });
    this.bus.emit('state', null);
  }

  /** The skill gallery: one skill at a time against training dummies, on a timer or by choice (see gallery.ts). */
  gallery: { idx: number; entries: GalleryEntry[]; runs: number } | null = null;

  startGallery(): void {
    this.gallery = { idx: 0, entries: galleryEntries(), runs: 0 };
    this.launchGallery();
  }

  /** Show another skill: the next (1), the previous (-1) or a given place in the list. */
  galleryGo(to: number | 'next' | 'prev'): void {
    const g = this.gallery;
    if (!g) return;
    const n = g.entries.length;
    g.idx = to === 'next' ? (g.idx + 1) % n : to === 'prev' ? (g.idx + n - 1) % n : to;
    this.launchGallery();
  }

  private launchGallery(): void {
    const g = this.gallery!;
    this.duel = null;
    if (this.world) this.bus.emit('mapEnd', null);
    const run = galleryRun(g.entries[g.idx], 4000 + g.runs++);
    this.run = run;
    this.world = galleryWorld(run, g.entries[g.idx]);
    this.acc = 0;
    this.screen = 'map';
    this.bus.emit('select', { id: null });
    this.bus.emit('mapStart', { world: this.world });
    this.bus.emit('state', null);
  }

  exitShowcase(): void {
    if (this.world) this.bus.emit('mapEnd', null);
    this.world = null;
    this.gallery = null;
    this.showcase = null;
    this.run = null;
    this.rivals = null;
    this.goTo('title');
  }

  /** The duel on the map screen, if one is being fought (docs/DUEL.md 5). The run, if any, is not touched by it. */
  duel: DuelMode | null = null;
  /** The last duel that ended, for the result screen. */
  lastDuel: DuelOutcome | null = null;

  /**
   * Fight `a` (side 0, the viewer's) against `b` on the map screen, in a world of its own: the run, if there is one, is as it was
   * (a duel is never a map: no `finishMap`, no Crawl, no save, no telemetry). Its end is read after every tick (`duelEnd`, the rules
   * the headless `runDuel` has) and goes to the result screen. `from` is where Leave and Back return to: by default the screen the
   * duel was started from when it is camp or a run's summary, else the title.
   *
   * It returns false and changes nothing while a map of a run (or the showcase or the gallery) is being played: a duel replaces the
   * world, and the run's map is not the duel's to end. A build that will not make a world throws before anything is changed.
   */
  startDuel(a: Build, b: Build, seed: number, opts: DuelOpts = {}, from?: Screen): boolean {
    if (this.screen === 'map' && this.world && !this.duel) return false;
    const names = opts.names ?? [classDef(a.classId).name, classDef(b.classId).name];
    const back: Screen =
      from ??
      (this.run &&
      (this.screen === 'camp' || this.screen === 'summary' || this.screen === 'victory')
        ? this.screen
        : 'title');
    this.launchDuel({
      a: structuredClone(a),
      b: structuredClone(b),
      opts: { ...opts, names },
      seed,
      base: seed,
      fought: 0,
      names,
      from: back,
      watch: duelWatch(opts),
      rival: null,
      runSpeed: this.duel?.runSpeed ?? { speed: this.speed, paused: this.paused },
    });
    return true;
  }

  /**
   * Fight a rival the player picked (docs/DUEL.md 6.5): the run's character (`run.build`, as the run ended) against the rival's
   * snapshot, the sides named `myName` and the rival's name. The first fight of this pair is **rated**: its seed is the pair's
   * (`duelSeedFor`, the database's `duel_seed`), so a report cannot shop for a seed. A pair already rated fights on another seed,
   * the one after its last, as practice. Returns false when the duel did not start; a rival whose snapshot will not make a world is
   * dropped from the cards, with no message, and the run, the screen and `onRunEnd` are as they were.
   */
  startRivalDuel(rival: Rival, myId: string, myName: string): boolean {
    const run = this.run;
    if (!run) return false;
    const pair = this.book.get(myId, rival.id);
    const rated = !pair?.rated;
    let started: boolean;
    try {
      const seed = rated || !pair ? duelSeedFor(myId, rival.id) : pair.lastSeed + 1;
      started = this.startDuel(
        run.build,
        rival.build,
        seed,
        { names: [myName, rival.name] },
        'rivals',
      );
    } catch {
      this.dropRival(rival.id);
      return false;
    }
    if (!started) return false;
    this.duel!.rival = { rivalId: rival.id, myId, rated, home: this.rivals?.home ?? 'summary' };
    return true;
  }

  /**
   * The Envious Dead (docs/ATTRITION.md): fight the shade of the stop in a slot, the run's character as it is. The duel is marked
   * as under way and saved before it starts, so leaving it or reloading counts as a loss; its end marks it won or lost and saves.
   * The fight is played on copies: the run's life and flasks are as they were. Returns false when it did not start.
   */
  startShadeDuel(slot: number): boolean {
    const run = this.run;
    if (!run || this.screen !== 'camp') return false;
    const offer = run.offers[slot];
    const shade = visitShade(run, slot);
    if (!shade || offer?.kind !== 'stop' || offer.stop !== 'enviousDead') return false;
    if (waysideOf(run).stopVisit?.duel) return false;
    markDuel(run, slot, 'fought');
    this.undoStack = [];
    this.changed();
    let started: boolean;
    try {
      started = this.startDuel(run.build, shade.build, enviousSeed(run, offer), {
        names: ['You', shade.name],
      });
    } catch {
      // A shade whose build will not make a world: the fight never happened, and it counts as lost.
      markDuel(run, slot, 'lost');
      this.changed();
      return false;
    }
    if (started) this.duel!.stop = { slot };
    return started;
  }

  /** The shades of the rivals stops on offer, by `shadeKey` (src/rivals.ts fetches them): what their cards say. */
  shades: Record<string, ShadeStatus> = {};

  /** A rivals stop's shade was found or the stop closed (src/rivals.ts `loadShade`). */
  setShade(key: string, status: ShadeStatus): void {
    this.shades = { ...this.shades, [key]: status };
    this.bus.emit('state', null);
  }

  /** The same two characters again, on the next seed (a new fight: the arena and the order of the sides are drawn from it). */
  againDuel(): void {
    const d = this.duel;
    // The Envious Dead fights once.
    if (!d || d.stop) return;
    d.fought++;
    d.seed = d.base + d.fought;
    d.watch = duelWatch(d.opts);
    // Only the first fight of a pair is rated.
    if (d.rival) d.rival.rated = false;
    this.launchDuel(d);
  }

  /**
   * Leave the duel, being fought or just over, for the screen it was started from, or for `to`. No result is kept (the record has
   * what a finished fight gave it).
   */
  leaveDuel(to?: Screen): void {
    const d = this.duel;
    if (!d) return;
    if (this.world) this.bus.emit('mapEnd', null);
    this.world = null;
    this.duel = null;
    this.lastDuel = null;
    this.speed = d.runSpeed.speed;
    this.paused = d.runSpeed.paused;
    this.goTo(to ?? d.from);
  }

  private launchDuel(d: DuelMode): void {
    // The world comes first: a build that will not make one throws here, with nothing of the controller changed.
    // Each fight is played on copies, so that what a fight does to a build (its level, its flasks) never reaches the next.
    const world = createDuelWorld(structuredClone(d.a), structuredClone(d.b), d.seed, d.opts);
    if (this.world) this.bus.emit('mapEnd', null);
    this.duel = d;
    this.lastDuel = null;
    this.world = world;
    this.acc = 0;
    // Every fight, Again included, starts at 1× and unpaused: duels are watched, and some are over in seconds.
    this.speed = 1;
    this.paused = false;
    this.screen = 'map';
    this.bus.emit('select', { id: null });
    this.bus.emit('mapStart', { world: this.world });
    this.bus.emit('state', null);
  }

  /** The duel is over: the result and both reports are kept, the world is torn down and the result screen comes up. */
  private endDuel(w: World, end: DuelEnd): void {
    const d = this.duel;
    if (!d) return;
    const result = duelResult(w, end);
    const rv = d.rival;
    // The record has every fight against a rival, rated or practice; the report of a rated one is for `onDuelEnd`.
    if (rv) this.book.noteFight(rv.myId, rv.rivalId, d.seed, result.winner === 0);
    const out: DuelOutcome = {
      result,
      reports: [buildReport(w, w.sides[0]), buildReport(w, w.sides[1])],
      names: d.names,
      seed: d.seed,
      rival: rv
        ? {
            rivalId: rv.rivalId,
            myId: rv.myId,
            rated: rv.rated,
            report: rv.rated ? (this.onDuelEnd ? 'sending' : 'failed') : null,
          }
        : null,
    };
    this.lastDuel = out;
    this.world = null;
    this.bus.emit('mapEnd', null);
    this.screen = 'duelResult';
    // The Envious Dead's fight is the stop's: won or lost (a draw is lost), saved at once.
    if (d.stop && this.run) {
      markDuel(this.run, d.stop.slot, result.winner === 0 ? 'won' : 'lost');
      this.persist();
    }
    this.changed();
    if (rv) {
      try {
        this.onDuelEnd?.(d, out);
      } catch {
        // The report is not the fight's: nothing it does reaches the result screen.
      }
    }
  }

  /** The server has the rated fight of this pair (it took the report or had it already): the next fight against the rival is practice. */
  markRated(myId: string, rivalId: string): void {
    this.book.noteRated(myId, rivalId);
  }

  // -------------------------------------------------------------------------------------------------------------------------
  // The Rivals screen (docs/DUEL.md 6.5)

  /** The Rivals screen's state for the run that ended, if it has been opened. */
  rivals: RivalsSession | null = null;

  /**
   * Go to the Rivals screen from the run's summary or victory screen. The cards of an earlier visit are kept while they are the
   * cards of a ready screen ("Another rival" comes back to the same five); a visit that found nothing is made again.
   */
  openRivals(): void {
    if (!this.run) return;
    if (this.rivals?.status !== 'ready')
      this.rivals = {
        home: this.screen === 'victory' ? 'victory' : 'summary',
        status: 'loading',
        started: false,
        mine: null,
        pool: [],
        shown: [],
        counter: 0,
      };
    this.goTo('rivals');
  }

  /** The Rivals screen found the player's character and the pool: five of the twenty are drawn for the cards. */
  fillRivals(mine: MySnapshot, pool: Rival[]): void {
    const s = this.rivals;
    const run = this.run;
    if (!s || !run) return;
    s.mine = mine;
    s.pool = pool;
    s.counter = 0;
    s.shown = drawRivals(pool, run.seed, 0, RIVALS_SHOWN);
    s.status = pool.length > 0 ? 'ready' : 'empty';
    this.changed();
  }

  /** The Rivals screen could not show cards: no rival is near the map, the rivals are out of reach, or the character is not on the table. */
  failRivals(status: 'empty' | 'offline' | 'unsent', why?: 'name' | 'unreachable'): void {
    const s = this.rivals;
    if (!s) return;
    s.status = status;
    s.why = why;
    this.changed();
  }

  /** "Show others": five more of the pool, the ones not on the cards now first. */
  showOthers(): void {
    const s = this.rivals;
    const run = this.run;
    if (!s || !run || s.status !== 'ready') return;
    s.counter++;
    s.shown = drawRivals(
      s.pool,
      run.seed,
      s.counter,
      RIVALS_SHOWN,
      s.shown.map((r) => r.id),
    );
    this.changed();
  }

  /** Take a rival that will not start out of the pool and off the cards, and fill the card with another of the pool. */
  dropRival(id: string): void {
    const s = this.rivals;
    const run = this.run;
    if (!s || !run) return;
    s.pool = s.pool.filter((r) => r.id !== id);
    const kept = s.shown.filter((r) => r.id !== id);
    const shown = new Set(kept.map((r) => r.id));
    const more = drawRivals(s.pool, run.seed, s.counter, s.pool.length).filter(
      (r) => !shown.has(r.id),
    );
    s.shown = [...kept, ...more].slice(0, RIVALS_SHOWN);
    if (s.pool.length === 0) s.status = 'empty';
    this.changed();
  }

  /** The player's snapshot as the ladder last had it (after a rated fight), for the rating the screens show. */
  setMine(mine: MySnapshot): void {
    if (this.rivals) this.rivals.mine = mine;
  }

  /** Resume a saved run at camp. */
  continueRun(id: SlotId): void {
    const found = this.saves.find((s) => s.id === id);
    if (!found || found.result.status !== 'ok') return;
    this.run = found.result.run;
    this.run.build = settlePrimary(this.run);
    this.rivals = null;
    this.slot = id;
    this.saveFailed = false;
    this.undoStack = [];
    this.lastResult = null;
    this.goTo('camp');
  }

  /** Delete a save: an incompatible one, or one the player no longer wants. */
  discardSave(id: SlotId): void {
    if (this.store) deleteSlot(this.store, id);
    this.refreshSaves();
    this.changed();
  }

  goTo(screen: Screen): void {
    this.screen = screen;
    this.changed();
  }

  /** `heirloom` is the id of an heirloom to bring (docs/HEIRLOOM.md); the run gets a copy of it. */
  startRun(classId: string, seed: number, heirloom: number | null = null): void {
    const kept = heirloom === null ? null : this.heirlooms().find((h) => h.id === heirloom);
    this.run = newRun(classId, seed, this.startDifficulty, kept?.item ?? null);
    this.keptHeirloom = null;
    this.rivals = null;
    // A new run gets a slot of its own: the saves of earlier runs stay as they are.
    this.slot = null;
    this.saveFailed = false;
    if (this.store) {
      try {
        this.slot = newSlot(this.store);
      } catch {
        // A full store: the run goes on, the warning says it is not being saved, and camp tries again.
        this.saveFailed = true;
      }
    }
    this.undoStack = [];
    this.lastResult = null;
    this.goTo('camp');
  }

  /**
   * Start a run from the menus: straight into its first map (docs/STREAMLINE.md S1). At map 1 the offers differ in
   * nothing a new character can weigh, so the first plain map is taken; the choice of map starts at map 2.
   */
  beginRun(classId: string, seed: number, heirloom: number | null = null): void {
    this.startRun(classId, seed, heirloom);
    const offers = this.run!.offers;
    const plain = offers.findIndex((o) => o.kind === 'map' && o.type === 'plain');
    this.startMap(Math.max(0, plain));
  }

  /** The difficulty of the next new run. */
  setStartDifficulty(d: Partial<Difficulty>): void {
    this.startDifficulty = clampDifficulty({ ...this.startDifficulty, ...d });
    this.changed();
  }

  /** Change the settings of the run in progress; they apply from the next map, never to one being played (camp only). */
  setDifficulty(d: Partial<Difficulty>): void {
    const run = this.run;
    if (!run || run.phase !== 'camp' || this.screen !== 'camp') return;
    run.difficulty = clampDifficulty({ ...run.difficulty, ...d });
    this.changed();
  }

  /** Debug panel: put a provision (a reprieve, say) in the pouch of the run in progress (camp only). False when it is full. */
  debugGiveProvision(id: ProvisionId): boolean {
    const run = this.run;
    if (!run || this.screen !== 'camp' || !addProvision(run, id)) return false;
    this.changed();
    return true;
  }

  /** Start the next map with one of the offered maps. */
  startMap(offerIdx = 0): void {
    const run = this.run;
    if (!run) return;
    const offer = run.offers[offerIdx] ?? run.offers[0];
    // A Respite is no map: resting passes the level and makes the character whole again, after any crafts (`craftAtRespite`).
    if (offer.kind === 'respite') {
      this.undoStack = [];
      this.lastResult = null;
      restAtRespite(run);
      this.changed();
      return;
    }
    // A stop is taken with `takeStop`, which needs the choice made on its screen.
    if (offer.kind === 'stop') return;
    this.duel = null;
    pruneFound(run);
    this.undoStack = [];
    // What is armed burns now and works until the map ends (docs/WAYSIDE.md 6.1).
    startProvisions(run);
    // A Crawl is three maps in a row: this remembers where it is and what the character carries between them.
    this.crawl =
      offer.type === 'crawl'
        ? {
            offer,
            segment: 0,
            parts: [],
            fired: [],
            build: run.build,
            xp: run.xp,
            start: run.vitals,
          }
        : null;
    const plan = planFor(run, offer);
    this.mapOffer = offer;
    this.descent = null;
    this.knuckleWait = null;
    this.sisterWait = null;
    this.world = createWorld({ plan, build: run.build, xp: run.xp, opts: worldOptsFor(run, plan) });
    this.acc = 0;
    this.screen = 'map';
    this.bus.emit('select', { id: null });
    this.bus.emit('mapStart', { world: this.world });
    this.changed();
  }

  /** Take the stop in a slot with the choice made on its screen: the level passes (docs/WAYSIDE.md 5.1). Final, like a map. */
  takeStop(slot: number, choice: StopChoice): CraftResult {
    const run = this.run;
    if (!run) return { ok: false, reason: 'no run' };
    const res = takeStop(run, slot, choice);
    if (res.ok) this.undoStack = [];
    this.changed();
    return res;
  }

  /**
   * Enter a stop (docs/MAP-ICONS.md 2): from now on it holds the level until it is taken or left. Final, like a map, so the
   * undo history goes.
   */
  enterStop(slot: number): CraftResult {
    const run = this.run;
    if (!run) return { ok: false, reason: 'no run' };
    const res = enterStop(run, slot);
    if (res.ok) this.undoStack = [];
    this.changed();
    return res;
  }

  /** Leave the stop entered in a slot with nothing taken: the level passes. */
  leaveStop(slot: number): CraftResult {
    const run = this.run;
    if (!run) return { ok: false, reason: 'no run' };
    const res = leaveStop(run, slot);
    if (res.ok) this.undoStack = [];
    this.changed();
    return res;
  }

  /**
   * Enter a Respite (docs/STOPS.md, docs/MAP-ICONS.md 2): the crafts it lays out are drawn and kept for the level, and it
   * holds the level until the player rests. Final, like a map, so the undo history goes.
   */
  viewRespite(slot: number): void {
    if (!this.run) return;
    viewRespite(this.run, slot);
    if (waysideOf(this.run).respite?.slot === slot) this.undoStack = [];
    this.changed();
  }

  /** Make one of the crafts a Respite laid out (docs/STOPS.md): final, as any craft is, so the undo history goes. */
  craftAtRespite(slot: number, index: number): CraftResult {
    const run = this.run;
    if (!run) return { ok: false, reason: 'no run' };
    const res = craftAtRespite(run, slot, index);
    if (res.ok) this.undoStack = [];
    this.changed();
    return res;
  }

  /** The player has read a first-use explainer (docs/WAYSIDE.md 9.1): it is not shown again in this run. Not an undoable change. */
  see(id: string): void {
    if (!this.run) return;
    waysideOf(this.run).seen[id] = true;
    this.changed();
  }

  /** Arm or disarm a provision for the next map (docs/WAYSIDE.md 6.1). */
  arm(id: ProvisionId, on: boolean): CraftResult {
    const run = this.run;
    if (!run) return { ok: false, reason: 'no run' };
    const res = on ? armProvision(run, id) : disarmProvision(run, id);
    this.changed();
    return res;
  }

  /** The Abandon button: start the escape timer (the map ends when it runs out). */
  abandonMap(): void {
    if (this.world && requestAbandon(this.world)) this.changed();
  }

  cancelAbandon(): void {
    if (this.world && cancelAbandon(this.world)) this.changed();
  }

  setSpeed(s: number): void {
    this.speed = s;
    this.paused = false;
    this.changed();
  }

  togglePause(): void {
    this.paused = !this.paused;
    this.changed();
  }

  private onFrame(dtMs: number): void {
    const w = this.world;
    if (!w || this.screen !== 'map') return;
    const events: SimEvent[] = [];
    const duel = this.duel;
    let over: DuelEnd | null = null;
    if (!this.paused && w.status === 'running') {
      // Clamp long frames (tab switches) so we never spiral.
      this.acc += Math.min(dtMs / 1000, 0.1) * this.speed;
      let n = 0;
      while (this.acc >= DT && n < 60 && w.status === 'running') {
        stepWorld(w);
        for (const e of w.events) events.push(e);
        this.acc -= DT;
        n++;
        // A duel's end is read after every tick, not once a frame: the map's status goes 'dead' only for side 0, and a frame at
        // 8× steps up to a second, so the fight must stop at the very tick the headless runner stops at (`playDuel`).
        if (duel) {
          over = duelEnd(w, duel.watch);
          if (over) break;
        }
      }
    }
    this.bus.emit('ticked', { world: w, events });
    if (duel) {
      // A duel never reaches `endMap`: the run's map flow (rewards, Crawls, reprieves, telemetry, the save) is not its own.
      if (!over && w.status !== 'running') over = 'time';
      if (over) this.endDuel(w, over);
      return;
    }
    if (this.gallery && w.t > GALLERY_SECONDS) this.galleryGo('next');
    // The Descent's choice, the Knucklebone Man and the Facet Sister wait on the cleared map (docs/DESCENT.md, docs/LOOT.md,
    // docs/FACET-SISTER.md).
    else if (
      w.status !== 'running' &&
      !this.descent?.waiting &&
      !this.knuckleWait &&
      !this.sisterWait
    )
      this.endMap();
  }

  private endMap(): void {
    const w = this.world;
    const run = this.run;
    if (!w || !run) return;
    if (this.gallery) {
      this.galleryGo('next');
      return;
    }
    if (this.showcase) {
      this.nextShowcaseClass();
      return;
    }
    let res = worldResult(w);
    const crawl = this.crawl;
    if (crawl) {
      crawl.parts.push(res);
      // A reprieve that fired in one map of a Crawl does not fire again on the next (the run spends it when the Crawl ends).
      crawl.fired.push(...(res.reprieves ?? []));
      if (res.status === 'cleared' && crawl.segment < CRAWL_SEGMENTS - 1) {
        // The next map of the Crawl, at once: no camp, and the character is as the last map left it.
        crawl.segment++;
        crawl.build = { ...crawl.build, level: res.level };
        crawl.xp = res.xp;
        crawl.start = res.vitals;
        const plan = planFor(run, crawl.offer, crawl.segment);
        this.bus.emit('mapEnd', null);
        this.world = createWorld({
          plan,
          build: crawl.build,
          xp: crawl.xp,
          opts: {
            ...worldOptsFor(run, plan),
            start: crawl.start,
            reprieves: readyReprieves(run, crawl.fired),
          },
        });
        this.acc = 0;
        this.bus.emit('select', { id: null });
        this.bus.emit('mapStart', { world: this.world });
        this.changed();
        return;
      }
      res = combineCrawl(crawl.parts);
      this.crawl = null;
    }
    // The Descent (docs/DESCENT.md): a cleared map with a way down, or a depth just played below one.
    const descent = this.descent;
    if (descent) {
      descent.parts.push(res);
      descent.fired.push(...(res.reprieves ?? []));
      if (res.status === 'cleared') {
        descent.build = { ...descent.build, level: res.level };
        descent.xp = res.xp;
        descent.start = res.vitals;
        const prize = rollPrize(run, descent.offer, descent.depth);
        grantPrize(run, prize);
        descent.dust = prize.dust;
        // The prize is taken for good: an undo in camp must not hand it back.
        this.undoStack = [];
        // The choice waits even at the bottom: its prize is picked there, then the player leaves.
        descent.waiting = true;
        this.changed();
        return;
      }
      res = combineDescent(descent.parts);
      this.descent = null;
    } else if (
      res.status === 'cleared' &&
      w.plan.wayDown &&
      this.mapOffer &&
      holdsWayDown(run.seed, run.map, this.mapOffer)
    ) {
      this.descent = {
        offer: this.mapOffer,
        depth: 0,
        parts: [res],
        fired: [...(res.reprieves ?? [])],
        build: { ...run.build, level: res.level },
        xp: res.xp,
        start: res.vitals,
        waiting: true,
        dust: 0,
      };
      this.changed();
      return;
    }
    // The Knucklebone Man waits on a cleared map that held him, before the way out (docs/LOOT.md).
    if (this.mapOffer && meetKnucklebone(run, res, this.mapOffer)) {
      this.knuckleWait = res;
      // His crafts are final: an undo in camp must not hand back what was paid.
      this.undoStack = [];
      this.changed();
      return;
    }
    // The Facet Sister waits on a cleared map that held her, before the way out (docs/FACET-SISTER.md).
    if (this.mapOffer && meetFacetSister(run, res, this.mapOffer)) {
      this.sisterWait = res;
      // What she sells is final: an undo in camp must not hand back the Dust.
      this.undoStack = [];
      this.changed();
      return;
    }
    this.closeMap(res);
  }

  /** The cleared map's result while the Facet Sister waits on it (docs/FACET-SISTER.md); the HUD shows her. */
  sisterWait: MapResult | null = null;

  /** Leave the Facet Sister: the map closes, and the game goes on to camp. */
  leaveSister(): boolean {
    const run = this.run;
    const res = this.sisterWait;
    if (!run || !res) return false;
    this.sisterWait = null;
    this.closeMap(res);
    return true;
  }

  /** The cleared map's result while the Knucklebone Man waits on it (docs/LOOT.md); the HUD shows him. */
  knuckleWait: MapResult | null = null;

  /** Leave the Knucklebone Man: the map closes, and the game goes on to camp. */
  leaveKnuckle(): boolean {
    const run = this.run;
    const res = this.knuckleWait;
    if (!run || !res) return false;
    this.knuckleWait = null;
    this.closeMap(res);
    return true;
  }

  /** The map (and any Crawl or Descent) is over: the run takes its result, and the game goes to camp or the end. */
  private closeMap(res: MapResult): void {
    const run = this.run!;
    this.lastResult = res;
    finishMap(run, res);
    // A level gained can change which skill is strongest; a primary the game picked is picked again.
    if (run.phase === 'camp') run.build = settlePrimary(run);
    if (run.phase !== 'camp') this.onRunEnd?.(run, res);
    this.world = null;
    this.bus.emit('mapEnd', null);
    // A run that ended in death or victory leaves no save behind.
    if (run.phase !== 'camp' && this.store && this.slot !== null) {
      deleteSlot(this.store, this.slot);
      this.slot = null;
      this.refreshSaves();
    }
    this.goTo(run.phase === 'dead' ? 'summary' : run.phase === 'victory' ? 'victory' : 'camp');
  }

  /** The offer of the map being played. */
  private mapOffer: MapOffer | null = null;

  /**
   * The Descent being made (docs/DESCENT.md): the depth just cleared (0 the map), the results so far, what the character
   * carries down, and whether the choice is waiting. Read by the HUD's choice.
   */
  descent: {
    offer: MapOffer;
    depth: number;
    parts: MapResult[];
    fired: string[];
    build: Build;
    xp: number;
    start: Vitals;
    waiting: boolean;
    /** The Bone Dust the depth just cleared paid. */
    dust: number;
  } | null = null;

  /** Go down to the next depth (docs/DESCENT.md): the prize of the last must be taken first. */
  descend(): boolean {
    const run = this.run;
    const d = this.descent;
    if (!run || !d?.waiting || run.reward || !deeper(d.depth)) return false;
    d.depth++;
    d.waiting = false;
    d.dust = 0;
    const plan = depthPlan(run, d.offer, d.depth);
    this.bus.emit('mapEnd', null);
    this.world = createWorld({
      plan,
      build: d.build,
      xp: d.xp,
      opts: { ...worldOptsFor(run, plan), start: d.start, reprieves: readyReprieves(run, d.fired) },
    });
    this.acc = 0;
    this.bus.emit('select', { id: null });
    this.bus.emit('mapStart', { world: this.world });
    this.changed();
    return true;
  }

  /** Leave the Descent with what it paid: the map and the depths below it end as one (the prize of the last must be taken). */
  leaveDescent(): boolean {
    const run = this.run;
    const d = this.descent;
    if (!run || !d?.waiting || run.reward) return false;
    this.descent = null;
    this.closeMap(combineDescent(d.parts));
    return true;
  }

  /** Take a card of a depth's prize (or pass on it): final, like a craft. */
  takePrize(uid: number | null): boolean {
    const run = this.run;
    if (!run || !this.descent?.waiting) return false;
    const ok = takeReward(run, uid);
    this.undoStack = [];
    this.changed();
    return ok;
  }

  /** The Crawl being played, if any (docs/MAPS.md 9.2). */
  private crawl: {
    offer: MapOffer;
    segment: number;
    parts: MapResult[];
    /** The reprieves that have fired on its maps so far. */
    fired: string[];
    build: Build;
    xp: number;
    start: Vitals;
  } | null = null;

  private undoStack: string[] = [];

  /** The parts of a run a camp change can touch (undo snapshots). */
  private snapshot(run: RunState): string {
    const { build, inventory, nextUid, bonusPoints, refundPoints, reward } = run;
    const discarded = run.discarded ?? [];
    const { currency, dust, tablets, wayside } = run;
    return JSON.stringify({
      build,
      inventory,
      discarded,
      nextUid,
      bonusPoints,
      refundPoints,
      reward,
      // The pick waiting behind it (a boss's relics): an undo of the first pick brings the second back behind it.
      nextReward: run.nextReward ?? null,
      currency,
      dust,
      tablets,
      wayside: wayside ?? null,
    });
  }

  /** Apply a change to the run in camp and notify the UI. Changes can be undone. */
  act<T>(fn: (run: RunState) => T): T | undefined {
    if (!this.run) return undefined;
    const before = this.snapshot(this.run);
    const r = fn(this.run);
    // With no skill starred by the player, the strongest one socketed is the primary (docs/NEWPLAYER.md N4).
    this.run.build = settlePrimary(this.run);
    if (this.snapshot(this.run) !== before) {
      this.undoStack.push(before);
      if (this.undoStack.length > 40) this.undoStack.shift();
    }
    this.changed();
    return r;
  }

  /**
   * A craft or a salvage. It clears the undo history (EXPANSION 8.4): crafting is final, and an undo
   * could otherwise turn a draw into a free retry.
   */
  craft<T>(fn: (run: RunState) => T): T | undefined {
    if (!this.run) return undefined;
    const r = fn(this.run);
    this.undoStack = [];
    this.changed();
    return r;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  /** How many camp changes can be undone: a screen's "what just happened" line is current while this has not moved. */
  get undoDepth(): number {
    return this.undoStack.length;
  }

  /** Revert the last camp change (equip, socket, passive point, reward pick ...). */
  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev || !this.run) return false;
    Object.assign(this.run, JSON.parse(prev));
    this.changed();
    return true;
  }

  /** The raw saved run of a slot (for bug reports), or null. */
  exportSave(id: SlotId): string | null {
    return this.store ? savedJson(this.store, slotKey(id)) : null;
  }

  /** Leave the run (it stays saved) and return to the title screen. */
  quit(): void {
    if (this.world) this.bus.emit('mapEnd', null);
    this.world = null;
    this.duel = null;
    this.lastDuel = null;
    this.crawl = null;
    this.descent = null;
    this.knuckleWait = null;
    this.sisterWait = null;
    this.run = null;
    this.rivals = null;
    this.slot = null;
    this.saveFailed = false;
    this.refreshSaves();
    this.goTo('title');
  }

  /** Abandon the current run entirely (deletes its save; the others stay). */
  abandon(): void {
    if (this.store && this.slot !== null) deleteSlot(this.store, this.slot);
    this.slot = null;
    this.quit();
  }
}
