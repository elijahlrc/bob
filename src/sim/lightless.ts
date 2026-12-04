import {
  SHELL_BARE,
  SHELL_HITS,
  SHELL_PLATES,
  SUNDER,
  SUNDER_SECONDS,
  WARD_MEND,
} from '../data/lightless';
import { applyStatus } from './statuses';
import type { Actor, World } from './types';

/**
 * The Lightless (docs/DESCENT.md): a Shellback's plates and its sundering slam, and a Brood Matron's ward that mends until it
 * breaks. (The Lamprey's bite past energy shield is `pastEs` on its type, read in `applyDamage`; the Quillback's volley is a
 * lance that ignores half the character's armour; the Mother Below is in `sim/bosses.ts`.)
 */

type Plates = { plates: number; hits: number; armour: number };
const plates = new WeakMap<Actor, Plates>();

/** A Shellback is hit: every few hits a plate falls, and with it a share of its armour. */
export function shellbackHit(w: World, m: Actor): void {
  if (m.mon?.spec.type !== 'shellback') return;
  let st = plates.get(m);
  if (!st) plates.set(m, (st = { plates: SHELL_PLATES, hits: 0, armour: m.def.armour }));
  if (st.plates <= 0 || ++st.hits < SHELL_HITS) return;
  st.hits = 0;
  st.plates--;
  const left = SHELL_BARE + ((1 - SHELL_BARE) * st.plates) / SHELL_PLATES;
  m.def = { ...m.def, armour: st.armour * left };
  w.events.push({ t: 'window', id: m.id, kind: 'plate' });
}

/** The plates a Shellback still wears (all of them before it is first hit). */
export function shellbackPlates(m: Actor): number {
  return plates.get(m)?.plates ?? SHELL_PLATES;
}

/** A Shellback's blow lands on the character: its armour is sundered for a while. */
export function lightlessHitPlayer(w: World, src: Actor, dst: Actor): void {
  if (src.mon?.spec.type === 'shellback' && dst.isPlayer)
    applyStatus(w, dst, 'sundered', { v: SUNDER, seconds: SUNDER_SECONDS });
}

/** The wards a Brood Matron has given on a map, and how big each is. */
const wards = new WeakMap<World, Map<Actor, number>>();

/** Ward an ally: a shield of `size` that mends until it breaks (`tickWards`). */
export function giveWard(w: World, by: Actor, o: Actor, size: number): void {
  let m = wards.get(w);
  if (!m) wards.set(w, (m = new Map()));
  o.shellBy = by.id;
  o.es = Math.max(o.es, size);
  m.set(o, size);
}

/** The wards mend while they hold; one that breaks is gone (its bearer keeps `shellBy`, so it is not warded again). */
export function tickWards(w: World, dt: number): void {
  const m = wards.get(w);
  if (!m) return;
  for (const [o, size] of m) {
    if (!o.alive || o.shellBy === 0 || o.es <= 0) {
      m.delete(o);
      continue;
    }
    o.es = Math.min(size, o.es + size * WARD_MEND * dt);
  }
}
