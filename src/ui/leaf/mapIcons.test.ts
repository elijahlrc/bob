import { describe, expect, it } from 'vitest';
import { DENSITIES } from '../../data/density';
import { MAP_AFFIXES } from '../../data/mapAffixes';
import { MAP_TYPES } from '../../data/mapTypes';
import { GLYPHS, MAP_KINDS, MONSTER, PLAYER } from './mapIcons';

// docs/MAP-ICONS.md, step 5: nothing a map's card can show ships without its icon.
describe('map icons', () => {
  it('draws every offered map type and every spread but the plain ones', () => {
    for (const t of MAP_TYPES)
      if (t.id !== 'plain' && t.id !== 'collapse' && t.id !== 'depth')
        expect(MAP_KINDS[t.id], t.id).toBeTypeOf('function');
    for (const d of DENSITIES)
      if (d.id !== 'standard') expect(MAP_KINDS[d.id], d.id).toBeTypeOf('function');
    expect(MAP_KINDS.knucklebone).toBeTypeOf('function');
  });

  it('draws every modifier that can roll, once, on the monsters or on the player', () => {
    const rollable = MAP_AFFIXES.filter((a) => !a.chalkOnly).map((a) => a.id);
    expect([...Object.keys(MONSTER), ...Object.keys(PLAYER)].sort()).toEqual(rollable.sort());
    for (const id of Object.keys(PLAYER)) expect(MONSTER[id], id).toBeUndefined();
  });

  it('draws every spoil and foe', () => {
    for (const id of ['quantity', 'rarity', 'experience', 'chest', 'prize'])
      expect(GLYPHS[id], id).toBeTypeOf('function');
    for (const id of ['monster', 'magic', 'rare', 'boss'])
      expect(GLYPHS[id], id).toBeTypeOf('function');
  });
});
