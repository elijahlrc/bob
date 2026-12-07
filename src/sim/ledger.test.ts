import { describe, expect, it } from 'vitest';
import { newRun, planFor } from '../run/run';
import { buildReport, combineReports, gainFlaskCharges } from './ledger';
import { createWorld } from './world';

function world() {
  const run = newRun('vanguard', 3);
  const plan = planFor(run, run.offers[0]);
  return createWorld({ plan, build: run.build, xp: 0 });
}

describe('flask charges on the map report', () => {
  it('counts what the flasks gained by source, never past their maximum', () => {
    const w = world();
    const s = w.sides[0];
    const f = s.flasks[0];
    f.charges = f.spec.maxCharges - 3;
    gainFlaskCharges(s, f, [['The Thirsting Cup', 2]]);
    // One charge of room left: shared by what each source put in.
    gainFlaskCharges(s, f, [
      ['Flask charges on kill', 3],
      ['Mark of Plenty', 1],
    ]);
    const r = buildReport(w, s);
    const of = (name: string) => r.flaskGains?.find((x) => x.name === name)?.charges ?? 0;
    expect(of('The Thirsting Cup')).toBeCloseTo(2, 6);
    expect(of('Flask charges on kill')).toBeCloseTo(0.75, 6);
    expect(of('Mark of Plenty')).toBeCloseTo(0.25, 6);
    expect(f.charges).toBe(f.spec.maxCharges);
    const both = combineReports([r, r]).flaskGains;
    expect(both?.find((x) => x.name === 'The Thirsting Cup')?.charges).toBeCloseTo(4, 6);
  });

  it('gives no more than the total asked, when a source takes away', () => {
    const w = world();
    const s = w.sides[0];
    const f = s.flasks[0];
    f.charges = 0;
    gainFlaskCharges(
      s,
      f,
      [
        ['Flask charges on kill', -0.5],
        ['Flasks of Gleaning', 1],
      ],
      0.5,
    );
    expect(f.charges).toBeCloseTo(0.5, 6);
    expect(buildReport(w, s).flaskGains).toEqual([{ name: 'Flasks of Gleaning', charges: 0.5 }]);
  });
});
