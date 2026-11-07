import { useState } from 'preact/hooks';
import { EQUIP_SLOTS, type EquipSlot } from '../data/types';
import { GLOSSARY } from '../data/glossary';
import type { Controller } from '../run/controller';
import type { RunState } from '../run/run';
import { slotName } from '../run/inventoryOps';
import { ItemCard, itemTitle } from './ItemCard';
import { ask } from './Confirm';
import { infoProps } from './info';

/** The victory screen's heirloom: one worn piece kept for the characters who follow (docs/HEIRLOOM.md). */
export function HeirloomPick({ c, run }: { c: Controller; run: RunState }) {
  const worn = EQUIP_SLOTS.filter((s) => run.build.equipment[s]);
  const [slot, setSlot] = useState<EquipSlot | null>(null);
  const picked = slot ? run.build.equipment[slot] : undefined;
  if (worn.length === 0) return null;
  if (c.keptHeirloom !== null)
    return (
      <p class="sum-plaque" data-paint="panel" data-thin>
        {c.keptHeirloom} is kept as an heirloom. A new run can take it.
      </p>
    );
  return (
    <section class="heir-pick" data-paint="panel">
      <h3 {...infoProps(GLOSSARY.heirloom)}>Bequeath an heirloom to the damned who follow</h3>
      <p class="muted">Choose one piece you wear. Leave without choosing and it is lost.</p>
      <div class="heir-list">
        {worn.map((s) => {
          const it = run.build.equipment[s]!;
          return (
            <button
              key={s}
              class={`heir-row ${it.rarity}${s === slot ? ' sel' : ''}`}
              onClick={() => setSlot(s)}
            >
              <span class="heir-name">{itemTitle(it)}</span>
              <span class="muted">{slotName(s)}</span>
            </button>
          );
        })}
      </div>
      {picked && <ItemCard it={picked} build={run.build} />}
      <button class="btn primary" disabled={!slot} onClick={() => slot && c.keepHeirloom(slot)}>
        Keep as heirloom
      </button>
    </section>
  );
}

/** The new-run screen's heirlooms: take one into the run, or none, or remove one for good. */
export function HeirloomChoice({
  c,
  chosen,
  choose,
}: {
  c: Controller;
  chosen: number | null;
  choose: (id: number | null) => void;
}) {
  const list = c.heirlooms();
  if (list.length === 0) return null;
  const shown = list.find((h) => h.id === chosen);
  const remove = async (id: number, name: string) => {
    const ok = await ask({
      title: `Remove ${name}?`,
      body: 'It leaves your heirlooms for good.',
      confirm: 'Remove',
      danger: true,
    });
    if (!ok) return;
    if (chosen === id) choose(null);
    c.removeHeirloom(id);
  };
  return (
    <section class="heir-pick" data-paint="panel">
      <h3 {...infoProps(GLOSSARY.heirloom)}>Heirlooms</h3>
      <p class="muted">Take one into the new run, or none.</p>
      <div class="heir-list">
        {list.map((h) => (
          <div key={h.id} class="heir-entry">
            <button
              class={`heir-row ${h.item.rarity}${h.id === chosen ? ' sel' : ''}`}
              onClick={() => choose(h.id === chosen ? null : h.id)}
              aria-pressed={h.id === chosen}
            >
              <span class="heir-name">{itemTitle(h.item)}</span>
            </button>
            <button
              class="btn heir-remove"
              title={`Remove ${h.item.name}`}
              aria-label={`Remove ${h.item.name}`}
              onClick={() => void remove(h.id, h.item.name)}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      {shown && <ItemCard it={shown.item} />}
    </section>
  );
}

/** The mark of a run that started with an heirloom, on the high scores and a rival's card. */
export function HeirMark() {
  return (
    <span class="heir-mark" {...infoProps('Started with an heirloom.')} aria-label="Heirloom">
      {' '}
      ✦
    </span>
  );
}
