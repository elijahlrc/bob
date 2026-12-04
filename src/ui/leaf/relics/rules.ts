/** Relic drawings: Run rules, Bone Dust and the neutral relics of the fight (docs/RELIC-ART.md). Built with `./kit`; see `./first.ts` for worked examples. */
import { col, drop, hgrad, inked, poly, type Draw } from './kit';

const TAU = Math.PI * 2;

/** A disc with an ink edge. */
const disc = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => () => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
};

/** A plain dot or block with no ink edge, for accents too small to outline. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export const RULES: Record<string, Draw> = {
  headsmansTally: (ctx, u) => {
    // The headsman's tally: four strokes of bone, struck through by a fifth in blood.
    const bone = hgrad(ctx, -6, 6, [col('pearl', 5), col('pearl', 3)]);
    for (const x of [-4.2, -1.4, 1.4, 4.2])
      inked(ctx, u, () => ctx.rect(x - 0.7, -5.4, 1.4, 10.8), bone);
    const red = hgrad(ctx, -6, 6, [col('vermilion', 6), col('vermilion', 4)]);
    inked(ctx, u, poly(ctx, [-6, 2.6, 5.4, -3.4, 6, -2, -5.4, 4]), red);
  },
  thriftyHands: (ctx, u) => {
    // A gold coin cut clean in half, the halves pulled apart.
    const gold = hgrad(ctx, -6, 6, [col('gold', 7), col('gold', 5), col('gold', 4)]);
    for (const s of [-1, 1]) {
      const a = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.arc(s * 1.4, -s * 1, 5, a, a + Math.PI);
          ctx.closePath();
        },
        gold,
      );
    }
  },
  keenEye: (ctx, u) => {
    // Three cards fanned out, the extra one gilded.
    const card = (a: number, fill: string) => {
      ctx.save();
      ctx.translate(0, 7.6);
      ctx.rotate(a);
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.roundRect(-2.4, -12.6, 4.8, 8, 0.8);
        },
        fill,
      );
      ctx.restore();
    };
    card(-0.36, col('pearl', 2));
    card(0, col('pearl', 4));
    card(0.36, col('gold', 6));
    // A red pip on the gilded card.
    ctx.save();
    ctx.translate(0, 7.6);
    ctx.rotate(0.36);
    ctx.fillStyle = col('vermilion', 4);
    poly(ctx, [0, -10.4, 1.1, -8.6, 0, -6.8, -1.1, -8.6])();
    ctx.fill();
    ctx.restore();
  },
  litanyOfTheChosen: (ctx, u) => {
    // An open book of prayers.
    inked(ctx, u, poly(ctx, [0, 1.2, -6.2, -0.2, -6.2, 4.6, 0, 6.6]), col('pearl', 5));
    inked(ctx, u, poly(ctx, [0, 1.2, 6.2, -0.2, 6.2, 4.6, 0, 6.6]), col('pearl', 3));
    // Two gold chevrons rising over it.
    for (const y of [-1, -4.8]) {
      inked(
        ctx,
        u,
        poly(ctx, [-3.4, y, 0, y - 2.4, 3.4, y, 3.4, y + 1.8, 0, y - 0.6, -3.4, y + 1.8]),
        col('gold', 6),
      );
    }
  },
  echoingWord: (ctx, u) => {
    // A bell.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(-1.6, -5.6);
        ctx.quadraticCurveTo(0, -6.8, 1.6, -5.6);
        ctx.quadraticCurveTo(3.4, -4.6, 3.4, -0.4);
        ctx.quadraticCurveTo(3.6, 2.8, 5, 3.6);
        ctx.lineTo(-5, 3.6);
        ctx.quadraticCurveTo(-3.6, 2.8, -3.4, -0.4);
        ctx.quadraticCurveTo(-3.4, -4.6, -1.6, -5.6);
        ctx.closePath();
      },
      hgrad(ctx, -5, 5, [col('gold', 7), col('gold', 5), col('gold', 3)]),
    );
    inked(ctx, u, disc(ctx, 0, 5, 1.4), col('gold', 6));
    // Its ringing.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = col('pearl', 5);
    for (const c of [Math.PI, 0]) {
      ctx.beginPath();
      ctx.arc(0, -0.6, 6.2, c - 0.5, c + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  },
  mantleOfTheFiend: (ctx, u) => {
    // The hooded mantle.
    inked(
      ctx,
      u,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, -4.4);
        ctx.quadraticCurveTo(4.4, -4, 4.2, 1);
        ctx.quadraticCurveTo(4.4, 4.4, 5.2, 6);
        ctx.lineTo(-5.2, 6);
        ctx.quadraticCurveTo(-4.4, 4.4, -4.2, 1);
        ctx.quadraticCurveTo(-4.4, -4, 0, -4.4);
        ctx.closePath();
      },
      hgrad(ctx, -6, 6, [col('violet', 6), col('violet', 4), col('violet', 2)]),
    );
    // The dark under the hood, and its eyes.
    ctx.fillStyle = col('ink', 0);
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 2.3, 2.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col('gold', 7);
    ctx.fillRect(-1.6, -0.2, 1.2, 1);
    ctx.fillRect(0.4, -0.2, 1.2, 1);
    // Two horns through the hood.
    for (const s of [-1, 1]) {
      inked(
        ctx,
        u,
        () => {
          ctx.beginPath();
          ctx.moveTo(s * 1.6, -4);
          ctx.quadraticCurveTo(s * 4.4, -4.6, s * 5.2, -6);
          ctx.quadraticCurveTo(s * 6, -2.6, s * 3.8, -1.4);
          ctx.closePath();
        },
        col('pearl', 5),
      );
    }
  },
  weakestVein: (ctx, u) => {
    // Three bars, and the lowest of them is blood.
    const bar = hgrad(ctx, -5.4, 5.4, [col('pearl', 5), col('pearl', 3), col('plaster', 2)]);
    inked(ctx, u, () => ctx.rect(-5.2, -5.4, 3.2, 11), bar);
    inked(ctx, u, () => ctx.rect(-1.6, -2, 3.2, 7.6), bar);
    inked(ctx, u, () => ctx.rect(2, 2, 3.2, 3.6), col('vermilion', 5));
  },
  burningThrough: (ctx, u) => {
    // Three charges, one of each kind.
    const orbs: [number, number, string, string][] = [
      [0, -3.8, col('sky', 4), col('sky', 5)],
      [-3.8, 2.6, col('vermilion', 5), col('vermilion', 6)],
      [3.8, 2.6, col('green', 5), col('green', 6)],
    ];
    for (const [x, y, fill, glint] of orbs) {
      inked(ctx, u, disc(ctx, x, y, 2.9), fill);
      dot(ctx, x - 0.9, y - 0.9, 0.9, glint);
    }
  },
  lingeringRot: (ctx, u) => {
    // A tall candle that burns long with a sickly green flame, rot running down it, in a gold dish.
    inked(
      ctx,
      u,
      () => ctx.rect(-3.8, 5.2, 7.6, 1.6),
      hgrad(ctx, -3.8, 3.8, [col('gold', 7), col('gold', 4)]),
    );
    inked(
      ctx,
      u,
      () => ctx.rect(-2.2, 0, 4.4, 5.2),
      hgrad(ctx, -2.2, 2.2, [col('pearl', 5), col('pearl', 3)]),
    );
    inked(ctx, u, drop(ctx, 1.2, 0, 3.6, 1.1), col('green', 6));
    inked(ctx, u, drop(ctx, 0, -8, -0.4, 5.2), col('green', 6));
    ctx.beginPath();
    drop(ctx, 0, -5.4, -1.4, 3)();
    ctx.fillStyle = col('straw', 5);
    ctx.fill();
  },
  theUnflinching: (ctx, u) => {
    ctx.save();
    ctx.translate(-0.8, 0);
    // A pillar that does not move.
    inked(
      ctx,
      u,
      () => ctx.rect(-2.4, -4.8, 4.8, 9.6),
      hgrad(ctx, -2.4, 2.4, [col('plaster', 4), col('plaster', 3), col('plaster', 1)]),
    );
    ctx.fillStyle = col('plaster', 1);
    ctx.fillRect(-0.9, -4.4, 0.8, 8.8);
    inked(ctx, u, () => ctx.rect(-3.6, -6.4, 7.2, 1.6), col('pearl', 5));
    inked(ctx, u, () => ctx.rect(-3.6, 4.8, 7.2, 1.6), col('pearl', 4));
    ctx.restore();
    // A flame breaking against it.
    inked(ctx, u, drop(ctx, 4.4, -3.6, 3.8, 3.4), col('vermilion', 5));
    dot(ctx, 4.4, 1.6, 1.1, col('gold', 7));
  },
};
