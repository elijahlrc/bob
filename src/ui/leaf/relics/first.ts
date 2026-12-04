/** The first six relics, which settled the look (docs/RELIC-ART.md, 2026-12-03). */
import { col, drop, hgrad, inked, poly, type Draw } from './kit';

export const FIRST: Record<string, Draw> = {
  thirstingCup: (ctx, u) => {
    // The bowl, the stem and the foot.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-6, -3);
        ctx.lineTo(6, -3);
        ctx.quadraticCurveTo(6, 2.2, 1, 2.6);
        ctx.lineTo(1, 4.2);
        ctx.lineTo(3.6, 5.6);
        ctx.lineTo(3.6, 6.6);
        ctx.lineTo(-3.6, 6.6);
        ctx.lineTo(-3.6, 5.6);
        ctx.lineTo(-1, 4.2);
        ctx.lineTo(-1, 2.6);
        ctx.quadraticCurveTo(-6, 2.2, -6, -3);
        ctx.closePath();
      },
      hgrad(ctx, -6, 6, [col('gold', 7), col('gold', 5), col('gold', 3)]),
    );
    // The blood in it.
    ctx.fillStyle = col('vermilion', 4);
    ctx.beginPath();
    ctx.ellipse(0, -2.1, 4.8, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // A drop falling in.
    inked(ctx, u, drop(ctx, 0, -7.4, -4.4, 1.8), col('vermilion', 5));
  },
  deeperPouch: (ctx, u) => {
    // The strap.
    ctx.lineWidth = 3.2 / u;
    ctx.strokeStyle = col('ink', 0);
    ctx.beginPath();
    ctx.arc(0, -2.6, 3.4, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = 1.2 / u;
    ctx.strokeStyle = col('straw', 2);
    ctx.stroke();
    // The bag.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.roundRect(-6, -3, 12, 8.4, 2.2);
      },
      hgrad(ctx, -6, 6, [col('straw', 3), col('straw', 2), col('straw', 0)]),
    );
    // The flap and its buckle.
    inked(ctx, u, poly(ctx, [-6, -3, 6, -3, 6, 0.6, 0, 2.4, -6, 0.6]), col('straw', 4));
    inked(ctx, u, () => ctx.rect(-1.2, 1.1, 2.4, 2.4), col('gold', 6));
  },
  graftedRoot: (ctx, u) => {
    const root = hgrad(ctx, -2, 2, [col('straw', 5), col('straw', 2)]);
    // The stem and the roots spreading below it.
    ctx.lineCap = 'round';
    for (const [w, s] of [
      [2.2 + 2 / u, col('ink', 0)],
      [2.2, root],
    ] as [number, string | CanvasGradient][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = s;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(0, 2.6);
      ctx.moveTo(0, 2.2);
      ctx.quadraticCurveTo(-3.4, 3, -4.4, 5.4);
      ctx.moveTo(0, 2.2);
      ctx.quadraticCurveTo(3.4, 3, 4.4, 5.4);
      ctx.moveTo(0, 2.6);
      ctx.lineTo(0.3, 6.4);
      ctx.stroke();
    }
    // The graft's binding.
    inked(ctx, u, () => ctx.rect(-2, -0.6, 4, 1.8), col('vermilion', 4));
    // The passive it grows from: a gold star.
    inked(
      ctx,
      u,
      poly(
        ctx,
        [0, -7.6, 1.3, -5.3, 3.8, -4.4, 1.3, -3.5, 0, -1.2, -1.3, -3.5, -3.8, -4.4, -1.3, -5.3],
      ),
      col('gold', 6),
    );
  },
  blindFury: (ctx, u) => {
    // A wide eye gone blind: a milky iris with no pupil, its corners bloodshot.
    const eye = () => {
      ctx.moveTo(-7.4, 0);
      ctx.quadraticCurveTo(0, -11, 7.4, 0);
      ctx.quadraticCurveTo(0, 11, -7.4, 0);
      ctx.closePath();
    };
    inked(ctx, u, eye, col('pearl', 4));
    ctx.save();
    ctx.beginPath();
    eye();
    ctx.clip();
    for (const x of [-7.4, 7.4]) {
      ctx.fillStyle = col('vermilion', 4);
      ctx.beginPath();
      ctx.arc(x, 0, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    inked(ctx, u, () => ctx.arc(0, 0, 2.2, 0, Math.PI * 2), col('plaster', 3));
    ctx.fillStyle = col('pearl', 5);
    ctx.fillRect(-1.2, -1.3, 1, 1);
  },
  bulwarkBeforeTheThrone: (ctx, u) => {
    // The shield.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-5, -2.6);
        ctx.lineTo(5, -2.6);
        ctx.lineTo(5, 1.4);
        ctx.quadraticCurveTo(3.6, 5.4, 0, 7.2);
        ctx.quadraticCurveTo(-3.6, 5.4, -5, 1.4);
        ctx.closePath();
      },
      hgrad(ctx, -5, 5, [col('sky', 5), col('sky', 3), col('sky', 1)]),
    );
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.arc(0, 1.6, 1.4, 0, Math.PI * 2);
      },
      col('gold', 6),
    );
    // The crown above it.
    inked(
      ctx,
      u,
      poly(ctx, [-4.4, -3.2, -4, -6.2, -2, -4.7, 0, -7.4, 2, -4.7, 4, -6.2, 4.4, -3.2]),
      col('gold', 6),
    );
  },
  warringElements: (ctx, u) => {
    // A bolt of lightning, left.
    inked(
      ctx,
      u,
      poly(ctx, [-2.6, -7, 0.2, -7, -2.2, -2.5, 0.6, -2.5, -4.4, 5.8, -3.2, -0.4, -5.6, -0.4]),
      col('pearl', 5),
    );
    // A flame, right.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(3.6, -6.4);
        ctx.quadraticCurveTo(7.6, -1, 6.4, 2.6);
        ctx.quadraticCurveTo(5.2, 6, 3.4, 5.6);
        ctx.quadraticCurveTo(0.6, 5.2, 1, 2);
        ctx.quadraticCurveTo(1.4, -1, 3.6, -6.4);
        ctx.closePath();
      },
      col('vermilion', 5),
    );
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.ellipse(3.8, 2.8, 1.3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};
