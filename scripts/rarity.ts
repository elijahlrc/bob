/**
 * How much item rarity or item quantity a build carries from its gear (docs/LOOT.md): rare items rolled as drops of each slot
 * that can carry the affix, at a level; a typical build wears one of each such slot, each carrying the affix as often as a drop
 * does. Prints the mean per piece, the share of pieces with any, and the build's sum.
 *
 * Item rarity rolls on helmets, gloves, boots, rings (two worn), amulets and belts. Item quantity (the luck affix) rolls on body
 * armour, weapons, shields and quivers; its build is the mean of four loadouts: one-hand and shield, two one-handers, a
 * two-hander, a bow and quiver, each with body armour.
 *
 *   npx tsx scripts/rarity.ts [--stat itemRarity|itemQuantity] [--levels 20,40,60,80] [--items 2000]
 */
import { Rng } from '../src/core/rng';
import { ITEM_BASES } from '../src/data/bases';
import type { ItemBase } from '../src/data/types';
import { rollItemOf } from '../src/gen/loot';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : def;
};
const stat = arg('stat', 'itemRarity');
const levels = arg('levels', '20,40,60,80').split(',').map(Number);
const count = Number(arg('items', '2000'));

const cls = (c: string) => (b: ItemBase) => b.itemClass === c;
const RARITY_PIECES: Record<string, (b: ItemBase) => boolean> = {
  helmet: cls('helmet'),
  gloves: cls('gloves'),
  boots: cls('boots'),
  ring: cls('ring'),
  amulet: cls('amulet'),
  belt: cls('belt'),
};
const QUANTITY_PIECES: Record<string, (b: ItemBase) => boolean> = {
  body: cls('body'),
  '1h': (b) => !!b.weapon && b.hands === 1,
  '2h': (b) => !!b.weapon && b.hands === 2 && b.itemClass !== 'bow',
  bow: cls('bow'),
  shield: cls('shield'),
  quiver: cls('quiver'),
};
const quantity = stat === 'itemQuantity';
const PIECES = quantity ? QUANTITY_PIECES : RARITY_PIECES;
/** The loadouts a build's sum is the mean of. */
const BUILDS: string[][] = quantity
  ? [
      ['body', '1h', 'shield'],
      ['body', '1h', '1h'],
      ['body', '2h'],
      ['body', 'bow', 'quiver'],
    ]
  : [['helmet', 'gloves', 'boots', 'ring', 'ring', 'amulet', 'belt']];

let next = 1;
const uid = () => next++;
const rng = new Rng(7).fork('rarity');
const names = Object.keys(PIECES);
console.log(`${stat}: mean per rare piece (share of pieces with any)`);
console.log('| Level | ' + names.join(' | ') + ' | build |');
console.log('| --- |' + ' --- |'.repeat(names.length + 1));
for (const level of levels) {
  const per = new Map<string, { sum: number; any: number }>();
  for (const [name, fits] of Object.entries(PIECES)) {
    const bases = ITEM_BASES.filter((b) => fits(b) && !b.uniqueOnly && b.level <= level);
    let sum = 0;
    let any = 0;
    for (let i = 0; i < count; i++) {
      const it = rollItemOf(rng, uid, rng.pick(bases), level, 'rare');
      const r = it.affixes
        .flatMap((a) => a.mods)
        .filter((m) => m.stat === stat)
        .reduce((n, m) => n + m.value, 0);
      sum += r;
      if (r > 0) any++;
    }
    per.set(name, { sum: sum / count, any: any / count });
  }
  const build =
    BUILDS.reduce((n, b) => n + b.reduce((s, p) => s + per.get(p)!.sum, 0), 0) / BUILDS.length;
  console.log(
    `| ${level} | ${[...per.values()].map((p) => `${p.sum.toFixed(1)}% (${Math.round(100 * p.any)}%)`).join(' | ')} | ${Math.round(build)}% |`,
  );
}
