/* Wall colour: the room's walls repainted in the photo, keeping the light on them (daylight, lamp glow, corners).
   A mask of the walls is built once from the daylight photo (all photos share its framing): rough wall polygons (scenes.json "walls") minus furniture boxes
   ("wallExclude"), refined per pixel by colour: a pixel stays wall when its chromaticity is close to the wall around
   it and it is not much darker (plant leaves, the lamp's stem). The repaint is a per-channel ratio in linear light:
   new = photo × (new paint / old paint), so the photo's light colour and shading carry over. Inside view only. */
import { R } from './context';
import { SCENE, W, H } from '../data/scene';
import { glWall } from './gl';
import { srgbToLin } from '../util';

const MW = 2528, MH = 1696; // mask resolution: the full scene (half resolution left a halo round the leaves)
const masks = new Map<string, HTMLCanvasElement>();
let paint: number[] | null = null; // the wall's own paint colour, linear 0..1 (measured once, daylight photo)

const lin = (v: number) => srgbToLin(v / 255);
/* another room's photos: measure again */
export function resetWall() { masks.clear(); paint = null; }

function polygons(x: CanvasRenderingContext2D, list: number[][], fill: string) {
  x.fillStyle = fill;
  for (const p of list) { x.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? x.lineTo : x.moveTo).call(x, p[i] * MW / W, p[i + 1] * MH / H); x.closePath(); x.fill(); }
}

function maskFor(key: string) {
  let m = masks.get(key); if (m) return m;
  const img = R.photos[key];
  const c = (w = MW, h = MH) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
  // rough region
  const reg = c(), rx = reg.getContext('2d', { willReadFrequently: true });
  polygons(rx, SCENE.walls, '#fff'); rx.globalCompositeOperation = 'destination-out'; polygons(rx, SCENE.wallExclude, '#000');
  // the photo, and the wall's local mean (normalised blur of photo × region)
  const ph = c(), px = ph.getContext('2d', { willReadFrequently: true }); px.drawImage(img, 0, 0, MW, MH);
  const num = c(), nx = num.getContext('2d', { willReadFrequently: true });
  nx.drawImage(ph, 0, 0); nx.globalCompositeOperation = 'destination-in'; nx.drawImage(reg, 0, 0);
  const blur = (src: HTMLCanvasElement) => { const o = c(), ox = o.getContext('2d', { willReadFrequently: true }); ox.filter = 'blur(48px)'; ox.drawImage(src, 0, 0); return ox.getImageData(0, 0, MW, MH).data; };
  const B = blur(num), Rg = rx.getImageData(0, 0, MW, MH).data, P = px.getImageData(0, 0, MW, MH).data;
  const out = c(), ox = out.getContext('2d'), O = ox.createImageData(MW, MH), o = O.data;
  for (let i = 0; i < o.length; i += 4) {
    const a = Rg[i + 3] / 255; if (a < 0.01) continue;
    if (B[i + 3] < 8) continue; // (getImageData colours are already un-premultiplied: the blur's mean colour as is)
    const mr = B[i], mg = B[i + 1], mb = B[i + 2], r = P[i], g = P[i + 1], b = P[i + 2];
    const s = r + g + b + 1, ms = mr + mg + mb + 1;
    const dc = Math.hypot(r / s - mr / ms, g / s - mg / ms);          // chromaticity distance to the wall around
    const lr = (0.2126 * r + 0.7152 * g + 0.0722 * b + 1) / (0.2126 * mr + 0.7152 * mg + 0.0722 * mb + 1); // luminance ratio
    // only what clearly is not wall drops out (leaves: darker or greener; the lamp: dark); a wall's own corner
    // shading and the AI photo's blotches stay wall. Steep ramps: mixed pixels at a leaf's edge are mostly repainted
    const wc = Math.exp(-((dc / 0.032) ** 2)), wl = Math.min(1, Math.max(0, (lr - 0.48) / 0.16));
    o[i + 3] = Math.round(255 * a * wc * wl);
  }
  ox.putImageData(O, 0, 0);
  m = c(); const mx = m.getContext('2d'); mx.filter = 'blur(0.7px)'; mx.drawImage(out, 0, 0); // just anti-aliased edges
  masks.set(key, m);
  if (!paint && key === SCENE.wallPaintFrom) { // the paint colour: the wall's median in the daylight photo
    const v: number[][] = [[], [], []];
    for (let i = 0; i < o.length; i += 64) if (o[i + 3] > 230) for (let k = 0; k < 3; k++) v[k].push(P[i + k]);
    paint = v.map(a => { a.sort((x, y) => x - y); return lin(a[a.length >> 1] || 230); });
  }
  return m;
}

/* repaint the walls over the room photo blend (a, b, t) in the colour `hex`; null = the photo's own wall */
export function paintWalls(hex: string | null, a: string, b: string, t: number) {
  if (!hex) return;
  // the photos share one framing: the mask is made from the daylight photo (neutral light, cleanest colours) and
  // used for every hour; at night the lamp's warm glow would otherwise confuse the colour test
  const ma = maskFor(SCENE.wallPaintFrom), mb = ma; void a; void b;
  const nw = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16)));
  const ratio = nw.map((v, i) => v / Math.max(1e-3, paint![i]));
  glWall(R.ctx, ma, mb, t, ratio);
}
