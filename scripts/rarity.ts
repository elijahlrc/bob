/**
 * How much item rarity a build carries from its gear (docs/LOOT.md): rare items rolled as drops of each slot that can carry the
 * item rarity affixes, at a level; a typical build wears one of each such slot (two rings), each carrying the affixes as often
 * as a drop does. Prints the mean per piece, the share of pieces with any, and the build's sum.
 *
 *   npx tsx scripts/rarity.ts [--levels 20,40,60,80] [--items 2000]
 */
import { Rng } from '../src/core/rng';
import { ITEM_BASES } from '../src/data/bases';
import { rollItemOf } from '../src/gen/loot';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : def;
};
const levels = arg('levels', '20,40,60,80').split(',').map(Number);
const count = Number(arg('items', '2000'));
const SLOTS = ['helmet', 'gloves', 'boots', 'ring', 'ring', 'amulet', 'belt'];

let next = 1;
const uid = () => next++;
const rng = new Rng(7).fork('rarity');
console.log('| Level | ' + [...new Set(SLOTS)].join(' | ') + ' | build |');
console.log('| --- |' + ' --- |'.repeat(new Set(SLOTS).size + 1));
for (const level of levels) {
  const per = new Map<string, { sum: number; any: number }>();
  for (const slot of new Set(SLOTS)) {
    const bases = ITEM_BASES.filter((b) => b.itemClass === slot && b.level <= level);
    let sum = 0;
    let any = 0;
    for (let i = 0; i < count; i++) {
      const it = rollItemOf(rng, uid, rng.pick(bases), level, 'rare');
      const r = it.affixes
        .flatMap((a) => a.mods)
        .filter((m) => m.stat === 'itemRarity')
        .reduce((n, m) => n + m.value, 0);
      sum += r;
      if (r > 0) any++;
    }
    per.set(slot, { sum: sum / count, any: any / count });
  }
  const build = SLOTS.reduce((n, s) => n + per.get(s)!.sum, 0);
  console.log(
    `| ${level} | ${[...per.values()].map((p) => `${p.sum.toFixed(1)}% (${Math.round(100 * p.any)}%)`).join(' | ')} | ${Math.round(build)}% |`,
  );
}
