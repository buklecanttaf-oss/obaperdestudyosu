/* Texture of hard slats and louvers (venetian, vertical): the catalogue swatch turned so its length runs along x,
   flattened, made seamless along its length and pre-filtered to the device scale it is drawn at (no moiré). */
import { R } from './context';
import { SCENE } from '../data/scene';
import { loadTex } from './fabric';
import { render } from './scene';
import type { Series, Color } from '../data/catalog';

const MM = SCENE.floor.pxPerM / 1000; // scene px per mm at the window wall

/* ---------- slat texture: catalogue swatch turned so its length runs along the slat ---------- */
/* the crop is not a repeating tile: blend it with a copy shifted by half its length under a sine window,
   so it repeats along the slat without a visible seam (across the slat it never repeats on screen) */
function seamlessX(src: HTMLCanvasElement) {
  const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.drawImage(src, 0, 0); const A = x.getImageData(0, 0, w, h);
  x.drawImage(src, -(w / 2 | 0), 0); x.drawImage(src, w - (w / 2 | 0), 0);
  const B = x.getImageData(0, 0, w, h), a = A.data, b = B.data;
  for (let i = 0; i < w; i++) { const t = Math.sin(Math.PI * (i + 0.5) / w);
    for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; b[k] = a[k] * t + b[k] * (1 - t); b[k + 1] = a[k + 1] * t + b[k + 1] * (1 - t); b[k + 2] = a[k + 2] * t + b[k + 2] * (1 - t); b[k + 3] = 255; } }
  x.putImageData(B, 0, 0); return c;
}
/* the catalogue photos carry thin seams across the strip (stitched scans); a short box blur along the slat
   (≈1.5 mm, wrapping round as the tile repeats) removes them and keeps the grain, which runs along the slat */
function smoothX(c: HTMLCanvasElement, r: number) {
  if (r < 1) return c;
  const w = c.width, h = c.height, x = c.getContext('2d'), D = x.getImageData(0, 0, w, h), d = D.data, row = new Float32Array(w * 3), n = 2 * r + 1;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; row[i * 3] = d[k]; row[i * 3 + 1] = d[k + 1]; row[i * 3 + 2] = d[k + 2]; }
    for (let ch = 0; ch < 3; ch++) { let sum = 0; for (let i = -r; i <= r; i++) sum += row[((i % w) + w) % w * 3 + ch];
      for (let i = 0; i < w; i++) { d[(j * w + i) * 4 + ch] = sum / n; sum += row[((i + r + 1) % w) * 3 + ch] - row[((i - r + w) % w) * 3 + ch]; } }
  }
  x.putImageData(D, 0, 0); return c;
}
/* the catalogue photo is lit unevenly along the strip; repeated along a slat that would show as soft bands.
   Divide each column by the slowly varying brightness along the length (flat field), keep everything else */
function flattenX(c: HTMLCanvasElement) {
  const w = c.width, h = c.height, x = c.getContext('2d'), D = x.getImageData(0, 0, w, h), d = D.data;
  const col = new Float32Array(w); let all = 0;
  for (let i = 0; i < w; i++) { let s = 0; for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; s += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; } col[i] = s / h; all += col[i]; }
  all /= w; const r = Math.max(4, Math.round(w / 6)), sm = new Float32Array(w);
  for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) { s += col[q]; n++; } sm[i] = s / n; }
  for (let i = 0; i < w; i++) { const g = all / Math.max(1, sm[i]); for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; d[k] *= g; d[k + 1] *= g; d[k + 2] *= g; } }
  x.putImageData(D, 0, 0); return c;
}
const texImg: Record<string, HTMLCanvasElement | 'loading'> = {};
/* grain runs along a wooden (or wood-printed) slat; aluminium is uniform along its length */
/* grain or print runs along a wooden, wood-printed or patterned slat; plain aluminium and PVC are uniform along it */
const grained = (s: Series) => s.cat === 'ahsap' || !!s.woodgrain || !!s.patterned; // Truwood: woodgrain in the spec
function slatImage(s: Series, c: Color) {
  const v = texImg[c.id];
  if (v && v !== 'loading') return v;
  if (!v) { texImg[c.id] = 'loading';
    loadTex(c).then(im => { const r = document.createElement('canvas'); r.width = im.height; r.height = im.width; const x = r.getContext('2d');
      x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(im, 0, 0); // the catalogue crops (≤ 8 px/mm) carry stitching seams that need a strong blur along the slat; Oba's scans (≥ 9 px/mm) have none,
      // so only a hair of it (0.3 mm), else the grain smears in the magnifier
      const ppm = c.texPxPerMm || 6, scan = ppm >= 9;
      texImg[c.id] = smoothX(seamlessX(flattenX(r)), Math.round(ppm * (scan ? 0.3 : grained(s) ? 1.5 : 8))); render(); }).catch(() => { delete texImg[c.id]; }); }
  return null;
}
/* halve each axis separately until just above the target, then one last smooth step: no moiré (CLAUDE.md §4.6) */
function stepDown2(src: HTMLCanvasElement, tw: number, th: number) {
  let c = src, w = src.width, h = src.height;
  while (w / 2 >= tw * 1.0001 || h / 2 >= th * 1.0001) {
    const nw = w / 2 >= tw * 1.0001 ? Math.round(w / 2) : w, nh = h / 2 >= th * 1.0001 ? Math.round(h / 2) : h;
    const n = document.createElement('canvas'); n.width = nw; n.height = nh; const x = n.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, nw, nh); c = n; w = nw; h = nh;
  }
  const o = document.createElement('canvas'); o.width = Math.max(2, Math.round(tw)); o.height = Math.max(2, Math.round(th));
  const x = o.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o;
}
/* the prepared slat image (length along x, across the slat along y), or null while it loads: for the 3D stage */
export const slatSource = (s: Series, c: Color) => slatImage(s, c);
const patCache = new Map<string, { q: CanvasPattern; base: DOMMatrix }>();
export function slatPattern(s: Series, c: Color, kx: number, ky: number) {
  const src = slatImage(s, c); if (!src) return null;
  const key = `${c.id}|${kx.toFixed(4)}|${ky.toFixed(4)}`;
  let v = patCache.get(key);
  if (!v) {
    const S = MM / (c.texPxPerMm || 6);  // scene px per tile px
    const T = stepDown2(src, src.width * S * kx, src.height * S * ky);
    const q = R.ctx.createPattern(T, 'repeat');
    v = { q, base: new DOMMatrix([S * src.width / T.width, 0, 0, S * src.height / T.height, 0, 0]) };
    patCache.set(key, v); if (patCache.size > 60) patCache.delete(patCache.keys().next().value);
  }
  return v;
}
