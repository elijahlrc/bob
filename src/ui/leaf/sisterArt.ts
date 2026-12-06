/**
 * Gold Leaf: the Facet Sister painted for her screen (docs/FACET-SISTER.md, the owner chose this look on 2026-12-05). A glass
 * abbess: a hood and a cope of dark red edged in gold over a gilt orphrey, her face pale leaded glass lit from inside and set
 * with six gems in the three attribute colours (red strength, green dexterity, blue intelligence), a rose window of petals in
 * the three colours carried behind her like a halo. She stands in an arched niche on porphyry with a gold rim. Drawn in units:
 * x from about -12 to 12, y down with the floor at 11.6; the head is drawn larger than the body, as the Knucklebone Man's.
 *
 * `sway` (0 to 1, a loop) is her stillness: a slow lean and a breath; the halo is lit and still. `hues` are the colours of the
 * gems she has sold this meeting, in order: each left a hole in her face, which stays for the meeting. `act` (0 to 1) is the
 * break of the last of them: a grip and a strain, a snap in one instant (a flash, a spray of glass, cracks, her body jolting),
 * then the gem laid in her open palm. Frames are made once.
 */
import { age } from './age';
import { canvas, col, ctx2d, rng, seedOf, type Ramp } from './ramps';
import { hgrad, inked, poly } from './relics/kit';

const W = 84;
const H = 128;
const U = 3.1;
const TAU = Math.PI * 2;
const ease = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type Rgb = [number, number, number];

/** The attribute colours: strength, dexterity, intelligence. */
const HUES: { ramp: Ramp; rgb: Rgb }[] = [
  { ramp: 'vermilion', rgb: [255, 96, 60] },
  { ramp: 'green', rgb: [110, 230, 120] },
  { ramp: 'azure', rgb: [110, 160, 255] },
];

/** The head is drawn this much larger than the body, grown from the neck: her face is how she is told apart. */
const HEAD = 1.5;
const NECK = -10.2;
/** Where a point drawn in the head's own units lands on the body. */
const headPt = (x: number, y: number): [number, number] => [x * HEAD, NECK + (y - NECK) * HEAD];

/** Her head and face, in the head's own units. */
const HY = -14.6;
const FX = 0;
const FY = HY + 0.3;
/** The gems set in her face: a brow of three, one on each cheek, one on the chin (x, y, colour, size). */
const FACE_GEMS: [number, number, 0 | 1 | 2, number][] = [
  [FX - 1.08, FY - 1.55, 0, 0.36],
  [FX, FY - 1.98, 1, 0.4],
  [FX + 1.08, FY - 1.55, 2, 0.36],
  [FX - 1.12, FY + 0.95, 2, 0.42],
  [FX + 1.12, FY + 0.95, 0, 0.42],
  [FX, FY + 2.0, 1, 0.34],
];
/** Which face gem she breaks for a colour, first choice first; with both of a colour gone, the next left in this order. */
const BREAK_ORDER: Record<0 | 1 | 2, number[]> = { 0: [4, 0], 1: [5, 1], 2: [3, 2] };
const ANY_ORDER = [4, 3, 5, 0, 2, 1];

/** The face gems broken for gems sold in these colours, in order. */
function holes(hues: number[]): number[] {
  const out: number[] = [];
  for (const h of hues) {
    const k =
      BREAK_ORDER[h as 0 | 1 | 2].find((i) => !out.includes(i)) ??
      ANY_ORDER.find((i) => !out.includes(i));
    if (k !== undefined) out.push(k);
  }
  return out;
}

type Glow = { x: number; y: number; r: number; rgb: Rgb; a: number };
let GLOWS: Glow[] = [];
let BEAMS: { x0: number; y0: number; x1: number; y1: number; rgb: Rgb; a: number }[] = [];

/** Marks a light at a point of the drawing; lights are burnt in after aging, so their colours stay their own. */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: Rgb, a: number) {
  const m = ctx.getTransform();
  const s = Math.hypot(m.a, m.b);
  GLOWS.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, r: r * s, rgb, a });
}
function beam(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rgb: Rgb,
  a: number,
) {
  const m = ctx.getTransform();
  const t = (x: number, y: number) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  const [a0, b0] = t(x0, y0);
  const [a1, b1] = t(x1, y1);
  BEAMS.push({ x0: a0, y0: b0, x1: a1, y1: b1, rgb, a });
}

function burn(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of BEAMS) {
    if (b.a <= 0) continue;
    const g = ctx.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
    g.addColorStop(0, `rgba(${b.rgb},${0.55 * b.a})`);
    g.addColorStop(1, `rgba(${b.rgb},0)`);
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    for (const [w, k] of [
      [5, 0.35],
      [2, 1],
    ]) {
      ctx.globalAlpha = k;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(b.x0, b.y0);
      ctx.lineTo(b.x1, b.y1);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  for (const g of GLOWS) {
    if (g.a <= 0) continue;
    const r = g.r;
    const gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
    gr.addColorStop(0, `rgba(${g.rgb},${Math.min(1, 0.8 * g.a)})`);
    gr.addColorStop(0.3, `rgba(${g.rgb},${0.35 * g.a})`);
    gr.addColorStop(1, `rgba(${g.rgb},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(g.x - r, g.y - r, r * 2, r * 2);
  }
  ctx.restore();
}

function niche(): HTMLCanvasElement {
  const cv = canvas(W, H);
  const ctx = ctx2d(cv);
  const arch = (pad: number) => {
    const r = W / 2 - pad;
    ctx.beginPath();
    ctx.moveTo(pad, H - pad);
    ctx.lineTo(pad, r + pad);
    ctx.arc(W / 2, r + pad, r, Math.PI, 0);
    ctx.lineTo(W - pad, H - pad);
    ctx.closePath();
  };
  arch(0);
  ctx.fillStyle = col('gold', 5);
  ctx.fill();
  arch(1);
  ctx.fillStyle = col('gold', 7);
  ctx.fill();
  arch(2);
  ctx.fillStyle = col('gold', 3);
  ctx.fill();
  arch(3);
  ctx.fillStyle = col('ink', 0);
  ctx.fill();
  arch(4);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.3, 3, W * 0.5, H * 0.4, H * 0.62);
  g.addColorStop(0, col('porphyry', 5));
  g.addColorStop(0.5, col('porphyry', 3));
  g.addColorStop(1, col('porphyry', 0));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = col('bitumen', 3);
  ctx.fillRect(4, H - 20, W - 8, 16);
  ctx.fillStyle = col('bitumen', 1);
  ctx.fillRect(4, H - 20, W - 8, 1);
  return age(cv, rng(seedOf('sister:niche')), {
    loss: 0.03,
    cracks: 2,
    crackLen: 10,
    texture: 0.7,
    edgeBias: 0.5,
    edgeReach: 6,
    goldLoss: 0.08,
    shadow: false,
  });
}

/** A stroke with an ink edge. */
function line(
  ctx: CanvasRenderingContext2D,
  u: number,
  w: number,
  fill: string,
  path: () => void,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, s] of [
    [w + 2 / u, col('ink', 0)],
    [w, fill],
  ] as [number, string][]) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = s;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
  ctx.restore();
}

/** A thin stroke with no ink edge, for lines drawn on a surface. */
function mark(ctx: CanvasRenderingContext2D, w: number, c: string, pts: number[]): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = w;
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  if (pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
  else for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.restore();
}

/** A closed path through the points, rounded by curves through their midpoints. */
const smooth = (ctx: CanvasRenderingContext2D, pts: number[]) => () => {
  const n = pts.length / 2;
  const mid = (i: number) => {
    const a = (i % n) * 2;
    const b = ((i + 1) % n) * 2;
    return [(pts[a] + pts[b]) / 2, (pts[a + 1] + pts[b + 1]) / 2];
  };
  const [sx, sy] = mid(n - 1);
  ctx.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const [mx, my] = mid(i);
    ctx.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], mx, my);
  }
  ctx.closePath();
};

/** A cut gem: an outer ring of facets around a table, lit from the upper left. */
function cutGem(
  ctx: CanvasRenderingContext2D,
  u: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: Ramp,
  sides = 8,
  rot = -Math.PI / 2,
): void {
  const outer: number[] = [];
  const inner: number[] = [];
  for (let k = 0; k < sides; k++) {
    const a = rot + (k / sides) * TAU;
    outer.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    inner.push(cx + Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.5);
  }
  inked(ctx, u, poly(ctx, outer), col(ramp, 2));
  for (let k = 0; k < sides; k++) {
    const a = rot + ((k + 0.5) / sides) * TAU;
    const lit = Math.cos(a + 2.3); // light from the upper left
    const shade = Math.max(0, Math.min(6, Math.round(3 + lit * 3 + (k % 2 ? -0.6 : 0.4))));
    const k2 = (k + 1) % sides;
    ctx.beginPath();
    ctx.moveTo(outer[k * 2], outer[k * 2 + 1]);
    ctx.lineTo(outer[k2 * 2], outer[k2 * 2 + 1]);
    ctx.lineTo(inner[k2 * 2], inner[k2 * 2 + 1]);
    ctx.lineTo(inner[k * 2], inner[k * 2 + 1]);
    ctx.closePath();
    ctx.fillStyle = col(ramp, shade);
    ctx.fill();
  }
  ctx.beginPath();
  for (let k = 0; k < sides; k++) ctx[k ? 'lineTo' : 'moveTo'](inner[k * 2], inner[k * 2 + 1]);
  ctx.closePath();
  ctx.fillStyle = col(ramp, 5);
  ctx.fill();
  ctx.fillStyle = col('pearl', 5);
  ctx.fillRect(cx - rx * 0.3, cy - ry * 0.32, rx * 0.22, ry * 0.16);
}

/**
 * A long pale hand with four fingers, palm toward the viewer; `curl` closes them. Her fingers are glass like her face, a gold
 * ring on the third.
 */
function hand(
  ctx: CanvasRenderingContext2D,
  u: number,
  x: number,
  y: number,
  a: number,
  curl: number,
  ring: boolean,
) {
  const skin = col('pearl', 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(1.2, 1.2);
  for (let i = 0; i < 4; i++) {
    const fx = -0.45 + i * 0.3;
    const len = [1.25, 1.6, 1.5, 1.15][i];
    line(ctx, u, 0.24, skin, () => {
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx + 0.05, -len * (1 - curl * 0.5));
      ctx.lineTo(fx + curl * 0.4, -len * (1 - curl * 0.5) - 0.5 * (1 - curl));
    });
    if (ring && i === 2) mark(ctx, 0.3, col('gold', 6), [fx - 0.12, -0.55, fx + 0.18, -0.6]);
  }
  line(ctx, u, 0.26, skin, () => {
    ctx.moveTo(-0.5, 0.5);
    ctx.lineTo(-1.1, -0.1);
  });
  inked(ctx, u, () => ctx.ellipse(0, 0.4, 0.75, 0.65, 0, 0, TAU), skin);
  // A lead line across the palm: she is glass through.
  mark(ctx, 0.1, col('ink', 1), [-0.5, 0.2, 0.1, 0.55, 0.55, 0.3]);
  ctx.restore();
}

/** A wide sleeve from the shoulder to the wrist, its cuff hanging open below the hand, edged in gold. */
function sleeve(
  ctx: CanvasRenderingContext2D,
  u: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const w0 = 0.9;
  const w1 = 1.6;
  inked(
    ctx,
    u,
    smooth(ctx, [
      x0 + nx * w0,
      y0 + ny * w0,
      (x0 + x1) / 2 + nx * 1.3,
      (y0 + y1) / 2 + ny * 1.3,
      x1 + nx * w1,
      y1 + ny * w1,
      x1 + nx * w1 * 0.2,
      y1 + ny * w1 * 0.2 + 1.7,
      x1 - nx * w1,
      y1 - ny * w1,
      (x0 + x1) / 2 - nx * 1.1,
      (y0 + y1) / 2 - ny * 1.1,
      x0 - nx * w0,
      y0 - ny * w0,
    ]),
    hgrad(ctx, Math.min(x0, x1) - 1.5, Math.max(x0, x1) + 1.5, [
      col('bole', 1),
      col('bole', 3),
      col('bole', 2),
    ]),
  );
  // The cuff's gold edge, and a fold down the sleeve.
  mark(ctx, 0.28, col('gold', 5), [x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1]);
  mark(ctx, 0.22, col('bole', 4), [
    x0 + nx * 0.2,
    y0 + ny * 0.2,
    (x0 + x1) / 2 + nx * 0.5,
    (y0 + y1) / 2 + ny * 0.5,
    x1 + nx * 0.6,
    y1 + ny * 0.6,
  ]);
  ctx.fillStyle = col('ink', 1);
  ctx.beginPath();
  ctx.ellipse(x1, y1, 0.7, 0.45, Math.atan2(dy, dx), 0, TAU);
  ctx.fill();
}

/** The rose window behind her head: every petal lit, nothing moving. */
function halo(ctx: CanvasRenderingContext2D, u: number) {
  const [, cy] = headPt(0, HY + 0.4);
  const R = 7.2;
  const R0 = 3.6;
  inked(ctx, u, () => ctx.ellipse(0, cy, R + 0.8, R + 0.8, 0, 0, TAU), col('gold', 3));
  mark(ctx, 0.18, col('gold', 6), [-R - 0.4, cy - 1.2, -R + 0.1, cy - 4.2, -R + 2.3, cy - 6.6]);
  inked(ctx, u, () => ctx.ellipse(0, cy, R, R, 0, 0, TAU), col('ink', 1));
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * TAU - Math.PI / 2;
    const a1 = ((k + 1) / 12) * TAU - Math.PI / 2;
    const h = HUES[k % 3];
    for (const [r0, r1, sh] of [
      [R0, R - 0.45, 5],
      [R - 0.45, R - 0.05, 2],
    ] as [number, number, number][]) {
      ctx.beginPath();
      ctx.arc(0, cy, r1, a0 + 0.04, a1 - 0.04);
      ctx.arc(0, cy, r0, a1 - 0.04, a0 + 0.04, true);
      ctx.closePath();
      ctx.fillStyle = col(h.ramp, sh);
      ctx.fill();
    }
    const m = (a0 + a1) / 2;
    mark(ctx, 0.16, col('ink', 1), [
      Math.cos(m) * (R0 + 0.4),
      cy + Math.sin(m) * (R0 + 0.4),
      Math.cos(m) * (R - 0.6),
      cy + Math.sin(m) * (R - 0.6),
    ]);
    // A bead of gold where the tracery meets the rim.
    ctx.fillStyle = col('gold', 6);
    ctx.fillRect(Math.cos(a0) * (R - 0.2) - 0.15, cy + Math.sin(a0) * (R - 0.2) - 0.15, 0.3, 0.3);
    glow(ctx, Math.cos(m) * 5.4, cy + Math.sin(m) * 5.4, 2.2, h.rgb, 0.22);
  }
  // The gilt frame's two arms down to her shoulders.
  for (const s of [-1, 1])
    line(ctx, u, 0.4, col('gold', 4), () => {
      ctx.moveTo(s * 4.9, cy + 5.2);
      ctx.lineTo(s * 3.5, -9.6);
    });
}

/** The cope over the tunic: dark red edged in gold, open on a gilt orphrey worked with small stones. */
function robe(ctx: CanvasRenderingContext2D, u: number) {
  const neckY = -11.6;
  const hemW = 5.4;
  // The tunic underneath, a lighter red, seen at the front.
  inked(
    ctx,
    u,
    poly(ctx, [-1.3, neckY + 0.4, 1.3, neckY + 0.4, 3.2, 11.6, -3.2, 11.6]),
    hgrad(ctx, -3.2, 3.2, [col('bole', 2), col('bole', 4), col('bole', 3)]),
  );
  // The cope, falling from the shoulders to the floor on either side of the opening.
  const hem: number[] = [];
  for (let i = 0; i <= 12; i++) hem.push(hemW - (i * hemW * 2) / 12, 11.6 + (i % 2) * 0.35);
  for (const s of [-1, 1]) {
    inked(
      ctx,
      u,
      smooth(ctx, [
        s * 1.2,
        neckY,
        s * 3.6,
        neckY + 1.1,
        s * 4.1,
        neckY + 4.5,
        s * 4.6,
        1,
        s * hemW,
        11.4,
        s * hemW * 0.75,
        11.8,
        s * 2.4,
        11.6,
        s * 1.4,
        2,
        s * 1.1,
        neckY + 3,
      ]),
      hgrad(
        ctx,
        Math.min(0, s * hemW),
        Math.max(0, s * hemW),
        s < 0
          ? [col('bole', 0), col('bole', 1), col('bole', 2)]
          : [col('bole', 2), col('bole', 1), col('bole', 0)],
      ),
    );
    // The fold lines, lit on their ridges.
    for (const x of [2.3, 3.6]) {
      mark(ctx, 0.3, col('bole', 0), [s * x * 0.6, neckY + 5, s * x * 0.95, 4, s * x * 1.25, 11.2]);
      mark(ctx, 0.16, col('bole', 4), [
        s * (x * 0.6 + 0.25),
        neckY + 5,
        s * (x * 0.95 + 0.25),
        4,
        s * (x * 1.25 + 0.25),
        11.2,
      ]);
    }
    // The gold edge of the opening, and the hem's gold border.
    mark(ctx, 0.36, col('gold', 5), [s * 1.2, neckY + 0.2, s * 1.2, 2, s * 2.3, 11.4]);
    mark(ctx, 0.12, col('gold', 7), [s * 1.12, neckY + 0.6, s * 1.15, 2, s * 2.2, 11.2]);
  }
  mark(ctx, 0.4, col('gold', 4), [-hemW + 0.1, 11.35, -2.5, 11.45]);
  mark(ctx, 0.4, col('gold', 4), [2.5, 11.45, hemW - 0.1, 11.35]);
  // The orphrey down the tunic: a gold band, set at intervals with small stones in the three colours.
  inked(
    ctx,
    u,
    poly(ctx, [-0.55, neckY + 1.2, 0.55, neckY + 1.2, 0.9, 11.4, -0.9, 11.4]),
    hgrad(ctx, -0.9, 0.9, [col('gold', 3), col('gold', 5), col('gold', 4)]),
  );
  for (let k = 0; k < 6; k++) {
    const y = -6.6 + k * 3;
    const h = HUES[k % 3];
    ctx.fillStyle = col('gold', 7);
    ctx.fillRect(-0.32, y - 0.32, 0.64, 0.64);
    ctx.fillStyle = col(h.ramp, 4);
    ctx.fillRect(-0.22, y - 0.22, 0.44, 0.44);
  }
  // The morse that holds the cope at her breast: a gold quatrefoil with a pearl at its heart.
  const my = neckY + 2.2;
  for (const [dx, dy] of [
    [-0.6, 0],
    [0.6, 0],
    [0, -0.6],
    [0, 0.6],
  ])
    inked(ctx, u, () => ctx.ellipse(dx, my + dy, 0.62, 0.62, 0, 0, TAU), col('gold', 4));
  inked(ctx, u, () => ctx.ellipse(0, my, 0.55, 0.55, 0, 0, TAU), col('gold', 6));
  inked(ctx, u, () => ctx.ellipse(0, my, 0.32, 0.32, 0, 0, TAU), col('pearl', 5));
}

/** The hood and the face, in the head's own units: `gone` face gems are holes; `cracking` grows the cracks of the newest. */
function head(
  ctx: CanvasRenderingContext2D,
  u: number,
  gone: number[],
  newest: number | null,
  grow: number,
) {
  const hy = HY;
  // The hood, close round the face, edged in gold.
  inked(
    ctx,
    u,
    smooth(ctx, [
      0,
      hy - 3.8,
      -2.7,
      hy - 2.6,
      -3,
      hy + 1.4,
      -2.2,
      hy + 3.8,
      0,
      hy + 4.4,
      2.2,
      hy + 3.8,
      3,
      hy + 1.4,
      2.7,
      hy - 2.6,
    ]),
    hgrad(ctx, -3, 3, [col('bole', 0), col('bole', 2), col('bole', 3), col('bole', 1)]),
  );
  mark(ctx, 0.22, col('gold', 5), [
    -2.25,
    hy + 2.6,
    -2.55,
    hy - 0.4,
    -2.1,
    hy - 2.3,
    0,
    hy - 3.15,
    2.1,
    hy - 2.3,
    2.55,
    hy - 0.4,
    2.25,
    hy + 2.6,
  ]);
  // The face: pale glass in lead, a steady light inside.
  inked(ctx, u, () => ctx.ellipse(FX, FY, 1.95, 2.65, 0, 0, TAU), col('pearl', 4));
  // The lead: a band across the eyes, the brow above it and the cheeks below, split down the middle; no lead crosses an eye.
  const top = FY - 1.05;
  const low = FY + 0.45;
  const panes: [number[], number][] = [
    [[FX - 2, top, FX, top - 0.15, FX, FY - 2.7, FX - 1.5, FY - 2], 4],
    [[FX + 2, top, FX, top - 0.15, FX, FY - 2.7, FX + 1.5, FY - 2], 5],
    [[FX - 2, top, FX + 2, top, FX + 2, low, FX - 2, low], 3],
    [[FX - 2, low, FX, low + 0.15, FX, FY + 2.7, FX - 1.3, FY + 2.1], 5],
    [[FX + 2, low, FX, low + 0.15, FX, FY + 2.7, FX + 1.3, FY + 2.1], 4],
  ];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(FX, FY, 1.95, 2.65, 0, 0, TAU);
  ctx.clip();
  for (const [pp, shade] of panes) {
    ctx.fillStyle = col('pearl', shade);
    ctx.beginPath();
    pp.forEach((v, n) => (n % 2 ? null : ctx[n ? 'lineTo' : 'moveTo'](v, pp[n + 1])));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col('ink', 1);
    ctx.lineWidth = 0.16;
    ctx.stroke();
  }
  ctx.restore();
  // A long nose down from the band, and the mouth, closed.
  mark(ctx, 0.14, col('pearl', 2), [
    FX + 0.08,
    low - 0.1,
    FX + 0.14,
    FY + 0.95,
    FX - 0.18,
    FY + 1.05,
  ]);
  mark(ctx, 0.16, col('pearl', 1), [FX - 0.42, FY + 1.5, FX, FY + 1.6, FX + 0.42, FY + 1.5]);
  // The eyes: dark almond hollows in the band, each with a pale point of the light inside.
  for (const s of [-1, 1]) {
    const ex = FX + s * 0.82;
    const ey = FY - 0.3;
    ctx.fillStyle = col('ink', 0);
    ctx.beginPath();
    ctx.moveTo(ex - 0.68, ey + 0.05);
    ctx.quadraticCurveTo(ex - 0.05 * s, ey - 0.95, ex + 0.68, ey - 0.05);
    ctx.quadraticCurveTo(ex + 0.05 * s, ey + 0.75, ex - 0.68, ey + 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col('straw', 6);
    ctx.fillRect(ex - 0.15, ey - 0.2, 0.3, 0.3);
    glow(ctx, ex, ey, 0.7, [255, 236, 190], 0.5);
  }
  glow(ctx, FX, FY, 2.6, [255, 226, 170], 0.22);
  // The gems, or the holes where they were: a raw socket of lit glass.
  FACE_GEMS.forEach(([gx, gy, h, r], k) => {
    if (gone.includes(k)) {
      inked(ctx, u, () => ctx.ellipse(gx, gy, r * 0.95, r * 1.15, 0, 0, TAU), col('ink', 0));
      ctx.fillStyle = col('straw', 5);
      ctx.beginPath();
      ctx.ellipse(gx, gy + 0.05, r * 0.6, r * 0.75, 0, 0, TAU);
      ctx.fill();
      glow(ctx, gx, gy, 1.5, [255, 236, 190], 0.45);
      if (k === newest) beam(ctx, gx, gy, gx + 5, gy + 4, [255, 230, 170], 0.4 * grow);
      return;
    }
    // A gold setting round each.
    ctx.fillStyle = col('gold', 5);
    ctx.beginPath();
    ctx.ellipse(gx, gy, r * 1.25, r * 1.42, 0, 0, TAU);
    ctx.fill();
    cutGem(ctx, u, gx, gy, r, r * 1.15, HUES[h].ramp, 6);
    glow(ctx, gx, gy, 1.1, HUES[h].rgb, 0.28);
  });
  // Cracks run out from each hole the instant it goes, and stay.
  gone.forEach((k) => {
    const [gx, gy, , r] = FACE_GEMS[k];
    const g = k === newest ? grow : 1;
    for (let c = 0; c < 5; c++) {
      const a = c * 1.37 + 0.4 + k;
      const len = (r + 0.5 + (c % 3) * 0.35) * g;
      const pts = [gx + Math.cos(a) * r, gy + Math.sin(a) * r];
      for (let q = 1; q <= 3; q++) {
        const j = ((c * 7 + q * 3) % 5) / 5 - 0.4;
        pts.push(
          gx + Math.cos(a + j * 0.6) * (r + len * (q / 3)),
          gy + Math.sin(a + j * 0.6) * (r + len * (q / 3)),
        );
      }
      mark(ctx, 0.12, col('ink', 0), pts);
      mark(
        ctx,
        0.06,
        col('pearl', 5),
        pts.map((v, n) => v + (n % 2 ? -0.07 : 0.07)),
      );
    }
  });
}

/** The figure: the halo, the cope, the head, and the arms (the near one does the work). */
function figure(ctx: CanvasRenderingContext2D, u: number, hues: number[], act: number): void {
  const gone = holes(hues);
  const acting = act > 0 && act < 1 && gone.length > 0;
  const newest = acting ? gone[gone.length - 1] : null;
  // Before the snap the gem being broken is still in place.
  const SNAP = 0.32;
  const broken = !acting || act >= SNAP;
  const shown = broken ? gone : gone.slice(0, -1);
  const since = acting && broken ? act - SNAP : -1;
  const kick = since >= 0 ? Math.exp(-since * 22) : 0;
  const hue = HUES[(hues[hues.length - 1] ?? 0) as 0 | 1 | 2];
  const T: [number, number] =
    newest !== null ? headPt(FACE_GEMS[newest][0], FACE_GEMS[newest][1]) : [0, 0];
  // Her whole body jolts with the snap, and settles.
  ctx.save();
  ctx.translate(kick * Math.sin(since * 140) * 0.45 + kick * 0.3, -kick * 0.25);
  halo(ctx, u);
  robe(ctx, u);
  ctx.save();
  ctx.translate(0, NECK);
  ctx.scale(HEAD, HEAD);
  ctx.translate(0, -NECK);
  head(ctx, u * HEAD, shown, broken ? newest : null, since >= 0 ? clamp01(since / 0.04) : 1);
  ctx.restore();
  // The far palm waits low and open; the near hand does the work.
  const P: [number, number] = [-2.2, -2.0];
  const rest: [number, number] = [1.5, -5.4];
  let hx = rest[0];
  let hy = rest[1];
  if (acting) {
    const go = ease(clamp01(act / 0.18));
    const strain = clamp01((act - 0.18) / (SNAP - 0.18));
    const back = ease(clamp01((act - 0.42) / 0.28));
    if (!broken) {
      // Gripping, the hand shakes harder until it gives.
      const shake = strain * strain * 0.3;
      hx = lerp(rest[0], T[0] + 0.7, go) + Math.sin(act * 400) * shake;
      hy = lerp(rest[1], T[1] + 1, go) + Math.cos(act * 330) * shake * 0.6;
    } else {
      // Torn away: the hand flies back from the break, then brings the gem down.
      const yank = Math.exp(-since * 14);
      const ox = T[0] + 0.7 + 2.4 * (1 - yank) * (1 - back);
      const oy = T[1] + 1 + 1.5 * (1 - yank) * (1 - back);
      hx = lerp(ox, P[0] + 1.8, back);
      hy = lerp(oy, P[1] - 0.6, back);
    }
  }
  sleeve(ctx, u, -3.4, -10.2, P[0] - 0.9, P[1] + 0.9);
  hand(ctx, u, P[0], P[1] + 0.6, 1.3, 0.15, true);
  if (acting && broken) {
    // The gem: snapped free, carried down, laid in the far palm.
    const inPalm = act >= 0.75;
    const px = inPalm ? P[0] + 0.25 : hx - 0.5;
    const py = inPalm ? P[1] - 0.35 : hy - 1;
    cutGem(ctx, u, px, py, 0.75, 0.82, hue.ramp, 8);
    const settle = inPalm ? 1 : 0.6;
    glow(ctx, px, py, 2.4 + settle, hue.rgb, 0.45 + 0.3 * settle);
    // The snap: a white flash, and a burst of glass splinters thrown out from the break, falling.
    glow(ctx, T[0], T[1], 5, [255, 250, 235], kick * 1.6);
    if (since < 0.3) {
      const fade = 1 - since / 0.3;
      for (let n = 0; n < 16; n++) {
        const a = n * 2.399 + 0.3;
        const v = 7 + (n % 4) * 3.5;
        const t = since * 2.2;
        const x = T[0] + Math.cos(a) * v * t;
        const y = T[1] + Math.sin(a) * v * t + 14 * t * t;
        const sz = 0.18 + (n % 3) * 0.1;
        const c = n % 3 === 0 ? col('pearl', 5) : col(n % 3 === 1 ? hue.ramp : 'straw', 5);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(x, y);
        ctx.rotate(n + since * 30);
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.6);
        ctx.lineTo(sz, sz);
        ctx.lineTo(-sz, sz * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (n % 3 === 0) glow(ctx, x, y, 0.8, [255, 255, 255], fade * 0.6);
      }
    }
  }
  sleeve(ctx, u, 3.4, -10.2, hx + 0.9, hy + 0.9);
  hand(
    ctx,
    u,
    hx,
    hy + 0.4,
    acting && act < 0.42 ? -2.4 : -0.5,
    acting && act > 0.15 && act < 0.8 ? 0.85 : 0.5,
    false,
  );
  ctx.restore();
}

const frames = new Map<string, string>();
let base: HTMLCanvasElement | null = null;

/** Her painting at a moment of her stillness or of a break, as an image URL (art pixels; the CSS scales it up). */
export function sisterPainting(sway: number, hues: number[] = [], act = 0): string {
  const key = `${sway.toFixed(3)}:${hues.join('')}:${act.toFixed(3)}`;
  const had = frames.get(key);
  if (had) return had;
  base ??= niche();
  const cv = canvas(W, H);
  const ctx = ctx2d(cv);
  ctx.drawImage(base, 0, 0);
  const pic = canvas(W, H);
  const p = ctx2d(pic);
  GLOWS = [];
  BEAMS = [];
  // She stands still: a slow lean from the feet and a breath.
  const lean = Math.sin(sway * TAU) * 0.012;
  const breath = 1 + Math.sin(sway * TAU * 2) * 0.006;
  p.translate(W / 2, H - 12 - 11.6 * U);
  p.scale(U, U);
  p.transform(1, 0, lean, breath, -lean * 11.6, 11.6 * (1 - breath));
  figure(p, U, hues, act);
  p.setTransform(1, 0, 0, 1, 0, 0);
  age(pic, rng(seedOf('sister:fig')), {
    loss: 0.006,
    cracks: 0,
    texture: 0.3,
    grime: 0.12,
    goldLoss: 0.03,
    glint: 0.05,
    shadow: true,
  });
  ctx.drawImage(pic, 0, 0);
  burn(ctx);
  const url = cv.toDataURL();
  frames.set(key, url);
  return url;
}
