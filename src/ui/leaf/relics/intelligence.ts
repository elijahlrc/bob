/** Relic drawings: Intelligence, and strength with intelligence (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, drop, hgrad, inked, type Draw } from './kit';

export const INTELLIGENCE: Record<string, Draw> = {
  rotVeil: (ctx, u) => {
    // A beaked mask worn against the plague, in profile, facing right.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-1.6, -6.4);
        ctx.quadraticCurveTo(2.4, -6.6, 3, -2.6);
        ctx.quadraticCurveTo(5.4, -0.4, 6.4, 4.2);
        ctx.quadraticCurveTo(3.2, 3, 0.6, 3.6);
        ctx.quadraticCurveTo(-0.4, 6.4, -3.6, 6.4);
        ctx.quadraticCurveTo(-7, 5.6, -6.8, 0);
        ctx.quadraticCurveTo(-6.6, -6.2, -1.6, -6.4);
        ctx.closePath();
      },
      hgrad(ctx, -7, 7, [col('pearl', 5), col('pearl', 3), col('plaster', 2)]),
    );
    // Its strap and its glass eye.
    ctx.fillStyle = col('straw', 1);
    ctx.fillRect(-6.8, -2.8, 5, 1.6);
    inked(ctx, u, () => ctx.arc(-0.4, -2, 1.9, 0, Math.PI * 2), col('gold', 6));
    ctx.fillStyle = col('green', 6);
    ctx.fillRect(-1.2, -2.8, 1.6, 1.6);
  },
  servantsTithe: (ctx, u) => {
    // A servant's skull.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.arc(0, -1.6, 5, Math.PI * 0.82, Math.PI * 0.18);
        ctx.lineTo(3, 3.6);
        ctx.lineTo(3, 5.6);
        ctx.lineTo(-3, 5.6);
        ctx.lineTo(-3, 3.6);
        ctx.closePath();
      },
      hgrad(ctx, -5, 5, [col('pearl', 5), col('pearl', 3), col('plaster', 2)]),
    );
    ctx.fillStyle = col('ink', 0);
    ctx.beginPath();
    ctx.ellipse(-2, -0.6, 1.4, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(2, -0.6, 1.4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-0.5, 2.2, 1, 1.4);
    // The life it gives back.
    inked(ctx, u, drop(ctx, 4.4, -7.8, -2.4, 2.8), col('vermilion', 5));
  },
  sharedAgony: (ctx, u) => {
    // A heart torn in two, the halves pulled apart.
    const half = (s: number) => () => {
      ctx.beginPath();
      ctx.moveTo(s * 0.6, -3.6);
      ctx.bezierCurveTo(s * 2.4, -7.2, s * 7.6, -6, s * 7, -1.4);
      ctx.quadraticCurveTo(s * 6.2, 2.6, s * 0.6, 6.8);
      ctx.lineTo(s * 1.6, 3);
      ctx.lineTo(s * -0.2, 1.2);
      ctx.lineTo(s * 1.4, -1.4);
      ctx.closePath();
    };
    const fill = hgrad(ctx, -7, 7, [col('vermilion', 6), col('vermilion', 4), col('vermilion', 2)]);
    ctx.save();
    ctx.translate(-0.8, 0);
    inked(ctx, u, half(-1), fill);
    ctx.restore();
    ctx.save();
    ctx.translate(0.8, 0.4);
    inked(ctx, u, half(1), fill);
    ctx.restore();
  },
  spreadingHex: (ctx, u) => {
    // A straw poppet, the hex's mark.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.arc(0, -4.4, 2.4, 0, Math.PI * 2);
        ctx.moveTo(-1.4, -2.4);
        ctx.lineTo(-5.6, -1.6);
        ctx.lineTo(-5.6, 0.4);
        ctx.lineTo(-1.8, 0);
        ctx.lineTo(-3.2, 6.4);
        ctx.lineTo(-0.8, 6.4);
        ctx.lineTo(0, 3);
        ctx.lineTo(0.8, 6.4);
        ctx.lineTo(3.2, 6.4);
        ctx.lineTo(1.8, 0);
        ctx.lineTo(5.6, 0.4);
        ctx.lineTo(5.6, -1.6);
        ctx.lineTo(1.4, -2.4);
        ctx.closePath();
      },
      hgrad(ctx, -6, 6, [col('straw', 5), col('straw', 4), col('straw', 2)]),
    );
    // Its stitches crossed over the heart.
    ctx.fillStyle = col('vermilion', 4);
    ctx.fillRect(-0.9, -1.8, 1.8, 1.8);
    // A pin through it.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 1.4 + 2 / u;
    ctx.beginPath();
    ctx.moveTo(-5.2, -5.6);
    ctx.lineTo(1.6, 1.4);
    ctx.stroke();
    ctx.strokeStyle = col('pearl', 5);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    inked(ctx, u, () => ctx.arc(-5.4, -5.8, 1.8, 0, Math.PI * 2), col('green', 6));
  },
  twoVessels: (ctx, u) => {
    // Two flasks, one of blood and one of mana, their necks joined.
    const flask = (x: number, liquid: string) => {
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(x - 1, -6);
        ctx.lineTo(x + 1, -6);
        ctx.lineTo(x + 1, -2.4);
        ctx.quadraticCurveTo(x + 3.4, -1.6, x + 3.4, 1.8);
        ctx.quadraticCurveTo(x + 3.4, 5.8, x, 5.8);
        ctx.quadraticCurveTo(x - 3.4, 5.8, x - 3.4, 1.8);
        ctx.quadraticCurveTo(x - 3.4, -1.6, x - 1, -2.4);
        ctx.closePath();
      };
      inked(ctx, u, body, col('pearl', 4));
      ctx.save();
      ctx.beginPath();
      body();
      ctx.clip();
      ctx.fillStyle = liquid;
      ctx.fillRect(x - 4, 0.6, 8, 6);
      ctx.restore();
    };
    flask(-3.6, col('vermilion', 4));
    flask(3.6, col('azure', 3));
    // The tube between them.
    inked(ctx, u, () => ctx.rect(-2.6, -5.6, 5.2, 1.2), col('gold', 6));
  },
  searingExcess: (ctx, u) => {
    // A white flame bursting up past the cap.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(0.6, -7.8);
        ctx.quadraticCurveTo(5.4, -3.4, 4.4, 1);
        ctx.quadraticCurveTo(4, 3.6, 3, 4);
        ctx.lineTo(-3, 4);
        ctx.quadraticCurveTo(-4.4, 3, -4.4, 0.4);
        ctx.quadraticCurveTo(-4.4, -2.4, -2.4, -4.6);
        ctx.quadraticCurveTo(-2, -2, -0.8, -1.6);
        ctx.quadraticCurveTo(-1.8, -5.2, 0.6, -7.8);
        ctx.closePath();
      },
      col('pearl', 5),
    );
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.ellipse(0.4, 1.4, 1.8, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // The cap: a solid gold bar across.
    inked(
      ctx,
      u,
      () => ctx.rect(-6, 2.6, 12, 2.6),
      hgrad(ctx, -6, 6, [col('gold', 7), col('gold', 5), col('gold', 3)]),
    );
  },
};
