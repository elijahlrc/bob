import { useState } from 'preact/hooks';
import { itemBase } from '../data/bases';
import { GLOSSARY } from '../data/glossary';
import { KNUCKLE_OPTIONS, type GambleFall, type KnuckleOption } from '../data/knucklebone';
import { stopDef } from '../data/stops';
import { EQUIP_SLOTS, type Item } from '../data/types';
import { modsText } from '../mods/text';
import { uniquesOfBase } from '../run/craft';
import type { Controller } from '../run/controller';
import { slotsFor } from '../run/inventory';
import {
  knuckleCraft,
  knuckleFinds,
  knuckleHasAny,
  knucklePrice,
  knuckleProblem,
  knuckleTargets,
  leaveKnucklebone,
} from '../run/knucklebone';
import { infoProps } from './info';
import { KnucklePortrait } from './KnucklePortrait';
import { ItemCard, itemTitle, rarityClass } from './ItemCard';
import { sfx } from './sound/engine';

const plaque = (on: boolean) => ({
  'data-paint': 'panel',
  'data-thin': on ? undefined : '',
  'data-pk': on ? 'on' : '',
});

const NO_UNIQUE =
  'The item is remade: a strong rare, a plain drop, or dust. Its base has no unique.';

/** What an option does to this item (a gamble on a base with no unique says so before paying). */
const optionText = (option: KnuckleOption, it: Item) =>
  option === 'gamble' && !uniquesOfBase(itemBase(it.baseId).id).length
    ? NO_UNIQUE
    : KNUCKLE_OPTIONS.find((o) => o.id === option)!.text;

const FELL: Record<GambleFall, string> = {
  destroyed: 'The bones say no. It crumbles to dust.',
  plain: 'The bones shrug. It is plain now.',
  strong: 'The bones grin. A fine rare.',
  unique: 'The bones sing. A unique.',
};

/**
 * The Knucklebone Man, met at camp after a cleared map that held him (docs/LOOT.md): choose an item, what he does to it and
 * which of the map's finds pay for it. Each craft is final.
 */
export function KnuckleMeet({ c }: { c: Controller }) {
  const run = c.run!;
  const [itemUid, setItemUid] = useState<number | null>(null);
  const [option, setOption] = useState<KnuckleOption | null>(null);
  const [affix, setAffix] = useState<string | null>(null);
  const [pay, setPay] = useState<number[]>([]);
  const [look, setLook] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [tosses, setTosses] = useState(0);
  const def = stopDef('knucklebone');
  const targets = knuckleTargets(run);
  const worn = new Set(EQUIP_SLOTS.map((s) => run.build.equipment[s]?.uid));
  const chosen = targets.find((t) => t.uid === itemUid) ?? null;
  // On the cleared map he holds the way out; an older save's meeting was at camp.
  const leave = () => (c.knuckleWait ? c.leaveKnuckle() : c.craft((r) => leaveKnucklebone(r)));
  const pickItem = (uid: number) => {
    setItemUid(uid);
    setOption(null);
    setAffix(null);
    setPay([]);
    setLook(null);
    setSaid(null);
  };
  const head = (
    <>
      <h2 id="knuckle-head" class="lf-h" {...infoProps(GLOSSARY.knucklebone)}>
        {def.name}
      </h2>
      <div class="reward-sub">{def.flavour}</div>
    </>
  );
  if (!knuckleHasAny(run) && !said)
    return (
      <Modal tosses={tosses} head={head}>
        <div class="muted">Nothing in this map's spoils tempts him.</div>
        <div class="stop-buttons">
          <button class="btn primary" onClick={leave}>
            Go on
          </button>
        </div>
      </Modal>
    );
  const price = chosen && option ? knucklePrice(run, option, chosen) : null;
  const finds = chosen && option ? knuckleFinds(run, option, chosen) : [];
  const needAffix = option === 'affix' || option === 'tier';
  const ready =
    !!chosen && !!option && !!price && pay.length === price.count && (!needAffix || !!affix);
  const make = () => {
    if (!chosen || !option) return;
    const res = c.craft((r) => knuckleCraft(r, option, chosen.uid, affix, pay));
    if (res?.ok) {
      sfx('dust');
      setTosses((n) => n + 1);
      setSaid(res.fall ? FELL[res.fall] : 'The bones fall. It is done.');
      setOption(null);
      setAffix(null);
      setPay([]);
      setLook(null);
      if (res.fall === 'destroyed') setItemUid(null);
    } else {
      sfx('denied');
      setSaid(res && !res.ok ? res.reason : null);
    }
  };
  const replaces = (f: Item) => {
    const s = slotsFor(f).find((x) => run.build.equipment[x]);
    const w = s ? run.build.equipment[s] : null;
    return w ? `in place of ${itemTitle(w)}` : 'nothing worn there';
  };
  const looked = finds.find((f) => f.uid === look) ?? null;
  return (
    <Modal tosses={tosses} head={head}>
      <div class="stop-body">
        <div class="knuckle-sub">Your item</div>
        <div class="stop-list">
          {targets.map((it) => (
            <button
              key={it.uid}
              class={'stop-item' + (it.uid === itemUid ? ' sel' : '')}
              {...plaque(it.uid === itemUid)}
              onClick={() => pickItem(it.uid)}
            >
              <span class={'stop-item-name ' + rarityClass(it)}>{itemTitle(it)}</span>
              <span class="muted">
                {worn.has(it.uid) ? 'worn' : c.knuckleWait ? 'found' : 'carried'}
              </span>
            </button>
          ))}
        </div>
        {said && <div class="stop-flavour">{said}</div>}
        {chosen && (
          <>
            <ItemCard it={chosen} build={run.build} />
            <div class="stop-kinds">
              {KNUCKLE_OPTIONS.map((o) => {
                const why = knuckleProblem(run, o.id, chosen);
                return (
                  <button
                    key={o.id}
                    class={'btn small' + (option === o.id ? ' on' : '')}
                    disabled={why !== null}
                    title={why ?? optionText(o.id, chosen)}
                    onClick={() => {
                      setOption(o.id);
                      setAffix(null);
                      setPay([]);
                      setSaid(null);
                    }}
                  >
                    {o.name}: {knucklePrice(run, o.id, chosen).what}
                  </button>
                );
              })}
            </div>
            {option && <div class="muted">{optionText(option, chosen)}</div>}
            {needAffix && (
              <div class="stop-list">
                {chosen.affixes.map((a) => (
                  <button
                    key={a.family}
                    class={'stop-item' + (a.family === affix ? ' sel' : '')}
                    {...plaque(a.family === affix)}
                    onClick={() => setAffix(a.family)}
                  >
                    <span class="stop-item-name">{modsText(a.mods).join(', ')}</span>
                  </button>
                ))}
              </div>
            )}
            {option && price && (
              <>
                <div class="knuckle-sub">
                  Pay {price.what} found in this map ({pay.length} of {price.count})
                </div>
                <div class="stop-list">
                  {finds.map((f) => {
                    const on = pay.includes(f.uid);
                    return (
                      <button
                        key={f.uid}
                        class={'stop-item' + (on ? ' sel' : '')}
                        {...plaque(on)}
                        onClick={() => {
                          setLook(f.uid);
                          setPay(
                            on
                              ? pay.filter((u) => u !== f.uid)
                              : [...pay, f.uid].slice(-price.count),
                          );
                        }}
                      >
                        <span class={'stop-item-name ' + rarityClass(f)}>{itemTitle(f)}</span>
                        <span class="muted">{replaces(f)}</span>
                      </button>
                    );
                  })}
                </div>
                {looked && <ItemCard it={looked} build={run.build} />}
              </>
            )}
          </>
        )}
      </div>
      <div class="stop-buttons">
        {chosen && option && (
          <button class="btn primary" disabled={!ready} onClick={make}>
            {KNUCKLE_OPTIONS.find((o) => o.id === option)!.name}
          </button>
        )}
        <button class="btn" onClick={leave}>
          Go on
        </button>
      </div>
    </Modal>
  );
}

/**
 * His screen: his name across the top, then his painting down the left and his wares beside it (a band on a phone). The
 * headings beside the painting are plain, so the panel's friezes, which run its full width, stay above him.
 */
function Modal({
  tosses,
  head,
  children,
}: {
  tosses: number;
  head: preact.ComponentChildren;
  children: preact.ComponentChildren;
}) {
  return (
    <div class="reward-modal" role="dialog" aria-modal="true" aria-labelledby="knuckle-head">
      <div class="reward-scroll">
        <div class="reward knuckle" data-paint="panel" data-field="porphyry">
          {head}
          <div class="knuckle-row">
            <div class="knuckle-figure">
              <KnucklePortrait tosses={tosses} />
            </div>
            <div class="knuckle-main">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
