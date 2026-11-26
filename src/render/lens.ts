import { isSlatLike, typeOf } from '../data/catalog';
/* Magnifier: re-renders the scene around the pointer, fabric at macro scale. */
import { R } from './context';
import { W } from '../data/scene';
import { state, withSide } from '../state';
import { sunInfo } from '../light/sun';
import { fabric } from '../light/fabric';
import { product } from '../products';
import { loadTex, mirrorTile, patFor } from './fabric';
import { drawScene } from './scene';
import { $ } from '../util';
import { setHint } from '../ui/text';

const lensC = document.getElementById('lens') as HTMLCanvasElement, lensX = lensC.getContext('2d') as CanvasRenderingContext2D;
export const lens = { on: false, pos: null as null | { x: number; y: number; touch: boolean }, zoom: 4, queued: false };
/* the 3D slats and hardware are real geometry: their grain only shows when the lens comes really close (×20–40) */
export const LENS_MIN = 2, LENS_MAX = 40;
/* roller fabric: the weave is laid on at macro scale. Oba's scans are 300 dpi; past ×6 that scale would only enlarge (blur) them,
   so the fabric keeps the ×6 scale while the lens goes on closing in on everything else */
const FABRIC_ZOOM_MAX = 6;
const lensPat: Record<string, { p: CanvasPattern | null; dp?: CanvasPattern | null; w?: number }> = {}; // p: the fabric, dp: its weave as detail

/* the weave as detail only, centred on mid grey, with the same strength for every colour: laid on with 'overlay' it shows the yarns
   without changing the fabric's tone (the raw scan of a dark fabric would turn it black, of a light one wash it out) */
function detail(c: HTMLCanvasElement) {
  const x = c.getContext('2d'), D = x.getImageData(0, 0, c.width, c.height), d = D.data, n = d.length / 4;
  let m = 0; for (let i = 0; i < d.length; i += 4) m += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; m /= n;
  let v = 0; for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] - m; v += l * l; }
  const g = Math.min(5, 34 / Math.max(2, Math.sqrt(v / n))); // contrast of the yarns brought to a fixed strength (at most ×5)
  for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2], q = Math.max(0, Math.min(255, 128 + (l - m) * g)); d[i] = d[i + 1] = d[i + 2] = q; }
  x.putImageData(D, 0, 0); return c;
}
/* seamless tile from the whole catalogue swatch: blend it with a half-offset copy under a cosine window
   so it repeats without seams or mirror symmetry */
function seamless(im: HTMLImageElement) {
  const w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.drawImage(im, 0, 0); const A = x.getImageData(0, 0, w, h);
  x.drawImage(im, -w / 2 | 0, -h / 2 | 0); x.drawImage(im, w - (w / 2 | 0), -h / 2 | 0); x.drawImage(im, -w / 2 | 0, h - (h / 2 | 0)); x.drawImage(im, w - (w / 2 | 0), h - (h / 2 | 0));
  const B = x.getImageData(0, 0, w, h), a = A.data, bb = B.data, sx = new Float32Array(w);
  for (let i = 0; i < w; i++) sx[i] = Math.sin(Math.PI * (i + 0.5) / w);
  for (let j = 0; j < h; j++) { const sy = Math.sin(Math.PI * (j + 0.5) / h); for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, tt = sx[i] * sy;
    bb[k] = a[k] * tt + bb[k] * (1 - tt); bb[k + 1] = a[k + 1] * tt + bb[k + 1] * (1 - tt); bb[k + 2] = a[k + 2] * tt + bb[k + 2] * (1 - tt); bb[k + 3] = 255; } }
  x.putImageData(B, 0, 0); return c;
}

export function renderLens() {
  const wrap = $('lensWrap');
  if (!lens.on || !lens.pos || !R.ready) { wrap.hidden = true; return; }
  wrap.hidden = false;
  const box = $('box').getBoundingClientRect(), size = wrap.getBoundingClientRect().width || 240;
  const lift = lens.pos.touch ? size * 0.75 : 0;
  wrap.style.transform = `translate(${lens.pos.x - size / 2}px,${lens.pos.y - size / 2 - lift}px)`;
  const d = Math.min(2, window.devicePixelRatio || 1), px = Math.round(size * d);
  if (lensC.width !== px) { lensC.width = px; lensC.height = px; }
  const V = R.view, k = V.w / box.width, cx = V.x + lens.pos.x * k, cy = V.y + lens.pos.y * k, span = size * k / lens.zoom, s = px / span;
  const side = state.cmp && lens.pos.x / box.width > state.split ? 'B' : 'A';
  withSide(side, () => {
    const f = fabric(), e = sunInfo(), id = f.c.id;
    if (!lensPat[id]) { lensPat[id] = { p: null };
      loadTex(f.c).then(im => { const t = f.s.pat ? mirrorTile(im, 1) : seamless(im), dc = document.createElement('canvas'); dc.width = t.width; dc.height = t.height; dc.getContext('2d').drawImage(t, 0, 0);
        lensPat[id] = { p: lensX.createPattern(t, 'repeat'), dp: lensX.createPattern(detail(dc), 'repeat'), w: f.s.pat ? im.width : 0 }; renderLens(); }).catch(() => { delete lensPat[id]; }); }
    const LP = lensPat[id], keepCtx = R.ctx, keepPat = R.pattern;
    R.ctx = lensX; R.pattern = typeOf(f.s) !== 'stor' ? null : patFor(f);
    if (LP.p && typeOf(f.s) === 'stor') { const tz = 0.42 * Math.min(lens.zoom, FABRIC_ZOOM_MAX) * d, ps = tz / s, off = (LP.w || 0) * 0.5 * ps; const M = new DOMMatrix([ps, 0, 0, ps, cx - off, cy - off * 0.17]); try { LP.p.setTransform(M); LP.dp?.setTransform(M); } catch (err) { } R.pattern = LP.p; }
    const ctx = R.ctx;
    try {
      ctx.setTransform(s, 0, 0, s, px / 2 - cx * s, px / 2 - cy * s);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
      R.inLens = true; try { drawScene(e, f); } finally { R.inLens = false; }
      if (LP.p && state.view === 'in') { // bring the yarn relief forward
        const a = product().fabricArea();
        if (a && a.bot - a.top > 2) { ctx.save(); ctx.beginPath(); ctx.rect(a.x0, a.top, a.x1 - a.x0, a.bot - a.top - 16); ctx.clip();
          ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.55; ctx.fillStyle = LP.dp || LP.p; ctx.fillRect(a.x0, a.top, a.x1 - a.x0, a.bot - a.top); ctx.restore(); }
      }
    } finally { R.ctx = keepCtx; R.pattern = keepPat; R.ctx.globalAlpha = 1; R.ctx.globalCompositeOperation = 'source-over'; }
  });
  $('lensZoom').textContent = '×' + (lens.zoom < 10 ? Math.round(lens.zoom * 10) / 10 : Math.round(lens.zoom));
}
export function queueLens() { if (lens.queued) return; lens.queued = true; requestAnimationFrame(() => { lens.queued = false; renderLens(); }); }
export function setLens(on: boolean) {
  lens.on = on; $('lensBtn').setAttribute('aria-pressed', String(on)); $('box').classList.toggle('lens-mode', on);
  setHint(); $('dragHint').hidden = false;
  if (!on) { lens.pos = null; } renderLens();
}
