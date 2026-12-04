/**
 * Gold Leaf: a relic's picture in its medallion (docs/RELIC-ART.md). Each relic is a few shapes drawn in code (the
 * owner chose them over pixel grids, 2026-12-03), in a circle of 8 units round the centre that is scaled to sit inside
 * the field: nothing reaches the rim. A relic stands on its attributes' colour, split down the middle for two, or on
 * porphyry without one, inside the gold rim the medals have; the picture is aged on its own, lightly, so its small
 * details survive, and laid over the aged medallion.
 */
import { relicDef, type RelicAttr } from '../../data/runRewards';
import { age } from './age';
import { canvas, col, ctx2d, rng, seedOf, type Ramp } from './ramps';
import type { Draw } from './relics/kit';
import { lit } from './shapes';
import { FIRST } from './relics/first';
import { FLASKS } from './relics/flasks';
import { TREE } from './relics/tree';
import { RULES } from './relics/rules';
import { STRENGTH } from './relics/strength';
import { DEXTERITY } from './relics/dexterity';
import { INTELLIGENCE } from './relics/intelligence';

export const ATTR_FIELD: Record<RelicAttr, [Ramp, number]> = {
  str: ['vermilion', 4],
  dex: ['green', 4],
  int: ['azure', 3],
};
export const NEUTRAL: [Ramp, number] = ['porphyry', 5];

/** The relic's fields: none of its own gives the neutral one. */
export function relicFields(id: string): [Ramp, number][] {
  const a = relicDef(id).attrs ?? [];
  return a.length ? a.map((x) => ATTR_FIELD[x]) : [NEUTRAL];
}

/** A small medallion (an icon on the effects bar or the reward pick) keeps a one-pixel ink line and gold ring. */
const small = (S: number) => S < 30;
/**
 * The medallion's field radius for a painting S art pixels square: the painter's medals' at a card's size; a small one
 * gives the picture every pixel but the ink line and a pixel of gold.
 */
const fieldR = (S: number) => (small(S) ? Math.floor(S / 2) - 2 : Math.round(S * 0.38));

function medallion(S: number, fields: [Ramp, number][]): HTMLCanvasElement {
  const cv = canvas(S, S);
  const ctx = ctx2d(cv);
  const c = S / 2;
  const R = fieldR(S);
  const disc = (rad: number, style: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(c, c, rad, 0, Math.PI * 2);
    ctx.fillStyle = style;
    ctx.fill();
  };
  disc(R + 5, col('gold', 5));
  disc(R + 4, col('gold', 6));
  disc(R + (small(S) ? 1 : 2), col('ink', 0));
  const field = (f: [Ramp, number]) => lit(ctx, f[0], c - R * 0.35, c - R * 0.4, R * 1.5, f[1]);
  disc(R, field(fields[0]));
  // A second attribute takes the right half.
  if (fields.length > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(c, 0, S, S);
    ctx.clip();
    disc(R, field(fields[1]));
    ctx.restore();
  }
  if (S >= 30) {
    const n = Math.round((2 * Math.PI * (R + 1)) / 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.fillStyle = col('pearl', 4);
      ctx.fillRect(
        Math.round(c + Math.cos(a) * (R + 1)),
        Math.round(c + Math.sin(a) * (R + 1)),
        1,
        1,
      );
    }
  }
  return cv;
}

const SHAPES: Record<string, Draw> = {
  ...FIRST,
  ...FLASKS,
  ...TREE,
  ...RULES,
  ...STRENGTH,
  ...DEXTERITY,
  ...INTELLIGENCE,
};

/** The ids drawn so far. */
export const DRAWN = Object.keys(SHAPES);

/**
 * A relic's painting, S art pixels square: the medallion aged as the medals are, the picture aged lightly on its own and
 * laid over it, kept inside the field.
 */
export function relicPainting(
  id: string,
  S: number,
  o: { fields?: [Ramp, number][] } = {},
): HTMLCanvasElement {
  const R = fieldR(S);
  const cv = age(medallion(S, o.fields ?? relicFields(id)), rng(seedOf(`relic:${id}:${S}`)), {
    loss: 0.035,
    cracks: S >= 40 ? 1 : 0,
    crackLen: 8,
    texture: 0.75,
    edgeBias: 0.5,
    edgeReach: 6,
    goldLoss: 0.08,
    shadow: false,
  });
  const d = SHAPES[id];
  if (!d) return cv;
  const pic = canvas(S, S);
  const ctx = ctx2d(pic);
  // Eight units reach a pixel short of the field's edge; the ink edge takes that pixel.
  const u = (R - 1) / 8;
  ctx.translate(S / 2, S / 2);
  ctx.scale(u, u);
  d(ctx, u);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  age(pic, rng(seedOf(`relicpic:${id}:${S}`)), {
    loss: 0.01,
    cracks: 0,
    texture: 0.35,
    grime: 0.2,
    goldLoss: 0.05,
    glint: 0.05,
    shadow: true,
  });
  // Whatever still strays (a shadow, a rounded stroke) stops at the field's edge.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, R, 0, Math.PI * 2);
  ctx.fill();
  ctx2d(cv).drawImage(pic, 0, 0);
  return cv;
}
