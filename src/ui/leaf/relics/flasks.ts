/** Relic drawings: Flasks and provisions (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, hgrad, inked, poly, type Draw } from './kit';

/** A round-bellied flask: a neck from `top`, a belly of radius `r` centred at (0, `cy`). */
const roundFlask =
  (ctx: CanvasRenderingContext2D, top: number, cy: number, r: number, nw: number) => () => {
    const a = Math.asin(nw / r);
    ctx.beginPath();
    ctx.moveTo(-nw, top);
    ctx.lineTo(nw, top);
    ctx.lineTo(nw, cy - r * Math.cos(a));
    ctx.arc(0, cy, r, -Math.PI / 2 + a, Math.PI * 1.5 - a);
    ctx.closePath();
  };

export const FLASKS: Record<string, Draw> = {
  twiceSteeped: (ctx, u) => {
    // A shallow bowl of dark dregs, two leaves steeping in it.
    for (const [x, rot, c] of [
      [-2.2, -0.5, col('green', 5)],
      [2.2, 0.5, col('green', 4)],
    ] as [number, number, string][]) {
      ctx.save();
      ctx.translate(x, -2.4);
      ctx.rotate(rot);
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, -4.8);
          ctx.quadraticCurveTo(2.8, -1.6, 0, 2.4);
          ctx.quadraticCurveTo(-2.8, -1.6, 0, -4.8);
          ctx.closePath();
        },
        c,
      );
      ctx.restore();
    }
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.quadraticCurveTo(6.6, 5.6, 0, 6);
        ctx.quadraticCurveTo(-6.6, 5.6, -7, 0);
        ctx.closePath();
      },
      hgrad(ctx, -7, 7, [col('plaster', 4), col('plaster', 3), col('plaster', 1)]),
    );
    ctx.fillStyle = col('bole', 1);
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 6, 1, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  gleanersHook: (ctx, u) => {
    // A reaping hook: a pale crescent blade on a straw handle.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-1.6, 2.4);
        ctx.quadraticCurveTo(-6.4, -1.6, -2.2, -5.8);
        ctx.quadraticCurveTo(2.6, -8.8, 6.4, -4);
        ctx.quadraticCurveTo(2.2, -6.2, -1, -3.8);
        ctx.quadraticCurveTo(-3.4, -1.2, 0.2, 1.8);
        ctx.closePath();
      },
      hgrad(ctx, -6, 6, [col('pearl', 5), col('pearl', 3), col('pearl', 2)]),
    );
    ctx.save();
    ctx.translate(0.6, 4.6);
    ctx.rotate(0.6);
    inked(ctx, u, () => ctx.roundRect(-1.2, -3.2, 2.4, 6.8, 1), col('straw', 3));
    ctx.restore();
  },
  throneDraught: (ctx, u) => {
    const flask = roundFlask(ctx, -3.4, 2.4, 4.8, 1.4);
    // The glass, half full of a red draught.
    inked(ctx, u, flask, col('plaster', 2));
    ctx.save();
    ctx.beginPath();
    flask();
    ctx.clip();
    ctx.fillStyle = hgrad(ctx, -5, 5, [
      col('vermilion', 6),
      col('vermilion', 4),
      col('vermilion', 2),
    ]);
    ctx.fillRect(-6, 2.4, 12, 6);
    ctx.restore();
    // A crowned stopper.
    inked(
      ctx,
      u,
      poly(ctx, [-2.6, -3.6, -2.8, -6.6, -1.3, -5.3, 0, -7.4, 1.3, -5.3, 2.8, -6.6, 2.6, -3.6]),
      col('gold', 6),
    );
  },
  brimmingWard: (ctx, u) => {
    // A full red flask, and what brims over its neck swells into a bubble of shield.
    inked(ctx, u, () => ctx.arc(0, -4, 3.6, 0, Math.PI * 2), col('sky', 4));
    ctx.fillStyle = col('pearl', 5);
    ctx.beginPath();
    ctx.arc(-1.3, -5.3, 0.9, 0, Math.PI * 2);
    ctx.fill();
    inked(
      ctx,
      u,
      roundFlask(ctx, -1.2, 3.6, 3.6, 1.3),
      hgrad(ctx, -4, 4, [col('vermilion', 6), col('vermilion', 4), col('vermilion', 2)]),
    );
    ctx.fillStyle = col('sky', 4);
    ctx.fillRect(-1.3, -1.2, 2.6, 1);
  },
  abstainersVow: (ctx, u) => {
    // A tall vial, tipped and empty, open at the mouth, a red cord of the vow tied at its neck.
    ctx.save();
    ctx.rotate(0.55);
    const vial = () => {
      ctx.beginPath();
      ctx.moveTo(-2.9, -7);
      ctx.lineTo(2.9, -7);
      ctx.lineTo(2.9, -5.8);
      ctx.lineTo(2.2, -5.8);
      ctx.lineTo(2.2, 4.4);
      ctx.arc(0, 4.4, 2.2, 0, Math.PI);
      ctx.lineTo(-2.2, -5.8);
      ctx.lineTo(-2.9, -5.8);
      ctx.closePath();
    };
    inked(ctx, u, vial, col('pearl', 5));
    // The hollow inside: pale glass with nothing in it.
    ctx.fillStyle = col('plaster', 2);
    ctx.beginPath();
    ctx.roundRect(-1.2, -5.8, 2.4, 11, 1.2);
    ctx.fill();
    ctx.fillStyle = col('pearl', 5);
    ctx.fillRect(-1.2, -2.8, 0.9, 5);
    ctx.fillStyle = col('vermilion', 4);
    ctx.fillRect(-2.6, -4.6, 5.2, 1.6);
    ctx.restore();
  },
  waystationCup: (ctx, u) => {
    // A tavern tankard: wooden staves, gold hoops, a handle and a head of foam.
    ctx.lineWidth = 2.4 / u + 1.6;
    ctx.strokeStyle = col('ink', 0);
    ctx.beginPath();
    ctx.arc(4, 1, 2.4, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = col('straw', 2);
    ctx.stroke();
    inked(
      ctx,
      u,
      () => ctx.rect(-4.6, -3, 8.6, 9.4),
      hgrad(ctx, -4.6, 4, [col('straw', 4), col('straw', 2), col('straw', 0)]),
    );
    for (const y of [-1, 4]) {
      ctx.fillStyle = col('gold', 6);
      ctx.fillRect(-4.6, y, 8.6, 1);
    }
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-5.2, -2.6);
        ctx.arc(-3.4, -3.6, 1.8, Math.PI, Math.PI * 1.75);
        ctx.arc(-0.4, -4.8, 2.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.arc(2.8, -3.8, 1.9, Math.PI * 1.25, Math.PI * 2.1);
        ctx.lineTo(4.6, -2.6);
        ctx.closePath();
      },
      col('pearl', 5),
    );
  },
};
