/**
 * Gold Leaf: the icons of a map's card in the Next map tab (docs/MAP-ICONS.md), shapes drawn in code with the relic kit
 * in the same units (the centre at 0, everything within 8 of it). The painter shows them as `data-paint="mapicon"`
 * (`data-icon`, `data-frame`) and `data-paint="mapglyph"` (`data-glyph`), leaf/kinds.ts; the mock-up
 * (`scripts/mapicons/`) draws from the same file.
 *
 * The grammar:
 * - a map's **kind** (its type, its monsters' spread, the Knucklebone Man) is a round medallion on porphyry;
 * - a **modifier on the monsters** is a round medallion on the dark ground, a ring of crackled red inside the gold;
 * - a **modifier on the player** is a heater shield on the same dark ground: the shape says "you";
 * - a red chevron in the upper right means "less", a red plus "more";
 * - **spoils and foes** are small pictures with no frame, set beside their numbers.
 * An element always wears its damage colour (fire vermilion, cold teal, lightning straw, chaos green); a ring round it
 * means the monsters resist it, a sword beside it that they deal it.
 *
 * Pictures are drawn with plain canvas shapes, then made hard pixel art: every pixel is either solid or empty (`crisp`),
 * and they are aged only lightly, so small details are not lost to speckle.
 */
import { age } from './age';
import { canvas, col, ctx2d, rng, seedOf, type Ramp } from './ramps';
import { lit } from './shapes';
import { drop, hgrad, inked, poly, type Draw } from './relics/kit';

type Ctx = CanvasRenderingContext2D;
export type Elem = 'fire' | 'cold' | 'lightning' | 'chaos';

// ---- Small parts ----

const circle = (ctx: Ctx, x: number, y: number, r: number) => () =>
  ctx.arc(x, y, r, 0, Math.PI * 2);
const MARK = () => col('vermilion', 6);

/** A skull: a round cranium, square sockets, a narrower jaw with teeth. */
function skull(ctx: Ctx, u: number, x: number, y: number, s: number, fill: string, horns = false) {
  if (horns) {
    for (const d of [-1, 1])
      inked(
        ctx,
        u,
        poly(ctx, [
          x + d * 2.6 * s,
          y - 3.2 * s,
          x + d * 5.6 * s,
          y - 6.4 * s,
          x + d * 4.2 * s,
          y - 1.6 * s,
        ]),
        col('pearl', 3),
      );
  }
  inked(
    ctx,
    u,
    () => {
      ctx.arc(x, y - 1 * s, 3.9 * s, Math.PI * 0.78, Math.PI * 2.22);
      ctx.lineTo(x + 2.4 * s, y + 3.8 * s);
      ctx.lineTo(x - 2.4 * s, y + 3.8 * s);
      ctx.closePath();
    },
    fill,
  );
  ctx.fillStyle = col('ink', 0);
  ctx.fillRect(x - 2.7 * s, y - 1.5 * s, 2 * s, 2 * s);
  ctx.fillRect(x + 0.7 * s, y - 1.5 * s, 2 * s, 2 * s);
  ctx.fillRect(x - 0.45 * s, y + 0.9 * s, 0.9 * s, 0.9 * s);
  ctx.fillRect(x - 1.1 * s, y + 2.6 * s, 0.6 * s, 1.2 * s);
  ctx.fillRect(x + 0.5 * s, y + 2.6 * s, 0.6 * s, 1.2 * s);
}

function heart(
  ctx: Ctx,
  u: number,
  x: number,
  y: number,
  s: number,
  fill: string | CanvasGradient,
) {
  inked(
    ctx,
    u,
    () => {
      ctx.moveTo(x, y + 5 * s);
      ctx.bezierCurveTo(x - 7 * s, y, x - 4.6 * s, y - 6 * s, x, y - 2.6 * s);
      ctx.bezierCurveTo(x + 4.6 * s, y - 6 * s, x + 7 * s, y, x, y + 5 * s);
      ctx.closePath();
    },
    fill,
  );
}

/** A flame: a round belly, a tall tip and a second tongue, with a pale core. */
function flame(ctx: Ctx, u: number, x: number, y: number, s: number) {
  inked(
    ctx,
    u,
    () => {
      ctx.moveTo(x + 0.6 * s, y - 6.2 * s);
      ctx.quadraticCurveTo(x + 1.6 * s, y - 2.8 * s, x + 3.4 * s, y - 1 * s);
      ctx.quadraticCurveTo(x + 4.8 * s, y + 1.6 * s, x + 3 * s, y + 3.6 * s);
      ctx.quadraticCurveTo(x, y + 5.6 * s, x - 3 * s, y + 3.6 * s);
      ctx.quadraticCurveTo(x - 4.8 * s, y + 1.4 * s, x - 3.2 * s, y - 1.4 * s);
      ctx.lineTo(x - 2.6 * s, y - 4 * s);
      ctx.quadraticCurveTo(x - 1.2 * s, y - 1.8 * s, x - 0.6 * s, y - 2.6 * s);
      ctx.quadraticCurveTo(x - 0.6 * s, y - 4.6 * s, x + 0.6 * s, y - 6.2 * s);
      ctx.closePath();
    },
    col('vermilion', 5),
  );
  ctx.fillStyle = col('straw', 4);
  ctx.beginPath();
  drop(ctx, x + 0.2 * s, y - 1.4 * s, y + 3.8 * s, 3.4 * s)();
  ctx.fill();
}
/** A six-armed crystal. */
function frost(ctx: Ctx, u: number, x: number, y: number, s: number) {
  const arms = () => {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 2;
      ctx.moveTo(x + Math.cos(a) * 5 * s, y + Math.sin(a) * 5 * s);
      ctx.lineTo(x - Math.cos(a) * 5 * s, y - Math.sin(a) * 5 * s);
    }
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = col('ink', 0);
  ctx.lineWidth = 2.6 * s + 2 / u;
  ctx.beginPath();
  arms();
  ctx.stroke();
  ctx.strokeStyle = col('teal', 6);
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  arms();
  ctx.stroke();
  ctx.fillStyle = col('pearl', 5);
  ctx.beginPath();
  ctx.arc(x, y, 1.2 * s, 0, Math.PI * 2);
  ctx.fill();
}
function bolt(ctx: Ctx, u: number, x: number, y: number, s: number) {
  inked(
    ctx,
    u,
    poly(ctx, [
      x + 1.6 * s,
      y - 6.4 * s,
      x - 3.6 * s,
      y + 0.8 * s,
      x - 0.2 * s,
      y + 0.8 * s,
      x - 1.8 * s,
      y + 6.4 * s,
      x + 3.8 * s,
      y - 1.2 * s,
      x + 0.4 * s,
      y - 1.2 * s,
    ]),
    col('straw', 4),
  );
}
function chaos(ctx: Ctx, u: number, x: number, y: number, s: number) {
  inked(ctx, u, drop(ctx, x, y - 5.6 * s, y + 4.6 * s, 6.4 * s), col('green', 5));
  ctx.fillStyle = col('green', 1);
  ctx.beginPath();
  ctx.arc(x, y + 1.4 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** A sword, point up, from (x, y) its hilt. */
function sword(ctx: Ctx, u: number, x: number, y: number, s: number) {
  inked(
    ctx,
    u,
    poly(ctx, [
      x - 1.3 * s,
      y,
      x - 1.3 * s,
      y - 9 * s,
      x,
      y - 11 * s,
      x + 1.3 * s,
      y - 9 * s,
      x + 1.3 * s,
      y,
    ]),
    hgrad(ctx, x - 1.3 * s, x + 1.3 * s, [col('pearl', 5), col('pearl', 2)]),
  );
  inked(ctx, u, () => ctx.rect(x - 3.4 * s, y - 0.2 * s, 6.8 * s, 1.6 * s), col('gold', 6));
  inked(ctx, u, () => ctx.rect(x - 0.8 * s, y + 1.4 * s, 1.6 * s, 3 * s), col('bole', 3));
}

/** "Less": a red chevron pointing down, in the upper right. */
function less(ctx: Ctx, u: number, x = 4.4, y = -4.2) {
  inked(ctx, u, poly(ctx, [x - 3, y - 1.8, x + 3, y - 1.8, x, y + 2.2]), MARK());
}
/** "More": a red plus, in the upper right. */
function more(ctx: Ctx, u: number, x = 4.4, y = -4.4) {
  inked(
    ctx,
    u,
    poly(ctx, [
      x - 1,
      y - 3,
      x + 1,
      y - 3,
      x + 1,
      y - 1,
      x + 3,
      y - 1,
      x + 3,
      y + 1,
      x + 1,
      y + 1,
      x + 1,
      y + 3,
      x - 1,
      y + 3,
      x - 1,
      y + 1,
      x - 3,
      y + 1,
      x - 3,
      y - 1,
      x - 1,
      y - 1,
    ]),
    MARK(),
  );
}
/** A ward: a ring of pearl round what it turns aside; `gap` leaves it broken. */
function ward(ctx: Ctx, u: number, x = 0, y = 0, r = 5.8, gap = 0) {
  const a0 = -Math.PI / 4 + gap / 2;
  const a1 = -Math.PI / 4 + Math.PI * 2 - gap / 2;
  ctx.lineCap = 'butt';
  ctx.lineWidth = 2 / u + 1.3;
  ctx.strokeStyle = col('ink', 0);
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = col('pearl', 4);
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
}
/** A flask, its neck up; `fill` is the share of it full. */
function flask(ctx: Ctx, u: number, x: number, y: number, liquid: string, fill: number) {
  inked(ctx, u, () => ctx.rect(x - 1.4, y - 6.4, 2.8, 2), col('bole', 3));
  const body = () => {
    ctx.moveTo(x - 1.4, y - 4.4);
    ctx.lineTo(x + 1.4, y - 4.4);
    ctx.lineTo(x + 1.4, y - 2.4);
    ctx.arc(x, y + 1.2, 4, -Math.PI * 0.38, Math.PI * 1.38);
    ctx.closePath();
  };
  inked(ctx, u, body, col('pearl', 2));
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y + 1.2, 3.1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = liquid;
  ctx.fillRect(x - 4, y + 1.2 + 3.1 - fill * 6.2, 8, 8);
  ctx.restore();
  ctx.fillStyle = col('pearl', 5);
  ctx.fillRect(x - 2.4, y - 0.6, 1, 1.6);
}

// ---- The drawings ----

/** A map's kind: its type, the spread of its monsters, the Knucklebone Man. */
export const MAP_KINDS: Record<string, Draw> = {
  crescendo: (ctx, u) => {
    // Bars rising to a red peak.
    [-6, -3, 0, 3, 6].forEach((x, i) => {
      const h = 3 + i * 2.6;
      inked(
        ctx,
        u,
        () => ctx.rect(x - 1.1, 6 - h, 2.2, h),
        i === 4 ? col('vermilion', 5) : col('gold', 7 - i),
      );
    });
  },
  quarry: (ctx, u) => {
    // A crown of three points, each with a red stone: three champions.
    inked(
      ctx,
      u,
      poly(ctx, [-7, 5.6, -7, -1.6, -3.6, 1.4, 0, -3.6, 3.6, 1.4, 7, -1.6, 7, 5.6]),
      hgrad(ctx, -7, 7, [col('gold', 7), col('gold', 5), col('gold', 3)]),
    );
    inked(ctx, u, () => ctx.rect(-7, 3.6, 14, 2.4), col('gold', 4));
    for (const [x, y] of [
      [-6.2, -2.4],
      [0, -4.6],
      [6.2, -2.4],
    ])
      inked(ctx, u, circle(ctx, x, y, 1.3), col('vermilion', 5));
  },
  throng: (ctx, u) => {
    // A crowd of heads, the nearest largest.
    const rows: [number, number, number, number][] = [
      [-4.2, 4, 3.8, 1.5],
      [0.4, 3, 4.4, 1.9],
      [5, 2, 4.8, 2.3],
    ];
    for (const [y, n, step, r] of rows)
      for (let i = 0; i < n; i++)
        inked(
          ctx,
          u,
          circle(ctx, (i - (n - 1) / 2) * step, y, r),
          col('plaster', 4 - (r < 2 ? 1 : 0)),
        );
  },
  holdout: (ctx, u) => {
    // A beacon: a brazier on a post, its fire high.
    inked(ctx, u, () => ctx.rect(-1.2, 0, 2.4, 6), col('bole', 3));
    inked(ctx, u, () => ctx.rect(-4.4, 5.4, 8.8, 1.8), col('gold', 4));
    inked(ctx, u, poly(ctx, [-5, -1, 5, -1, 3, 1.8, -3, 1.8]), col('gold', 6));
    flame(ctx, u, 0, -4.2, 0.72);
  },
  crawl: (ctx, u) => {
    // Three doorways, each lower than the last: maps one after another.
    [-5, 0, 5].forEach((x, i) => {
      const y = -3 + i * 2.8;
      const arch = (r: number) => {
        ctx.moveTo(x - r, y + 4);
        ctx.lineTo(x - r, y);
        ctx.arc(x, y, r, Math.PI, 0);
        ctx.lineTo(x + r, y + 4);
      };
      inked(
        ctx,
        u,
        () => {
          arch(2);
          ctx.closePath();
        },
        col('ink', 1),
      );
      ctx.strokeStyle = col('gold', 7);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      arch(2.5);
      ctx.stroke();
    });
  },
  sparse: (ctx, u) => {
    for (const [x, y] of [
      [-4.2, -2.6],
      [4, -1],
      [-0.8, 4.2],
    ])
      skull(ctx, u, x, y, 0.78, col('plaster', 4));
  },
  packed: (ctx, u) => {
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        skull(ctx, u, -4.8 + c * 4.8, -4.4 + r * 4.8, 0.6, col('plaster', 4));
  },
  clustered: (ctx, u) => {
    for (const [x, y] of [
      [-5, -4],
      [-1.6, -4.2],
      [-3.4, -0.6],
      [2.6, 2.6],
      [6, 2.4],
      [4.4, 6],
    ])
      skull(ctx, u, x, y, 0.6, col('plaster', 4));
  },
  scattered: (ctx, u) => {
    for (const [x, y] of [
      [-5.6, -4],
      [1, -5.4],
      [5.4, -1.6],
      [-2, 0.2],
      [-6, 4],
      [2.6, 3.6],
      [6, 5.6],
    ])
      inked(ctx, u, circle(ctx, x, y, 1.4), col('plaster', 4));
  },
  knucklebone: (ctx, u) => {
    // A bone with knobbed ends, tilted, a pip on it: the bones he throws.
    ctx.save();
    ctx.rotate(-0.62);
    inked(
      ctx,
      u,
      () => {
        ctx.rect(-4.8, -1.5, 9.6, 3);
        for (const [x, y] of [
          [-5.4, -1.7],
          [-5.4, 1.7],
          [5.4, -1.7],
          [5.4, 1.7],
        ]) {
          ctx.moveTo(x + 2.1, y);
          ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        }
      },
      hgrad(ctx, -7.5, 7.5, [col('pearl', 5), col('pearl', 4), col('pearl', 2)]),
    );
    ctx.fillStyle = col('ink', 0);
    ctx.fillRect(-0.8, -0.8, 1.6, 1.6);
    ctx.restore();
  },
  sister: (ctx, u) => {
    // The Facet Sister: a cut gem in her three colours, its table lit, one facet broken out of it.
    const pts = [0, -7, 6.2, -2.2, 3.8, 6.4, -3.8, 6.4, -6.2, -2.2];
    inked(ctx, u, poly(ctx, pts), col('gold', 3));
    const facet = (p: number[], c: string) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      p.forEach((v, n) => (n % 2 ? null : ctx[n ? 'lineTo' : 'moveTo'](v, p[n + 1])));
      ctx.closePath();
      ctx.fill();
    };
    facet([0, -5.8, 5, -2, 0, -0.6, -5, -2], col('green', 5));
    facet([-5, -2, 0, -0.6, -3, 5.4, -5.2, 0], col('vermilion', 5));
    facet([5, -2, 0, -0.6, 3, 5.4, 5.2, 0], col('azure', 5));
    facet([-3, 5.4, 0, -0.6, 3, 5.4], col('pearl', 5));
    // The break: a dark notch out of the right side.
    facet([5.4, -1.4, 3.4, 0.8, 4.6, 2.6], col('ink', 0));
    ctx.fillStyle = col('pearl', 6);
    ctx.fillRect(-2.2, -3.6, 1.4, 1);
  },
};

/** Modifiers on the monsters (a round medallion on the dark ground). */
export const MONSTER: Record<string, Draw> = {
  fireproof: (ctx, u) => {
    flame(ctx, u, 0, 0.4, 0.78);
    ward(ctx, u);
  },
  coldproof: (ctx, u) => {
    frost(ctx, u, 0, 0, 0.8);
    ward(ctx, u);
  },
  stormproof: (ctx, u) => {
    bolt(ctx, u, 0, 0, 0.86);
    ward(ctx, u);
  },
  warded: (ctx, u) => {
    flame(ctx, u, -2.2, 1.8, 0.4);
    frost(ctx, u, 2.3, 1.8, 0.42);
    bolt(ctx, u, 0, -2.2, 0.42);
    ward(ctx, u);
  },
  kindled: (ctx, u) => {
    sword(ctx, u, -2.6, 6.4, 1.0);
    flame(ctx, u, 3.4, -1.6, 0.7);
  },
  rimed: (ctx, u) => {
    sword(ctx, u, -2.6, 6.4, 1.0);
    frost(ctx, u, 3.4, -1.8, 0.75);
  },
  charged: (ctx, u) => {
    sword(ctx, u, -2.6, 6.4, 1.0);
    bolt(ctx, u, 3.6, -1.8, 0.72);
  },
  extraChaos: (ctx, u) => {
    sword(ctx, u, -2.6, 6.4, 1.0);
    chaos(ctx, u, 3.4, -1.8, 0.72);
  },
  moreDamage: (ctx, u) => {
    // Savage: one great blade, blooded, and "more".
    ctx.save();
    ctx.rotate(0.62);
    sword(ctx, u, 0.6, 6.4, 1.3);
    ctx.fillStyle = col('vermilion', 4);
    ctx.fillRect(-0.4, -4.6, 1.4, 5);
    ctx.restore();
    more(ctx, u, -4.2, -4.2);
  },
  moreLife: (ctx, u) => {
    // Hardy: a heart banded in gold.
    heart(ctx, u, 0, 0.6, 1.25, col('vermilion', 5));
    inked(ctx, u, () => ctx.rect(-5.6, -1.4, 11.2, 2.2), col('gold', 6));
  },
  mending: (ctx, u) => {
    // A heart, and "more" of it as time goes.
    heart(ctx, u, -0.8, 1.2, 1.05, col('vermilion', 5));
    more(ctx, u, 4.4, -4.4);
  },
  sharpened: (ctx, u) => {
    // A burst of eight points, four long: critical strikes.
    const pts: number[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 2.8 : i % 4 === 0 ? 7.6 : 5.2;
      pts.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    inked(ctx, u, poly(ctx, pts), col('straw', 4));
    inked(ctx, u, circle(ctx, 0, 0, 2), col('vermilion', 5));
  },
  noEvade: (ctx, u) => {
    // Keen: an arrow in the target's heart.
    for (const [r, c] of [
      [6.4, col('pearl', 4)],
      [4.4, col('vermilion', 4)],
      [2.2, col('pearl', 4)],
    ] as const)
      inked(ctx, u, circle(ctx, 0, 0, r), c);
    ctx.lineCap = 'round';
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6.6, -6.6);
    ctx.stroke();
    ctx.strokeStyle = col('bole', 3);
    ctx.lineWidth = 1;
    ctx.stroke();
    inked(ctx, u, poly(ctx, [5, -7.6, 7.6, -7.6, 7.6, -5]), col('gold', 6));
  },
  keenEyed: (ctx, u) => {
    // An eye: accuracy.
    inked(
      ctx,
      u,
      () => {
        ctx.moveTo(-7, 0);
        ctx.quadraticCurveTo(0, -6.6, 7, 0);
        ctx.quadraticCurveTo(0, 6.6, -7, 0);
        ctx.closePath();
      },
      col('pearl', 4),
    );
    inked(ctx, u, circle(ctx, 0, 0, 2.6), col('vermilion', 4));
    ctx.fillStyle = col('ink', 0);
    ctx.fillRect(-1, -1, 2, 2);
  },
  extraRares: (ctx, u) => {
    // Crowded: rare packs, two gold skulls.
    skull(ctx, u, -3.2, 0.8, 0.92, col('gold', 6));
    skull(ctx, u, 3.2, 0.8, 0.92, col('gold', 6));
  },
  eliteLaden: (ctx, u) => {
    skull(ctx, u, -3.8, 2.6, 0.7, col('sky', 3));
    skull(ctx, u, 3.8, 2.6, 0.7, col('sky', 3));
    skull(ctx, u, 0, -2.4, 0.82, col('gold', 6));
  },
  teeming: (ctx, u) => {
    // More monsters: a row of skulls, and "more".
    skull(ctx, u, -4.4, 2.8, 0.72, col('plaster', 4));
    skull(ctx, u, 0, 3.4, 0.72, col('plaster', 4));
    skull(ctx, u, 4.4, 2.8, 0.72, col('plaster', 4));
    more(ctx, u, 0, -4.2);
  },
  noLeech: (ctx, u) => {
    // Bloodless: a drop of blood, struck through.
    inked(ctx, u, drop(ctx, 0, -7.2, 6.6, 9), col('vermilion', 5));
    ctx.lineCap = 'round';
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-5.6, 5.6);
    ctx.lineTo(5.6, -5.6);
    ctx.stroke();
    ctx.strokeStyle = col('pearl', 4);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  },
  swift: (ctx, u) => {
    // Speed: three chevrons running right.
    for (const x of [-5, -0.6, 3.8])
      inked(
        ctx,
        u,
        poly(ctx, [x - 1.6, -5, x + 1, -5, x + 4.2, 0, x + 1, 5, x - 1.6, 5, x + 1.6, 0]),
        col('straw', 4),
      );
  },
  unyielding: (ctx, u) => {
    // Cannot be stunned: an anvil.
    inked(
      ctx,
      u,
      poly(
        ctx,
        [
          -7, -3.4, 4.2, -3.4, 7.4, -3.8, 4.4, -0.6, 2.4, -0.6, 2.4, 2.2, 4.6, 5, -4.6, 5, -2.4,
          2.2, -2.4, -0.6, -4.8, -0.6,
        ],
      ),
      hgrad(ctx, -7, 7, [col('plaster', 3), col('plaster', 2), col('plaster', 1)]),
    );
    ctx.fillStyle = col('pearl', 4);
    ctx.fillRect(-6, -3.4, 9, 0.8);
  },
  piercing: (ctx, u) => {
    // Penetration: a spear through a broken ward.
    ward(ctx, u, 0, 0, 5.8, 0.9);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-6.6, 6.6);
    ctx.lineTo(3.4, -3.4);
    ctx.stroke();
    ctx.strokeStyle = col('gold', 5);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    inked(ctx, u, poly(ctx, [1.6, -5.2, 7.8, -7.8, 5.2, -1.6]), col('pearl', 5));
  },
  afflicting: (ctx, u) => {
    // Ailments: three claw marks, burning, freezing and shocking.
    const c = [col('vermilion', 5), col('teal', 6), col('straw', 4)];
    [-4, 0, 4].forEach((x, i) =>
      inked(ctx, u, poly(ctx, [x - 2.6, 6, x - 1.2, 6.4, x + 3, -6, x + 1.6, -6.6]), c[i]),
    );
  },
};

/** Modifiers on the player (a heater shield on the dark ground; "less" or "more" in its upper right). */
export const PLAYER: Record<string, Draw> = {
  lessRecovery: (ctx, u) => {
    // Draining: everything that heals, less (a drop of life).
    inked(ctx, u, drop(ctx, -1.6, -5.4, 6, 8), col('vermilion', 5));
    less(ctx, u);
  },
  parched: (ctx, u) => {
    // Life regeneration, less: a heart cracked dry.
    heart(ctx, u, -1.4, 1, 1.0, col('vermilion', 4));
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1.4, -1.8);
    ctx.lineTo(-2.8, 0.6);
    ctx.lineTo(-0.4, 2);
    ctx.lineTo(-2, 4.6);
    ctx.stroke();
    less(ctx, u);
  },
  souring: (ctx, u) => {
    // Flask recovery, less: a flask of life.
    flask(ctx, u, -1.6, 0.6, col('vermilion', 4), 0.6);
    less(ctx, u);
  },
  smothering: (ctx, u) => {
    // Energy shield recharge, less: a pale orb.
    inked(ctx, u, circle(ctx, -1.4, 1.2, 4.6), col('sky', 3));
    ctx.fillStyle = col('sky', 5);
    ctx.beginPath();
    ctx.arc(-2.8, -0.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    less(ctx, u);
  },
  lessMaxRes: (ctx, u) => {
    // Eroding: maximum resistances lower: a broken ward round the three elements.
    for (const [x, y, c] of [
      [-3.4, 2.8, col('vermilion', 5)],
      [1, 2.8, col('teal', 6)],
      [-1.2, -1.2, col('straw', 4)],
    ] as const)
      inked(ctx, u, circle(ctx, x, y, 1.6), c);
    ward(ctx, u, -1.2, 1.2, 5.6, 1.2);
    less(ctx, u);
  },
  sluggish: (ctx, u) => {
    // Movement speed, less: a boot.
    inked(ctx, u, poly(ctx, [-4.4, -4.6, 0, -4.6, 0, 1.6, 4, 3, 4.4, 6, -4.4, 6]), col('bole', 3));
    inked(ctx, u, () => ctx.rect(-4.8, -5.2, 5.4, 1.6), col('gold', 5));
    less(ctx, u);
  },
  sundered: (ctx, u) => {
    // Armour and evasion, less: a cracked breastplate.
    inked(
      ctx,
      u,
      poly(ctx, [-5.2, -3.6, -2.2, -4.8, 1.8, -4.8, 4.2, -3.6, 3.4, 1.4, 1.8, 6, -3.4, 6, -5, 1.4]),
      hgrad(ctx, -5, 4, [col('plaster', 4), col('plaster', 2)]),
    );
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-0.6, -4.6);
    ctx.lineTo(-1.8, -1);
    ctx.lineTo(0.2, 1);
    ctx.lineTo(-0.8, 5.8);
    ctx.stroke();
    less(ctx, u, 5.2, -4.6);
  },
  stifled: (ctx, u) => {
    // Area of effect, less: a wide ring closing on a small one.
    ward(ctx, u, -1.2, 1.2, 5);
    inked(ctx, u, circle(ctx, -1.2, 1.2, 1.8), col('vermilion', 4));
    less(ctx, u, 5, -4.6);
  },
  dry: (ctx, u) => {
    // Flask charges used, more: a low flask.
    flask(ctx, u, -1.6, 0.6, col('straw', 3), 0.3);
    more(ctx, u);
  },
  taxing: (ctx, u) => {
    // Mana cost, more: a drop of mana.
    inked(ctx, u, drop(ctx, -1.6, -5.4, 6, 8), col('azure', 3));
    more(ctx, u);
  },
  unguarded: (ctx, u) => {
    // Block, less: a cracked buckler.
    inked(ctx, u, circle(ctx, -1.4, 1.2, 5.4), col('plaster', 4));
    ctx.strokeStyle = col('gold', 6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-1.4, 1.2, 4.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    ctx.arc(-1.4, 1.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col('ink', 0);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3.6, -3.4);
    ctx.lineTo(-2, -0.6);
    ctx.lineTo(-3.4, 1.8);
    ctx.lineTo(-1.6, 5.8);
    ctx.stroke();
    less(ctx, u, 5, -4.6);
  },
};

// ---- Spoils and foes: small pictures with no frame ----

export const GLYPHS: Record<string, Draw> = {
  quantity: (ctx, u) => {
    // A sack, full.
    inked(
      ctx,
      u,
      () => {
        ctx.moveTo(-2.6, -4.4);
        ctx.quadraticCurveTo(-7.4, 0, -6.4, 4.4);
        ctx.quadraticCurveTo(0, 7.6, 6.4, 4.4);
        ctx.quadraticCurveTo(7.4, 0, 2.6, -4.4);
        ctx.closePath();
      },
      hgrad(ctx, -7, 7, [col('straw', 4), col('straw', 2), col('straw', 0)]),
    );
    inked(ctx, u, poly(ctx, [-3.6, -7, 3.6, -7, 2.6, -4.4, -2.6, -4.4]), col('straw', 3));
    inked(ctx, u, () => ctx.rect(-3, -5.2, 6, 1.4), col('gold', 6));
  },
  rarity: (ctx, u) => {
    // A cut stone, gold for the rarer finds.
    inked(ctx, u, poly(ctx, [-6.4, -2, -3.6, -5.6, 3.6, -5.6, 6.4, -2, 0, 6.4]), col('gold', 6));
    ctx.fillStyle = col('gold', 7);
    ctx.beginPath();
    poly(ctx, [-3.6, -5.6, 0, -2, -6.4, -2])();
    ctx.fill();
    ctx.fillStyle = col('gold', 4);
    ctx.beginPath();
    poly(ctx, [0, -2, 6.4, -2, 0, 6.4])();
    ctx.fill();
  },
  experience: (ctx, u) => {
    // A star of four points.
    inked(
      ctx,
      u,
      poly(ctx, [0, -7.4, 1.8, -1.8, 7.4, 0, 1.8, 1.8, 0, 7.4, -1.8, 1.8, -7.4, 0, -1.8, -1.8]),
      col('pearl', 5),
    );
    inked(ctx, u, circle(ctx, 0, 0, 1.4), col('gold', 6));
  },
  chest: (ctx, u) => {
    inked(ctx, u, () => ctx.rect(-6.4, -1, 12.8, 6.6), col('bole', 3));
    inked(
      ctx,
      u,
      () => {
        ctx.moveTo(-6.4, -1);
        ctx.quadraticCurveTo(0, -7.4, 6.4, -1);
        ctx.closePath();
      },
      col('bole', 2),
    );
    inked(ctx, u, () => ctx.rect(-6.4, -1.6, 12.8, 1.6), col('gold', 6));
    inked(ctx, u, () => ctx.rect(-1.2, -1, 2.4, 3), col('gold', 7));
  },
  /** What a map type pays that is not a percentage (a unique on the way). */
  prize: (ctx, u) => {
    inked(
      ctx,
      u,
      poly(ctx, [-6.4, -2, -3.6, -5.6, 3.6, -5.6, 6.4, -2, 0, 6.4]),
      col('vermilion', 5),
    );
    ctx.fillStyle = col('vermilion', 6);
    ctx.beginPath();
    poly(ctx, [-3.6, -5.6, 0, -2, -6.4, -2])();
    ctx.fill();
  },
  monster: (ctx, u) => skull(ctx, u, 0, 0.8, 1.5, col('plaster', 4)),
  magic: (ctx, u) => skull(ctx, u, 0, 0.8, 1.5, col('sky', 3)),
  rare: (ctx, u) => skull(ctx, u, 0, 0.8, 1.5, col('gold', 6)),
  boss: (ctx, u) => skull(ctx, u, 0, 1.8, 1.25, col('vermilion', 5), true),
};

// ---- Frames and paintings ----

export type Frame = 'kind' | 'monster' | 'player' | 'empty';

const FRAME_FIELD: Record<Frame, [Ramp, number]> = {
  kind: ['porphyry', 4],
  monster: ['bitumen', 5],
  player: ['bitumen', 5],
  empty: ['lapis', 1],
};

/** The shield's outline, S art pixels square, inset by `i`. */
function shieldPath(ctx: Ctx, S: number, i: number) {
  const l = 1 + i;
  const r = S - 1 - i;
  const t = 1 + i;
  const b = S - 1 - i;
  const m = S / 2;
  ctx.beginPath();
  ctx.moveTo(l, t);
  ctx.lineTo(r, t);
  ctx.lineTo(r, t + (b - t) * 0.42);
  ctx.quadraticCurveTo(r, b - (b - t) * 0.18, m, b);
  ctx.quadraticCurveTo(l, b - (b - t) * 0.18, l, t + (b - t) * 0.42);
  ctx.closePath();
}

function frameCanvas(
  S: number,
  frame: Frame,
): { cv: HTMLCanvasElement; clip: (c: Ctx) => void; R: number } {
  const cv = canvas(S, S);
  const ctx = ctx2d(cv);
  const c = S / 2;
  const [ramp, step] = FRAME_FIELD[frame];
  const field = lit(ctx, ramp, c - S * 0.15, c - S * 0.18, S * 0.6, step);
  if (frame === 'player') {
    shieldPath(ctx, S, 0);
    ctx.fillStyle = col('gold', 5);
    ctx.fill();
    shieldPath(ctx, S, 1);
    ctx.fillStyle = col('gold', 6);
    ctx.fill();
    shieldPath(ctx, S, 2);
    ctx.fillStyle = col('ink', 0);
    ctx.fill();
    shieldPath(ctx, S, 3);
    ctx.fillStyle = field;
    ctx.fill();
    return { cv, clip: (x) => shieldPath(x, S, 3), R: S / 2 - 3 };
  }
  const R = Math.floor(S / 2) - 2;
  const disc = (rad: number, style: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(c, c, rad, 0, Math.PI * 2);
    ctx.fillStyle = style;
    ctx.fill();
  };
  if (frame === 'empty') {
    // An empty setting: a dark recess in a thin gold ring.
    disc(R + 1, col('gold', 3));
    disc(R, col('ink', 1));
    disc(R - 1, field);
    return { cv, clip: (x) => x.arc(c, c, R - 1, 0, Math.PI * 2), R: R - 1 };
  }
  disc(R + 2, col('gold', 5));
  disc(R + 1, col('gold', 6));
  disc(R, col('ink', 0));
  if (frame === 'monster') {
    // A ring of crackled red inside the gold: the monsters'.
    disc(R - 0.5, col('crackred', 2));
    disc(R - 1.5, field);
    return { cv, clip: (x) => x.arc(c, c, R - 1.5, 0, Math.PI * 2), R: R - 1.5 };
  }
  disc(R - 0.5, field);
  return { cv, clip: (x) => x.arc(c, c, R - 0.5, 0, Math.PI * 2), R: R - 0.5 };
}

/** Hard pixels: every pixel solid or empty, so no soft fringe survives the scaling up. */
function crisp(cv: HTMLCanvasElement): void {
  const ctx = ctx2d(cv);
  const im = ctx.getImageData(0, 0, cv.width, cv.height);
  const d = im.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 100 ? 255 : 0;
  ctx.putImageData(im, 0, 0);
}

/** How a small picture is aged: lightly, so its details read. */
const PICTURE_AGE = {
  loss: 0,
  cracks: 0,
  texture: 0.2,
  grime: 0,
  goldLoss: 0,
  glint: 0.04,
  shadow: true,
};

/** An icon in its frame, S art pixels square, aged as the relics are. */
export function iconPainting(id: string, S: number, frame: Frame, draw?: Draw): HTMLCanvasElement {
  const { cv, clip, R } = frameCanvas(S, frame);
  age(cv, rng(seedOf(`mapicon:${frame}:${id}:${S}`)), {
    loss: 0.03,
    cracks: 0,
    texture: 0.55,
    edgeBias: 0.5,
    edgeReach: 6,
    goldLoss: 0.06,
    shadow: true,
    ...(frame === 'monster' || frame === 'player' ? { dark: true } : {}),
  });
  if (!draw) return cv;
  const pic = canvas(S, S);
  const ctx = ctx2d(pic);
  const u = (R - 0.5) / 8;
  ctx.translate(S / 2, S / 2 + (frame === 'player' ? -0.6 : 0));
  ctx.scale(u, u);
  draw(ctx, u);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  crisp(pic);
  age(pic, rng(seedOf(`mapiconpic:${id}:${S}`)), PICTURE_AGE);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  clip(ctx);
  ctx.fill();
  ctx2d(cv).drawImage(pic, 0, 0);
  return cv;
}

/** A small picture with no frame (spoils, foes), S art pixels square. */
export function glyphPainting(id: string, S: number): HTMLCanvasElement {
  const pic = canvas(S, S);
  const ctx = ctx2d(pic);
  const u = (S / 2 - 1) / 8;
  ctx.translate(S / 2, S / 2);
  ctx.scale(u, u);
  GLYPHS[id]?.(ctx, u);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  crisp(pic);
  age(pic, rng(seedOf(`mapglyph:${id}:${S}`)), PICTURE_AGE);
  return pic;
}

/** The frame and drawing of a card's icon by its id. */
export function iconOf(id: string): { frame: Frame; draw?: Draw } {
  if (MAP_KINDS[id]) return { frame: 'kind', draw: MAP_KINDS[id] };
  if (MONSTER[id]) return { frame: 'monster', draw: MONSTER[id] };
  if (PLAYER[id]) return { frame: 'player', draw: PLAYER[id] };
  return { frame: 'empty' };
}

/** Whether a modifier has a picture (one without shows as its sentence). */
export const hasModifierIcon = (id: string): boolean => !!(MONSTER[id] || PLAYER[id]);

/** Modifiers on the player (a shield), as against those on the monsters. */
export const onPlayer = (id: string): boolean => !!PLAYER[id];
