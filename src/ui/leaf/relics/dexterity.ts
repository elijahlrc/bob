/** Relic drawings: Dexterity, and dexterity with intelligence (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, drop, hgrad, inked, poly, type Draw } from './kit';

/** A four-pointed sparkle, plain-filled (too small for an ink edge). */
const sparkle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  const w = r * 0.3;
  ctx.fillStyle = fill;
  poly(ctx, [
    x,
    y - r,
    x + w,
    y - w,
    x + r,
    y,
    x + w,
    y + w,
    x,
    y + r,
    x - w,
    y + w,
    x - r,
    y,
    x - w,
    y - w,
  ])();
  ctx.fill();
};

/** A stroked line with an ink edge: drawn twice, ink then colour. */
const inkedLine = (
  ctx: CanvasRenderingContext2D,
  u: number,
  w: number,
  path: () => void,
  stroke: string | CanvasGradient,
) => {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, s] of [
    [w + 2 / u, col('ink', 0)],
    [w, stroke],
  ] as [number, string | CanvasGradient][]) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = s;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
  ctx.restore();
};

export const DEXTERITY: Record<string, Draw> = {
  untouchedBlood: (ctx, u) => {
    // A white feather, slanting, its quill below.
    inkedLine(
      ctx,
      u,
      1,
      () => {
        ctx.moveTo(-5.2, 5.2);
        ctx.lineTo(-3.4, 3.4);
      },
      col('pearl', 3),
    );
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-3.8, 3.8);
        ctx.quadraticCurveTo(-5.4, -3.4, 4.8, -5.8);
        ctx.quadraticCurveTo(3.4, 4.4, -3.8, 3.8);
        ctx.closePath();
      },
      hgrad(ctx, -5, 5, [col('pearl', 5), col('pearl', 4), col('pearl', 2)]),
    );
    // A drop of blood beside it.
    inked(ctx, u, drop(ctx, 4.2, -0.4, 6, 2.6), col('vermilion', 5));
  },
  marksmansPulse: (ctx, u) => {
    // A target: a white ring round a red bull.
    inked(ctx, u, () => ctx.arc(0, 0, 6.6, 0, Math.PI * 2), col('pearl', 5));
    inked(ctx, u, () => ctx.arc(0, 0, 4.4, 0, Math.PI * 2), col('vermilion', 5));
    // A white heart in the bull.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, 2.8);
        ctx.bezierCurveTo(-3.6, 0.2, -2.6, -3, 0, -1.4);
        ctx.bezierCurveTo(2.6, -3, 3.6, 0.2, 0, 2.8);
        ctx.closePath();
      },
      col('pearl', 5),
    );
  },
  fleetfootOath: (ctx, u) => {
    // A boot.
    inked(
      ctx,
      u,
      poly(ctx, [-3.2, -5.2, 1.6, -5.2, 1.6, 1.4, 5.4, 2.8, 5.4, 5.4, -3.2, 5.4]),
      hgrad(ctx, -3.2, 5.4, [col('straw', 4), col('straw', 3), col('straw', 1)]),
    );
    inked(ctx, u, () => ctx.rect(-3.4, -5.6, 5.2, 1.6), col('straw', 5));
    // A wing at its heel.
    inked(
      ctx,
      u,
      poly(ctx, [-2.6, -2.6, -6.2, -4.8, -5.6, -2.8, -7, -2, -5.8, -0.6, -6.6, 0.6, -2.6, 1.4]),
      col('pearl', 5),
    );
  },
  ripeningWound: (ctx, u) => {
    // The glass.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-3.8, -4.8);
        ctx.lineTo(3.8, -4.8);
        ctx.quadraticCurveTo(3.8, -1.4, 0.8, 0);
        ctx.quadraticCurveTo(3.8, 1.4, 3.8, 4.8);
        ctx.lineTo(-3.8, 4.8);
        ctx.quadraticCurveTo(-3.8, 1.4, -0.8, 0);
        ctx.quadraticCurveTo(-3.8, -1.4, -3.8, -4.8);
        ctx.closePath();
      },
      col('pearl', 4),
    );
    // Blood running down into the lower bulb.
    ctx.fillStyle = col('vermilion', 4);
    ctx.beginPath();
    ctx.moveTo(-3.2, 4.8);
    ctx.quadraticCurveTo(-2.6, 2, 0, 1.8);
    ctx.quadraticCurveTo(2.6, 2, 3.2, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-0.5, -0.6, 1, 2.6);
    ctx.beginPath();
    ctx.moveTo(-2.2, -3.2);
    ctx.lineTo(2.2, -3.2);
    ctx.lineTo(0, -0.8);
    ctx.closePath();
    ctx.fill();
    // The gold ends.
    for (const y of [-6.2, 4.6]) inked(ctx, u, () => ctx.rect(-4.6, y, 9.2, 1.6), col('gold', 6));
  },
  throughFlesh: (ctx, u) => {
    // The arrow's shaft.
    inkedLine(
      ctx,
      u,
      1.2,
      () => {
        ctx.moveTo(-5, 5);
        ctx.lineTo(3.8, -3.8);
      },
      col('straw', 4),
    );
    // Two red bodies strung on it.
    for (const [x, y] of [
      [-2.4, 2.4],
      [1, -1],
    ])
      inked(ctx, u, () => ctx.arc(x, y, 1.6, 0, Math.PI * 2), col('vermilion', 5));
    // Head and fletching.
    inked(ctx, u, poly(ctx, [5.6, -5.6, 4.8, -1.6, 3.6, -3.6, 1.6, -4.8]), col('pearl', 5));
    inked(ctx, u, poly(ctx, [-5.6, 2.8, -3.6, 3.6, -2.8, 5.6, -4.4, 6, -6, 4.4]), col('pearl', 3));
  },
  quickeningCruelty: (ctx, u) => {
    // Three claw slashes.
    for (const dx of [-3.2, 0, 3.2])
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.moveTo(dx + 2.4, -5.4);
          ctx.quadraticCurveTo(dx + 2, 0.4, dx - 2.4, 5.4);
          ctx.quadraticCurveTo(dx - 1.2, -0.6, dx + 2.4, -5.4);
          ctx.closePath();
        },
        col('vermilion', 6),
      );
  },
  unseenWard: (ctx, u) => {
    // A white mask hiding the face.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7, -2.2);
        ctx.quadraticCurveTo(-4, -4.4, 0, -2.6);
        ctx.quadraticCurveTo(4, -4.4, 7, -2.2);
        ctx.quadraticCurveTo(7, 3.4, 3.4, 3.6);
        ctx.quadraticCurveTo(1.4, 3.6, 0, 1.6);
        ctx.quadraticCurveTo(-1.4, 3.6, -3.4, 3.6);
        ctx.quadraticCurveTo(-7, 3.4, -7, -2.2);
        ctx.closePath();
      },
      hgrad(ctx, -7, 7, [col('pearl', 5), col('pearl', 4), col('pearl', 3)]),
    );
    ctx.fillStyle = col('ink', 0);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 3.4, -0.4, 1.8, 1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  splinteredRod: (ctx, u) => {
    // A wand, its tip split in two.
    inkedLine(
      ctx,
      u,
      1.2,
      () => {
        ctx.moveTo(0.4, -2.2);
        ctx.lineTo(-0.6, 0.6);
        ctx.lineTo(2.2, -0.4);
      },
      col('straw', 5),
    );
    inkedLine(
      ctx,
      u,
      2.2,
      () => {
        ctx.moveTo(-5.2, 5.2);
        ctx.lineTo(-0.6, 0.6);
      },
      hgrad(ctx, -5, -1, [col('straw', 2), col('straw', 4)]),
    );
    // Two bolts flying from it side by side.
    for (const [x, y] of [
      [1.6, -5],
      [5, -1.6],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((-3 * Math.PI) / 4);
      inked(ctx, u, drop(ctx, 0, -2.6, 1.6, 3), col('pearl', 5));
      ctx.restore();
    }
  },
  twinEdge: (ctx, u) => {
    // A sword standing behind an open book.
    inked(ctx, u, poly(ctx, [-1.1, 2, -1.1, -5.4, 0, -7.4, 1.1, -5.4, 1.1, 2]), col('pearl', 5));
    inked(ctx, u, () => ctx.rect(-3.2, -0.6, 6.4, 1.4), col('gold', 6));
    // The book: two pages over a red cover.
    inked(
      ctx,
      u,
      poly(ctx, [-6, 2, -3, 1.2, 0, 2.4, 3, 1.2, 6, 2, 6, 5.2, 0, 5.8, -6, 5.2]),
      col('vermilion', 5),
    );
    for (const s of [-1, 1])
      inked(
        ctx,
        u,
        poly(ctx, [0, 2.4, s * 3, 1.2, s * 5.4, 1.8, s * 5.4, 4.6, s * 3, 4.2, 0, 5]),
        col('pearl', s < 0 ? 5 : 4),
      );
  },
  whisperedEdge: (ctx, u) => {
    // A dagger slanting up to the right.
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.translate(0, 0.4);
    inked(
      ctx,
      u,
      poly(ctx, [-1.7, 1.4, -1.7, -3.4, 0, -7.6, 1.7, -3.4, 1.7, 1.4]),
      hgrad(ctx, -1.7, 1.7, [col('pearl', 5), col('pearl', 3)]),
    );
    inked(ctx, u, () => ctx.rect(-4, 1.2, 8, 1.6), col('gold', 6));
    inked(ctx, u, () => ctx.rect(-0.9, 2.8, 1.8, 3), col('straw', 4));
    inked(ctx, u, () => ctx.arc(0, 6.4, 1.2, 0, Math.PI * 2), col('gold', 6));
    ctx.restore();
    // A spell's spark on its blade.
    sparkle(ctx, -2.2, -4.6, 2.8, col('gold', 7));
  },
};
