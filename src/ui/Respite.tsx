import { useEffect, useState } from 'preact/hooks';
import { family as affixFamily, familyMods } from '../data/affixes';
import { itemBase } from '../data/bases';
import { EQUIP_SLOTS, type EquipSlot, type Item } from '../data/types';
import { Character } from '../calc/character';
import type { RunState } from '../run/run';
import type { Controller } from '../run/controller';
import { nextTier } from '../run/craft';
import { slotName } from '../run/inventoryOps';
import { modsText } from '../mods/text';
import {
  reforgeBase,
  respiteCraftCost,
  respiteMade,
  respiteMenu,
  respiteProblem,
  respiteVisit,
  type RespiteCraft,
} from '../run/respite';
import { ItemCard, itemTitle, rarityClass } from './ItemCard';
import { sfx } from './sound/engine';

/** What the character carries now, so resting can be weighed: life, mana and each flask's charges. */
function carried(run: RunState): string {
  const v = run.vitals;
  const specs = new Character(run.build).flasks;
  const flasks = run.build.flasks
    .filter((f) => f !== null)
    .map((f) => {
      const max = specs.find((s) => s.uid === f.uid)?.maxCharges ?? 0;
      return `${f.name} ${Math.floor(max * (v.flasks[f.uid] ?? 1))}/${max}`;
    });
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return `You carry life ${pct(v.life)}, mana ${pct(v.mana)}${flasks.length ? `; ${flasks.join(', ')}` : ''}.`;
}

/** An affix's lines at a tier, its numbers as ranges: "+120–139 to maximum Life". */
function tierLines(familyId: string, tier: { ranges: [number, number][] }): string[] {
  const f = affixFamily(familyId);
  const lo = modsText(
    familyMods(
      f,
      tier.ranges.map((r) => r[0]),
    ),
  );
  const hi = modsText(
    familyMods(
      f,
      tier.ranges.map((r) => r[1]),
    ),
  );
  const num = /\d+(?:\.\d+)?/g;
  return lo.map((line, i) => {
    const his = hi[i]?.match(num) ?? [];
    let k = 0;
    return line.replace(num, (n) => {
      const h = his[k++];
      return h && h !== n ? `${n}–${h}` : n;
    });
  });
}

const plaque = (on: boolean) => ({
  'data-paint': 'panel',
  'data-thin': on ? undefined : '',
  'data-pk': on ? 'on' : '',
});

/** What a laid-out craft does, in a few words. */
function craftTitle(run: RunState, craft: RespiteCraft, it: Item): string {
  switch (craft.kind) {
    case 'affix':
      return 'Add an affix';
    case 'tier':
      return 'An affix a tier up';
    case 'socket':
      return `Add a socket (${it.sockets.length} → ${it.sockets.length + 1})`;
    case 'reforge':
      return `Reforge at level ${Math.max(it.ilvl, run.map)}`;
  }
}

/**
 * The Respite (docs/STOPS.md): a few crafts on what the character wears, laid out once a visit, any of them made for Bone Dust,
 * then rest. A craft is made and shown at once. Resting refills life, mana, shield and the worn flasks, and passes the level;
 * before any craft, Back returns to camp.
 */
export function RespiteScreen({
  c,
  slot,
  onBack,
}: {
  c: Controller;
  slot: number;
  onBack: () => void;
}) {
  const run = c.run!;
  const offer = run.offers[slot];
  useEffect(() => c.viewRespite(slot), [c, slot]);
  const [pick, setPick] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!offer || offer.kind !== 'respite') return null;
  const visit = respiteVisit(run);
  const menu = respiteMenu(run, slot);
  const slotOf = new Map<number, EquipSlot>();
  for (const s of EQUIP_SLOTS) {
    const it = run.build.equipment[s];
    if (it) slotOf.set(it.uid, s);
  }
  const itemOf = (uid: number) =>
    [...Object.values(run.build.equipment), ...run.inventory].find(
      (x): x is Item => x?.kind === 'item' && x.uid === uid,
    );
  const craft = pick === null ? null : menu[pick];
  const chosen = craft ? itemOf(craft.itemUid) : undefined;
  const problem = pick === null ? 'Choose a craft' : respiteProblem(run, slot, pick);
  const cost = craft && chosen ? respiteCraftCost(run, craft) : 0;

  const make = () => {
    if (pick === null) return;
    const res = c.craftAtRespite(slot, pick);
    if (!res.ok) {
      sfx('denied');
      setError(res.reason);
      return;
    }
    sfx('dust');
    setError(null);
  };

  return (
    <div class="stop" data-paint="panel" data-field="green" data-arch data-foot data-loss="0.02">
      <div class="stop-name">Respite</div>
      <div class="muted stop-level">Level {offer.areaLevel}</div>
      <p class="stop-how">
        Make any of these crafts for Bone Dust, then rest. You have {run.dust} Bone Dust.
      </p>
      <p class="muted stop-how">{carried(run)}</p>
      <div class="stop-body">
        {!menu.length && <div class="muted">Nothing you wear can be crafted here.</div>}
        <div class="stop-list">
          {menu.map((m, i) => {
            const it = itemOf(m.itemUid);
            if (!it) return null;
            const s = slotOf.get(it.uid);
            const made = respiteMade(run, slot, i);
            return (
              <button
                key={i}
                class={'stop-item' + (i === pick ? ' sel' : '')}
                {...plaque(i === pick)}
                onClick={() => {
                  setPick(i);
                  setError(null);
                }}
              >
                {s && <span class="muted respite-slot">{slotName(s)}</span>}
                <span class="stop-item-name">{craftTitle(run, m, it)}</span>
                <span class={rarityClass(it)}>{itemTitle(it)}</span>
                <span class="muted">{made ? 'Made' : `${respiteCraftCost(run, m)} Bone Dust`}</span>
              </button>
            );
          })}
        </div>
        {craft?.kind === 'tier' &&
          chosen &&
          !respiteMade(run, slot, pick!) &&
          nextTier(chosen, craft.family, run.map) && (
            <div class="respite-changes">
              <div class="respite-changes-head">
                <span class="muted">Rolled again within the new tier</span>
              </div>
              <div class="respite-affixes">
                {chosen.affixes
                  .filter((a) => a.family === craft.family)
                  .map((a) => {
                    const up = nextTier(chosen, a.family, run.map)!;
                    return (
                      <div
                        key={a.family}
                        class="respite-affix"
                        data-paint="panel"
                        data-field="porphyry"
                        data-thin=""
                      >
                        <span class="respite-affix-kind">
                          {affixFamily(a.family).type === 'prefix' ? 'Prefix' : 'Suffix'} · Tier{' '}
                          {a.tier} → {up.tier}
                        </span>
                        <span class="respite-affix-row">
                          <span class="muted">Now</span>
                          <span>{modsText(a.mods).join(', ')}</span>
                        </span>
                        <span class="respite-affix-row">
                          <span class="muted">After</span>
                          <span class="respite-affix-new">
                            {tierLines(a.family, up).join(', ')}
                          </span>
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        {craft?.kind === 'reforge' && chosen && !respiteMade(run, slot, pick!) && (
          <div class="respite-changes">
            <div class="respite-changes-head">
              {reforgeBase(run, chosen).id !== chosen.baseId
                ? `${itemBase(chosen.baseId).name} → ${reforgeBase(run, chosen).name}. `
                : ''}
              <span class="muted">
                Every affix rolled again at the best tier level {Math.max(chosen.ilvl, run.map)}{' '}
                allows.
              </span>
            </div>
          </div>
        )}
        {chosen && (
          <div class="respite-item">
            <ItemCard it={chosen} build={run.build} />
          </div>
        )}
      </div>
      {error && (
        <div class="stop-warn" data-paint="panel" data-thin data-field="vermilion">
          {error}
        </div>
      )}
      <div class="stop-buttons">
        {menu.length > 0 && (
          <button class="btn" disabled={problem !== null} onClick={make} title={problem ?? ''}>
            {craft && respiteMade(run, slot, pick!)
              ? 'Made'
              : cost
                ? `Craft for ${cost} Bone Dust`
                : 'Craft'}
          </button>
        )}
        <button class="btn primary" onClick={() => c.startMap(slot)}>
          Rest and leave
        </button>
        {!visit && (
          <button class="btn" onClick={onBack}>
            Back
          </button>
        )}
      </div>
    </div>
  );
}
