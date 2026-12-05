/**
 * How often a round of tremors lands on the character (docs/DESCENT.md), by class and movement speed, and how often one was marked
 * under it at all ("under"; the sizes and causes are of those rounds, plus "walkedIn" for a round struck from clear ground): a depth with tremors
 * alone, played in god mode by a character with the strong kit of the rival bots (scripts/strongkit.ts) so every round is counted. A round lands when a blast strikes the character; it is also counted
 * by the size of the blast under the character (small, middling, large thirds of the range), and by why: out (escaped), late
 * (moved, still struck), busy (in an action all the warning), stuck (free but did not move), rest (its dodge spent,
 * DODGE_REST). `TRACE=<class>:<seed>` prints that floor's rounds tick by tick (the gap is the distance outside the blast).
 *
 *   npx tsx scripts/tremors.ts [--warn 1.2,1.4] [--speed 0,15,30] [--seeds 40] [--every 7] [--classes vanguard,strider] [--rmin 1] [--rmax 2.2] [--blasts 5]
 */
import { DT } from '../src/data/constants';
import { DANGER } from '../src/data/descent';
import { MAP_AFFIXES } from '../src/data/mapAffixes';
import { mod } from '../src/mods/types';
import { depthPlan } from '../src/run/descent';
import { holdsWayDown, makeOffer, type MapOffer } from '../src/run/offers';
import { newRun, setMap, worldOptsFor, type RunState } from '../src/run/run';
import type { GroundEffect } from '../src/sim/types';
import { createWorld, stepWorld } from '../src/sim/world';
import { botCamp } from '../src/run/bot';
import { giveStrongKit } from './strongkit';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : def;
};
const warns = arg('warn', String(DANGER.tremorWarn)).split(',').map(Number);
const speeds = arg('speed', '0,15,30').split(',').map(Number);
const seeds = Number(arg('seeds', '40'));
const every = Number(arg('every', String(DANGER.tremorEvery)));
const classes = arg('classes', 'vanguard,strider,mystic,reaver').split(',');
const SECONDS = 90;

const danger = DANGER as { -readonly [K in keyof typeof DANGER]: number };
danger.tremorEvery = every;
danger.tremorRadiusMin = Number(arg('rmin', String(DANGER.tremorRadiusMin)));
danger.tremorRadiusMax = Number(arg('rmax', String(DANGER.tremorRadiusMax)));
danger.tremorBlasts = Number(arg('blasts', String(DANGER.tremorBlasts)));

// A hidden affix of more movement speed for the character, one per speed asked for.
for (const v of speeds)
  MAP_AFFIXES.push({
    id: `zzSpeed${v}`,
    name: 'speed',
    text: '',
    playerMods: [mod('moveSpeed', 'inc', v)],
    reward: {},
    chalkOnly: true,
    fixed: true,
  });

function wayDown(run: RunState): MapOffer {
  for (let map = 6; map < 200; map++) {
    if (map % 10 === 0) continue;
    for (let slot = 0; slot < 3; slot++) {
      const o = makeOffer(run.seed, map, slot, 'ashenCrypt', 0);
      if (holdsWayDown(run.seed, map, o)) {
        setMap(run, map);
        return o;
      }
    }
  }
  throw new Error('no way down');
}

const lo = DANGER.tremorRadiusMin;
const third = (DANGER.tremorRadiusMax - lo) / 3;
const band = (r: number) => Math.min(2, Math.floor((r - lo) / third));

for (const warn of warns) {
  danger.tremorWarn = warn;
  console.log(
    `\nwarning ${warn} s, blasts ${lo}..${DANGER.tremorRadiusMax} tiles, a round every ${every} s`,
  );
  console.log(
    'class      speed  moveSpd  rounds  per  landed  under  landed-when-under: small  middle  large',
  );
  for (const cls of classes)
    for (const v of speeds) {
      let rounds = 0;
      let landed = 0;
      let covered = 0;
      let blastsMarked = 0;
      let marked = 0;
      const byBand = [0, 0, 0].map(() => ({ n: 0, hit: 0 }));
      let moveSpeed = 0;
      const why_: Record<string, number> = {};
      for (let seed = 1; seed <= seeds; seed++) {
        const run = newRun(cls as never, seed);
        const o = wayDown(run);
        run.build.level = Math.max(run.build.level, o.areaLevel + 2);
        giveStrongKit(run);
        botCamp(run);
        const plan = depthPlan(run, o, 2);
        plan.depth = { ...plan.depth!, dangers: [{ id: 'tremors', power: 1 }] };
        plan.affixes = [...plan.affixes, `zzSpeed${v}`];
        const w = createWorld({
          plan,
          build: run.build,
          xp: 0,
          opts: { ...worldOptsFor(run, plan), godMode: true },
        });
        const p = w.sides[0].player;
        moveSpeed = p.def.moveSpeed;
        // Each round: the blast under the character when marked, and whether the sim struck the character with a tremor.
        const live = new Map<number, { e: GroundEffect; round: number }>();
        type Round = {
          radius: number;
          hit: boolean;
          x: number;
          y: number;
          rest: boolean;
          free: number;
          moved: number;
          under: GroundEffect;
          covered: boolean;
          action: unknown;
          newAction: boolean;
          wasOut: boolean;
        };
        const roundOf: Round[] = [];
        const seen = new WeakSet<object>();
        const trace = process.env.TRACE === `${cls}:${seed}`;
        for (let i = 0; i < SECONDS / DT && w.status === 'running'; i++) {
          const before = new Set(w.effects.map((e) => e.id));
          stepWorld(w);
          const fresh = w.effects.filter((e) => e.label === 'Tremor' && !before.has(e.id));
          if (fresh.length) {
            const covering = fresh.find((e) => Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.r);
            const under = covering ?? fresh[0]!;
            roundOf.push({
              radius: under.radius,
              hit: false,
              x: p.x,
              y: p.y,
              rest: w.sides[0].ai.dodgeRest > 0,
              free: 0,
              moved: 0,
              under,
              covered: !!covering,
              action: p.action,
              newAction: false,
              wasOut: false,
            });
            blastsMarked += fresh.length;
            marked++;
            for (const e of fresh) live.set(e.id, { e, round: roundOf.length - 1 });
          }
          const cur = roundOf[roundOf.length - 1];
          if (cur && live.size) {
            if (!p.action) cur.free += DT;
            if (p.action && p.action !== cur.action) cur.newAction = true;
            cur.action = p.action;
            if (
              !cur.hit &&
              Math.hypot(p.x - cur.under.x, p.y - cur.under.y) > cur.under.radius + p.r
            )
              cur.wasOut = true;
            cur.moved = Math.max(cur.moved, Math.hypot(p.x - cur.x, p.y - cur.y));
            if (trace && i % 3 === 0)
              console.log(
                `  r${roundOf.length} t ${cur.under.t.toFixed(2)} gap ${(Math.hypot(p.x - cur.under.x, p.y - cur.under.y) - cur.under.radius - p.r).toFixed(2)} ${p.action ? p.action.profile.skill.id : '-'}`,
              );
          }
          for (const entry of w.sides[0].dmgLog) {
            if (seen.has(entry)) continue;
            seen.add(entry);
            if (entry.name === 'Tremor' && cur) cur.hit = true;
          }
          for (const id of [...live.keys()])
            if (!w.effects.some((e) => e.id === id)) live.delete(id);
        }
        for (const r of roundOf) {
          if (live.size && r === roundOf[roundOf.length - 1]) continue;
          if (!r.covered) {
            // Not under a blast when it was marked: struck only by walking into one.
            why_[r.hit ? 'walkedIn' : 'clear'] = (why_[r.hit ? 'walkedIn' : 'clear'] ?? 0) + 1;
            rounds++;
            if (r.hit) landed++;
            continue;
          }
          covered++;
          // swing: one action held all the warning; fought: free, but started a blow rather than leave; back: got out of
          // the blast and was struck after all; late: still walking out when it landed; stuck: free, did not move.
          const why = !r.hit
            ? 'out'
            : r.rest
              ? 'rest'
              : r.wasOut
                ? 'back'
                : r.free < DT && !r.newAction
                  ? 'swing'
                  : r.moved >= 0.3
                    ? 'late'
                    : r.newAction
                      ? 'fought'
                      : 'stuck';
          why_[why] = (why_[why] ?? 0) + 1;
          rounds++;
          if (r.hit) landed++;
          const b = byBand[band(r.radius)]!;
          b.n++;
          if (r.hit) b.hit++;
        }
      }
      const pc = (a: number, n: number) => (n ? `${Math.round((100 * a) / n)}%` : '-').padStart(6);
      console.log(
        `${cls.padEnd(10)} ${`+${v}%`.padStart(5)}  ${moveSpeed.toFixed(2).padStart(7)}  ${String(rounds).padStart(6)} ${(blastsMarked / Math.max(1, marked)).toFixed(1).padStart(4)}  ${pc(landed, rounds)} ${pc(covered, rounds)}  ${byBand.map((b) => pc(b.hit, b.n)).join('  ')}   ${Object.entries(
          why_,
        )
          .map(([k, n]) => `${k} ${n}`)
          .join(', ')}`,
      );
    }
}
