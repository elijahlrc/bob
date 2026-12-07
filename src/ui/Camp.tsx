import { loadShade } from '../rivals';
import { shadeKey } from '../run/shades';
import { DebugPanel } from './Debug';
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Character } from '../calc/character';
import { classDef } from '../data/classes';
import type { EquipSlot } from '../data/types';
import { affixText, mapAffixDef, rewardText } from '../data/mapAffixes';
import { flaskBase } from '../data/flasks';
import { densityFor } from '../data/density';
import { themeDef } from '../data/themes';
import { offersFor } from '../run/preview';
import { holdsFacetSister, holdsKnucklebone, nextRespite } from '../run/offers';
import { xpToNext } from '../data/xpTable';
import { resistPenaltyForMap } from '../gen/mapPlan';
import type { Controller } from '../run/controller';
import { chalkAdd, chalkOptions, chalkRemove } from '../run/craft';
import { passivePoints, type RunState } from '../run/run';
import { markSeen, unseenItems } from '../run/found';
import { ask } from './Confirm';
import { infoProps, tapInfo } from './info';
import { sfx } from './sound/engine';
import { loadPref, savePref } from './prefs';
import type { CondId } from '../mods/types';
import { Items } from './Items';
import { MapReportView } from './MapReport';
import { OfferInfo, OfferKinds, OfferPerils, OfferSpoils } from './OfferInfo';
import { Rehearsal } from './rehearsal';
import { CampGems, startGuarded } from './GemFlow';
import { introSeen, seeIntro } from './intro';
import { FLASK_REFILL } from '../data/glossary';
import { RunIntro, TABS } from './RunIntro';
import { SupportIntro } from './SupportIntro';
import { BossAhead, BossCard } from './BossCard';
import { BOSSES, bossForMap } from '../data/bosses';
import type { OfferPreview } from '../run/preview';
import { Reward } from './Reward';
import { Sheet, SheetSituations, sheetSituations } from './Sheet';
import { CRAFTING_OPEN } from '../data/constants';
import { Workbench } from './Workbench';
import { Skills } from './Skills';
import { Strategy } from './Strategy';
import { StopEmblem, StopScreen } from './Stop';
import { RespiteScreen } from './Respite';
import { EffectsBar } from './EffectsBar';
import { waysideOf } from '../run/wayside';
import { reprieveDef } from '../data/reprieves';
import { Satchel } from './Satchel';
import { EscapeNotice, escapedBy } from './EscapeNotice';
import { Tip } from './Tip';
import { stopDef } from '../data/stops';
import { TreeView } from './TreeView';
import { UpdateNotice } from './UpdateNotice';
import { UiScalePicker } from './UiScalePicker';
import { KnuckleMeet } from './Knucklebone';
import { knuckleMeeting } from '../run/knucklebone';

type Tab = 'tree' | 'sheet' | 'skills' | 'strategy' | 'items' | 'workbench' | 'report' | 'next';

/**
 * The walk through the camp after a map (docs/STREAMLINE.md S3): the Next button steps through these, so a player who
 * changes nothing can review the new items, the skills and any passive points, and reach the map choice, by clicking in
 * one place. A tab off the walk goes straight to the map choice.
 */
const WALK: Tab[] = ['items', 'skills', 'tree', 'next'];
const WALK_NAME: Partial<Record<Tab, string>> = {
  items: 'Items',
  skills: 'Skills',
  tree: 'Passive tree',
  strategy: 'Strategy',
  sheet: 'Character',
  report: 'Last map',
};

/**
 * A player's first walk (docs/PLAYTEST.md 11): every tab once, each with its line, until each has been opened; then the
 * short walk. The tabs opened are kept per device (`walk.visited`); the walk is done when `walk` is seen.
 */
const FIRST_WALK_MAPS = 5;
const FIRST_WALK: Tab[] = ['items', 'skills', 'strategy', 'tree', 'sheet', 'report'];
/** The line of the run intro (`TABS`) for each tab of the first walk. */
const WALK_LINE: Partial<Record<Tab, string>> = Object.fromEntries(
  FIRST_WALK.map((t) => [t, TABS.find(([name]) => name === WALK_NAME[t])?.[1] ?? '']),
);

/**
 * The step after `tab` on the walk. The passive tree is a step only while there are points to spend. On the first walk,
 * the next tab not yet opened (`unseen`), in the walk's order.
 */
function nextStep(tab: Tab, points: number, unseen?: Tab[]): Tab {
  if (unseen && unseen.length > 0) {
    const at = FIRST_WALK.indexOf(tab);
    return (
      unseen.find((t) => FIRST_WALK.indexOf(t) > at) ?? unseen.find((t) => t !== tab) ?? 'next'
    );
  }
  const at = WALK.indexOf(tab);
  if (at < 0) return 'next';
  return WALK.slice(at + 1).find((t) => t !== 'tree' || points > 0) ?? 'next';
}

/**
 * A boss map's offer (docs/BOSSES.md 10): the one way on, presented as a level apart from all the others: a wide arched
 * niche with a vermilion plaque hung over its arch, the boss's name and portrait, a short description, then the map that
 * leads to it.
 */
function BossOffer({ c, o, pick }: { c: Controller; o: OfferPreview; pick: Pick }) {
  const run = c.run!;
  const id = bossForMap(run.map)!;
  const boss = BOSSES[id];
  const name = boss.name[0].toUpperCase() + boss.name.slice(1);
  const t = themeDef(o.themeId);
  const on = pick.picked === 0;
  return (
    <div class="boss-offer-wrap">
      <button
        class={'boss-offer' + (on ? ' picked' : '')}
        data-paint="panel"
        data-field={on ? 'vermilion' : undefined}
        data-arch
        data-pearls
        data-foot
        aria-pressed={on}
        onClick={() => (on ? void startGuarded(c, 0) : pick.set(0))}
      >
        <div class="boss-offer-banner" data-paint="panel" data-thin data-field="bitumen">
          Boss · map {run.map}
          {id === 'unmaker' ? ' · the last' : ''}
        </div>
        <div class="boss-offer-name">{name}</div>
        {c.portrait && <img class="boss-portrait" src={c.portrait(boss.type)} alt={name} />}
        <BossCard boss={boss} />
        <div
          class="boss-offer-way"
          {...tapInfo(`${name} waits alone in an arena past its last room.`)}
        >
          <strong>{t.name}</strong>, level {o.areaLevel}
        </div>
        <OfferKinds
          o={o}
          density={densityFor(run.seed, o.id, run.map, o.type)}
          knuckle={holdsKnucklebone(run.seed, run.map, o)}
          sister={holdsFacetSister(run.seed, run.map, o)}
        />
        <OfferSpoils o={o} />
        <OfferPerils o={o} />
        {on && <EnterWord />}
      </button>
      {(run.currency.chalk ?? 0) > 0 && <Chalk c={c} offer={0} />}
    </div>
  );
}

/**
 * Which card of the Next map tab is picked (docs/MAP-ICONS.md 2): every choice, a map, the boss, a Respite or a stop, is
 * entered by two taps on its card, the first picking it, the second entering it.
 */
type Pick = { picked: number | null; set: (i: number) => void };

/** The word across a picked card, which is then its whole button. */
const EnterWord = () => <span class="offer-start">Enter</span>;

/** Wayfinder's Chalk on an offered map: add one of three affixes, or remove one (EXPANSION 8.2). */
function Chalk({ c, offer }: { c: Controller; offer: number }) {
  const run = c.run!;
  const have = run.offers[offer].affixes;
  const level = run.offers[offer].areaLevel;
  const chalk = run.currency.chalk ?? 0;
  return (
    <div class="chalk">
      <div class="chalk-count">Wayfinder's Chalk × {chalk}</div>
      {chalkOptions(run, offer).map((id) => (
        <button
          key={id}
          class="btn small"
          title={`Add: ${affixText(mapAffixDef(id), level)} (${rewardText(mapAffixDef(id), level)})`}
          onClick={() => c.craft((r) => chalkAdd(r, offer, id))}
        >
          + {mapAffixDef(id).name}
        </button>
      ))}
      {chalk >= 2 &&
        have.map((id) => (
          <button
            key={id}
            class="btn small danger"
            title={`Remove: ${affixText(mapAffixDef(id), level)} (costs 2)`}
            onClick={() => c.craft((r) => chalkRemove(r, offer, id))}
          >
            − {mapAffixDef(id).name}
          </button>
        ))}
    </div>
  );
}

/** When the next Respite comes (docs/ATTRITION.md): the sets follow from the seed alone, so camp can say. */
function RespiteAhead({ run }: { run: RunState }) {
  // The one on offer now counts first (the playtests: skipping it hid the last rest before a boss). Its card shows it, so camp
  // speaks only when it is the last rest before a boss.
  if (run.offers.some((o) => o.kind === 'respite')) {
    const boss = bossForMap(run.map + 1);
    if (!boss) return null;
    return (
      <div class="camp-last" data-paint="panel" data-thin>
        {`The last rest before ${BOSSES[boss].name}: a Respite is on offer.`}
      </div>
    );
  }
  const at = nextRespite(run.seed, run.map);
  if (!at) return null;
  const n = at - run.map;
  return (
    <div class="camp-last" data-paint="panel" data-thin>
      Next Respite in {n} level{n > 1 ? 's' : ''} (map {at})
    </div>
  );
}

/** The first time the worn flasks run low, once per device (docs/PLAYTEST.md 2): what refills them. */
function FlasksLow({ run }: { run: RunState }) {
  const [seen, setSeen] = useState(() => introSeen('flasks'));
  const low = run.build.flasks.some((f) => f && (run.vitals.flasks[f.uid] ?? 1) < FLASKS_LOW);
  if (seen || !low) return null;
  return (
    <div class="tip" data-paint="panel" data-thin>
      <div class="tip-text">Your flasks are running low. {FLASK_REFILL}</div>
      <button
        class="btn small"
        onClick={() => {
          seeIntro('flasks');
          setSeen(true);
        }}
      >
        Got it
      </button>
    </div>
  );
}
/** A worn flask holding less than this share of its charges is low. */
const FLASKS_LOW = 1 / 3;

/** What the character carries into the next map (docs/MAPS.md section 8). */
function Arriving({ run, ch }: { run: RunState; ch: Character }) {
  const v = run.vitals;
  const flasks = run.build.flasks.filter((f) => f !== null);
  const pct = (f: number) => Math.round(Math.max(0, Math.min(1, f)) * 100);
  const gauge = (kind: 'life' | 'mana', label: string, f: number) => (
    <div class="bar arriving-bar" title={`${label} ${pct(f)}%`}>
      <div class={`bar-fill arriving-${kind}`} style={{ width: `${pct(f)}%` }} />
      <span class="bar-text">
        {label} {pct(f)}%
      </span>
    </div>
  );
  return (
    <div
      class="arriving"
      aria-label={`Arriving with life ${pct(v.life)}%, mana ${pct(v.mana)}%`}
      {...infoProps('What you carry into the next map. Camp restores a little life and mana.')}
    >
      <div class="arriving-bars">
        {gauge('life', 'Life', v.life)}
        {gauge('mana', 'Mana', v.mana)}
      </div>
      {flasks.length > 0 && (
        <div class="arriving-flasks">
          {flasks.map((f) => {
            const frac = v.flasks[f!.uid] ?? 1;
            const fill = pct(frac);
            // The charges as numbers (docs/ATTRITION.md: kills don't refill them, so they are worth reading).
            const spec = ch.flasks.find((s) => s.uid === f!.uid);
            const max = spec?.maxCharges ?? flaskBase(f!.baseId).maxCharges;
            const have = Math.floor(max * frac);
            const per = spec?.perUse ?? flaskBase(f!.baseId).perUse;
            const drinks = Math.floor(have / per);
            return (
              // The bottle the map's HUD shows, its glass emptied to the charges carried over.
              <div
                key={f!.uid}
                class="flask"
                data-st="ready"
                title={`${f!.name}: ${have} of ${max} charges, ${drinks} drink${drinks === 1 ? '' : 's'} left`}
              >
                <div
                  class="flask-bottle"
                  data-paint="bottle"
                  data-liquid={flaskBase(f!.baseId).kind}
                  data-fill="1"
                  data-full={fill >= 100 ? '1' : '0'}
                />
                {fill < 100 && (
                  <div class="flask-glass" data-nopaint>
                    <div class="flask-empty" style={{ height: `${100 - fill}%` }} />
                  </div>
                )}
                <span class="flask-count">
                  {have}/{max}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Camp({ c }: { c: Controller }) {
  const run = c.run;
  // Back from a map, the camp opens on what the map dropped (with the reward pick on top), or on the next step of the
  // walk when it dropped nothing. A camp entered from the title opens on the map choice (docs/STREAMLINE.md S2).
  const fromMap = !!run && c.lastResult !== null;
  const [hasDrops] = useState(() => {
    const drops = new Set(run?.lastDrops ?? []);
    return fromMap && run!.inventory.some((x) => drops.has(x.uid));
  });
  // The first walk through every tab, until each has been opened once (docs/PLAYTEST.md 11).
  const [visited, setVisited] = useState<Tab[]>(() =>
    introSeen('walk') ? FIRST_WALK : loadPref<Tab[]>('walk.visited', []),
  );
  const hasReport = !!c.lastResult?.report;
  const unseen = FIRST_WALK.filter((t) => !visited.includes(t) && (t !== 'report' || hasReport));
  // Early in a run only, so a player in the middle of a run when this came in is not walked.
  const firstWalk =
    unseen.length > 0 && !introSeen('walk') && !!run && run.history.length <= FIRST_WALK_MAPS;
  const [tab, setTabState] = useState<Tab>(() => {
    if (!run || !fromMap) return 'next';
    if (run.reward || hasDrops || firstWalk) return 'items';
    return nextStep('items', passivePoints(run));
  });
  // The walk's last tab keeps its line while it is open, after the walk is marked done.
  const [walkEnded, setWalkEnded] = useState(false);
  useEffect(() => {
    if (!firstWalk || visited.includes(tab) || !FIRST_WALK.includes(tab)) return;
    const next = [...visited, tab];
    setVisited(next);
    savePref('walk.visited', next);
    if (FIRST_WALK.every((t) => next.includes(t) || (t === 'report' && !hasReport))) {
      seeIntro('walk');
      setWalkEnded(true);
    }
  }, [tab]);
  // The Items tab shows the upgrades the first time it is opened after a map (the drops when there are none), then the
  // player's own view again.
  const [showDrops, setShowDrops] = useState(fromMap);
  // The slot whose sockets the Skills tab scrolls to (the Items tab's "Edit gems"), for that visit only.
  const [gemSlot, setGemSlot] = useState<EquipSlot | null>(null);
  // A bag gem sent from the Items tab to be socketed: the Skills tab opens with it picked (`n` makes a repeat count).
  const [gemPick, setGemPick] = useState<{ uid: number; n: number } | null>(null);
  // Back from a player's very first map: how a run goes, before the camp (docs/NEWPLAYER.md N10).
  const [runIntro, setRunIntro] = useState(
    () => fromMap && run!.history.length === 1 && !introSeen('run'),
  );
  // The gem just taken from a pick: the camp says where it went (docs/NEWPLAYER.md N7).
  const [taken, setTaken] = useState<number | null>(null);
  const setTab = (t: Tab) => {
    if (tab === 'items' && t !== 'items') setShowDrops(false);
    if (tab === 'skills' && t !== 'skills') setGemSlot(null);
    if (t === ahead) {
      aheadDone.current.add(t);
      setAhead(null);
    }
    setTabState(t);
  };
  // The tabs not open yet are painted ahead, one at a time, out of sight in idle moments (docs/MENU-SPEED.md 3.3): a
  // hidden copy is rendered, the painter makes its paintings a few milliseconds at a time and says when it is done
  // ('leaf-rehearsed'), and the copy goes. The passive tree is left out (it draws itself).
  const [ahead, setAhead] = useState<Tab | null>(null);
  const aheadDone = useRef(new Set<Tab>());
  // An item the Items tab sends to the Workbench ("Craft…") and back ("Show in Items"); `n` makes a repeat count.
  const [focus, setFocus] = useState<{ uid: number; n: number; to: 'items' | 'workbench' } | null>(
    null,
  );
  const goTo = (to: 'items' | 'workbench', uid: number) => {
    if (to === 'workbench' && !CRAFTING_OPEN) return;
    setFocus((f) => ({ uid, n: (f?.n ?? 0) + 1, to }));
    setTab(to);
  };
  // The next map is a tab of its own at every width, with a bar at the bottom.
  const tabsRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // Arrows at the ends of the tab band while tabs are cut off on that side (docs/NEWPLAYER.md N12).
  const [edges, setEdges] = useState({ left: false, right: false });
  // The band is not there on the camp's first render, so it is watched from when it appears.
  const [tabsEl, setTabsEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = tabsEl;
    if (!el) return;
    // An arrow while the first or last tab is cut off at that end. Not the scroll position: on a phone the tabs snap
    // into place with the first one at the edge, which leaves the band scrolled by its own padding.
    const look = () => {
      const tabs = el.querySelectorAll<HTMLElement>('.tab');
      if (!tabs.length) return;
      const box = el.getBoundingClientRect();
      const left = tabs[0].getBoundingClientRect().left < box.left - 1;
      const right = tabs[tabs.length - 1].getBoundingClientRect().right > box.right + 1;
      setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
    };
    look();
    el.addEventListener('scroll', look, { passive: true });
    const ro = new ResizeObserver(look);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', look);
      ro.disconnect();
    };
  }, [tabsEl]);
  const scrollTabs = (dir: -1 | 1) => {
    const el = tabsRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.6, behavior: 'smooth' });
  };
  useEffect(() => {
    tabsRef.current
      ?.querySelector('.tab.on')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    // A tab opens at its top, not where the last one was scrolled to.
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [tab]);
  // The card picked to enter (docs/MAP-ICONS.md 2): a press anywhere off it lets it go; a new level starts with none.
  const [picked, setPicked] = useState<number | null>(null);
  useLayoutEffect(() => setPicked(null), [run?.map]);
  useEffect(() => {
    if (picked === null) return;
    const off = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.('.picked')) setPicked(null);
    };
    window.addEventListener('pointerdown', off, true);
    return () => window.removeEventListener('pointerdown', off, true);
  }, [picked]);
  const pick: Pick = { picked, set: setPicked };
  // A Respite or a stop once entered holds the level (docs/MAP-ICONS.md 2): its screen stays open, through a reload,
  // until the player rests, takes the stop or leaves it.
  const visit = run ? waysideOf(run).respite : null;
  const respiteSlot = visit ? visit.slot : null;
  const stopVisit = run ? waysideOf(run).stopVisit : null;
  const openStop = stopVisit ? stopVisit.slot : null;
  // The rivals stops on offer ask for their fallen player once (src/rivals.ts); their cards wait for the answer.
  useEffect(() => {
    if (!run) return;
    run.offers.forEach((o, i) => {
      if (o.kind === 'stop' && stopDef(o.stop!).rivals) void loadShade(c, i);
    });
  }, [run?.seed, run?.map]);
  useEffect(() => {
    if (ahead) return;
    const order: Tab[] = ['items', 'skills', 'sheet', 'strategy', 'next', 'report'];
    const timer = setTimeout(() => {
      const t = order.find(
        (x) => x !== tab && !aheadDone.current.has(x) && (x !== 'report' || !!c.lastResult?.report),
      );
      if (t) setAhead(t);
    }, 400);
    return () => clearTimeout(timer);
  }, [tab, ahead]);
  useEffect(() => {
    if (!ahead) return;
    const done = () => {
      aheadDone.current.add(ahead);
      setAhead(null);
    };
    window.addEventListener('leaf-rehearsed', done);
    return () => window.removeEventListener('leaf-rehearsed', done);
  }, [ahead]);
  // Ctrl+Z undoes the last camp change (equip, socket, passive point, reward pick ...).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        tag !== 'INPUT' &&
        tag !== 'SELECT'
      ) {
        e.preventDefault();
        c.undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [c]);
  // The situations ticked over the Character tab, remembered per device.
  const [sheetConds, setSheetConds] = useState<CondId[]>(() =>
    loadPref<CondId[]>('sheetSituations', []),
  );
  // New gems are counted on the Skills tab until it has been opened (docs/STREAMLINE.md S4).
  const newGems = run ? unseenItems(run).filter((x) => x.kind === 'gem') : [];
  useEffect(() => {
    if (tab === 'skills' && newGems.length)
      c.act((r) =>
        markSeen(
          r,
          newGems.map((x) => x.uid),
        ),
      );
  }, [tab, newGems.length]);
  const ch = useMemo(
    () =>
      run
        ? new Character(run.build, {
            areaLevel: run.map,
            difficulty: run.difficulty,
            resistPenalty: resistPenaltyForMap(run.map),
          })
        : null,
    [run?.build, run?.difficulty],
  );
  // The Character tab's own character: the situations ticked over it counted as true (the other tabs keep `ch`).
  const situations = useMemo(() => (ch ? sheetSituations(ch) : []), [ch]);
  const sheetCh = useMemo(() => {
    const conds = sheetConds.filter((id) => situations.some((s) => s.id === id));
    return run && ch && conds.length
      ? new Character(run.build, {
          areaLevel: run.map,
          difficulty: run.difficulty,
          resistPenalty: resistPenaltyForMap(run.map),
          conds,
        })
      : ch;
  }, [ch, sheetConds, situations]);
  if (!run || !ch || !sheetCh) return null;
  const sheet = ch.sheet();
  const toggleSituation = (id: CondId) => {
    const next = sheetConds.includes(id) ? sheetConds.filter((x) => x !== id) : [...sheetConds, id];
    setSheetConds(next);
    savePref('sheetSituations', next);
  };
  const last = c.lastResult;
  const pts = passivePoints(run);
  const newCount = unseenItems(run).length;
  // The camp's state and notices, the map choices, and the foot: a column on a narrow screen; on a wide one the state and
  // the foot are a column at the left of the choices, so all of it is in view (docs/PLAYTEST.md 9).
  const side = (
    <>
      <div class="camp-status">
        <UpdateNotice />
        <div class="camp-head">
          <h2>Camp</h2>
          <div class="camp-who">
            {classDef(run.classId).name} · Level {run.build.level}
          </div>
          <div class="xp">
            <div
              class="xp-fill"
              style={{ width: `${Math.min(100, (run.xp / xpToNext(run.build.level)) * 100)}%` }}
            />
          </div>
          <div class="nextmap" data-paint="panel" data-thin>
            Next: map {run.map} of 100 · {run.dust} Bone Dust
          </div>
        </div>
        <Arriving run={run} ch={ch} />
        {run.offers.some((o) => o.kind === 'stop') && <Tip c={c} id="stop" />}
        <Satchel c={c} />
        <BossAhead map={run.map} />
        <RespiteAhead run={run} />
        <FlasksLow run={run} />
        {last && (last.status === 'cleared' || last.status === 'abandoned') && (
          <div class="camp-last" data-paint="panel" data-thin>
            Last map{last.status === 'abandoned' ? ' (abandoned)' : ''}: {last.time.toFixed(0)} s ·{' '}
            {last.kills} kills
            {(last.reprieves ?? []).map(
              (id) =>
                ` · ${reprieveDef(id).name} ${reprieveDef(id).family === 'retreat' ? 'pulled you out' : 'saved you'}`,
            )}
          </div>
        )}
        {!run.reward && (
          <CampGems
            c={c}
            ch={ch}
            taken={taken}
            onSkills={() => setTab('skills')}
            onDismiss={() => setTaken(null)}
          />
        )}
        {pts > 0 && (
          <button class="btn notice" data-paint="panel" data-thin onClick={() => setTab('tree')}>
            You have {pts} unspent passive point{pts > 1 ? 's' : ''}.
          </button>
        )}
      </div>
      {bossForMap(run.map) && run.offers.length === 1 ? (
        <BossOffer c={c} o={offersFor(run)[0]} pick={pick} />
      ) : (
        <div class="theme-choice">
          {offersFor(run).map((o, i) => {
            // Every card is entered the same way (docs/MAP-ICONS.md 2): a tap picks it and makes the whole arch its
            // Enter button; a tap on it then enters. A tap on an icon only shows its words.
            const on = picked === i;
            const pickable = (field: string | undefined, enter: () => void) => ({
              'data-paint': 'panel',
              'data-field': on ? 'vermilion' : field,
              'data-arch': true,
              'data-pearls': true,
              'data-foot': true,
              'aria-pressed': on,
              onClick: () => (on ? enter() : setPicked(i)),
            });
            const entered = (res: { ok: boolean }) => {
              if (!res.ok) sfx('denied');
            };
            if (o.kind === 'respite')
              return (
                <div key={o.id} class="theme-wrap">
                  <button
                    class={'btn theme respite' + (on ? ' picked' : '')}
                    {...pickable('green', () => c.viewRespite(i))}
                  >
                    <div class="theme-name">Respite</div>
                    <div class="muted">Level {o.areaLevel}</div>
                    <div class="affix">
                      A few crafts for Bone Dust, then rest and refill everything.
                    </div>
                    {on && <EnterWord />}
                  </button>
                </div>
              );
            if (o.kind === 'stop') {
              const d = stopDef(o.stop!);
              // A rivals stop is shown but closed until its fallen player is found (docs/ATTRITION.md).
              const st = d.rivals ? c.shades[shadeKey(run, o.id)] : undefined;
              const closed = !!d.rivals && st?.state !== 'ready';
              return (
                <div key={o.id} class="theme-wrap">
                  <button
                    class={'btn theme stop-card' + (on ? ' picked' : '')}
                    disabled={closed}
                    {...pickable('porphyry', () => entered(c.enterStop(i)))}
                  >
                    <div class="theme-name">{d.name}</div>
                    <div class="muted">Level {o.areaLevel}</div>
                    <StopEmblem stop={o.stop!} />
                    <div class="affix">
                      {!closed
                        ? d.text
                        : st?.state === 'closed'
                          ? st.why
                          : 'Asking the rivals list…'}
                    </div>
                    {on && <EnterWord />}
                  </button>
                </div>
              );
            }
            const t = themeDef(o.themeId);
            return (
              <div key={o.id} class="theme-wrap">
                <button
                  class={'btn theme' + (on ? ' picked' : '')}
                  {...pickable(undefined, () => void startGuarded(c, i))}
                >
                  <div class="theme-name">{t.name}</div>
                  <div class="muted">
                    Level {o.areaLevel}
                    {o.offset !== 0 && ` (${o.offset > 0 ? '+' : '−'}${Math.abs(o.offset)})`}
                  </div>
                  <OfferKinds
                    o={o}
                    density={densityFor(run.seed, o.id, run.map, o.type)}
                    knuckle={holdsKnucklebone(run.seed, run.map, o)}
                    sister={holdsFacetSister(run.seed, run.map, o)}
                  />
                  <OfferSpoils o={o} />
                  <div class="offer-row">
                    <OfferInfo o={o} boss={bossForMap(run.map) ?? undefined} more />
                  </div>
                  <OfferPerils o={o} />
                  {on && <EnterWord />}
                </button>
                {(run.currency.chalk ?? 0) > 0 && o.kind === 'map' && <Chalk c={c} offer={i} />}
              </div>
            );
          })}
        </div>
      )}
      <div class="camp-foot">
        <DebugPanel c={c} />
        <UiScalePicker />
        <button
          class="btn"
          onClick={async () => {
            if (
              c.saveFailed &&
              !(await ask({
                title: 'Quit without saving?',
                body: 'This run could not be saved, so leaving now loses it.',
                confirm: 'Quit anyway',
                danger: true,
              }))
            )
              return;
            c.quit();
          }}
        >
          {c.saveFailed ? 'Quit' : 'Save and quit'}
        </button>
        <button
          class="btn danger"
          onClick={async () => {
            const ok = await ask({
              title: 'Abandon this run?',
              body: 'The run ends here and the character is lost.',
              confirm: 'Abandon the run',
              danger: true,
            });
            if (ok) c.abandon();
          }}
        >
          Abandon run
        </button>
      </div>
    </>
  );
  /** What tab `t` shows (the open tab, or a hidden copy of another painted ahead). */
  const body = (t: Tab) => (
    <>
      {t === 'tree' && <TreeView c={c} />}
      {t === 'sheet' && (
        <>
          <EffectsBar run={run} />
          <SheetSituations choices={situations} on={sheetConds} toggle={toggleSituation} />
          <Sheet s={sheetCh === ch ? sheet : sheetCh.sheet()} ch={sheetCh} />
        </>
      )}
      {t === 'skills' && <Skills c={c} ch={ch} focusSlot={gemSlot} focusGem={gemPick} />}
      {t === 'strategy' && <Strategy c={c} ch={ch} />}
      {t === 'items' && !run.reward && (
        <CampGems
          c={c}
          ch={ch}
          taken={taken}
          onSkills={() => setTab('skills')}
          onDismiss={() => setTaken(null)}
          box="items-reward"
        />
      )}
      {t === 'items' && (
        <Items
          c={c}
          ch={ch}
          focus={focus?.to === 'items' ? focus : null}
          onCraft={(uid) => goTo('workbench', uid)}
          onEditGems={(slot) => {
            setGemSlot(slot);
            setTab('skills');
          }}
          onSocketGem={(uid) => {
            setGemPick({ uid, n: (gemPick?.n ?? 0) + 1 });
            setTab('skills');
          }}
          startView={showDrops ? 'upgrades' : undefined}
        />
      )}
      {t === 'workbench' && CRAFTING_OPEN && (
        <Workbench
          c={c}
          focus={focus?.to === 'workbench' ? focus : null}
          onShowInItems={(uid) => goTo('items', uid)}
        />
      )}
      {t === 'report' && last?.report && (
        <MapReportView
          r={last.report}
          title={`Map ${run.history[run.history.length - 1]?.map ?? ''} · ${
            escapedBy(last) ? `escaped by ${reprieveDef(escapedBy(last)!).name}` : last.status
          }`}
        />
      )}
      {t === 'next' && (
        <div class="camp-next camp-side-body">
          {openStop !== null && run.offers[openStop]?.kind === 'stop' ? (
            <StopScreen c={c} slot={openStop} />
          ) : respiteSlot !== null && run.offers[respiteSlot]?.kind === 'respite' ? (
            <RespiteScreen c={c} slot={respiteSlot} />
          ) : (
            side
          )}
        </div>
      )}
    </>
  );
  const shown: Tab = tab;
  const after = nextStep(shown, pts, firstWalk ? unseen : undefined);
  const walkLine = (firstWalk || walkEnded) && WALK_LINE[shown];
  return (
    <div class="screen camp tabbed">
      <EscapeNotice res={last} />
      <div class="camp-main">
        <div
          class="tabs"
          ref={(el) => {
            tabsRef.current = el;
            if (el !== tabsEl) setTabsEl(el);
          }}
        >
          {edges.left && (
            <button
              class="tabs-arrow left"
              aria-label="More tabs to the left"
              tabIndex={-1}
              onClick={() => scrollTabs(-1)}
            >
              ◂
            </button>
          )}
          <button class={'tab' + (shown === 'sheet' ? ' on' : '')} onClick={() => setTab('sheet')}>
            Character
          </button>
          <button class={'tab' + (shown === 'tree' ? ' on' : '')} onClick={() => setTab('tree')}>
            Passive tree{pts > 0 ? ` (${pts})` : ''}
          </button>
          <button class={'tab' + (shown === 'items' ? ' on' : '')} onClick={() => setTab('items')}>
            Items{newCount ? ` (${newCount} new)` : ''}
          </button>
          <button
            class={'tab' + (shown === 'skills' ? ' on' : '')}
            onClick={() => setTab('skills')}
          >
            Skills{newGems.length ? ` (${newGems.length} new)` : ''}
          </button>
          <button
            class={'tab' + (shown === 'strategy' ? ' on' : '')}
            onClick={() => setTab('strategy')}
          >
            Strategy
          </button>
          {CRAFTING_OPEN && (
            <button
              class={'tab' + (shown === 'workbench' ? ' on' : '')}
              onClick={() => setTab('workbench')}
            >
              Workbench{run.pendingCraft ? ' (pick a result)' : ''}
            </button>
          )}
          {last?.report && (
            <button
              class={'tab' + (shown === 'report' ? ' on' : '')}
              onClick={() => setTab('report')}
              title="What each skill dealt and what hurt you on the map you just played."
            >
              Last map
            </button>
          )}
          <button class={'tab' + (shown === 'next' ? ' on' : '')} onClick={() => setTab('next')}>
            Next map
          </button>
          {edges.right && (
            <button
              class="tabs-arrow right"
              aria-label="More tabs to the right"
              tabIndex={-1}
              onClick={() => scrollTabs(1)}
            >
              ▸
            </button>
          )}
        </div>
        <div class="tabs-trim" aria-hidden="true" />
        <div class="tab-body" ref={bodyRef}>
          <div class="tab-scope" data-paint-scope={shown}>
            {body(shown)}
          </div>
          {ahead && ahead !== shown && (
            <Ahead key={ahead} body={bodyRef}>
              <Rehearsal.Provider value={true}>
                <div class="tab-scope" data-paint-scope={ahead}>
                  {body(ahead)}
                </div>
              </Rehearsal.Provider>
            </Ahead>
          )}
        </div>
        <div class="camp-bar">
          {walkLine ? (
            <span class="camp-walk-note">
              <b>{WALK_NAME[shown]}:</b> {walkLine}
            </span>
          ) : (
            <span class="camp-bar-who">
              {classDef(run.classId).name} · Level {run.build.level}
            </span>
          )}
          {CRAFTING_OPEN && run.pendingCraft && shown !== 'workbench' && (
            <button
              class="btn small"
              onClick={() => goTo('workbench', run.pendingCraft!.itemUid)}
              title="A reforge is waiting for you to pick a result."
            >
              Pick the reforge
            </button>
          )}
          <button class="btn small" disabled={!c.canUndo} onClick={() => c.undo()}>
            ↶ Undo
          </button>
          {shown !== 'next' && (
            <button class="btn small primary" onClick={() => setTab(after)}>
              {after === 'next' ? 'Next map' : `Next: ${WALK_NAME[after]}`} ▸
            </button>
          )}
        </div>
      </div>
      {/* The reward pick waits over the camp until a card is taken; the first run's intro, when it shows, comes first. */}
      {run.reward && <Reward c={c} onTaken={setTaken} />}
      {/* An older save's Knucklebone Man, met at camp after the map, waits behind the pick; he is met on the map now (docs/LOOT.md). */}
      {!run.reward && knuckleMeeting(run) && <KnuckleMeet c={c} />}
      {runIntro && <RunIntro onDone={() => setRunIntro(false)} />}
      {!run.reward && !knuckleMeeting(run) && !runIntro && (
        <SupportIntro
          run={run}
          ch={ch}
          onSocket={(uid) => {
            setGemPick({ uid, n: (gemPick?.n ?? 0) + 1 });
            setTab('skills');
          }}
        />
      )}
    </div>
  );
}

/** The style of a map's monsters, when it is not the usual one (docs/MAP-VARIETY.md 3.3). */
let scrollbar: number | null = null;
/** The width of a classic scrollbar on this device (0 where scrollbars overlay the content, as on phones). */
function scrollbarWidth(): number {
  if (scrollbar === null) {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll';
    document.body.appendChild(d);
    scrollbar = d.offsetWidth - d.clientWidth;
    d.remove();
  }
  return scrollbar;
}

/**
 * A hidden copy of a tab, painted ahead (docs/MENU-SPEED.md 3.3): out of sight and out of reach (`inert`), clipped to
 * the tab body so it adds nothing to its scrolling, and as wide as the tab will be when it is opened: a tab that will
 * scroll is a scrollbar narrower than one that will not, whatever the open tab does now. The painter waits until that
 * width is set (`data-rehearse-wait`).
 */
function Ahead({
  body,
  children,
}: {
  body: RefObject<HTMLDivElement | null>;
  children: ComponentChildren;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = body.current;
    const el = box.current;
    const inn = inner.current;
    if (!b || !el || !inn) return;
    const sb = scrollbarWidth();
    if (sb > 0) {
      const cs = getComputedStyle(b);
      const has =
        b.offsetWidth -
          b.clientWidth -
          parseFloat(cs.borderLeftWidth) -
          parseFloat(cs.borderRightWidth) >
        0;
      const will =
        inn.scrollHeight >
        el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (has !== will) inn.style.width = `calc(100% + ${has ? sb : -sb}px)`;
    }
    el.removeAttribute('data-rehearse-wait');
  }, []);
  return (
    <div ref={box} class="lf-rehearse" data-rehearse data-rehearse-wait="" inert aria-hidden="true">
      <div ref={inner} class="lf-rehearse-in">
        {children}
      </div>
    </div>
  );
}
