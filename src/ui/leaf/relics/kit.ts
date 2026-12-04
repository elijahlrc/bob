/**
 * The relic drawings' kit (docs/RELIC-ART.md): what every drawing in `src/ui/leaf/relics/` is made with. A drawing works
 * in units, the centre at 0 and everything within 8 of it; `relicPainting` scales 8 units to a pixel short of the field's
 * edge, so at the icon size (44 px, a field 18 art pixels across) one unit is one art pixel.
 */
import { col } from '../ramps';

export { col };

export type Draw = (ctx: CanvasRenderingContext2D, u: number) => void;

/** Fill a path with an ink edge a pixel wide outside it. */
export function inked(
  ctx: CanvasRenderingContext2D,
  u: number,
  path: () => void,
  fill: string | CanvasGradient,
) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2 / u;
  ctx.strokeStyle = col('ink', 0);
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
}
export const poly = (ctx: CanvasRenderingContext2D, pts: number[]) => () => {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i) ctx.lineTo(pts[i], pts[i + 1]);
    else ctx.moveTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
};
export const hgrad = (ctx: CanvasRenderingContext2D, x0: number, x1: number, stops: string[]) => {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
};
export const drop =
  (ctx: CanvasRenderingContext2D, x: number, top: number, bottom: number, w: number) => () => {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + w, bottom - (bottom - top) * 0.2, x, bottom);
    ctx.quadraticCurveTo(x - w, bottom - (bottom - top) * 0.2, x, top);
    ctx.closePath();
  };
