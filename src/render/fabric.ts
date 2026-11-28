/* Fabric texture on the scene. Two rules that were hard won (CLAUDE.md §4.6):
   - no moiré: a texture is never shrunk in one step. stepDown() halves it in steps (each averages 2×2 pixels)
     down to the exact device-pixel size it is drawn at, then it is drawn 1:1. The cache is cleared on resize.
   - tiles are made from the full swatch width (tilehi/), never enlarged. */
import { R, loadImage } from './context';
import { W } from '../data/scene';
import { css } from '../util';
import { fabric, type Fabric } from '../light/fabric';
import { CAT, type Color, type Series } from '../data/catalog';
import { render } from './scene';
import { glFabric, glState, tileInfo, type Glow, type Geo } from './gl';
import { cam, extraSigma } from './camera';

const PATK = 0.16;  // patterned sheers: whole catalogue swatch (≈25 cm) mirrored, so large motifs stay intact
const TILEK = 0.28; // tilehi: full-width swatch at 80 % of 300 dpi; 0.28 scene px per tile px

const texCache: Record<string, Promise<HTMLImageElement>> = {};
export function loadTex(c: Color) { if (!texCache[c.id]) texCache[c.id] = loadImage(c.file); return texCache[c.id]; }
const tileHiCache: Record<string, Promise<HTMLImageElement>> = {};
function loadTileHi(c: Color) { if (!tileHiCache[c.id]) tileHiCache[c.id] = loadImage('tilehi/' + c.id + '.jpg'); return tileHiCache[c.id]; }

export function mirrorTile(im: HTMLImageElement, k: number) {
  const w = Math.max(8, Math.round(im.width * k)), h = Math.max(8, Math.round(im.height * k));
  const t = document.createElement('canvas'); t.width = w * 2; t.height = h * 2; const x = t.getContext('2d');
  x.drawImage(im, 0, 0, w, h);
  x.save(); x.translate(w * 2, 0); x.scale(-1, 1); x.drawImage(im, 0, 0, w, h); x.restore();
  x.save(); x.translate(0, h * 2); x.scale(1, -1); x.drawImage(im, 0, 0, w, h); x.restore();
  x.save(); x.translate(w * 2, h * 2); x.scale(-1, -1); x.drawImage(im, 0, 0, w, h); x.restore();
  return t;
}

function stepDown(src: CanvasImageSource & { width: number; height: number }, tw: number, th: number) {
  tw = Math.max(1, tw); th = Math.max(1, th); // never aim below one pixel: the halving loop would not end
  // zoomed in, never blow the tile up past its own pixels (no detail gained, only memory spent)
  const up = Math.min(1, src.width / tw, src.height / th); tw *= up; th *= up;
  let c: any = src, w = src.width, h = src.height;
  while (w / 2 >= tw * 1.0001 && h / 2 >= th * 1.0001) { const n = document.createElement('canvas'); n.width = Math.round(w / 2); n.height = Math.round(h / 2);
    const x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; w = n.width; h = n.height; }
  const o = document.createElement('canvas'); o.width = Math.max(2, Math.round(tw)); o.height = Math.max(2, Math.round(th));
  const x = o.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o;
}

export const patCache: Record<string, CanvasPattern> = {};
const patLoading: Record<string, boolean> = {};
let patScale = 0;
const patStale: Record<string, CanvasPattern> = {}; // the last tile of another resolution, shown while the new one loads
/* the scene pattern for a fabric, or null while it loads (render() runs again when it is ready) */
export function patFor(f: Fabric): CanvasPattern | null {
  // device px per scene px, in steps (zooming in loads a sharper tile only now and then); the previous tile stays on screen meanwhile
  const k0 = R.cv.width / R.view.w, k = Math.pow(1.5, Math.ceil(Math.log(k0) / Math.log(1.5) - 1e-6));
  if (Math.abs(k - patScale) > 1e-4) { patScale = k; for (const id in patCache) { patStale[id] = patCache[id]; delete patCache[id]; } for (const id in patLoading) delete patLoading[id]; }
  const id = f.c.id; if (patCache[id]) return patCache[id];
  if (!patLoading[id]) { patLoading[id] = true;
    const p = f.s.pat
      ? loadTex(f.c).then(im => { const src = mirrorTile(im, 1), T = stepDown(src, src.width * PATK * k, src.height * PATK * k);
          const m = new DOMMatrix([PATK * src.width / T.width, 0, 0, PATK * src.height / T.height, 0, 0]);
          const q = R.ctx.createPattern(T, 'repeat'); try { q.setTransform(m); } catch (err) { } tileInfo.set(q, { T, m }); return q; })
      : loadTileHi(f.c).then(im => { const T = stepDown(im, im.width * TILEK * k, im.height * TILEK * k);
          const m = new DOMMatrix([TILEK * im.width / T.width, 0, 0, TILEK * im.height / T.height, 0, 0]);
          const q = R.ctx.createPattern(T, 'repeat'); try { q.setTransform(m); } catch (err) { } tileInfo.set(q, { T, m }); return q; });
    p.then(q => { if (Math.abs(k - patScale) > 1e-4) return; patCache[id] = q; delete patStale[id]; render(); }).catch(() => { patLoading[id] = false; }); }
  return patStale[id] || null;
}

/* fabric layer, clipped to a set of rects; leaves the clip saved (caller restores).
   With `mul` (front light, 0..255 per channel) the WebGL stage draws fabric and light in one pass and the result
   is 'gl': the caller then skips its own multiply. Otherwise the 2D path draws the fabric only (result true). */
export function fabricLayer(clipRects: number[][], yTop: number, yBot: number, alpha: number, mul?: number[], glow?: Glow, geo?: Geo): boolean | 'gl' {
  const ctx = R.ctx;
  if (yBot - yTop < 1) return false;
  ctx.save(); ctx.beginPath();
  // with the WebGL stage the side edges fade softly (A7), so the clip reaches 3 device px past them
  const pad = mul && glState.ok !== false && clipRects.length === 1 ? 3 / Math.abs(ctx.getTransform().a || 1) : 0;
  for (const r of clipRects) { const y0 = Math.max(r[1], yTop), y1 = Math.min(r[3], yBot); if (y1 > y0) ctx.rect(r[0] - pad, y0, r[2] - r[0] + 2 * pad, y1 - y0); }
  ctx.clip();
  if (mul) {
    const xs = clipRects.map(r => r[0]), xe = clipRects.map(r => r[2]);
    if (glFabric(ctx, R.pattern, fabric().c.rgb, alpha, mul, Math.min(...xs), yTop, Math.max(...xe), yBot, glow, { blur: extraSigma(cam.sigma), grain: cam.grain }, geo)) return 'gl';
  }
  ctx.globalAlpha = alpha;
  if (R.pattern) { ctx.fillStyle = R.pattern; } else { ctx.fillStyle = css(fabric().c.rgb); }
  ctx.fillRect(0, yTop, W, yBot - yTop);
  ctx.globalAlpha = 1;
  return true;
}

/* Cloth shape for the WebGL stage (REALISM.md A4). Wave height from the catalogue weight (g/m²): light sheers hang
   wavier than heavy blackouts. ASSUMPTION (not catalogue data): 4 mm at ≤120 g/m², 2 mm at ≥400 g/m², and 200 g/m²
   when the catalogue gives no weight. Light: by day the room light falls on the cloth from above, at night from the
   floor lamp on the right of the room. */
const SCENE_MM = 0.426; // scene px per mm at the window wall (scenes.json floor.pxPerM / 1000)
export function clothGeo(s: Series, x0: number, x1: number, top: number, bot: number, lamp: number): Geo {
  const g = s.weight ? parseFloat(String(s.weight).replace(',', '.')) : NaN, w = isFinite(g) ? g : 200;
  const mm = 4 - 2 * Math.min(1, Math.max(0, (w - 120) / 280));
  const day = [0.12, -0.55, 0.83], night = [0.62, -0.12, 0.78];
  const l = day.map((v, i) => v + (night[i] - v) * lamp), n = Math.hypot(l[0], l[1], l[2]);
  // the light on the cloth grazes it (it comes from above and from the window's side), so small tilts show: gain 9
  // yarn relief (A5): ASSUMPTION, a visual strength. Sheen only where the catalogue says PVC (screen JS, YS, NS)
  // or the fabric is a blackout (coated); everything else stays matte
  const pvc = /PVC/i.test(s.comp || ''), coated = CAT[s.cat]?.light === 'opaque';
  const spec = pvc ? [0.06, 24] : coated ? [0.035, 16] : [0, 1];
  return { amp: mm * SCENE_MM, x0, x1, top, bot, light: l.map(v => v / n), gain: 9, relief: s.pat ? 0 : pvc || coated ? 0.6 : 3, spec, ao: [0.22, 0.12] };
  // a patterned sheer's stripes are print, not relief; a coated (PVC, blackout) face is smooth, its tile's ripples are scan artefacts
}
