import { isRelicId, runRewardDef, type RelicHoldings } from '../data/runRewards';
import { infoProps } from './info';

/**
 * A character's relics as a row of icons (docs/RELIC-ART.md), each one's name and text on a hover or a tap: the effects bar's
 * and each side's on the duel result. Nothing when it holds none.
 */
export function RelicRow({ relics }: { relics: RelicHoldings | undefined }) {
  const ids = Object.entries(relics ?? {})
    .filter(([id, n]) => (n ?? 0) > 0 && isRelicId(id))
    .map(([id]) => id);
  if (!ids.length) return null;
  return (
    <ul class="relic-row" aria-label="Relics">
      {ids.map((id) => {
        const r = runRewardDef(id);
        return (
          <li
            key={id}
            tabIndex={0}
            aria-label={r.name}
            data-paint="relic"
            data-relic={id}
            {...infoProps(`${r.name}: ${r.text}`)}
          />
        );
      })}
    </ul>
  );
}
