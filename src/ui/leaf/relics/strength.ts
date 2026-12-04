/** Relic drawings: Strength, and strength with dexterity (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, drop, hgrad, inked, poly, type Draw } from './kit';

/** Stroke a path twice: an ink line two pixels wider, then the fill colour. */
function inkedLine(
  ctx: CanvasRenderingContext2D,
  u: number,
  w: number,
  path: () => void,
  stroke: string | CanvasGradient,
) {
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
}

export const STRENGTH: Record<string, Draw> = {
  flayingWrath: (ctx, u) => {
    // A double-bitted greataxe.
    inkedLine(
      ctx,
      u,
      1.6,
      () => {
        ctx.moveTo(0, -6.6);
        ctx.lineTo(0, 6.4);
      },
      col('straw', 3),
    );
    const bit = (s: number) =>
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.moveTo(s * 0.8, -5.4);
          ctx.lineTo(s * 3.6, -6.6);
          ctx.quadraticCurveTo(s * 8, -3.8, s * 3.6, -0.6);
          ctx.lineTo(s * 0.8, -2.2);
          ctx.closePath();
        },
        hgrad(ctx, 0, s * 6.4, [col('pearl', 3), col('pearl', 5)]),
      );
    bit(-1);
    bit(1);
    inked(ctx, u, () => ctx.rect(-1, -5.8, 2, 4), col('gold', 6));
  },
  anvilThirst: (ctx, u) => {
    // An anvil.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.2, -1.6);
        ctx.lineTo(-3.4, -2.6);
        ctx.lineTo(6, -2.6);
        ctx.lineTo(6, 0);
        ctx.lineTo(2.4, 1);
        ctx.lineTo(2, 3.4);
        ctx.lineTo(4.6, 5.2);
        ctx.lineTo(4.6, 6.4);
        ctx.lineTo(-4.6, 6.4);
        ctx.lineTo(-4.6, 5.2);
        ctx.lineTo(-2, 3.4);
        ctx.lineTo(-2.4, 1);
        ctx.quadraticCurveTo(-5.2, 0.6, -7.2, -1.6);
        ctx.closePath();
      },
      hgrad(ctx, -7, 6, [col('pearl', 4), col('pearl', 2), col('pearl', 0)]),
    );
    // A drop, thirsted for.
    inked(ctx, u, drop(ctx, 1, -7.6, -4.2, 1.9), col('gold', 6));
  },
  mountainsHide: (ctx, u) => {
    // A mountain, snow on its peaks.
    const peaks = [-6.4, 4.2, -1.6, -7.2, 1.4, -2.6, 3.4, -5.2, 6.4, 4.2];
    inked(
      ctx,
      u,
      poly(ctx, peaks),
      hgrad(ctx, -6, 6, [col('straw', 2), col('straw', 1), col('straw', 0)]),
    );
    ctx.fillStyle = col('pearl', 5);
    poly(ctx, [-1.6, -7.2, 0.6, -2.9, -0.6, -3.8, -1.8, -2.4, -3.2, -3.9])();
    ctx.fill();
    poly(ctx, [3.4, -5.2, 5.1, -2.2, 4, -2.8, 3, -2, 2.1, -3.1])();
    ctx.fill();
  },
  ploughmansWrath: (ctx, u) => {
    // A pitchfork.
    inkedLine(
      ctx,
      u,
      1.6,
      () => {
        ctx.moveTo(0, -1);
        ctx.lineTo(0, 6.2);
      },
      col('straw', 3),
    );
    inkedLine(
      ctx,
      u,
      1.2,
      () => {
        ctx.moveTo(-4, -6.4);
        ctx.lineTo(-4, -2.6);
        ctx.quadraticCurveTo(-4, -0.8, 0, -0.8);
        ctx.quadraticCurveTo(4, -0.8, 4, -2.6);
        ctx.lineTo(4, -6.4);
        ctx.moveTo(0, -0.8);
        ctx.lineTo(0, -6.4);
      },
      col('pearl', 5),
    );
  },
  loneGrip: (ctx, u) => {
    // A sword held upright in one fist.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-1.3, -1.4);
        ctx.lineTo(-1.3, -6);
        ctx.lineTo(0, -7.6);
        ctx.lineTo(1.3, -6);
        ctx.lineTo(1.3, -1.4);
        ctx.closePath();
      },
      hgrad(ctx, -1.3, 1.3, [col('pearl', 5), col('pearl', 3)]),
    );
    inked(ctx, u, () => ctx.rect(-3.8, -1.6, 7.6, 1.4), col('gold', 6));
    // The pommel below the fist.
    inked(ctx, u, () => ctx.arc(0, 6.6, 1.2, 0, Math.PI * 2), col('gold', 6));
    // The fist round the grip: one shape, its knuckles bumping out on the left.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-2.4, 0);
        ctx.lineTo(2.6, 0);
        ctx.quadraticCurveTo(4, 0, 4, 1.6);
        ctx.lineTo(4, 5);
        ctx.quadraticCurveTo(4, 6.5, 2.4, 6.5);
        ctx.lineTo(-2.4, 6.5);
        for (let i = 0; i < 3; i++) {
          const y = 6.5 - i * 2;
          ctx.quadraticCurveTo(-5, y - 1, -2.4, y - 2);
        }
        ctx.quadraticCurveTo(-4.4, 0.4, -2.4, 0);
        ctx.closePath();
      },
      hgrad(ctx, -4, 4, [col('straw', 5), col('straw', 4), col('straw', 2)]),
    );
    // The gaps between the fingers, a whole pixel each.
    ctx.fillStyle = col('straw', 0);
    for (const y of [2, 4]) ctx.fillRect(-3.6, y, 4.6, 1);
  },
  arrowsAtTheThroat: (ctx, u) => {
    // One arrow at the end of a short, drooping flight: its trail rises, then it falls.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = col('pearl', 3);
    ctx.beginPath();
    ctx.moveTo(-6.8, 2.6);
    ctx.quadraticCurveTo(-4.6, -8.6, -0.8, -3.6);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(-0.8, -3.6);
    ctx.rotate(Math.atan2(8.2, 5.2));
    const L = 9.6;
    // The fletching, plain.
    ctx.fillStyle = col('gold', 6);
    poly(ctx, [-0.4, -1.6, 2.2, 0, -0.4, 1.6, 0.8, 0])();
    ctx.fill();
    inkedLine(
      ctx,
      u,
      1.6,
      () => {
        ctx.moveTo(0.4, 0);
        ctx.lineTo(L - 3, 0);
      },
      col('straw', 5),
    );
    // The head.
    inked(ctx, u, poly(ctx, [L, 0, L - 4.2, -2.6, L - 3.4, 0, L - 4.2, 2.6]), col('pearl', 5));
    ctx.restore();
  },
  shieldsRebuke: (ctx, u) => {
    // A wooden heater shield, knocked aslant; the blow rebounds off its edge.
    ctx.save();
    ctx.translate(-1.6, 1.6);
    ctx.rotate(-0.3);
    const shield = (k: number) => () => {
      ctx.beginPath();
      ctx.moveTo(-4.8 * k, -5.4 * k);
      ctx.lineTo(4.8 * k, -5.4 * k);
      ctx.lineTo(4.8 * k, 0);
      ctx.quadraticCurveTo(4.2 * k, 4.6 * k, 0, 7.2 * k);
      ctx.quadraticCurveTo(-4.2 * k, 4.6 * k, -4.8 * k, 0);
      ctx.closePath();
    };
    inked(ctx, u, shield(0.9), col('gold', 6));
    ctx.fillStyle = col('straw', 2);
    shield(0.64)();
    ctx.fill();
    ctx.restore();
    // The rebound: bold white strokes flying off its top corner.
    const [px, py] = [2.2, -2.2];
    for (const a of [-Math.PI / 2, -Math.PI / 4, 0]) {
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      inkedLine(
        ctx,
        u,
        1.8,
        () => {
          ctx.moveTo(px + dx * 1.4, py + dy * 1.4);
          ctx.lineTo(px + dx * 3.8, py + dy * 3.8);
        },
        col('pearl', 5),
      );
    }
  },
  everyBlade: (ctx, u) => {
    // Three kinds of blade side by side: an axe, a long sword, a broad dagger.
    const steel = (x0: number, x1: number) =>
      hgrad(ctx, x0, x1, [col('pearl', 5), col('pearl', 3)]);
    // The axe, left: its head facing out.
    inkedLine(
      ctx,
      u,
      1.3,
      () => {
        ctx.moveTo(-4.2, -5);
        ctx.lineTo(-4.2, 5.2);
      },
      col('straw', 3),
    );
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-3.8, -4.8);
        ctx.lineTo(-6.2, -4.6);
        ctx.quadraticCurveTo(-8, -2.4, -6.2, -0.2);
        ctx.lineTo(-3.8, -1.2);
        ctx.closePath();
      },
      steel(-7.4, -3.8),
    );
    // The sword, middle and tallest.
    inked(ctx, u, poly(ctx, [-1, 2, -1, -6, 0, -7.6, 1, -6, 1, 2]), steel(-1, 1));
    inked(ctx, u, () => ctx.rect(-0.6, 2.6, 1.2, 3), col('straw', 1));
    inked(ctx, u, () => ctx.rect(-2, 1.8, 4, 1.1), col('gold', 6));
    inked(ctx, u, () => ctx.arc(0, 6.2, 1, 0, Math.PI * 2), col('gold', 6));
    // The dagger, right: short and broad.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(3.3, 1.6);
        ctx.quadraticCurveTo(3.1, -1.6, 4.5, -3.8);
        ctx.quadraticCurveTo(5.9, -1.6, 5.7, 1.6);
        ctx.closePath();
      },
      steel(3.3, 5.7),
    );
    inked(ctx, u, () => ctx.rect(3.9, 2.2, 1.2, 2.4), col('straw', 1));
    inked(ctx, u, () => ctx.rect(2.9, 1.4, 3.2, 1.1), col('gold', 6));
    inked(ctx, u, () => ctx.arc(4.5, 5, 0.9, 0, Math.PI * 2), col('gold', 6));
  },
};
