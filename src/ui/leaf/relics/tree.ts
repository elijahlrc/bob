/** Relic drawings: The passive tree (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, hgrad, inked, poly, type Draw } from './kit';

/** A star's points: `n` long rays of radius `R`, with `r` between them, the first pointing up. */
function starPts(cx: number, cy: number, R: number, r: number, n = 4, turn = 0): number[] {
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / n;
    const k = i % 2 ? r : R;
    pts.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  return pts;
}
/** A notable: four long rays and four short ones. */
function notablePts(cx: number, cy: number, R: number, mid: number, r: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    const k = i % 2 ? r : i % 4 ? mid : R;
    pts.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  return pts;
}

export const TREE: Record<string, Draw> = {
  hollowedPaths: (ctx, u) => {
    // A passive emptied to its outline, the path running straight on through it.
    inked(ctx, u, poly(ctx, starPts(0, 0, 7.2, 3.2)), col('pearl', 5));
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    poly(ctx, starPts(0, 0, 5.2, 2.1))();
    ctx.fill();
    ctx.restore();
    ctx.save();
    poly(ctx, starPts(0, 0, 5.2, 2.1))();
    ctx.clip();
    ctx.fillStyle = col('ink', 0);
    ctx.fillRect(-6, -1.3 - 1 / u, 12, 2.6 + 2 / u);
    ctx.fillStyle = col('gold', 6);
    ctx.fillRect(-6, -1.3, 12, 2.6);
    ctx.restore();
  },
  strayStar: (ctx, u) => {
    // A notable torn loose, its tail streaming behind it.
    inked(
      ctx,
      u,
      poly(ctx, [-6.4, 5.6, 0.4, -4.2, 4.2, -0.4]),
      hgrad(ctx, -6, 3, [col('gold', 3), col('gold', 6)]),
    );
    inked(ctx, u, poly(ctx, notablePts(2.4, -2.4, 5.4, 3.4, 2)), col('gold', 6));
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.arc(2.4, -2.4, 1.2, 0, Math.PI * 2);
    ctx.fill();
  },
  burntRoad: (ctx, u) => {
    // A branding iron whose head is a passive, glowing hot.
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, s] of [
      [2 + 2 / u, col('ink', 0)],
      [2, col('plaster', 4)],
    ] as [number, string][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = s;
      ctx.beginPath();
      ctx.moveTo(-6, 6);
      ctx.lineTo(0, 0);
      ctx.stroke();
    }
    ctx.restore();
    // The grip.
    ctx.save();
    ctx.lineCap = 'round';
    for (const [w, s] of [
      [2.8 + 2 / u, col('ink', 0)],
      [2.8, col('straw', 2)],
    ] as [number, string][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = s;
      ctx.beginPath();
      ctx.moveTo(-6.2, 6.2);
      ctx.lineTo(-3.6, 3.6);
      ctx.stroke();
    }
    ctx.restore();
    inked(ctx, u, poly(ctx, starPts(2.6, -2.6, 5, 1.8, 4, Math.PI / 4)), col('vermilion', 5));
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.arc(2.6, -2.6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  },
  pyreOfTheLesser: (ctx, u) => {
    // Crossed logs burning under a great notable star.
    const log = hgrad(ctx, -6, 6, [col('straw', 5), col('straw', 3)]);
    inked(ctx, u, poly(ctx, [-6.4, 4, -5.6, 2.6, 6.4, 5.6, 5.6, 7]), log);
    inked(ctx, u, poly(ctx, [6.4, 4, 5.6, 2.6, -6.4, 5.6, -5.6, 7]), log);
    // Tongues of flame between the logs and the star.
    for (const [x, h] of [
      [-3.4, 3],
      [3.4, 3],
    ] as [number, number][]) {
      ctx.fillStyle = col('vermilion', 5);
      ctx.beginPath();
      ctx.moveTo(x - 1.4, 4);
      ctx.quadraticCurveTo(x - 1, 4 - h, x, 4 - h - 1);
      ctx.quadraticCurveTo(x + 1, 4 - h, x + 1.4, 4);
      ctx.closePath();
      ctx.fill();
    }
    inked(ctx, u, poly(ctx, notablePts(0, -2.2, 5.4, 3.4, 2)), col('gold', 6));
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.arc(0, -2, 1.2, 0, Math.PI * 2);
    ctx.fill();
  },
  strangersThreshold: (ctx, u) => {
    // A stone doorway, and a start's star waiting in it.
    const arch = (x: number, top: number, bottom: number) => {
      ctx.moveTo(-x, bottom);
      ctx.lineTo(-x, top + x);
      ctx.arc(0, top + x, x, Math.PI, 0);
      ctx.lineTo(x, bottom);
      ctx.closePath();
    };
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        arch(6, -7.4, 7);
      },
      hgrad(ctx, -6, 6, [col('pearl', 5), col('pearl', 3), col('pearl', 1)]),
    );
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        arch(3.6, -4.6, 7);
      },
      col('lapis', 1),
    );
    inked(ctx, u, poly(ctx, starPts(0, 1.2, 3.6, 1.4)), col('gold', 6));
  },
  crownsOfTheFallen: (ctx, u) => {
    // A skull still wearing its crown.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.arc(0, 0, 5, Math.PI, 0);
        ctx.lineTo(5, 2.4);
        ctx.lineTo(3, 3.6);
        ctx.lineTo(3, 6.6);
        ctx.lineTo(-3, 6.6);
        ctx.lineTo(-3, 3.6);
        ctx.lineTo(-5, 2.4);
        ctx.closePath();
      },
      hgrad(ctx, -5, 5, [col('pearl', 5), col('pearl', 4), col('pearl', 2)]),
    );
    // The eye sockets and the nose.
    ctx.fillStyle = col('ink', 0);
    for (const x of [-2.2, 2.2]) {
      ctx.beginPath();
      ctx.ellipse(x, 1.2, 1.5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, 3.2);
    ctx.lineTo(0.8, 4.6);
    ctx.lineTo(-0.8, 4.6);
    ctx.closePath();
    ctx.fill();
    // The crown, askew.
    ctx.save();
    ctx.translate(0.6, -4.2);
    ctx.rotate(-0.22);
    inked(
      ctx,
      u,
      poly(ctx, [-4.4, 1.2, -4.6, -2.4, -2.2, -0.8, 0, -3.4, 2.2, -0.8, 4.6, -2.4, 4.4, 1.2]),
      col('gold', 6),
    );
    ctx.restore();
  },
};
