/**
 * What one cleared map drops, level by level (docs/LOOT.md step 1): the drops of every monster and chest of generated maps,
 * rolled as play rolls them (`rollMonsterDrops`, `rollChest`), with no simulation, every monster killed and everything
 * picked up. A plain map at the default difficulty, no map affixes; `--rarity` gives the character item rarity (in percent,
 * one table each), and `--quantity` its item quantity (in percent, for every table). Bone Dust is what salvaging every find
 * would give.
 *
 *   npx tsx scripts/drops.ts [--levels 12,31,61] [--seeds 200] [--rarity 0,100] [--quantity 50]
 */
import { Rng } from '../src/core/rng';
import { DEFAULT } from '../src/data/difficulty';
import { factionOfSpec } from '../src/data/monsters';
import { themesFor } from '../src/data/themes';
import { rollChest, rollMonsterDrops } from '../src/gen/loot';
import { makeMapPlan } from '../src/gen/mapPlan';
import type { InventoryItem } from '../src/data/types';
import { salvageValue } from '../src/run/craft';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : def;
};
const levels = arg('levels', '12,21,31,41,51,61,71').split(',').map(Number);
const seeds = Number(arg('seeds', '200'));
const rarities = arg('rarity', '0').split(',').map(Number);
const quantity = Number(arg('quantity', '0'));

let next = 1;
const uid = () => next++;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const share = (xs: boolean[]) => `${Math.round((100 * xs.filter(Boolean).length) / xs.length)}%`;

for (const rarity of rarities) {
  console.log(`\nitem rarity +${rarity}%, ${seeds} maps a level`);
  console.log(
    '| Level | Monsters | Normal | Magic | Rare | Unique | Gems | Flasks | ≥1 rare | ≥2 rares | ≥1 unique | sockets ≥4 / ≥5 / ≥6 | Dust |',
  );
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const level of levels) {
    const n = {
      normal: [],
      magic: [],
      rare: [],
      unique: [],
      gem: [],
      flask: [],
      mons: [],
      dust: [],
    } as Record<string, number[]>;
    const best: number[] = [];
    for (let s = 1; s <= seeds; s++) {
      const themes = themesFor(level);
      const theme = themes[s % themes.length]!;
      const plan = makeMapPlan(
        s * 104729 + level,
        level,
        theme.id,
        [],
        level,
        'plain',
        0,
        DEFAULT,
        0,
        'crypt',
      );
      const rng = new Rng(s * 977 + level).fork('drops');
      const monsters = [...plan.pop.monsters, ...(plan.pop.waves ?? []).flatMap((w) => w.monsters)];
      const drops: InventoryItem[] = [];
      for (const m of monsters)
        drops.push(
          ...(rollMonsterDrops(rng, uid, {
            ilvl: m.spec.level,
            monster: m.spec.rarity,
            theme: plan.theme,
            faction: factionOfSpec(m.spec),
            playerRarity: 1 + rarity / 100,
            playerQuantity: 1 + quantity / 100,
          }) as InventoryItem[]),
        );
      for (let c = 0; c < plan.pop.chests.length; c++)
        drops.push(
          ...rollChest(rng, uid, plan.areaLevel, {
            theme: plan.theme,
            playerRarity: 1 + rarity / 100,
            playerQuantity: 1 + quantity / 100,
          }),
        );
      const items = drops.filter((d) => d.kind === 'item');
      for (const r of ['normal', 'magic', 'rare', 'unique'])
        n[r]!.push(items.filter((d) => d.kind === 'item' && d.rarity === r).length);
      n.gem!.push(drops.filter((d) => d.kind === 'gem').length);
      n.flask!.push(drops.filter((d) => d.kind === 'flask').length);
      n.mons!.push(monsters.length);
      n.dust!.push(drops.reduce((a, d) => a + salvageValue(d), 0));
      best.push(Math.max(0, ...items.map((d) => (d.kind === 'item' ? d.sockets.length : 0))));
    }
    const f = (k: string) => mean(n[k]!).toFixed(1);
    console.log(
      `| ${level} | ${f('mons')} | ${f('normal')} | ${f('magic')} | ${f('rare')} | ${f('unique')} | ${f('gem')} | ${f('flask')} | ${share(
        n.rare!.map((x) => x >= 1),
      )} | ${share(n.rare!.map((x) => x >= 2))} | ${share(n.unique!.map((x) => x >= 1))} | ${[
        4, 5, 6,
      ]
        .map((k) => share(best.map((b) => b >= k)))
        .join(' / ')} | ${Math.round(mean(n.dust!))} |`,
    );
  }
}
