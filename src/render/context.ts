/* Shared drawing state. Everything draws through R.ctx with R.pattern as the fabric fill; the compare view
   and the magnifier temporarily point R.ctx at their own canvas and redraw the same scene there. */
import { W, H, SCENE } from '../data/scene';
/* scene px → device px for the current canvas and view */
export const viewXf = (): [number, number, number, number] => {
  const V = R.view, a = R.cv.width / V.w, d = R.cv.height / V.h; return [a, d, -V.x * a, -V.y * d];
};

const cv = document.getElementById('scene') as HTMLCanvasElement;
export const R = {
  cv,
  view: { x: 0, y: 0, w: W, h: H }, // the part of the scene shown (scene px); narrower on phones
  ctx: cv.getContext('2d') as CanvasRenderingContext2D,
  pattern: null as CanvasPattern | null,
  ready: false,
  bare: false, // "Perdesiz": the room with the window bare (before / after), ui/events.ts
  inLens: false, // drawing the magnifier's view: no camera matching there (macro detail is wanted)
  photos: {} as Record<string, HTMLImageElement>,
};

/* phones show a closer crop of the scene (scenes.json mobileView, same aspect ratio): the blind reads larger */
const NARROW = 600; // CSS px
export function sizeCanvas() {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  const [vx, vy, vw, vh] = r.width > 0 && r.width < NARROW ? SCENE.mobileView : [0, 0, W, H];
  R.view = { x: vx, y: vy, w: vw, h: vh };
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
