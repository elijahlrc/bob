/**
 * Real offers for the map icon mock-up (docs/MAP-ICONS.md): `npx tsx scripts/mapicons/data.ts > scripts/mapicons/data.json`.
 * Each set is what camp offers on that map of its seed, with everything today's card says about it.
 */
import { FACTION_COLOR, FACTION_GLYPH, FACTION_RULES } from '../../src/data/monsterInfo';
import { MAP_AFFIXES, affixText, mapAffixDef, rewardText } from '../../src/data/mapAffixes';
import { densityDef, densityFor } from '../../src/data/density';
import { mapTypeDef } from '../../src/data/mapTypes';
import { themeDef } from '../../src/data/themes';
import { holdsKnucklebone, rollOffers } from '../../src/run/offers';
import { offersFor } from '../../src/run/preview';
import { newRun } from '../../src/run/run';
import { offerCharacter } from '../../src/run/bot';
import { affixesWithArmed } from '../../src/run/provisions';
import { scoreTheme } from '../../src/run/threat';

/** [seed, map]: one seed's camps early and mid run, and a late camp of another seed whose modifiers are all drawn. */
const CAMPS: [number, number][] = [
  [12345, 8],
  [12345, 14],
  [12345, 45],
  [12345, 47],
  [36, 74],
];
const out: Record<number, unknown[]> = {};
for (const [SEED, m] of CAMPS) {
  const run = newRun('vanguard', SEED);
  run.map = m;
  run.offers = rollOffers(SEED, m);
  out[m] = offersFor(run).map((o) => {
    if (o.kind !== 'map') return { kind: o.kind, stop: o.stop, areaLevel: o.areaLevel };
    const d = densityFor(SEED, o.id, m, o.type);
    return {
      kind: o.kind,
      id: o.id,
      theme: themeDef(o.themeId).name,
      areaLevel: o.areaLevel,
      offset: o.offset,
      type: o.type,
      typeName: mapTypeDef(o.type).name,
      typeText: mapTypeDef(o.type).text,
      density: d,
      densityName: densityDef(d).name,
      densityText: densityDef(d).text,
      knuckle: holdsKnucklebone(SEED, m, o),
      affixes: o.affixes.map((id) => ({
        id,
        name: mapAffixDef(id).name,
        text: affixText(mapAffixDef(id), o.areaLevel),
        reward: rewardText(mapAffixDef(id), o.areaLevel),
      })),
      rewards: o.rewards,
      factions: o.info!.factions.map((f) => ({
        ...f,
        color: FACTION_COLOR[f.id],
        glyph: FACTION_GLYPH[f.id],
        rule: FACTION_RULES[f.id] ?? null,
      })),
      mix: o.info!.mix,
      // The bot's threat model: how hard the map is, over a plain map of the same mix (1 = average).
      pressure: scoreTheme(
        offerCharacter(run, o),
        themeDef(o.themeId),
        'clearing',
        affixesWithArmed(run, o),
        o.type,
        m,
      ).pressure,
    };
  });
}
// Every modifier that can roll, in words at full strength, for the icon sheet.
const words = Object.fromEntries(
  MAP_AFFIXES.filter((a) => !a.chalkOnly).map((a) => [a.id, `${a.name}: ${affixText(a, 100)}`]),
);
console.log(JSON.stringify({ camps: out, words }, null, 1));
