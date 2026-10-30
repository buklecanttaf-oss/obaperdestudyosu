import { isSlatLike } from '../data/catalog';
/* Draw order: room photo → product (room dimming, sun patch, fabric, rail, headrail, chain).
   In compare mode side B is drawn on its own canvas and copied in right of the split. */
import { R } from './context';
import { glState } from './gl';
import { W, H } from '../data/scene';
import { state, withSide } from '../state';
import { sunInfo, photoBlend, blendStats, type Sun } from '../light/sun';
import { fabric, type Fabric } from '../light/fabric';
import { product } from '../products';
import { drawRoom, drawFacade } from './room';
import { patFor } from './fabric';
import { lens, renderLens } from './lens';
import { updateText } from '../ui/text';
import { placeSplit } from '../ui/compare';
import { queueHash } from '../share';

function drawInside(e: Sun, f: Fabric) {
  const pb = photoBlend(e), P = blendStats(pb);
  drawRoom(pb);
  return product().drawInside(e, f, pb, P);
}
function drawOutside(e: Sun, f: Fabric) {
  const day = e.dayOut;
  drawFacade(day);
  return product().drawOutside(e, f, day);
}
export function drawScene(e: Sun, f: Fabric): any { return state.view === 'in' ? drawInside(e, f) : drawOutside(e, f); }

const cmpC = document.createElement('canvas'), cmpX = cmpC.getContext('2d') as CanvasRenderingContext2D;
export function render() {
  if (!R.ready) return;
  glState.uses = 0;
  const cv = R.cv;
  let ctx = R.ctx;
  const e = sunInfo();
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const A = withSide('A', () => { const f = fabric(); R.pattern = isSlatLike(f.model) ? null : patFor(f); return { f, r: drawScene(e, f) }; });
  let B = null;
  if (state.cmp) {
    if (cmpC.width !== cv.width || cmpC.height !== cv.height) { cmpC.width = cv.width; cmpC.height = cv.height; }
    const keep = R.ctx; R.ctx = cmpX;
    try { R.ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); R.ctx.globalCompositeOperation = 'source-over'; R.ctx.globalAlpha = 1;
      B = withSide('B', () => { const f = fabric(); R.pattern = isSlatLike(f.model) ? null : patFor(f); return { f, r: drawScene(e, f) }; }); } finally { R.ctx = keep; }
    ctx = R.ctx;
    const sx = Math.round(state.split * cv.width);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(cmpC, sx, 0, cv.width - sx, cv.height, sx, 0, cv.width - sx, cv.height); ctx.restore();
  }
  updateText(e, A.f, A.r, B && B.f);
  placeSplit();
  if (lens.on) renderLens();
  queueHash();
}
