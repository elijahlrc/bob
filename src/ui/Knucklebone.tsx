import { useState } from 'preact/hooks';
import { family } from '../data/affixes';
import { itemBase } from '../data/bases';
import { GLOSSARY } from '../data/glossary';
import { KNUCKLE_OPTIONS, type GambleFall, type KnuckleOption } from '../data/knucklebone';
import { stopDef } from '../data/stops';
import { EQUIP_SLOTS, type AffixRoll, type EquipSlot, type Item, type Rarity } from '../data/types';
import { modsText } from '../mods/text';
import { rerollLevel, uniquesOfBase } from '../run/craft';
import { affixInfo, rangeText } from '../run/craftPlan';
import type { Controller } from '../run/controller';
import { slotsFor } from '../run/inventory';
import { slotName } from '../run/inventoryOps';
import {
  knuckleCraft,
  knuckleFinds,
  knuckleHasAny,
  knucklePrice,
  knuckleProblem,
  leaveKnucklebone,
} from '../run/knucklebone';
import type { RunState } from '../run/run';
import { useViewport } from './device';
import { infoProps } from './info';
import { KnucklePortrait } from './KnucklePortrait';
import { armourLine, Stones, weaponLine } from './ItemCard';
import { ringProps } from './leaf/ring';
import { sfx } from './sound/engine';

/**
 * The Knucklebone Man, met on a cleared map that held him (docs/LOOT.md 2d): he works on what the character wears, paid
 * with the map's finds. Two zones: the gear to choose from (a fixed grid of the ten slots on a wide screen; slot buttons
 * beside his painting on a narrow one) and what he does, what it costs and what came of it. Each craft is final.
 */

const plaque = (on: boolean) => ({
  'data-paint': 'panel',
  'data-thin': on ? undefined : '',
  'data-pk': on ? 'on' : '',
});

/** The width from which the gear is a fixed grid of ten cards beside his zone. */
const GRID_FROM = 1100;

const NO_UNIQUE =
  'The item is remade: a strong rare, a plain drop, or dust. Its base has no unique.';

/** What each option costs, in general, before a piece is chosen. */
const PRICES: Record<KnuckleOption, string> = {
  add: '1st 1 magic, 2nd 2 magic, then 1, 2, 3, 4 rares',
  affix: "1 find of the item's rarity",
  tier: "2 finds of the item's rarity",
  sockets: '1 find with as many sockets, one more each time',
  gamble: '1 unique',
};

const FELL: Record<GambleFall, string> = {
  destroyed: 'The bones say no. It crumbles to dust.',
  plain: 'The bones shrug. It is plain now.',
  strong: 'The bones grin. A fine rare.',
  unique: 'The bones sing. A unique.',
};
const DONE = 'The bones fall. It is done.';
const RANK: Record<Rarity, number> = { normal: 0, magic: 1, rare: 2, unique: 3 };
const FLAVOUR = stopDef('knucklebone').flavour;

/** What an option does to this item (a gamble on a base with no unique says so before paying). */
const optionText = (option: KnuckleOption, it: Item) =>
  option === 'gamble' && !uniquesOfBase(itemBase(it.baseId).id).length
    ? NO_UNIQUE
    : KNUCKLE_OPTIONS.find((o) => o.id === option)!.text;

const affixText = (a: AffixRoll) => modsText(a.mods).join(', ');
const tierText = (it: Item, a: AffixRoll) => {
  const i = affixInfo(it, a);
  return `tier ${i.rank}/${i.tiers}`;
};
/** The piece's numbers: a weapon's damage, speed and crit, or an armour piece's defences. */
const baseText = (it: Item): string => {
  const w = weaponLine(it);
  if (w) return [w.phys, ...w.extra, w.speed, w.crit].join(' · ');
  return (armourLine(it) ?? []).map((p) => p.text).join(' · ');
};

/** What a find is, in a line: its slot, its base and its sockets (it is paid away, never worn). */
function findText(f: Item): string {
  const s = slotsFor(f)[0];
  const slot = s === 'ring1' || s === 'ring2' ? 'Ring' : s ? slotName(s) : '';
  const base = itemBase(f.baseId).name;
  const n = f.sockets.length;
  return [slot, base !== f.name ? base : '', n ? `${n} socket${n > 1 ? 's' : ''}` : '']
    .filter(Boolean)
    .join(' · ');
}

/**
 * "from +6 to maximum Life to +118 to maximum Life (tiers 8 to 13)" as "+6–118 to maximum Life, tiers 8 to 13" where the
 * two ends are one stat with one number; otherwise the ends joined by "to".
 */
function rangeShort(r: string): string {
  const m = r.match(/^from (.+) to (.+) \((tiers? [^)]+)\)$/);
  if (!m) return r.replace(/\s*\((tiers? [^)]+)\)$/, ', $1');
  const num = /\d+(\.\d+)?/g;
  const both = `${m[1]} to ${m[2]}`;
  const cut = [...both.matchAll(/ to /g)]
    .map((x) => [both.slice(0, x.index), both.slice(x.index! + 4)])
    .find(([a, b]) => a.replace(num, 'N') === b.replace(num, 'N'));
  const [lo, hi] = cut ?? [m[1], m[2]];
  const nlo = lo.match(num) ?? [];
  const nhi = hi.match(num) ?? [];
  if (cut && nlo.length === 1) return `${lo.replace(nlo[0], `${nlo[0]}–${nhi[0]}`)}, ${m[3]}`;
  return `${lo} to ${hi}, ${m[3]}`;
}

/** What came of the last craft, shown in his zone and marked on the card. */
type Outcome =
  | {
      kind: 'line';
      slot: EquipSlot;
      family: string;
      was: string;
      wasT: string;
      now: string;
      nowT: string;
    }
  | {
      kind: 'added';
      slot: EquipSlot;
      family: string;
      now: string;
      nowT: string;
      up: Rarity | null;
      was: string;
      name: string;
    }
  | { kind: 'sockets'; slot: EquipSlot; was: number; now: number }
  | { kind: 'remade'; slot: EquipSlot; was: string; now: string; rarity: Rarity }
  | { kind: 'dust'; slot: EquipSlot; was: string };

/** The outcome of a craft, from the piece before it and after it. */
function outcomeOf(
  option: KnuckleOption,
  slot: EquipSlot,
  before: Item,
  after: Item | undefined,
  familyId: string | null,
  fall?: GambleFall,
): Outcome {
  if (!after) return { kind: 'dust', slot, was: before.name };
  if (option === 'gamble' || fall)
    return { kind: 'remade', slot, was: before.name, now: after.name, rarity: after.rarity };
  if (option === 'sockets')
    return { kind: 'sockets', slot, was: before.sockets.length, now: after.sockets.length };
  if (option === 'add') {
    const a = after.affixes[after.affixes.length - 1];
    return {
      kind: 'added',
      slot,
      family: a.family,
      now: affixText(a),
      nowT: tierText(after, a),
      up: after.rarity !== before.rarity ? after.rarity : null,
      was: before.name,
      name: after.name,
    };
  }
  // A re-rolled affix keeps its place on the item.
  const i = before.affixes.findIndex((a) => a.family === familyId);
  const a = before.affixes[i];
  const b = after.affixes[i] ?? a;
  return {
    kind: 'line',
    slot,
    family: b.family,
    was: affixText(a),
    wasT: tierText(before, a),
    now: affixText(b),
    nowT: tierText(after, b),
  };
}

export function KnuckleMeet({ c }: { c: Controller }) {
  const run = c.run!;
  const vp = useViewport();
  const grid = vp.width >= GRID_FROM;
  const [slot, setSlot] = useState<EquipSlot | null>(null);
  const [option, setOption] = useState<KnuckleOption | null>(null);
  const [affix, setAffix] = useState<string | null>(null);
  const [pay, setPay] = useState<number[]>([]);
  const [look, setLook] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [tosses, setTosses] = useState(0);
  const def = stopDef('knucklebone');
  const worn = (s: EquipSlot) => run.build.equipment[s] ?? null;
  const chosen = slot ? worn(slot) : null;
  const workable = !!chosen && !chosen.uniqueId && !chosen.sealed;
  // On the cleared map he holds the way out; an older save's meeting was at camp.
  const leave = () => (c.knuckleWait ? c.leaveKnuckle() : c.craft((r) => leaveKnucklebone(r)));

  const pickSlot = (s: EquipSlot) => {
    if (s !== slot) {
      setSlot(s);
      setOption(null);
      setAffix(null);
      setPay([]);
      setLook(null);
    }
    if (outcome && outcome.slot !== s) setOutcome(null);
    if (!outcome || outcome.slot !== s) setSaid(null);
  };
  const pickOption = (o: KnuckleOption) => {
    setOption(o);
    setAffix(null);
    setPay([]);
    setLook(null);
    setSaid(null);
    setOutcome(null);
  };
  const needAffix = option === 'affix' || option === 'tier';
  const picking = needAffix && workable;
  const pickLine = (fam: string) => {
    setAffix(fam);
    setPay([]);
    setLook(null);
  };

  const price = workable && option ? knucklePrice(run, option, chosen) : null;
  // The commoner finds first: a rarer one may pay for an add, but is seldom what the player means to give.
  const finds = (workable && option ? knuckleFinds(run, option, chosen) : []).sort(
    (x, y) => RANK[x.rarity] - RANK[y.rarity],
  );
  const make = () => {
    if (!slot || !chosen || !option) return;
    const before = chosen;
    const fam = affix;
    const res = c.craft((r) => knuckleCraft(r, option, before.uid, fam, pay));
    if (res?.ok) {
      sfx('dust');
      setTosses((n) => n + 1);
      setSaid(res.fall ? FELL[res.fall] : DONE);
      setOutcome(outcomeOf(option, slot, before, c.run!.build.equipment[slot], fam, res.fall));
      setOption(null);
      setAffix(null);
      setPay([]);
      setLook(null);
    } else {
      sfx('denied');
      setSaid(res && !res.ok ? res.reason : null);
    }
  };

  const nothing = !knuckleHasAny(run) && !outcome;
  const changedFamily =
    outcome && (outcome.kind === 'line' || outcome.kind === 'added') ? outcome.family : null;

  const card = (s: EquipSlot, full: boolean) => (
    <GearCard
      key={s}
      slot={s}
      it={worn(s)}
      full={full}
      // A phone's one card needs no mark: its slot button has it.
      sel={!full && s === slot}
      changed={outcome?.slot === s ? changedFamily : null}
      picking={s === slot && picking}
      up={EQUIP_SLOTS.indexOf(s) % 5 >= 3}
      affix={affix}
      onPick={() => pickSlot(s)}
      onLine={pickLine}
    />
  );

  const head = (
    <h2 id="knuckle-head" class="lf-h" {...infoProps(GLOSSARY.knucklebone)}>
      {def.name}
    </h2>
  );

  const said_ = said && <div class="kb-said">{said}</div>;
  const him = grid ? (
    <div class="kb-him">
      <KnucklePortrait tosses={tosses} />
      <div class="kb-him-text">
        {chosen && workable ? (
          <>
            <div class={'kb-picked ' + chosen.rarity}>{chosen.name}</div>
            <div>
              {slotName(slot!)} · {itemBase(chosen.baseId).name}
            </div>
            {baseText(chosen) && <div class="muted">{baseText(chosen)}</div>}
            {modsText(chosen.implicits).map((l) => (
              <div key={l} class="muted">
                {l}
              </div>
            ))}
            {said_}
          </>
        ) : (
          said_ || <div class="kb-flav">{FLAVOUR}</div>
        )}
      </div>
    </div>
  ) : (
    said_
  );

  const act = (() => {
    if (nothing) return <div class="kb-hint">Nothing in this map's spoils tempts him.</div>;
    if (!chosen || !workable)
      return (
        <>
          {outcome && <OutcomeBlock o={outcome} />}
          <Overview run={run} />
          {!said && (
            <div class="kb-hint">
              {grid ? 'Choose a piece of your gear.' : 'Choose a slot beside him.'}
            </div>
          )}
        </>
      );
    const a = needAffix ? chosen.affixes.find((x) => x.family === affix) : null;
    return (
      <>
        {outcome && <OutcomeBlock o={outcome} />}
        <div class="kb-step">
          <div class="kb-sub">What he does</div>
          <div class="kb-menu">
            {KNUCKLE_OPTIONS.map((o) => {
              const why = knuckleProblem(run, o.id, chosen);
              const p = knucklePrice(run, o.id, chosen);
              const on = option === o.id;
              const have = knuckleFinds(run, o.id, chosen).length;
              return (
                <button
                  key={o.id}
                  class={'kb-opt' + (on ? ' sel' : '') + (why ? ' off' : '')}
                  {...plaque(on)}
                  disabled={why !== null}
                  onClick={() => pickOption(o.id)}
                >
                  <span class="kb-opt-top">
                    <span class="kb-opt-name">{o.name}</span>
                    <span class="kb-opt-price">
                      {p.what}
                      {!why && <span class="muted"> · {have} found</span>}
                    </span>
                  </span>
                  {(on || why) && <span class="muted">{optionText(o.id, chosen)}</span>}
                  {why && <span class="kb-why">{why}</span>}
                </button>
              );
            })}
          </div>
        </div>
        {needAffix && (
          <div class="kb-step">
            <div class="kb-sub">The affix</div>
            {a ? (
              <div class="kb-row sel" {...plaque(true)}>
                <span>{affixText(a)}</span>
                <span class="muted">
                  {(() => {
                    const i = affixInfo(chosen, a);
                    const r =
                      option === 'tier'
                        ? rangeText(family(a.family), rerollLevel(run, chosen))
                        : undefined;
                    return `tier ${i.rank} of ${i.tiers}${r ? ` · rolls ${rangeShort(r)}` : ''}`;
                  })()}
                </span>
              </div>
            ) : (
              <div class="kb-hint">
                Tap the line you want to re-roll on the {grid ? 'card at the left' : 'card above'}.
              </div>
            )}
          </div>
        )}
        {option && price && (!needAffix || a) && (
          <div class="kb-step">
            <div class="kb-sub">
              Pay{' '}
              <small>
                {price.what} found in this map ·{' '}
                <span class="kb-nowrap">
                  {pay.length} of {price.count}
                </span>
              </small>
            </div>
            <div class="kb-rows">
              {finds.map((f) => {
                const on = pay.includes(f.uid);
                return (
                  <button
                    key={f.uid}
                    class={'kb-row' + (on ? ' sel' : '')}
                    {...plaque(on)}
                    onClick={() => {
                      setLook(f.uid);
                      setPay(
                        on ? pay.filter((u) => u !== f.uid) : [...pay, f.uid].slice(-price.count),
                      );
                    }}
                  >
                    <span class={'kb-row-name ' + f.rarity}>{f.name}</span>
                    <span class="muted">{findText(f)}</span>
                  </button>
                );
              })}
            </div>
            {(() => {
              const f = finds.find((x) => x.uid === look);
              return f && <GearCard it={f} full paid />;
            })()}
          </div>
        )}
      </>
    );
  })();

  const why =
    !workable || !option || !price
      ? null
      : needAffix && !affix
        ? 'Choose an affix'
        : pay.length !== price.count
          ? `Choose ${price.what} to pay`
          : null;
  const foot = (
    <div class="kb-foot">
      {workable && option && (
        <>
          <button class="btn primary" disabled={why !== null} onClick={make}>
            {KNUCKLE_OPTIONS.find((o) => o.id === option)!.name}
          </button>
          {why && <span class="kb-why">{why}</span>}
        </>
      )}
      <button class="btn kb-go" onClick={leave}>
        Go on
      </button>
    </div>
  );

  const body = grid ? (
    <div class="kb-body">
      <div class="kb-pick">
        <div class="kb-sub">Your gear</div>
        <div class="kb-grid">{EQUIP_SLOTS.map((s) => card(s, false))}</div>
      </div>
      <div class="kb-act">
        <div class="kb-act-body">
          {him}
          {act}
        </div>
        {foot}
      </div>
    </div>
  ) : (
    <div class="kb-body narrow">
      <div class="kb-top">
        <KnucklePortrait tosses={tosses} />
        <div class="kb-slots">
          {EQUIP_SLOTS.map((s) => {
            const it = worn(s);
            const off = !it || !!it.uniqueId || !!it.sealed;
            return (
              <button
                key={s}
                class={
                  'kb-slot' +
                  (it ? ' ' + it.rarity : ' empty') +
                  (s === slot ? ' sel' : '') +
                  (outcome?.slot === s ? ' changed' : '')
                }
                {...ringProps(s === slot)}
                disabled={off}
                onClick={() => pickSlot(s)}
              >
                <span>{slotName(s)}</span>
                {it && it.sockets.length > 0 && <Stones sockets={it.sockets} />}
              </button>
            );
          })}
        </div>
      </div>
      <div class="kb-flav">{FLAVOUR}</div>
      {chosen && workable && card(slot!, true)}
      <div class="kb-act">
        <div class="kb-act-body">
          {him}
          {act}
        </div>
        {foot}
      </div>
    </div>
  );

  return (
    <div class="reward-modal" role="dialog" aria-modal="true" aria-labelledby="knuckle-head">
      <div class="reward-scroll">
        <div class={'reward kb' + (grid ? ' wide' : '')} data-paint="panel" data-field="porphyry">
          {head}
          {body}
        </div>
      </div>
    </div>
  );
}

/** What he does and what it costs, before a piece is chosen, and what the map left to pay with. */
function Overview({ run }: { run: RunState }) {
  const k = run.knuckle;
  const left = run.inventory.filter(
    (x): x is Item => x.kind === 'item' && !!k?.finds.includes(x.uid) && !k.worked?.includes(x.uid),
  );
  const counts = (['rare', 'magic', 'unique'] as const)
    .map((r) => [r, left.filter((f) => f.rarity === r).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <div class="kb-step">
      <div class="kb-sub">What he does</div>
      <div class="kb-rows">
        {KNUCKLE_OPTIONS.map((o) => (
          <div key={o.id} class="kb-opt" {...plaque(false)}>
            <span class="kb-opt-top">
              <span class="kb-opt-name">{o.name}</span>
              <span class="kb-opt-price">{PRICES[o.id]}</span>
            </span>
            <span class="muted">{o.text}</span>
          </div>
        ))}
      </div>
      <div class="kb-finds">
        <span>Found in this map:</span>
        {counts.length ? (
          counts.map(([r, n]) => (
            <span key={r} class={r}>
              {n} {r}
            </span>
          ))
        ) : (
          <span class="muted">nothing</span>
        )}
      </div>
    </div>
  );
}

function OutcomeBlock({ o }: { o: Outcome }) {
  return (
    <div class="kb-outcome" {...plaque(false)}>
      {o.kind === 'line' && (
        <>
          <div class="kb-ln">
            <span class="kb-was">{o.was}</span>
            <span class="kb-tier">{o.wasT}</span>
          </div>
          <div class="kb-ln">
            <span class="kb-now">→ {o.now}</span>
            <span class="kb-tier">{o.nowT}</span>
          </div>
        </>
      )}
      {o.kind === 'added' && (
        <>
          {o.up && (
            <>
              <div class="kb-ln">
                <span class="kb-was">{o.was}</span>
              </div>
              <div class="kb-ln">
                <span>
                  → <span class={o.up}>{o.name}</span>, {o.up} now
                </span>
              </div>
            </>
          )}
          <div class="kb-ln">
            <span class="kb-now">+ {o.now}</span>
            <span class="kb-tier">{o.nowT}</span>
          </div>
        </>
      )}
      {o.kind === 'sockets' && (
        <div class="kb-ln">
          <span>
            <span class="kb-was">
              {o.was} socket{o.was === 1 ? '' : 's'}
            </span>{' '}
            <span class="kb-now">
              → {o.now} socket{o.now === 1 ? '' : 's'}
            </span>
          </span>
        </div>
      )}
      {o.kind === 'remade' && (
        <>
          <div class="kb-ln">
            <span class="kb-was">{o.was}</span>
          </div>
          <div class="kb-ln">
            <span>
              → <span class={o.rarity}>{o.now}</span>
            </span>
          </div>
        </>
      )}
      {o.kind === 'dust' && (
        <>
          <div class="kb-ln">
            <span class="kb-was">{o.was}</span>
          </div>
          <div class="kb-ln">
            <span class="muted">→ dust</span>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * A piece of gear on a card: its name, then each affix on one line with its tier (1 the best). In the grid (not `full`) the
 * card is a fixed size, its numbers and implicits in its tip; `full` (a phone's chosen piece, a find being paid) shows them.
 * While an affix is being chosen its lines are taps.
 */
function GearCard({
  slot,
  it,
  full,
  sel,
  changed,
  picking,
  affix,
  paid,
  up,
  onPick,
  onLine,
}: {
  slot?: EquipSlot;
  it: Item | null;
  full: boolean;
  sel?: boolean;
  changed?: string | null;
  picking?: boolean;
  affix?: string | null;
  paid?: boolean;
  /** A card in the grid's lower rows grows upward while its lines are picked. */
  up?: boolean;
  onPick?: () => void;
  onLine?: (family: string) => void;
}) {
  const label = paid ? 'Paid away' : slot ? slotName(slot) : '';
  if (!it)
    return (
      <div class="kb-card empty">
        <div class="kb-card-top">
          <span class="muted">Nothing worn</span>
          <span class="kb-card-slot">{label}</span>
        </div>
      </div>
    );
  const off = !paid && (!!it.uniqueId || !!it.sealed);
  const base = itemBase(it.baseId).name;
  const numbers = baseText(it);
  const implicits = modsText(it.implicits);
  const rule = it.uniqueMods ? modsText(it.uniqueMods) : [];
  const tip = full
    ? undefined
    : [it.name, base, numbers, ...implicits, ...it.affixes.map(affixText), ...rule]
        .filter(Boolean)
        .join('\n');
  const lines = (
    <div class="kb-lines">
      {full &&
        implicits.map((l) => (
          <div key={l} class="kb-ln imp">
            <span>{l}</span>
          </div>
        ))}
      {it.affixes.map((a) =>
        picking ? (
          <button
            key={a.family}
            class={'kb-ln pickable' + (a.family === affix ? ' chosen' : '')}
            onClick={(e) => {
              e.stopPropagation();
              onLine?.(a.family);
            }}
          >
            <span>{affixText(a)}</span>
            <span class="kb-tier">{tierText(it, a)}</span>
          </button>
        ) : (
          <div key={a.family} class={'kb-ln' + (a.family === changed ? ' diff' : '')}>
            <span>{affixText(a)}</span>
            <span class="kb-tier">{tierText(it, a)}</span>
          </div>
        ),
      )}
      {rule.map((l) => (
        <div key={l} class="kb-ln">
          <span>{l}</span>
        </div>
      ))}
    </div>
  );
  const inner = (
    <>
      <div class="kb-card-top">
        <span class={'kb-card-name ' + it.rarity}>{it.name}</span>
        <span class="kb-card-right">
          {!full && it.sockets.length > 0 && <Stones sockets={it.sockets} />}
          <span class="kb-card-slot">{label}</span>
        </span>
      </div>
      {full && (
        <div class="kb-card-base muted">
          {base !== it.name && <span>{base}</span>}
          {numbers && <span>{numbers}</span>}
          {it.sockets.length > 0 && <Stones sockets={it.sockets} />}
        </div>
      )}
      {off && (
        <div class="kb-why">He will not touch {it.uniqueId ? 'a unique' : 'a sealed item'}.</div>
      )}
      {lines}
    </>
  );
  // While an affix is chosen the card grows over its neighbours, so every line can be tapped.
  const cls =
    'kb-card' +
    (full ? ' full' : '') +
    (sel ? ' sel' : '') +
    (off ? ' off' : '') +
    (picking && !full ? ' picking' + (up ? ' up' : '') : '');
  // A card whose lines are taps is not itself a button (no buttons inside buttons).
  if (off || paid || picking || full || !onPick)
    return (
      <div class={cls} {...plaque(!!sel)} title={tip}>
        {inner}
      </div>
    );
  return (
    <button class={cls} {...plaque(!!sel)} title={tip} onClick={onPick}>
      {inner}
    </button>
  );
}
