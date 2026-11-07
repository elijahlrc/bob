import { itemBase } from '../data/bases';
import type { Build, Item } from '../data/types';
import type { KeyValueStore } from './save';

/**
 * The heirlooms (docs/HEIRLOOM.md): a worn piece kept from each won run, per browser, kept until the player removes it.
 * A new run may take one; it gets a copy and the collection keeps its own. Storage may be unavailable; nothing here throws.
 */
const KEY = 'bob.heirlooms';
/** Raised when a stored item needs bringing up to date (`upgrade`). */
export const HEIRLOOM_VERSION = 1;

export type Heirloom = { id: number; item: Item };
type Stored = { version: number; next: number; list: Heirloom[] };

const empty = (): Stored => ({ version: HEIRLOOM_VERSION, next: 1, list: [] });

/** A stored entry from an older version, brought up to date; null when it can no longer be read. */
function upgrade(_version: number, h: Heirloom): Heirloom | null {
  const it = h?.item;
  if (!it || it.kind !== 'item' || typeof h.id !== 'number') return null;
  try {
    itemBase(it.baseId);
  } catch {
    return null;
  }
  return h;
}

function load(store: KeyValueStore | null): Stored {
  try {
    const raw = store?.getItem(KEY) ?? null;
    if (!raw) return empty();
    const s = JSON.parse(raw) as Stored;
    if (!s || !Array.isArray(s.list)) return empty();
    const version = typeof s.version === 'number' ? s.version : 0;
    const list = s.list.map((h) => upgrade(version, h)).filter((h): h is Heirloom => h !== null);
    const next = Math.max(typeof s.next === 'number' ? s.next : 1, ...list.map((h) => h.id + 1));
    return { version: HEIRLOOM_VERSION, next, list };
  } catch {
    return empty();
  }
}

function save(store: KeyValueStore | null, s: Stored): boolean {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** The heirlooms kept, oldest first. */
export function listHeirlooms(store: KeyValueStore | null): Heirloom[] {
  return load(store).list;
}

/** The piece as an heirloom keeps it: the item without the gems in its sockets. */
export function asHeirloom(item: Item): Item {
  const copy = structuredClone(item);
  copy.sockets = copy.sockets.map(() => null);
  delete copy.heirloom;
  return copy;
}

/** Keep a worn piece of a won run; false when it could not be stored. */
export function keepHeirloom(store: KeyValueStore | null, item: Item): boolean {
  const s = load(store);
  s.list.push({ id: s.next, item: asHeirloom(item) });
  s.next += 1;
  return save(store, s);
}

/** The character wears an heirloom's copy: what marks a run on the high scores and a rival's card (docs/HEIRLOOM.md). */
export function wornHeirloom(build: Build): boolean {
  return Object.values(build.equipment).some((it) => it?.heirloom === true);
}

export function removeHeirloom(store: KeyValueStore | null, id: number): void {
  const s = load(store);
  s.list = s.list.filter((h) => h.id !== id);
  save(store, s);
}
