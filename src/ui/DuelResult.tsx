import { classDef } from '../data/classes';
import type { Build } from '../data/types';
import type { Controller, DuelOutcome, RivalOutcome } from '../run/controller';
import { DUEL_STALL_TIME } from '../sim/duel';
import { MapReportView } from './MapReport';
import { RelicRow } from './RelicRow';

/** A side's relics on a porphyry plaque under its name (docs/RELIC-ART.md); nothing when it holds none. */
function relics(b: Build) {
  if (!Object.values(b.relics ?? {}).some((n) => (n ?? 0) > 0)) return null;
  return (
    <div class="duel-relics" data-paint="panel" data-thin data-field="porphyry">
      <RelicRow relics={b.relics} />
    </div>
  );
}

/** Who won and how, as a headline (side 0 is the viewer's). */
function headline(o: DuelOutcome): string {
  const { winner, how } = o.result;
  if (winner === 0) return how === 'time' ? 'Victory on time: fewer reprieves used' : 'Victory';
  if (winner === 1) return how === 'time' ? 'Defeat on time: more reprieves used' : 'Defeat';
  if (how === 'time') return 'A draw: time ran out';
  if (how === 'stall') return `A draw: nobody landed a blow for ${DUEL_STALL_TIME} s`;
  return 'A draw: both fell';
}

/**
 * What the fight against a rival counted for, in a few words: "Rated" once the server has the report (with the player's rating
 * before and after when it is known), "Practice" for every fight after the first, and why when a rated fight did not count.
 */
function standing(r: RivalOutcome): string {
  if (!r.rated) return 'Practice';
  switch (r.report) {
    case 'sending':
      return 'Rating…';
    case 'rated':
      return r.rating ? `Rated · ${r.rating.before} → ${r.rating.after}` : 'Rated';
    case 'already':
      return 'Rated';
    case 'refused':
      return `Unrated: ${r.message ?? 'refused'}`;
    default:
      return 'Unrated: offline';
  }
}

/**
 * The end of a duel (docs/DUEL.md 5): who won and how, the time, and what each side dealt (by skill) and took (by source), then
 * Again (the same two characters on a new seed) and Back. A fight against a rival says whether it was rated, and offers Another
 * rival (the cards it came from); its Back is the run's summary.
 */
export function DuelResultView({ c }: { c: Controller }) {
  const o = c.lastDuel;
  const d = c.duel;
  if (!o || !d) return null;
  const { result, names } = o;
  const survivor = result.winner === null ? null : result.winner;
  const classes = [classDef(d.a.classId).name, classDef(d.b.classId).name];
  const title = (i: 0 | 1): string =>
    i === 0
      ? `You (${classes[0]})`
      : names[1] === classes[1]
        ? names[1]
        : `${names[1]} (${classes[1]})`;
  return (
    <div class="screen summary duel-result">
      <h2>{headline(o)}</h2>
      <p class="sum-who" data-paint="panel" data-thin>
        {result.time.toFixed(1)} s
        {survivor !== null &&
          ` · ${survivor === 0 ? 'you' : names[1]} left with ${Math.round(result.sides[survivor].lifeLeft * 100)}% of ${survivor === 0 ? 'your' : 'its'} life`}
      </p>
      {d.stop && result.winner !== 0 && <p class="sum-who">You live. Only the level is spent.</p>}
      {result.sides[0].reprievesHeld > 0 && (
        <p class="sum-who duel-reprieves" data-paint="panel" data-thin>
          Reprieves used: you {result.sides[0].reprieves} of {result.sides[0].reprievesHeld} ·{' '}
          {names[1]} {result.sides[1].reprieves} of {result.sides[1].reprievesHeld}
        </p>
      )}
      {o.rival && (
        <p class="duel-standing" data-paint="panel" data-thin>
          {standing(o.rival)}
        </p>
      )}
      <div class="menu row">
        {!d.stop && (
          <button class="btn primary" onClick={() => c.againDuel()}>
            Again
          </button>
        )}
        {d.rival && (
          <button class="btn" onClick={() => c.leaveDuel('rivals')}>
            Another rival
          </button>
        )}
        <button class="btn" onClick={() => c.leaveDuel(d.rival?.home)}>
          Back
        </button>
      </div>
      <div class="duel-sides">
        <MapReportView r={o.reports[0]} title={title(0)} who="you" under={relics(d.a)} />
        <MapReportView r={o.reports[1]} title={title(1)} who={names[1]} under={relics(d.b)} />
      </div>
    </div>
  );
}
