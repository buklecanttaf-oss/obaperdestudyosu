/* Shared drawing state. Everything draws through R.ctx with R.pattern as the fabric fill; the compare view
   and the magnifier temporarily point R.ctx at their own canvas and redraw the same scene there. */
import { W, H } from '../data/scene';

const cv = document.getElementById('scene') as HTMLCanvasElement;
export const R = {
  cv,
  ctx: cv.getContext('2d') as CanvasRenderingContext2D,
  pattern: null as CanvasPattern | null,
  ready: false,
  inLens: false, // drawing the magnifier's view: no camera matching there (macro detail is wanted)
  photos: {} as Record<string, HTMLImageElement>,
};

export function sizeCanvas() {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d));
}

/* offscreen helpers: a blurred copy of the scene (colour behind the glass), its smaller glow copy, the sun patch */
export const blurC = document.createElement('canvas'); blurC.width = Math.round(W / 20); blurC.height = Math.round(H / 20);
export const blurX = blurC.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
export const glowC = document.createElement('canvas'); glowC.width = Math.round(W / 40); glowC.height = Math.round(H / 40);
export const glowX = glowC.getContext('2d') as CanvasRenderingContext2D;
export const patchC = document.createElement('canvas'); patchC.width = Math.round(W / 10); patchC.height = Math.round(H / 10);
export const patchX = patchC.getContext('2d') as CanvasRenderingContext2D;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
