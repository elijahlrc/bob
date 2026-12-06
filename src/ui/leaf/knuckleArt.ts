/**
 * Gold Leaf: the Knucklebone Man painted for his screen (docs/LOOT.md, the owner chose this look on 2026-12-05). A hunched
 * caster in an oxblood robe, a ram's skull worn for a face with one eye burning in it, the horns curling out of the hood;
 * his casting hand is bare bone (he throws his own knuckles), the hand on his crooked staff is missing two fingers. He stands
 * in an arched niche on porphyry with a gold rim. Drawn in units: x from about -12 to 12, y up from the floor at 12.
 *
 * `sway` (0 to 1, a loop) rocks him where he stands and flickers the eye; `toss` (0 to 1) is a throw: he lifts the bones to
 * his mouth and shakes them, flicks them out, and they fall to the floor before him, the eye flaring. Frames are made once.
 */
import { age } from './age';
import { canvas, col, ctx2d, rng, seedOf } from './ramps';
import { hgrad, inked, poly } from './relics/kit';

const W = 84;
const H = 128;
const U = 3.4;
const TAU = Math.PI * 2;
/** The head drawn larger than the body: it is where he is told apart. */
const HEAD = 1.45;
const ease = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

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
  const g = ctx.createRadialGradient(W * 0.62, H * 0.42, 3, W * 0.62, H * 0.42, H * 0.62);
  g.addColorStop(0, col('porphyry', 5));
  g.addColorStop(0.5, col('porphyry', 3));
  g.addColorStop(1, col('porphyry', 1));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = col('bitumen', 3);
  ctx.fillRect(4, H - 20, W - 8, 16);
  ctx.fillStyle = col('bitumen', 1);
  ctx.fillRect(4, H - 20, W - 8, 1);
  return age(cv, rng(seedOf('knuckle:niche')), {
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

const dot = (
  ctx: CanvasRenderingContext2D,
  u: number,
  x: number,
  y: number,
  r: number,
  c: string,
) => inked(ctx, u, () => ctx.ellipse(x, y, r, r, 0, 0, TAU), c);

/** The casting hand, bare bone: a knot of wrist bones and four curled fingers of two joints each, a thumb. `open` uncurls. */
function boneHand(
  ctx: CanvasRenderingContext2D,
  u: number,
  x: number,
  y: number,
  open: number,
  from: [number, number],
): void {
  // The forearm's two bones from the cuff.
  for (const off of [-0.32, 0.32]) {
    line(ctx, u, 0.34, col('pearl', 4), () => {
      ctx.moveTo(from[0], from[1] + off);
      ctx.lineTo(x - 0.5, y + off * 0.6);
    });
  }
  dot(ctx, u, x - 0.5, y, 0.5, col('pearl', 3));
  for (let i = 0; i < 4; i++) {
    const a = -0.9 + i * 0.4;
    const bx = x + Math.cos(a) * 0.5;
    const by = y + Math.sin(a) * 0.5;
    const k1x = bx + Math.cos(a) * 1.2;
    const k1y = by + Math.sin(a) * 1.2;
    const b = a - 1.1 * (1 - open) - 0.2;
    const k2x = k1x + Math.cos(b) * 0.9;
    const k2y = k1y + Math.sin(b) * 0.9;
    const c = b - 1.0 * (1 - open);
    const k3x = k2x + Math.cos(c) * 0.6;
    const k3y = k2y + Math.sin(c) * 0.6;
    line(ctx, u, 0.26, col('pearl', 5), () => {
      ctx.moveTo(bx, by);
      ctx.lineTo(k1x, k1y);
      ctx.lineTo(k2x, k2y);
      ctx.lineTo(k3x, k3y);
    });
    ctx.fillStyle = col('pearl', 2);
    ctx.fillRect(k1x - 0.15, k1y - 0.15, 0.3, 0.3);
  }
  line(ctx, u, 0.28, col('pearl', 5), () => {
    ctx.moveTo(x - 0.3, y + 0.3);
    ctx.lineTo(x + 0.6, y + 1.2);
    ctx.lineTo(x + 1.3 - open * 0.2, y + 0.9 - open * 0.4);
  });
}

/** The staff hand, flesh, two fingers gone. */
function staffHand(ctx: CanvasRenderingContext2D, u: number, x: number, y: number): void {
  inked(ctx, u, () => ctx.ellipse(x + 0.2, y, 0.95, 0.8, 0, 0, TAU), col('plaster', 3));
  ctx.fillStyle = col('plaster', 1);
  for (const [fx, fy] of [
    [0.9, -0.3],
    [0.95, 0.35],
  ])
    ctx.fillRect(x + fx, y + fy, 0.55, 0.35);
  // The stumps where the other two were, wrapped.
  ctx.fillStyle = col('straw', 2);
  ctx.fillRect(x + 0.7, y + 0.7, 0.4, 0.25);
}

type Pose = {
  L: number;
  B: number;
  head: number;
  raise: number;
  shake: number;
  fly: number;
  open: number;
};

function pose(sway: number, toss: number): Pose {
  let L = Math.sin(sway * TAU) * 0.35;
  let B = Math.sin(sway * TAU * 2) * 0.15;
  const head = Math.sin(sway * TAU + 1.2) * 0.12;
  let raise = 0.05 + Math.sin(sway * TAU + 0.6) * 0.05;
  let shake = 0;
  let fly = 0;
  let open = 0;
  if (toss > 0) {
    const up = ease(clamp01(toss / 0.4));
    const flick = ease(clamp01((toss - 0.4) / 0.15));
    const back = ease(clamp01((toss - 0.75) / 0.25));
    shake = toss < 0.4 ? Math.sin(toss * 60) * 0.3 : 0;
    raise = toss < 0.75 ? 0.05 + 0.95 * up - 1.3 * flick : -0.25 + 0.3 * back;
    L = 0.6 * up - 0.9 * flick * (1 - back);
    B = -0.3 * up + 0.35 * flick * (1 - back);
    fly = clamp01((toss - 0.45) / 0.4);
    open = flick * (1 - back);
  }
  return { L, B, head, raise, shake, fly, open };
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

/** The head, about its own centre, facing right. */
function ram(ctx: CanvasRenderingContext2D, u: number): void {
  // The hood, deep, its mouth in shadow.
  inked(
    ctx,
    u,
    smooth(
      ctx,
      [-5.2, -0.8, -3.4, -4, -0.4, -4.8, 2.8, -3.6, 4.2, -0.6, 3.4, 3.6, -0.4, 3.8, -3.8, 3.2],
    ),
    hgrad(ctx, -5, 4, [col('bole', 0), col('bole', 2), col('bole', 3)]),
  );
  inked(ctx, u, () => ctx.ellipse(0.9, 0.2, 2.6, 2.9, 0.15, 0, TAU), col('ink', 1));
  // The horn behind the skull's crown first: it curls back over the ear.
  horn(ctx, u, -0.7, 0.1);
  // The skull: a long face falling to the muzzle.
  inked(
    ctx,
    u,
    smooth(
      ctx,
      [
        -0.9, -1, 0.5, -2.1, 2, -1.8, 3.2, -0.3, 4.4, 1.5, 4.8, 2.4, 4.3, 2.7, 2.7, 2.1, 1.1, 1.5,
        -0.3, 0.8,
      ],
    ),
    hgrad(ctx, -0.9, 4.8, [col('pearl', 1), col('pearl', 4), col('pearl', 5), col('pearl', 3)]),
  );
  // The hood's shadow across the crown.
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = col('ink', 0);
  ctx.beginPath();
  ctx.ellipse(0.3, -1.6, 2.1, 0.8, 0.25, 0, TAU);
  ctx.fill();
  ctx.restore();
  // The lower jaw, hanging a little open, the teeth between.
  inked(ctx, u, poly(ctx, [0.9, 1.8, 3.8, 2.7, 3.7, 3.2, 2.2, 3.1, 0.9, 2.5]), col('pearl', 2));
  ctx.fillStyle = col('pearl', 5);
  for (let i = 0; i < 5; i++) ctx.fillRect(1.5 + i * 0.5, 1.95 + i * 0.15, 0.3, 0.38);
  // The socket, deep, a coal far back in it; the nostril; a crack in the crown.
  inked(ctx, u, () => ctx.ellipse(1.4, -0.4, 0.8, 0.7, 0.3, 0, TAU), col('ink', 0));
  eye(ctx, 1.5, -0.4);
  ctx.fillStyle = col('ink', 0);
  ctx.beginPath();
  ctx.ellipse(4.1, 1.8, 0.32, 0.18, 0.9, 0, TAU);
  ctx.fill();
  mark(ctx, 0.16, col('pearl', 0), [0.9, -2.1, 1.3, -1.4, 1.0, -0.9]);
  mark(ctx, 0.16, col('pearl', 0), [2.4, 0.4, 3, 0.9, 3.6, 1.2]);
  // The near horn, over everything: a ridged curl from the crown back and round.
  horn(ctx, u, -0.4, 0.3, true);
}

/** How bright his eye burns this frame: it flickers as he sways and flares as he casts. */
let GLOW = 1;

/** Where the eye is on the canvas this frame (art pixels), and how big a unit is there: the fire is lit after the aging. */
let EYE: { x: number; y: number; s: number } | null = null;

/** Marks the coal's place in the socket; `lightEye` burns it in once the painting is aged, so its colours stay its own. */
function eye(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const m = ctx.getTransform();
  EYE = { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, s: Math.hypot(m.a, m.b) };
}

function lightEye(ctx: CanvasRenderingContext2D): void {
  if (!EYE) return;
  const { x, y, s } = EYE;
  const r = 3.2 * s * GLOW;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,170,60,${Math.min(1, 0.85 * GLOW)})`);
  g.addColorStop(0.25, `rgba(240,110,30,${0.45 * GLOW})`);
  g.addColorStop(0.6, `rgba(180,50,15,${0.18 * GLOW})`);
  g.addColorStop(1, 'rgba(120,20,5,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  // The coal: a hot core in an orange ring, crisp.
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.fillStyle = '#e8601a';
  ctx.fillRect(px - 2, py - 1, 4, 3);
  ctx.fillRect(px - 1, py - 2, 2, 5);
  ctx.fillStyle = '#ffb340';
  ctx.fillRect(px - 1, py - 1, 2, 2);
  ctx.fillStyle = '#fff1c0';
  ctx.fillRect(px, py - 1, 1, 1);
}

function horn(
  ctx: CanvasRenderingContext2D,
  u: number,
  cx: number,
  cy: number,
  near = false,
): void {
  const curl = (t: number) => {
    const a = -1.1 - t * 4.4;
    const r = 3 - t * 1.7;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  };
  const n = 26;
  ctx.save();
  ctx.lineCap = 'round';
  if (!near) ctx.globalAlpha = 0.9;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const [x0, y0] = curl(i / n);
      const [x1, y1] = curl((i + 1) / n);
      const w = (near ? 1.7 : 1.3) * (1 - i / (n * 1.25));
      ctx.lineWidth = pass === 0 ? w + 2 / u : w;
      ctx.strokeStyle =
        pass === 0 ? col('ink', 0) : col('straw', (near ? 2 : 0) + ((i >> 1) % 2) * 2);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function figure(ctx: CanvasRenderingContext2D, u: number, sway: number, toss: number): void {
  const { L, B, head: hd, raise, shake, fly, open } = pose(sway, toss);
  GLOW =
    0.9 +
    0.12 * Math.sin(sway * TAU * 3) +
    0.05 * Math.sin(sway * TAU * 7) +
    (toss > 0 ? Math.sin(toss * Math.PI) * 0.6 : 0);
  // The staff behind him, a jaw lashed to its crook.
  const sx = -8.4 + L * 0.3;
  line(ctx, u, 0.9, col('straw', 2), () => {
    ctx.moveTo(sx + 0.6, 11.6);
    ctx.lineTo(sx - 0.4, -11 + B);
    ctx.quadraticCurveTo(sx - 0.3, -13.6 + B, sx + 1.8, -13 + B);
  });
  inked(ctx, u, () => ctx.ellipse(sx + 2.2, -12.6 + B, 1.1, 0.7, 0.5, 0, TAU), col('pearl', 5));
  // The body: one hunched curve, from the hem up the bowed back to the hump, over to the neck, down the chest.
  const bez = (p0: number[], p1: number[], p2: number[], p3: number[], n: number) => {
    const out: number[] = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const a = (1 - t) ** 3;
      const b = 3 * (1 - t) ** 2 * t;
      const c = 3 * (1 - t) * t * t;
      const d = t ** 3;
      out.push(
        a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
        a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
      );
    }
    return out;
  };
  const back = bez([-7.6, 11.6], [-6, 4], [-9.4 + L * 0.5, -4 + B], [-3.4 + L * 0.7, -10 + B], 10);
  const top = bez(
    [-3.4 + L * 0.7, -10 + B],
    [0 + L * 0.8, -12.2 + B],
    [3.6 + L, -9.6 + B],
    [4.6 + L, -6.2 + B],
    8,
  );
  const chest = bez([4.6 + L, -6.2 + B], [4.6 + L, -1 + B], [5.4 + L * 0.5, 4], [7, 11.6], 10);
  const hem: number[] = [];
  for (let i = 1; i < 14; i++) hem.push(7 - i * 1.04, 11.6 - (i % 2) * 0.9);
  inked(
    ctx,
    u,
    poly(ctx, [-7.6, 11.6, ...back, ...top, ...chest, ...hem]),
    hgrad(ctx, -7, 6.5, [col('bole', 0), col('bole', 2), col('bole', 3), col('bole', 1)]),
  );
  ctx.strokeStyle = col('bole', 0);
  ctx.lineWidth = 0.4;
  for (const x of [-4.4, -1.4, 1.8]) {
    ctx.beginPath();
    ctx.moveTo(x * 0.6 + L * 0.4, -2 + B);
    ctx.lineTo(x * 1.3, 10.6);
    ctx.stroke();
  }
  // A ragged hide over the hump, its torn edge hanging down his back.
  const rag: number[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    rag.push(3.8 + L - t * 10.2 + L * -0.4 * t, -4.2 + B + t * 2.4 + (i % 2) * 1.1);
  }
  inked(
    ctx,
    u,
    poly(ctx, [...top.slice(0, -2), 4.6 + L, -6.2 + B, ...rag, ...back.slice(12, 20)]),
    hgrad(ctx, -7, 5, [col('bitumen', 3), col('bitumen', 6), col('bitumen', 4)]),
  );
  // The far arm to the staff.
  staffHand(ctx, u, sx, -4 + B);
  // The rope belt and its pouch of bones.
  line(ctx, u, 0.45, col('straw', 1), () => {
    ctx.moveTo(-7.4 + L * 0.3, 0.6);
    ctx.quadraticCurveTo(-1, 4.6 + B * 0.5, 5.2 + L * 0.5, 4.4 + B * 0.5);
  });
  inked(
    ctx,
    u,
    () => ctx.ellipse(-4 + L * 0.3, 4.6 + B * 0.5, 1.1, 1.4, 0.3, 0, TAU),
    col('bitumen', 5),
  );
  // The head, bowed forward under the hump.
  const hx = 5 + L + hd;
  const hy = -6.2 + B + hd * 0.5;
  // Knucklebones on a cord round his neck.
  for (let i = 0; i < 5; i++) {
    const a = 0.7 + i * 0.42;
    const bx = hx - 1.6 + Math.cos(a) * 3;
    const by = hy + 2.6 + Math.sin(a) * 1.8;
    inked(ctx, u, () => ctx.ellipse(bx, by, 0.55, 0.42, a, 0, TAU), col('pearl', i % 2 ? 5 : 3));
  }
  // The near arm: the sleeve to the elbow, then bare bone.
  const hdx = 8.4 + L + shake + Math.max(0, raise) * 2;
  const hdy = 3.8 + B - raise * 5.2;
  const ex = 5.2 + L;
  const ey = 0.4 + B - raise * 2.6;
  line(ctx, u, 2.2, col('bole', 2), () => {
    ctx.moveTo(2.6 + L, -3.6 + B);
    ctx.quadraticCurveTo(4.4 + L, ey + 1.2, ex, ey);
  });
  inked(ctx, u, () => ctx.ellipse(ex, ey, 1.1, 1.2, 0.4, 0, TAU), col('bole', 1));
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(HEAD, HEAD);
  ram(ctx, u * HEAD);
  ctx.restore();
  boneHand(ctx, u, hdx, hdy, open, [ex + 0.6, ey]);
  // The bones: in the hand, or thrown to the floor ahead of him.
  for (let i = 0; i < 4; i++) {
    let x: number;
    let y: number;
    if (fly <= 0) {
      x = hdx + 0.6 + (i % 2) * 0.9;
      y = hdy - 0.6 - Math.floor(i / 2) * 0.6;
    } else {
      const tx = hdx - 0.4 + i * 0.9;
      const ty = 11.2 - (i % 2) * 0.4;
      x = hdx + (tx - hdx) * fly;
      y = hdy + (ty - hdy) * fly - Math.sin(fly * Math.PI) * (3 + i * 0.5);
    }
    inked(ctx, u, () => ctx.ellipse(x, y, 0.55, 0.38, i + fly * 6, 0, TAU), col('pearl', 5));
  }
}

const frames = new Map<string, string>();
let base: HTMLCanvasElement | null = null;

/** His painting at a moment of the sway loop or of a throw, as an image URL (art pixels; the CSS scales it up). */
export function knucklePainting(sway: number, toss = 0): string {
  const key = `${sway.toFixed(3)}:${toss.toFixed(3)}`;
  const had = frames.get(key);
  if (had) return had;
  base ??= niche();
  const cv = canvas(W, H);
  const ctx = ctx2d(cv);
  ctx.drawImage(base, 0, 0);
  const pic = canvas(W, H);
  const p = ctx2d(pic);
  EYE = null;
  p.translate(W / 2 - 6, H - 12 - 11.6 * U);
  p.scale(U, U);
  figure(p, U, sway, toss);
  p.setTransform(1, 0, 0, 1, 0, 0);
  age(pic, rng(seedOf('knuckle:fig')), {
    loss: 0.006,
    cracks: 0,
    texture: 0.3,
    grime: 0.12,
    goldLoss: 0.03,
    glint: 0.05,
    shadow: true,
  });
  ctx.drawImage(pic, 0, 0);
  lightEye(ctx);
  const url = cv.toDataURL();
  frames.set(key, url);
  return url;
}
