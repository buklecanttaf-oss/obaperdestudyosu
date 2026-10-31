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
const lensPat: Record<string, { p: CanvasPattern | null; w?: number }> = {};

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
      loadTex(f.c).then(im => { lensPat[id] = { p: lensX.createPattern(f.s.pat ? mirrorTile(im, 1) : seamless(im), 'repeat'), w: f.s.pat ? im.width : 0 }; renderLens(); }).catch(() => { delete lensPat[id]; }); }
    const LP = lensPat[id], keepCtx = R.ctx, keepPat = R.pattern;
    R.ctx = lensX; R.pattern = typeOf(f.s) !== 'stor' ? null : patFor(f);
    if (LP.p && typeOf(f.s) === 'stor') { const tz = 0.42 * lens.zoom * d, ps = tz / s, off = (LP.w || 0) * 0.5 * ps; try { LP.p.setTransform(new DOMMatrix([ps, 0, 0, ps, cx - off, cy - off * 0.17])); } catch (err) { } R.pattern = LP.p; }
    const ctx = R.ctx;
    try {
      ctx.setTransform(s, 0, 0, s, px / 2 - cx * s, px / 2 - cy * s);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
      R.inLens = true; try { drawScene(e, f); } finally { R.inLens = false; }
      if (LP.p && state.view === 'in') { // bring the yarn relief forward
        const a = product().fabricArea();
        if (a && a.bot - a.top > 2) { ctx.save(); ctx.beginPath(); ctx.rect(a.x0, a.top, a.x1 - a.x0, a.bot - a.top - 16); ctx.clip();
          ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.55; ctx.fillStyle = LP.p; ctx.fillRect(a.x0, a.top, a.x1 - a.x0, a.bot - a.top); ctx.restore(); }
      }
    } finally { R.ctx = keepCtx; R.pattern = keepPat; R.ctx.globalAlpha = 1; R.ctx.globalCompositeOperation = 'source-over'; }
  });
  $('lensZoom').textContent = '×' + lens.zoom;
}
export function queueLens() { if (lens.queued) return; lens.queued = true; requestAnimationFrame(() => { lens.queued = false; renderLens(); }); }
export function setLens(on: boolean) {
  lens.on = on; $('lensBtn').setAttribute('aria-pressed', String(on)); $('box').classList.toggle('lens-mode', on);
  setHint(); $('dragHint').hidden = false;
  if (!on) { lens.pos = null; } renderLens();
}
