/* Camera matching (REALISM.md A3): what is drawn over the photo must be no sharper and no cleaner than the photo.
   For each room photo, at the size it is shown (device pixels), two things are measured once and cached:
   - sharpness: the 10–90 % width of the window frame's edge → the blur (gaussian sigma, device px) of the photo;
   - grain: the fine luminance noise on a flat stretch of wall (high-pass standard deviation, 0..255).
   The blind is then softened to the same sigma and given grain of the same strength. The photo itself is never
   blurred (REALISM.md: the fabric adapts to the photo). The magnifier is exempt: there macro detail is wanted. */
import { W } from '../data/scene';

export interface Cam { sigma: number; grain: number; black: number } // black: the photo's black level, 0..1 (A7)
/* the camera for what is being drawn now (set per scene before the product draws; zero = draw as is) */
export const cam: Cam = { sigma: 0, grain: 0, black: 0 };
/* A7 ASSUMPTION (not measured): a gentle lens vignette, −8 % at the corners, applied to what is drawn over the photo */
export const VIGNETTE = 0.08;

const WALL = [360, 470, 640, 720];                    // scene px: flat back wall left of the window (no objects)
const EDGES = [[735, 480, 815, 1000], [1725, 480, 1805, 1000]]; // scene px: bands across the window frame's side edges
const TILE_SIGMA = 0.45;                              // the pre-filtered fabric tile is itself about this soft (device px)
const RESAMPLE_SIGMA = 0.3;                           // drawing the photo onto the canvas adds about this much (device px)

/* measured once per photo at its own full resolution (image px), then scaled to how it is shown */
const native = new Map<string, Cam>();
function lum(d: Uint8ClampedArray, i: number) { return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; }

function measureNative(img: HTMLImageElement, key: string): Cam {
  const hit = native.get(key); if (hit) return hit;
  const s = img.width / W; // image px per scene px
  const grab = (r: number[]) => {
    const x0 = Math.round(r[0] * s), y0 = Math.round(r[1] * s), w = Math.round((r[2] - r[0]) * s), h = Math.round((r[3] - r[1]) * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    return { w, h, d: x.getImageData(0, 0, w, h).data };
  };
  // grain: luminance minus its 3×3 mean, over the wall
  const g = grab(WALL); let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
    let m = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m += lum(g.d, ((y + j) * g.w + x + i) * 4);
    const v = lum(g.d, (y * g.w + x) * 4) - m / 9; sum += v; sum2 += v * v; n++;
  }
  const grain = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) * 1.12; // the 3×3 mean removes ~1/9 of white noise
  // sharpness: on every row of both bands, the steepest step and its 10–90 % width; the median of all rows
  const widths: number[] = [];
  for (const band of EDGES) {
    const e = grab(band);
    for (let y = 0; y < e.h; y++) {
      const p: number[] = []; for (let x = 0; x < e.w; x++) p.push(lum(e.d, (y * e.w + x) * 4));
      let best = 1; for (let x = 1; x < e.w - 1; x++) if (Math.abs(p[x + 1] - p[x - 1]) > Math.abs(p[best + 1] - p[best - 1])) best = x;
      const a = Math.max(0, best - 8), b = Math.min(e.w, best + 9), seg = p.slice(a, b), lo = Math.min(...seg), hi = Math.max(...seg);
      if (hi - lo < 50) continue; // not a clear edge on this row
      const up = p[Math.min(e.w - 1, best + 1)] > p[Math.max(0, best - 1)];
      const at = (f: number) => { const t = lo + f * (hi - lo);
        for (let x = Math.max(a + 1, 1); x < b; x++) { const u = p[x - 1], v = p[x]; if (up ? (u < t && v >= t) : (u > t && v <= t)) return x - 1 + (t - u) / (v - u); }
        return NaN; };
      const wd = Math.abs(at(0.9) - at(0.1)); if (isFinite(wd)) widths.push(wd);
    }
  }
  widths.sort((x, y) => x - y);
  const w = widths.length ? widths[widths.length >> 1] : 1.5;
  // a perfectly sharp step sampled on pixels already measures ≈0.8 px; what is left is the photo's own blur
  // black level (A7): the 0.3 % darkest luminance of the whole photo; AI photos rarely reach true black
  const t = document.createElement('canvas'); t.width = 316; t.height = 212; const tx = t.getContext('2d', { willReadFrequently: true });
  tx.drawImage(img, 0, 0, t.width, t.height); const td = tx.getImageData(0, 0, t.width, t.height).data, hist = new Array(256).fill(0);
  for (let i = 0; i < td.length; i += 4) hist[Math.round(lum(td, i))]++;
  let acc = 0, black = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= td.length / 4 * 0.003) { black = v / 255; break; } }
  const out = { sigma: Math.sqrt(Math.max(0, (w / 2.56) ** 2 - 0.3 ** 2)), grain, black };
  native.set(key, out);
  return out;
}

const cache = new Map<string, Cam>();
/* another room's photos: measure again */
export function resetCamera() { native.clear(); cache.clear(); }
/* the photo's softness and grain in device px at scale k (device px per scene px) */
export function measure(img: HTMLImageElement, key: string, k: number): Cam {
  const id = key + '|' + k.toFixed(4);
  const hit = cache.get(id); if (hit) return hit;
  const nat = measureNative(img, key), s = k * W / img.width; // device px per image px
  // blur scales with the image; shrinking averages the grain away (std ∝ s), enlarging keeps it
  const out = { sigma: Math.sqrt((nat.sigma * s) ** 2 + RESAMPLE_SIGMA ** 2), grain: nat.grain * Math.min(1, s), black: nat.black };
  cache.set(id, out);
  return out;
}

/* extra blur to give a layer whose own softness is `own` (device px) the photo's softness */
export const extraSigma = (photoSigma: number, own = TILE_SIGMA) => Math.sqrt(Math.max(0, photoSigma * photoSigma - own * own));

export function setCam(a: Cam, b: Cam, t: number) { cam.sigma = a.sigma + (b.sigma - a.sigma) * t; cam.grain = a.grain + (b.grain - a.grain) * t; cam.black = a.black + (b.black - a.black) * t; }
export function camOff() { cam.sigma = 0; cam.grain = 0; cam.black = 0; }
export function cameraReport() { return { native: [...native.entries()].map(([k, v]) => ({ photo: k, sigma: +v.sigma.toFixed(3), grain: +v.grain.toFixed(2), black: +(v.black * 255).toFixed(1) })), shown: [...cache.entries()].map(([k, v]) => ({ photo: k, sigma: +v.sigma.toFixed(3), grain: +v.grain.toFixed(2) })) }; }
