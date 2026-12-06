import { EQUIP_SLOTS, type Build } from '../data/types';
import { wornHeirloom } from './heirloom';
import type { MapResult } from '../sim/runMap';
import { buildSignature } from './metrics';
import type { RunState } from './run';

/**
 * What is sent when a run ends (docs/TELEMETRY.md): game facts only, no save, no text a player typed and no identifier of
 * a person. The columns are the ones worth grouping by; the rest of what is known goes in `details`, so a field added
 * later needs no change to the table.
 */
export type RunRecord = {
  outcome: 'died' | 'won';
  class_id: string;
  /** The character's level, the map (floor) the run ended on, and the level of the monsters there. */
  level: number;
  map: number;
  area_level: number | null;
  map_type: string | null;
  theme: string | null;
  affixes: string[];
  killer: string | null;
  killer_type: string | null;
  killer_rarity: string | null;
  killer_mods: string[];
  /** The run's seed (it makes the run replayable; it says nothing about the player). */
  seed: number;
  game_version: string;
  details: Record<string, unknown>;
};

const MAX_TEXT = 64;
const MAX_LIST = 12;
/** A monster's name in a hit of the death record: shorter, so the hits fit. */
const HIT_TEXT = 24;
/** The room for `details` in characters of JSON: the table refuses a row whose `details` is 4096 bytes or more as jsonb, which is about 1.45 times the compact JSON for rows of short arrays (measured). */
export const DETAILS_ROOM = 2600;

const text = (s: string | undefined | null): string | null => (s ? s.slice(0, MAX_TEXT) : null);
const list = (xs: readonly string[] | undefined): string[] =>
  (xs ?? []).slice(0, MAX_LIST).map((x) => x.slice(0, MAX_TEXT));

/** What the character wears: per slot, the rarity, the item level, and the gems socketed (docs/TELEMETRY.md). */
function gearOf(build: Build): string[] {
  return EQUIP_SLOTS.flatMap((slot) => {
    const it = build.equipment[slot];
    if (!it) return [];
    const gems = it.sockets.filter((g) => g !== null).map((g) => g.gemId);
    return [`${slot}|${it.rarity[0]}${it.ilvl}|${gems.join('+')}`.slice(0, 120)];
  });
}

/**
 * Keep `details` within the room the table allows (a record the table refuses is lost whole): drop the least useful first, the
 * oldest hits last.
 */
function fit(details: Record<string, unknown>): void {
  const size = () => JSON.stringify(details).length;
  for (const key of ['strat', 'gear', 'stops', 'sisters', 'knuckles', 'descents'])
    if (size() > DETAILS_ROOM) delete details[key];
  const hits = details.hits as unknown[] | undefined;
  while (hits && hits.length > 1 && size() > DETAILS_ROOM) hits.shift();
}

/** The room for the line of levels passed without a map, in characters. */
const STOPS_TEXT = 600;

/**
 * The levels passed without a map, in a line (docs/STOPS.md, step 1): `12r` a Respite, `12r2` one with two crafts, `15:shrine` a
 * stop, `22:knucklebone3` one with three throws. Null when there were none.
 */
export function levelsWithoutMap(run: RunState): string | null {
  const out = run.history
    .filter((h) => h.status === 'respite' || h.status === 'stop')
    .map(
      (h) => `${h.map}${h.status === 'respite' ? 'r' : `:${h.stop}`}${h.crafts ? h.crafts : ''}`,
    );
  return out.length ? out.join(' ').slice(0, STOPS_TEXT) : null;
}

/**
 * The ways down found and how deep each went (docs/DESCENT.md), in a line: `14d0` a way down left at once, `14d3` three depths
 * cleared below level 14, `14d3x` death below it. Null when none was found.
 */
export function descentsOf(run: RunState): string | null {
  const out = run.history
    .filter((h) => h.depth !== undefined)
    .map((h) => `${h.map}d${h.depth}${h.status === 'dead' ? 'x' : ''}`);
  return out.length ? out.join(' ').slice(0, STOPS_TEXT) : null;
}

/**
 * The Knucklebone Man met at the end of a map (docs/LOOT.md), in a line: `14k0` met and left alone, `14k2` two crafts made
 * after map 14. Null when he was never met.
 */
export function knucklesOf(run: RunState): string | null {
  const out = run.history
    .filter((h) => h.knuckle !== undefined)
    .map((h) => `${h.map}k${h.knuckle}`);
  return out.length ? out.join(' ').slice(0, STOPS_TEXT) : null;
}

/**
 * The Facet Sister met at the end of a map (docs/FACET-SISTER.md), in a line: `14s0` met and nothing bought, `14s:a,b` the
 * gems bought after map 14, by id. Null when she was never met.
 */
export function sistersOf(run: RunState): string | null {
  const out = run.history
    .filter((h) => h.sister !== undefined)
    .map((h) => (h.sister!.length ? `${h.map}s:${h.sister!.join(',')}` : `${h.map}s0`));
  return out.length ? out.join(' ').slice(0, STOPS_TEXT) : null;
}

/** The record of a run that has just ended (`run.phase` is 'dead' or 'victory'), from the result of its last map. */
export function runRecord(run: RunState, res: MapResult, version: string): RunRecord {
  const recap = run.phase === 'dead' ? run.lastRecap : undefined;
  const seconds = run.history.reduce((s, h) => s + h.time, 0);
  const details: Record<string, unknown> = {
    difficulty: run.difficulty,
    maps_played: run.history.length,
    seconds: Math.round(seconds),
    kills: run.history.reduce((s, h) => s + h.kills, 0),
    passives: run.build.allocated.length,
    build: buildSignature(run.build),
    map_status: res.status,
  };
  // The run started with an heirloom (docs/HEIRLOOM.md), still worn at the end or not: in `details`, so the table needs no
  // new column.
  if (run.heirloom) details.heirloom = wornHeirloom(run.build) ? 'worn' : 'carried';
  details.gear = gearOf(run.build);
  const stops = levelsWithoutMap(run);
  if (stops) details.stops = stops;
  const descents = descentsOf(run);
  if (descents) details.descents = descents;
  const knuckles = knucklesOf(run);
  if (knuckles) details.knuckles = knuckles;
  const sisters = sistersOf(run);
  if (sisters) details.sisters = sisters;
  const strat = run.build.strategy;
  if (strat)
    details.strat = [
      strat.target ?? '',
      strat.spacing ?? '',
      strat.lifeFlask ?? '',
      strat.utilityFlask ?? '',
    ];
  if (recap) {
    details.max_life = Math.round(recap.maxLife);
    details.max_es = Math.round(recap.maxEs);
    details.res = recap.res;
    details.max_res = recap.maxRes;
    details.ailments = list(recap.ailments);
    details.seconds_on_map = Math.round(recap.time);
    details.hits = recap.hits?.map((h) => [
      Math.round(h.ago * 10),
      h.name.slice(0, HIT_TEXT),
      (h.via ?? '').slice(0, HIT_TEXT),
      h.rarity,
      h.dtype,
      Math.round(h.amount),
      Math.round(h.hp),
    ]);
    if (recap.vitals)
      details.vit = [recap.vitals.life, recap.vitals.es, recap.vitals.mana].map(Math.round);
    if (recap.defence) {
      const d = recap.defence;
      details.def = {
        arm: d.armour,
        eva: d.evasion,
        blk: [Math.round(d.blockAttack * 100), Math.round(d.blockSpell * 100)],
        pr: Math.round(d.physReduction * 100),
        reg: Math.round(d.lifeRegen),
        ms: Math.round(d.movement),
      };
    }
    if (recap.flasks)
      details.flasks = recap.flasks.map((f) => [
        f.kind,
        Math.round(f.charges),
        f.max,
        f.active ? 1 : 0,
        f.uses,
      ]);
    if (recap.near)
      details.near = [recap.near.all, recap.near.magic, recap.near.rare, recap.near.boss];
  }
  fit(details);
  return {
    outcome: run.phase === 'victory' ? 'won' : 'died',
    class_id: run.classId,
    level: run.build.level,
    map: run.map,
    area_level: recap?.areaLevel ?? res.areaLevel ?? null,
    map_type: text(recap?.mapType ?? res.type),
    theme: text(recap?.themeId),
    affixes: list(recap?.affixes),
    killer: text(recap?.killer),
    killer_type: text(recap?.killerType),
    killer_rarity: text(recap?.killerRarity),
    killer_mods: list(recap?.killerMods),
    seed: run.seed,
    game_version: version.slice(0, MAX_TEXT),
    details,
  };
}

/**
 * Where records go: a Supabase project whose tables `runs` (real players) and `sim_runs` (the dev server and the bot sim)
 * let the public key insert rows and nothing else (docs/TELEMETRY.md). The key is the "publishable" one, which is meant to
 * be public; the secret key must never be in the repo.
 */
export type Sink = { url: string; key: string };

export const SINK: Sink = {
  url: 'https://rqehhconrbuxewrhqjnw.supabase.co',
  key: 'sb_publishable_mcqUSx6wYO-jZ6rkZx3XNg_8Ej144pW',
};

/** What a record from the dev server or a bot adds: where it came from and which batch of runs it belongs to. */
export type SimRecord = RunRecord & { source: string; batch: string };

export function simRecord(r: RunRecord, source: string, batch: string): SimRecord {
  return { ...r, source: source.slice(0, MAX_TEXT), batch: batch.slice(0, MAX_TEXT) };
}

export type Fetch = (url: string, init: Record<string, unknown>) => Promise<{ ok: boolean }>;

/**
 * Post records to a table in one request. Fire and forget: it resolves to whether the server took them and never throws, so
 * a blocked or offline request cannot disturb the game or a sim. `fetchFn` is injected so this stays testable and the run
 * layer stays free of the DOM.
 */
export async function postRecords(
  fetchFn: Fetch,
  sink: Sink,
  table: 'runs' | 'sim_runs' | 'rivals',
  records: readonly object[],
): Promise<boolean> {
  if (!records.length) return true;
  try {
    const res = await fetchFn(`${sink.url.replace(/\/+$/, '')}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: sink.key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(records),
      keepalive: records.length === 1,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Post the record of a real player's run. */
export function postRecord(fetchFn: Fetch, sink: Sink, record: RunRecord): Promise<boolean> {
  return postRecords(fetchFn, sink, 'runs', [record]);
}
