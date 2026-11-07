import { describe, expect, it } from 'vitest';
import { makeItem } from '../gen/items';
import type { Item } from '../data/types';
import { keepHeirloom, listHeirlooms, removeHeirloom } from './heirloom';
import { newRun } from './run';
import { rivalRecord } from './rivals';
import type { KeyValueStore } from './save';

function memStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function wornSword(): Item {
  let n = 1;
  const it = makeItem(() => n++, 'sword_1', 80, 3, 'rare');
  it.sockets[0] = { kind: 'gem', uid: 99, gemId: 'x' };
  return it;
}

describe('heirlooms (docs/HEIRLOOM.md)', () => {
  it('keeps a piece with its sockets emptied, lists it and removes it', () => {
    const store = memStore();
    expect(keepHeirloom(store, wornSword())).toBe(true);
    expect(keepHeirloom(store, wornSword())).toBe(true);
    const list = listHeirlooms(store);
    expect(list.map((h) => h.id)).toEqual([1, 2]);
    expect(list[0].item.sockets).toEqual([null, null, null]);
    removeHeirloom(store, 1);
    expect(listHeirlooms(store).map((h) => h.id)).toEqual([2]);
  });

  it('drops an entry it can no longer read and survives junk', () => {
    const store = memStore();
    keepHeirloom(store, wornSword());
    const raw = JSON.parse(store.map.get('bob.heirlooms')!);
    raw.list.push({ id: 7, item: { ...raw.list[0].item, baseId: 'no_such_base' } });
    store.map.set('bob.heirlooms', JSON.stringify(raw));
    expect(listHeirlooms(store).map((h) => h.id)).toEqual([1]);
    store.map.set('bob.heirlooms', '{not json');
    expect(listHeirlooms(store)).toEqual([]);
    expect(listHeirlooms(null)).toEqual([]);
  });

  it('a new run gets a marked, starred copy in the bag; its rival row is marked only while it is worn', () => {
    const sword = wornSword();
    const run = newRun('vanguard', 5, undefined, sword);
    const copy = run.inventory.find((i) => i.kind === 'item' && i.heirloom);
    expect(copy).toBeDefined();
    expect(copy!.kind === 'item' && copy!.sockets.every((s) => s === null)).toBe(true);
    expect(run.favourites).toContain(copy!.uid);
    expect(run.heirloom).toBe(true);
    const uids = [
      ...run.inventory.map((i) => i.uid),
      ...Object.values(run.build.equipment).map((i) => i.uid),
    ];
    expect(new Set(uids).size).toBe(uids.length);
    expect(sword.sockets[0]).not.toBeNull();
    run.phase = 'victory';
    const opts = { name: null, tokenHash: '0'.repeat(64), version: 't', seed: 1 };
    expect(rivalRecord(run, null, opts).heirloom).toBeUndefined();
    run.build.equipment.mainHand = copy as Item;
    expect(rivalRecord(run, null, opts).heirloom).toBe(true);
    expect(newRun('vanguard', 5).heirloom).toBeUndefined();
  });
});
