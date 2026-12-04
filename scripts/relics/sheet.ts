/**
 * The relic art review sheet (docs/RELIC-ART.md): the relics drawn so far by `src/ui/leaf/relicArt.ts`, in place at
 * their true size (the effects bar, the reward pick, a relic card) and close up. Bundled into one page by
 * `scripts/relics/build.mjs` and published as an Artifact for the owner.
 */
import { relicDef } from '../../src/data/runRewards';
import { age } from '../../src/ui/leaf/age';
import { DRAWN, relicPainting } from '../../src/ui/leaf/relicArt';
import { DEXTERITY } from '../../src/ui/leaf/relics/dexterity';
import { FIRST } from '../../src/ui/leaf/relics/first';
import { FLASKS } from '../../src/ui/leaf/relics/flasks';
import { INTELLIGENCE } from '../../src/ui/leaf/relics/intelligence';
import { RULES } from '../../src/ui/leaf/relics/rules';
import { STRENGTH } from '../../src/ui/leaf/relics/strength';
import { TREE } from '../../src/ui/leaf/relics/tree';
import { P, rng, seedOf, type Ramp } from '../../src/ui/leaf/ramps';
import { panel } from '../../src/ui/leaf/shapes';

/** A painting as an image at its true size (art pixels × P), or bigger by `zoom`. */
function img(cv: HTMLCanvasElement, zoom = 1, alt = ''): HTMLImageElement {
  const i = new Image();
  i.src = cv.toDataURL();
  i.alt = alt;
  i.width = cv.width * P * zoom;
  i.height = cv.height * P * zoom;
  i.className = 'px';
  return i;
}

/** Paint a box's ground as the painter does a panel. */
function ground(el: HTMLElement, W: number, H: number, field: Ramp, thin: boolean, key: string) {
  const w = Math.round(W / P);
  const h = Math.round(H / P);
  const cv = age(panel(w, h, { field, thin }), rng(seedOf(key)), {
    texture: 0.55,
    edgeBias: 0.45,
    edgeReach: 12,
    goldLoss: 0.08,
    shadow: true,
    loss: 0.035,
    cracks: Math.min(8, Math.round((w * h) / 6000)),
  });
  el.style.width = `${W}px`;
  el.style.height = `${H}px`;
  el.style.backgroundImage = `url(${cv.toDataURL()})`;
  el.style.backgroundSize = `${w * P}px ${h * P}px`;
}

const h = (tag: string, cls = '', text = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

// One icon size (the owner, 2026-12-03): the reward pick's 44 px, on the effects bar too. The card's picture is new; 96 px
// is a first guess to judge.
const ICON = 22;
const CARD = 48;

/** The families, as the drawings are filed (src/ui/leaf/relics/). */
const FAMILIES: [string, Record<string, unknown>][] = [
  ['The first six', FIRST],
  ['Flasks and provisions', FLASKS],
  ['The passive tree', TREE],
  ['Run rules, Bone Dust and the fight', RULES],
  ['Strength, and strength with dexterity', STRENGTH],
  ['Dexterity, and dexterity with intelligence', DEXTERITY],
  ['Intelligence, and strength with intelligence', INTELLIGENCE],
];

function inPlace(): HTMLElement[] {
  const bars = h('section', 'way');
  bars.append(h('h4', '', `Effects bar, icons only (all ${DRAWN.length} drawn)`));
  const bar = h('div', 'bar');
  const row = h('div', 'icons');
  for (const id of DRAWN) {
    const i = img(relicPainting(id, ICON), 1, relicDef(id).name);
    i.title = `${relicDef(id).name}: ${relicDef(id).text}`;
    row.append(i);
  }
  bar.append(row);
  bars.append(bar);
  // Its ground is painted to the rows the icons take at the width it has.
  requestAnimationFrame(() => {
    const W = Math.min(bars.clientWidth, 680) - (Math.min(bars.clientWidth, 680) % 2);
    const per = Math.max(1, Math.floor((W - 32 + 6) / 50));
    const H = Math.ceil(DRAWN.length / per) * 50 - 6 + 28;
    ground(bar, W, H + (H % 2), 'porphyry', false, 'bar');
  });

  const cards = h('section', 'way');
  cards.append(h('h4', '', 'Relic card'));
  const card = h('div', 'card');
  ground(card, 320, 150, 'lapis', true, 'card');
  const id = 'bulwarkBeforeTheThrone';
  const ct = h('div', 'cardtext');
  const name = h('div', 'plaque', relicDef(id).name);
  ground(name, 180, 32, 'porphyry', true, 'plaque');
  ct.append(name, h('p', '', relicDef(id).text));
  card.append(img(relicPainting(id, CARD), 1, relicDef(id).name), ct);
  cards.append(card);

  cards.append(h('h4', '', 'Reward pick'));
  const pick = h('div', 'pick');
  ['thirstingCup', 'blindFury', 'warringElements'].forEach((id, n) => {
    const r = h('div', 'pickrow');
    ground(r, 320, 60, 'lapis', true, `pick${n}`);
    const t = h('div', 'picktext');
    t.append(h('b', '', relicDef(id).name), h('span', 'muted', 'Relic'));
    r.append(img(relicPainting(id, ICON), 1, relicDef(id).name), t);
    pick.append(r);
  });
  cards.append(pick);
  return [bars, cards];
}

function closeUps(): HTMLElement {
  const out = h('div');
  for (const [title, drawings] of FAMILIES) {
    const ids = Object.keys(drawings);
    if (!ids.length) continue;
    out.append(h('h3', 'family', title));
    const s = h('div', 'close');
    for (const id of ids) {
      const d = relicDef(id);
      const fig = h('figure', 'relic');
      const cap = h('figcaption');
      cap.append(h('b', '', d.name), h('span', 'muted', d.text));
      const pics = h('div', 'pics');
      pics.append(img(relicPainting(id, ICON), 3, d.name), img(relicPainting(id, ICON), 1, d.name));
      fig.append(cap, pics);
      s.append(fig);
    }
    out.append(s);
  }
  return out;
}

document.getElementById('inplace')!.append(...inPlace());
document.getElementById('closeups')!.append(closeUps());
