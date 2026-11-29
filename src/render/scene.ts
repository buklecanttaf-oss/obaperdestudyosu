import { facadeLight } from './room';
import { isSlatLike, typeOf } from '../data/catalog';
/* Draw order: room photo → product (room dimming, sun patch, fabric, rail, headrail, chain).
   In compare mode side B is drawn on its own canvas and copied in right of the split. */
import { R, viewXf } from './context';
import { glState } from './gl';
import { W, H, SCENE, applyMount, frontOf } from '../data/scene';
import { measure, setCam, camOff } from './camera';
import { paintWalls } from './wall';
import { mechLight } from './mechanism';
import { drawValance } from './valance3d';
import { state, withSide } from '../state';
import { sunInfo, photoBlend, blendStats, type Sun } from '../light/sun';
import { fabric, type Fabric } from '../light/fabric';
import { product, PRODUCTS } from '../products';
import { drawRoom, drawFacade } from './room';
import { patFor } from './fabric';
import { lens, renderLens } from './lens';
import { updateText } from '../ui/text';
import { placeSplit } from '../ui/compare';
import { queueHash } from '../share';

/* what is drawn over the photo matches its sharpness and grain (render/camera.ts); not in the magnifier */
function camera(a: string, b: string, t: number) {
  if (R.inLens) { camOff(); return; }
  const k = Math.abs(R.ctx.getTransform().a);
  setCam(measure(R.photos[a], a, k), measure(R.photos[b], b, k), t);
}
/* furniture in front of the window (SCENE.front): the room as drawn so far is kept and put back over the blind there */
const frontC = document.createElement('canvas'), frontX = frontC.getContext('2d') as CanvasRenderingContext2D;
function keepFront() {
  if (!frontOf().length) return false;
  const c = R.ctx.canvas; if (frontC.width !== c.width || frontC.height !== c.height) { frontC.width = c.width; frontC.height = c.height; }
  frontX.clearRect(0, 0, c.width, c.height); frontX.drawImage(c, 0, 0); return true;
}
function putFront() {
  const ctx = R.ctx; ctx.save();
  // only where the blind is (outside it the room's own dimming must stay as drawn)
  ctx.beginPath(); ctx.rect(SCENE.CAS.x0, SCENE.CAS.y0, SCENE.CAS.x1 - SCENE.CAS.x0, SCENE.FAB.bot + 40 - SCENE.CAS.y0); ctx.clip();
  ctx.beginPath();
  for (const p of frontOf()) { for (let i = 0; i < p.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, p[i], p[i + 1]); ctx.closePath(); }
  ctx.clip(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(frontC, 0, 0); ctx.restore();
}
function drawInside(e: Sun, f: Fabric) {
  const pb = photoBlend(e), P = blendStats(pb);
  drawRoom(pb);
  paintWalls(state.wall || null, pb.a, pb.b, pb.t);
  const front = keepFront();
  try { return drawWindow(e, f, pb, P); } finally { if (front) putFront(); }
}
function drawWindow(e: Sun, f: Fabric, pb: ReturnType<typeof photoBlend>, P: ReturnType<typeof blendStats>) {
  camera(pb.a, pb.b, pb.t);
  mechLight.win = Math.min(1, P.sky / 0.68) * P.day; // daylight on the hardware's lower edge
  if (R.bare) { // the same room and hour with nothing on the window: the roller's light with the blind up, its drawing stopped there
    const keep = { blind: state.blind, dual: state.dual }; state.blind = 0; state.dual = false;
    try { return PRODUCTS.stor.drawInside(e, f, pb, P); } finally { Object.assign(state, keep); }
  }
  const r = product().drawInside(e, f, pb, P);
  drawValance(P); // the Ada valance, when chosen, in front of everything
  return r;
}
function drawOutside(e: Sun, f: Fabric) {
  const day = e.dayOut;
  drawFacade(day);
  facadeLight(e, day);
  camera(SCENE.outside.night, SCENE.outside.day, day > 0.001 ? day : 0);
  return product().drawOutside(e, f, day);
}
export function drawScene(e: Sun, f: Fabric): any { return state.view === 'in' ? drawInside(e, f) : drawOutside(e, f); }

const cmpC = document.createElement('canvas'), cmpX = cmpC.getContext('2d') as CanvasRenderingContext2D;
export function render() {
  if (!R.ready) return;
  applyMount(state.win.mount);
  if (!R.cv.clientWidth) return; // studio hidden (intro on screen): nothing to draw, and a 0-px canvas would stall the texture scaling
  glState.uses = 0;
  const cv = R.cv;
  let ctx = R.ctx;
  const e = sunInfo();
  const [va, vd, ve, vf] = viewXf();
  ctx.setTransform(va, 0, 0, vd, ve, vf);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const A = withSide('A', () => { const f = fabric(); R.pattern = typeOf(f.s) !== 'stor' ? null : patFor(f); return { f, r: drawScene(e, f) }; });
  let B = null;
  if (state.cmp) {
    if (cmpC.width !== cv.width || cmpC.height !== cv.height) { cmpC.width = cv.width; cmpC.height = cv.height; }
    const keep = R.ctx; R.ctx = cmpX;
    try { R.ctx.setTransform(va, 0, 0, vd, ve, vf); R.ctx.globalCompositeOperation = 'source-over'; R.ctx.globalAlpha = 1;
      B = withSide('B', () => { const f = fabric(); R.pattern = typeOf(f.s) !== 'stor' ? null : patFor(f); return { f, r: drawScene(e, f) }; }); } finally { R.ctx = keep; }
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
