/**
 * The page `render.mjs` screenshots: for each relic id in `window.RELIC_IDS`, its name and field, the icon at true size
 * (44 px) on the effects bar's porphyry ground and on the reward pick's lapis, four times larger, and the card's 96 px.
 */
import { relicDef } from '../../src/data/runRewards';
import { age } from '../../src/ui/leaf/age';
import { relicFields, relicPainting } from '../../src/ui/leaf/relicArt';
import { P, rng, seedOf, type Ramp } from '../../src/ui/leaf/ramps';
import { panel } from '../../src/ui/leaf/shapes';

const ids = (window as unknown as { RELIC_IDS: string[] }).RELIC_IDS;

function img(cv: HTMLCanvasElement, zoom = 1): HTMLImageElement {
  const i = new Image();
  i.src = cv.toDataURL();
  i.width = cv.width * P * zoom;
  i.height = cv.height * P * zoom;
  i.style.imageRendering = 'pixelated';
  return i;
}

function ground(field: Ramp, W: number, H: number, key: string, child: HTMLElement): HTMLElement {
  const el = document.createElement('div');
  const cv = age(panel(W / P, H / P, { field, thin: field === 'lapis' }), rng(seedOf(key)), {
    texture: 0.55,
    edgeBias: 0.45,
    edgeReach: 12,
    goldLoss: 0.08,
    shadow: true,
    loss: 0.035,
    cracks: 0,
  });
  Object.assign(el.style, {
    width: `${W}px`,
    height: `${H}px`,
    display: 'grid',
    placeItems: 'center',
    backgroundImage: `url(${cv.toDataURL()})`,
    backgroundSize: `${W}px ${H}px`,
  });
  el.append(child);
  return el;
}

const root = document.getElementById('root')!;
for (const id of ids) {
  const d = relicDef(id);
  const row = document.createElement('div');
  row.className = 'row';
  const label = document.createElement('div');
  label.className = 'label';
  label.textContent = `${d.name} (${id}) on ${relicFields(id)
    .map((f) => f[0])
    .join(' | ')}`;
  const pics = document.createElement('div');
  pics.className = 'pics';
  pics.append(
    ground('porphyry', 72, 72, `b${id}`, img(relicPainting(id, 22))),
    ground('lapis', 72, 72, `p${id}`, img(relicPainting(id, 22))),
    img(relicPainting(id, 22), 4),
    img(relicPainting(id, 48)),
  );
  row.append(label, pics);
  root.append(row);
}
