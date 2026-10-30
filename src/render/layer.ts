/* Draw part of the scene (slats, louvers, cassette, rail, chain) into its own device-sized layer, then put it on
   the scene through the WebGL stage with the photo's softness and grain (camera matching, REALISM.md A3).
   With no camera to match (the magnifier) the drawing goes straight onto the scene. */
import { R } from './context';
import { cam, extraSigma } from './camera';
import { glLayer } from './gl';

const L = document.createElement('canvas'), LX = L.getContext('2d') as CanvasRenderingContext2D;
/* the 2D drawing of hard edges is about this soft already (canvas anti-aliasing), device px */
const DRAWN_SIGMA = 0.35;

export const camActive = () => cam.sigma > 0.05 || cam.grain > 0.05;
/* put a finished device-sized layer onto the scene with the camera applied (or as it is) */
export function putLayer(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, dx0: number, dy0: number) {
  if (camActive() && glLayer(ctx, layer, dx0, dy0, extraSigma(cam.sigma, DRAWN_SIGMA), cam.grain)) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(layer, dx0, dy0); ctx.restore();
}
export function layered(x0: number, y0: number, x1: number, y1: number, draw: () => void) {
  const ctx = R.ctx, T = ctx.getTransform();
  if (!camActive() || Math.abs(T.b) > 1e-9 || Math.abs(T.c) > 1e-9) { draw(); return; }
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const dx0 = Math.max(0, Math.floor(T.a * x0 + T.e)), dx1 = Math.min(cw, Math.ceil(T.a * x1 + T.e));
  const dy0 = Math.max(0, Math.floor(T.d * y0 + T.f)), dy1 = Math.min(ch, Math.ceil(T.d * y1 + T.f));
  const w = dx1 - dx0, h = dy1 - dy0; if (w <= 0 || h <= 0) return;
  if (L.width !== w || L.height !== h) { L.width = w; L.height = h; } else { LX.setTransform(1, 0, 0, 1, 0, 0); LX.clearRect(0, 0, w, h); }
  LX.setTransform(T.a, 0, 0, T.d, T.e - dx0, T.f - dy0); LX.globalAlpha = 1; LX.globalCompositeOperation = 'source-over'; LX.imageSmoothingEnabled = true;
  const keep = R.ctx; R.ctx = LX;
  try { draw(); } finally { R.ctx = keep; }
  putLayer(ctx, L, dx0, dy0);
}
