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
  view: { x: 0, y: 0, w: W, h: H }, // the part of the scene shown (scene px); narrower on phones, smaller when zoomed in
  base: { x: 0, y: 0, w: W, h: H }, // the view at zoom 1 (the whole scene, or the phone crop)
  zoom: { z: 1, cx: W / 2, cy: H / 2 }, // ui/zoom.ts: zoom factor and the scene point at the view's centre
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
  R.base = { x: vx, y: vy, w: vw, h: vh }; applyZoom();
  cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d));
}

/* the shown view from the zoom: a rectangle 1/z of the base view round (cx, cy), kept inside the scene */
export function applyZoom() {
  const B = R.base, Z = R.zoom; Z.z = Math.min(8, Math.max(1, Z.z));
  if (Z.z <= 1.001) { Z.z = 1; R.view = { ...B }; Z.cx = B.x + B.w / 2; Z.cy = B.y + B.h / 2; return; }
  const w = B.w / Z.z, h = B.h / Z.z;
  Z.cx = Math.min(W - w / 2, Math.max(w / 2, Z.cx)); Z.cy = Math.min(H - h / 2, Math.max(h / 2, Z.cy));
  R.view = { x: Z.cx - w / 2, y: Z.cy - h / 2, w, h };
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
