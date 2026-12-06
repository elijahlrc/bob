import { useMemo, useState } from 'preact/hooks';
import { GLOSSARY } from '../data/glossary';
import { HOARD_TAGS } from '../data/stops';
import { gemDef, type GemDef } from '../data/gems';
import type { Controller } from '../run/controller';
import {
  gemHue,
  sisterBuy,
  sisterGems,
  sisterLeft,
  sisterPrice,
  sisterProblem,
} from '../run/facetSister';
import { heldGems } from '../run/sale';
import { GemCard } from './GemCard';
import { infoProps } from './info';
import { ringProps } from './leaf/ring';
import { SisterPortrait } from './SisterPortrait';
import { sfx } from './sound/engine';

const ATTRS = [
  { id: 'all', name: 'All' },
  { id: 'str', name: 'Strength' },
  { id: 'dex', name: 'Dexterity' },
  { id: 'int', name: 'Intelligence' },
] as const;
const KINDS = [
  { id: 'all', name: 'All' },
  { id: 'skill', name: 'Skills' },
  { id: 'support', name: 'Supports' },
] as const;
type AttrId = (typeof ATTRS)[number]['id'];
type KindId = (typeof KINDS)[number]['id'];

/** Whether a gem is of a kind of the filter: supports are found by the tags they support, as the Gem Hoard does. */
const hasTag = (g: GemDef, tag: string): boolean =>
  g.kind === 'support'
    ? (g.supports as string[]).includes(tag)
    : 'tags' in g && (g.tags as string[]).includes(tag);

const HUE_CLASS = ['str', 'dex', 'int'];

/**
 * The Facet Sister, met on a cleared map that held her (docs/FACET-SISTER.md): the Commission. Every gem the character's
 * level opens, filtered by attribute, kind and tag; up to three bought with Bone Dust, each dearer than the last. She breaks
 * each out of her face.
 */
export function SisterMeet({ c }: { c: Controller }) {
  const run = c.run!;
  const [attr, setAttr] = useState<AttrId>('all');
  const [kind, setKind] = useState<KindId>('all');
  const [tag, setTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const sold = run.sister?.sold ?? [];
  const hues = sold.map(gemHue);
  const all = sisterGems(run);
  const held = useMemo(() => heldGems(run), [run, sold.length]);
  const q = search.trim().toLowerCase();
  const shown = all.filter(
    (g) =>
      (attr === 'all' || g.attr.includes(attr)) &&
      (kind === 'all' || (kind === 'support') === (g.kind === 'support')) &&
      (!tag || hasTag(g, tag)) &&
      (!q || g.name.toLowerCase().includes(q)),
  );
  const left = sisterLeft(run);
  const price = sisterPrice(run);
  const why = pick ? sisterProblem(run, pick) : null;
  const buy = () => {
    if (!pick) return;
    const res = c.craft((r) => sisterBuy(r, pick));
    if (res?.ok) {
      sfx('find');
      setSaid(`She tears ${gemDef(pick).name} out of her face. It is yours.`);
      setPick(null);
    } else {
      sfx('denied');
      setSaid(res && !res.ok ? res.reason : null);
    }
  };
  return (
    <div class="reward-modal" role="dialog" aria-modal="true" aria-labelledby="sister-head">
      <div class="reward-scroll">
        <div class="reward knuckle sister" data-paint="panel" data-field="porphyry">
          <h2 id="sister-head" class="lf-h" {...infoProps(GLOSSARY.sister)}>
            The Facet Sister
          </h2>
          <div class="reward-sub">
            Every stone in her face was a saint's last prayer. Name one, and she tears it out.
          </div>
          <div class="knuckle-row">
            <div class="knuckle-figure">
              <SisterPortrait hues={hues} />
            </div>
            <div class="knuckle-main">
              <div class="stop-body">
                <div class="muted sister-terms">
                  {left > 0
                    ? `${left} more: the next for ${price} Bone Dust. You hold ${run.dust}.`
                    : `She has given all she will. You hold ${run.dust} Bone Dust.`}
                </div>
                {said && <div class="stop-flavour">{said}</div>}
                {left > 0 && (
                  <>
                    <div class="stop-kinds">
                      {ATTRS.map((a) => (
                        <button
                          key={a.id}
                          class={'btn small' + (attr === a.id ? ' on' : '')}
                          {...ringProps(attr === a.id)}
                          onClick={() => setAttr(a.id)}
                        >
                          {a.name}
                        </button>
                      ))}
                      {KINDS.slice(1).map((k) => (
                        <button
                          key={k.id}
                          class={'btn small' + (kind === k.id ? ' on' : '')}
                          {...ringProps(kind === k.id)}
                          onClick={() => setKind(kind === k.id ? 'all' : k.id)}
                        >
                          {k.name}
                        </button>
                      ))}
                    </div>
                    <div class="stop-kinds">
                      {HOARD_TAGS.map((t) => (
                        <button
                          key={t.tag}
                          class={'btn small' + (tag === t.tag ? ' on' : '')}
                          {...ringProps(tag === t.tag)}
                          onClick={() => setTag(tag === t.tag ? null : t.tag)}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                    <input
                      class="ix-search"
                      type="search"
                      placeholder="Search the gems"
                      aria-label="Search the gems"
                      value={search}
                      onInput={(e) => setSearch((e.target as HTMLInputElement).value)}
                    />
                    <div class="sister-gems" role="listbox" aria-label="Gems">
                      {shown.map((g) => (
                        <button
                          key={g.id}
                          role="option"
                          aria-selected={g.id === pick}
                          class={
                            'sister-gem ' + HUE_CLASS[gemHue(g.id)] + (g.id === pick ? ' sel' : '')
                          }
                          onClick={() => setPick(g.id)}
                        >
                          <span class="sister-gem-name">{g.name}</span>
                          {held.has(g.id) && <span class="muted"> held</span>}
                        </button>
                      ))}
                      {!shown.length && <div class="muted">No gem of that kind.</div>}
                    </div>
                    {pick && <GemCard gemId={pick} level={1} />}
                    {pick && why && <div class="stop-warn">{why}</div>}
                  </>
                )}
              </div>
              <div class="stop-buttons">
                {left > 0 && (
                  <button
                    class="btn primary"
                    disabled={!pick || why !== null}
                    title={why ?? undefined}
                    onClick={buy}
                  >
                    {pick ? `Buy ${gemDef(pick).name}: ${price} Bone Dust` : 'Choose a gem'}
                  </button>
                )}
                <button class="btn" onClick={() => c.leaveSister()}>
                  Go on
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
