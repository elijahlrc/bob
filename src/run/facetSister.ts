import { ALL_GEMS, gemDef, type GemDef } from '../data/gems';
import { SISTER_BASE, SISTER_MEET_STEP, SISTER_RUN_STEP, SISTER_TAKE } from '../data/facetSister';
import { priceAt } from '../data/sale';
import { gemStart } from '../calc/gems';
import { noteFound } from './found';
import { holdsFacetSister, type MapOffer } from './offers';
import { uidSource, type RunState } from './run';
import type { MapResult } from '../sim/runMap';

/**
 * The Facet Sister in maps (docs/FACET-SISTER.md): met on a cleared map that holds her, before the way out. The Commission:
 * every gem open at the character's level, bought with Bone Dust, up to three a meeting, each dearer than the last, her
 * prices rising with every gem she has sold this run. `run.sister` holds the meeting: the map it is on, the character's level
 * after the map (which gems are open) and the gems sold, in order (the map's record takes them).
 */
export type SisterMeeting = { at: number; level: number; sold: string[] };

/** A cleared map that held her (the controller, before the map closes): the meeting opens. False when it did not hold her. */
export function meetFacetSister(run: RunState, res: MapResult, offer: MapOffer): boolean {
  if (res.status !== 'cleared' || !holdsFacetSister(run.seed, run.map, offer)) return false;
  run.sister = { at: run.map, level: res.level, sold: [] };
  return true;
}

/** The meeting open now, if any. */
export function sisterMeeting(run: RunState): SisterMeeting | null {
  const s = run.sister;
  return s && s.at === run.map && run.phase === 'camp' ? s : null;
}

/** The attribute colour of a gem, as her painting has them: 0 strength, 1 dexterity, 2 intelligence (a hybrid's first). */
export function gemHue(gemId: string): 0 | 1 | 2 {
  const a = gemDef(gemId).attr;
  return a.startsWith('str') ? 0 : a.startsWith('dex') ? 1 : 2;
}

/** Every gem she offers: all that the character's level opens, by attribute and then by name. */
export function sisterGems(run: RunState): GemDef[] {
  const level = run.sister?.level ?? run.build.level;
  return ALL_GEMS.filter((g) => gemStart(g) <= level).sort(
    (a, b) => gemHue(a.id) - gemHue(b.id) || a.name.localeCompare(b.name),
  );
}

/** Gems she sold on earlier maps of the run. */
const soldBefore = (run: RunState): number =>
  run.history.reduce((n, h) => n + (h.sister?.length ?? 0), 0);

/** What the next gem costs: dearer for each sold this meeting, and for each sold earlier in the run. */
export function sisterPrice(run: RunState): number {
  const nth = run.sister?.sold.length ?? 0;
  return priceAt(
    SISTER_BASE * (1 + SISTER_MEET_STEP * nth) * (1 + SISTER_RUN_STEP * soldBefore(run)),
    run.map,
  );
}

/** How many more she will sell this meeting. */
export const sisterLeft = (run: RunState): number =>
  Math.max(0, SISTER_TAKE - (run.sister?.sold.length ?? 0));

/** Why a gem cannot be bought now (null: it can). */
export function sisterProblem(run: RunState, gemId: string): string | null {
  if (!sisterMeeting(run)) return 'She is gone';
  if (!sisterLeft(run)) return `She gives ${SISTER_TAKE} a meeting`;
  if (!sisterGems(run).some((g) => g.id === gemId)) return 'Your level does not open that gem';
  const cost = sisterPrice(run);
  if (run.dust < cost) return `It costs ${cost} Bone Dust`;
  return null;
}

/** Buy a gem: the Dust goes, the gem goes to the bag, and the meeting counts it. */
export function sisterBuy(
  run: RunState,
  gemId: string,
): { ok: true; uid: number } | { ok: false; reason: string } {
  const why = sisterProblem(run, gemId);
  if (why) return { ok: false, reason: why };
  run.dust -= sisterPrice(run);
  const g = { kind: 'gem' as const, uid: uidSource(run)(), gemId };
  run.inventory.push(g);
  noteFound(run, g);
  run.sister!.sold.push(gemId);
  return { ok: true, uid: g.uid };
}
