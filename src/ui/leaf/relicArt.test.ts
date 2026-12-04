import { describe, expect, it } from 'vitest';
import { RUN_REWARDS } from '../../data/runRewards';
import { DRAWN } from './relicArt';

// docs/RELIC-ART.md, step 5: a relic cannot ship without its picture.
describe('relic art', () => {
  it('draws every relic, and nothing that is not one', () => {
    const ids = RUN_REWARDS.map((r) => r.id).sort();
    expect([...DRAWN].sort()).toEqual(ids);
  });
});
