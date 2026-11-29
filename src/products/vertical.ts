/* Vertical blind (dikey perde): 89 mm PVC louvers hanging from an open rail, turned on their vertical axis by
   state.tilt and drawn to one side (state.vside) into a stack. Always an open rail, no cassette (Oba).
   A louver of width w turned by t, at azimuth ψ from the camera, shows a band w·sin(ψ − t)/cos ψ wide; the gaps
   show the photo behind. Louvers are ≈35 scene px apart, wide enough to draw directly (no supersampling).
   From Oba: louver width 89 mm, open rail, one-sided stack. Marked ASSUMPTION: everything else. */
import { valanceOn } from '../render/valance3d';
import type { ProductRenderer } from './types';
import { R } from '../render/context';
import { W, H, FAB, CAS, PANES, XPANES, SCENE, glass } from '../data/scene';
import { state, motorOn } from '../state';
import { clamp, css, mix, scale, type RGB } from '../util';
import { sunRects, wallBounce, shadowBand, glassReflection } from '../render/room';
import { layered } from '../render/layer';
import { slatPattern } from '../render/slatTexture';
import { mechColor, drawMotorHead } from '../render/mechanism';
import { LOUVER_PITCH_RATIO, openAt, rad } from '../light/slats';
import type { Fabric } from '../light/fabric';
import type { Series } from '../data/catalog';

const PXM = SCENE.floor.pxPerM, MM = PXM / 1000;
const RAIL_MM = 35;          // ASSUMPTION: open rail profile height
const CARRIER_MM = 14;       // ASSUMPTION: carrier/hook between rail and louver
export const STACK_MM = 12;         // ASSUMPTION: one louver turned and packed in the stack, with its carrier
const EDGE_MM = 1.2;         // ASSUMPTION: visible PVC edge

interface Geo { w: number; p: number; t: number; top: number; bot: number; n: number; ns: number; pe: number;
  xs: number[]; stack: [number, number]; lead: number; left: boolean }
/* c = how far the blind is drawn across (0 = all in the stack, 1 = closed over the whole width) */
function geom(s: Series, c: number): Geo {
  const w = (s.slat || 89) * MM, p = w * LOUVER_PITCH_RATIO, t = STACK_MM * MM, left = state.vside !== 'sag';
  const top = CAS.y0 + (RAIL_MM + CARRIER_MM) * MM, bot = FAB.bot, span = FAB.x1 - FAB.x0;
  const n = Math.max(1, Math.floor(span / p));
  const travel = n * t + c * (n * p - n * t);                      // from the stack side to the leading louver
  const ns = clamp(Math.floor((travel - n * t) / (p - t) + 1e-6), 0, n); // louvers spread out
  const stackW = (n - ns) * t, pe = ns ? (travel - stackW) / ns : p;
  const from = (d: number) => left ? FAB.x0 + d : FAB.x1 - d;      // distance from the stack side → scene x
  const xs: number[] = []; for (let i = 0; i < ns; i++) xs.push(from(stackW + (i + 0.5) * pe));
  const sa = from(0), sb = from(stackW);
  return { w, p, t, top, bot, n, ns, pe, xs, stack: [Math.min(sa, sb), Math.max(sa, sb)], lead: from(travel), left };
}

interface Look { mul: RGB; near: number; far: number; sky: number; edge: number; night: boolean }
const lit = (L: Look, k: number): RGB => [clamp(L.mul[0] * k, 0, 1), clamp(L.mul[1] * k, 0, 1), clamp(L.mul[2] * k, 0, 1)];

/* one louver face: texture turned upright and foreshortened across, lit once, then its profile shading */
function face(ctx: CanvasRenderingContext2D, f: Fabric, pat: ReturnType<typeof slatPattern>, x: number, wd: number, y0: number, y1: number, full: number, mul: RGB, sky: number, mirror: boolean) {
  if (wd <= 0.05) return;
  const fsh = Math.max(0.02, wd / full);
  if (pat) { try { pat.q.setTransform(new DOMMatrix([0, 1, mirror ? -fsh : fsh, 0, mirror ? x + wd : x, 0]).multiply(pat.base)); } catch (err) { } ctx.fillStyle = pat.q; }
  else ctx.fillStyle = css(f.c.rgb);
  ctx.fillRect(x, y0, wd, y1 - y0);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = css([255 * mul[0], 255 * mul[1], 255 * mul[2]]); ctx.fillRect(x, y0, wd, y1 - y0);
  if (sky > 0.004) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = css(f.c.rgb, sky); ctx.fillRect(x, y0, wd, y1 - y0); }
  ctx.globalCompositeOperation = 'source-over';
  // embossed motif (Desenli, Fırça desenli): the relief over the louver's own tone
  if (pat?.rq) { try { pat.rq.setTransform(new DOMMatrix([0, 1, mirror ? -fsh : fsh, 0, mirror ? x + wd : x, 0]).multiply(pat.base)); } catch (err) { }
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.6; ctx.fillStyle = pat.rq; ctx.fillRect(x, y0, wd, y1 - y0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  // cross-section, lit from the room side: a curved (bombeli) louver rolls the light like a shallow cylinder — bright along one side,
  // shaded along the other; a flat one only darkens a little at its far edge; a grooved (oluklu) one shows its flutes as fine
  // light/dark ribs. Stronger than before: at room distance the series must be told apart (user)
  const prof = f.s.profile, a = mirror ? x + wd : x, b = mirror ? x : x + wd, g = ctx.createLinearGradient(a, 0, b, 0);
  if (prof === 'curved') { g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(0.3, 'rgba(255,255,255,.08)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.36)'); }
  else { g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.1)'); }
  ctx.fillStyle = g; ctx.fillRect(x, y0, wd, y1 - y0);
  if (prof === 'grooved' && wd > 2) { // ASSUMPTION: 6 flutes across the 89 mm louver
    const lw = Math.max(0.5, wd / 30);
    for (let k = 1; k < 7; k++) { const gx = mirror ? x + wd - wd * k / 7 : x + wd * k / 7;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(gx - lw, y0, lw, y1 - y0); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(gx, y0, lw, y1 - y0); }
  }
}

function drawLouvers(f: Fabric, G: Geo, L: Look, psiOf: (x: number) => number, yMap: (y: number) => number, outside: boolean) {
  const ctx = R.ctx, T = ctx.getTransform();
  // texture length runs down the louver: prefilter for the vertical (length) and horizontal (across) device scale
  const pat = slatPattern(f.s, f.c, Math.abs(T.d), Math.abs(T.a));
  const tt = (outside ? -1 : 1) * rad(state.tilt), y0 = yMap(G.top), y1 = yMap(G.bot), full = G.w;
  // carriers under the rail
  if (!outside) { ctx.fillStyle = css(scale(mechColor(), 0.55 * L.mul[1]), 0.9); for (const xc of G.xs) ctx.fillRect(xc - 3, yMap(CAS.y0 + RAIL_MM * MM) - 1, 6, y0 - yMap(CAS.y0 + RAIL_MM * MM) + 2); }
  // stacked louvers: packed edge to edge, their faces turned towards the side
  const [sa, sb] = G.stack;
  if (sb - sa > 0.3) {
    const psi = psiOf((sa + sb) / 2), extra = G.w * Math.abs(Math.sin(psi)) * 0.6, xa = G.left ? sa : sa - extra, wd = sb - sa + extra;
    face(ctx, f, pat, xa, wd, y0, y1, full, lit(L, L.near * 0.92), 0, false);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; const step = Math.max(G.t, 0.6);
    for (let x = xa + step * 0.7; x < xa + wd; x += step) ctx.fillRect(x, y0, step * 0.28, y1 - y0);
  }
  // spread louvers, back to front where they overlap
  const order = G.xs.map((_, i) => i); if ((tt > 0) === G.left) order.reverse();
  let closed = G.xs.length > 1;
  for (const i of order) {
    const xc = G.xs[i], psi = psiOf(xc);
    const h = G.w * Math.sin(psi - tt) / Math.cos(psi), wd = Math.abs(h), xa = xc - wd / 2;
    if (wd < G.pe * 0.98) closed = false;
    const near = h > 0;
    face(ctx, f, pat, xa, wd, y0, y1, full, lit(L, near ? L.near : L.far), L.sky * (near ? 1 : 0.4), h < 0);
    ctx.fillStyle = css(scale(f.c.rgb, Math.min(1.1, L.edge)), 0.8); ctx.fillRect(h > 0 ? xa : xa + wd - EDGE_MM * MM, y0, Math.max(EDGE_MM * MM, 0.4), y1 - y0);
    ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(xa, y1 - 22, wd, 22); // weight pocket at the foot
  }
  // closed: thin lines of light where neighbouring louvers meet
  if (closed && L.sky > 0.01) {
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = css(L.night ? [255, 205, 150] : [255, 246, 228], Math.min(0.5, L.sky * 1.6));
    for (let i = 0; i < G.xs.length - 1; i++) ctx.fillRect((G.xs[i] + G.xs[i + 1]) / 2 - 0.35, y0, 0.7, y1 - y0);
    ctx.globalCompositeOperation = 'source-over';
  }
  // bottom chain linking the louvers
  if (G.xs.length > 1) {
    const yc = y1 - 14, xa = Math.min(...G.xs), xb = Math.max(...G.xs), col = scale(mix(f.c.rgb, [225, 225, 222], 0.5), L.mul[1]);
    ctx.fillStyle = css(scale(col, 0.75), 0.85); ctx.fillRect(xa, yc - 0.5, xb - xa, 1);
    ctx.fillStyle = css(col, 0.9); for (let x = xa; x <= xb; x += 5) { ctx.beginPath(); ctx.arc(x, yc, 1.3, 0, Math.PI * 2); ctx.fill(); }
  }
}

/* open rail in the mechanism colour, lit like the wall (light once) */
function drawRail(L: Look) {
  const ctx = R.ctx, y = CAS.y0, h = RAIL_MM * MM, x0 = FAB.x0 - 10, wd = FAB.x1 - FAB.x0 + 20, mc = mechColor();
  const sh = ctx.createLinearGradient(0, y + h, 0, y + h + 14); sh.addColorStop(0, 'rgba(0,0,0,.18)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(x0 + 4, y + h, wd - 8, 14);
  ctx.fillStyle = css([mc[0] * L.mul[0], mc[1] * L.mul[1], mc[2] * L.mul[2]]); ctx.fillRect(x0, y, wd, h);
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.25, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
  ctx.fillStyle = g; ctx.fillRect(x0, y, wd, h);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x0 + 8, y + h - 2.5, wd - 16, 1.2); // slot the carriers run in
  ctx.fillStyle = css([mc[0] * L.mul[0] * 0.8, mc[1] * L.mul[1] * 0.8, mc[2] * L.mul[2] * 0.8]); ctx.fillRect(x0, y, 8, h); ctx.fillRect(x0 + wd - 8, y, 8, h);
}

/* control chain (tilt) and cord (traverse) at the stack-side end of the rail, drawn a little heavier than life */
function drawControls(f: Fabric, G: Geo, L: Look) {
  const ctx = R.ctx, cx = G.left ? FAB.x0 - 2 : FAB.x1 + 2, top = CAS.y0 + RAIL_MM * MM, bot = top + (FAB.bot - top) * 0.62;
  const col = scale([236, 236, 232], L.mul[1]);
  // cord
  ctx.lineCap = 'round'; ctx.strokeStyle = css(scale(col, 0.75)); ctx.lineWidth = 3.5 * MM;
  ctx.beginPath(); ctx.moveTo(cx + (G.left ? 6 : -6), top); ctx.lineTo(cx + (G.left ? 6 : -6), bot + 30); ctx.stroke();
  ctx.fillStyle = css(scale(col, 0.85)); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx + (G.left ? 6 : -6) - 3, bot + 30, 6, 17, 2.5) : ctx.rect(cx + (G.left ? 6 : -6) - 3, bot + 30, 6, 17); ctx.fill(); // ≈14 × 40 mm weight
  // bead chain loop at real size: 4.5 mm plastic beads every 6 mm, strands ≈14 mm apart
  const r = 4.5 / 2 * MM, step = 6 * MM, pts: number[][] = [];
  for (const dx of [-3, 3]) for (let y = top; y <= bot; y += step) pts.push([cx + dx, y]);
  for (let i = 1; i < 6; i++) { const a = Math.PI - Math.PI * i / 6; pts.push([cx + 3 * Math.cos(a), bot + 3 * Math.sin(a)]); }
  ctx.fillStyle = css(scale(col, 0.5), 0.75); ctx.beginPath(); for (const [x, y] of pts) { ctx.moveTo(x + 0.3 + r, y + 0.35); ctx.arc(x + 0.3, y + 0.35, r * 1.08, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = css(col); ctx.beginPath(); for (const [x, y] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = css(scale(col, 1.2), 0.9); ctx.beginPath(); for (const [x, y] of pts) { ctx.moveTo(x - r * 0.3 + r * 0.38, y - r * 0.35); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, Math.PI * 2); } ctx.fill();
}

const roomPsi = (x: number) => Math.atan2(x - SCENE.floor.cx, PXM * SCENE.floor.Z0); // azimuth of a louver from the camera
const Xm = (x: number) => (x - SCENE.floor.cx) / PXM; // metres across the window (centre = 0)

export const vertical: ProductRenderer = {
  id: 'dikey',
  controls: () => ['mcol', 'vside', 'motor', ...(state.motor ? ['remote'] : []), 'blind', 'tilt'],

  drawInside(e, f, pb, P) {
    const ctx = R.ctx, c = state.blind, G = geom(f.s, c), tint = P.roomRGB;
    // room dims as the louvers close over the window in daylight
    const covered = clamp((G.left ? G.lead - PANES[0][0] : PANES[PANES.length - 1][2] - G.lead) / (PANES[PANES.length - 1][2] - PANES[0][0]));
    const dim = covered * (1 - Math.min(1, f.Tv * 2.4)) * P.day * 0.38;
    if (dim > 0.004) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const r of PANES) { const a = G.left ? Math.max(r[0], G.lead) : r[0], b = G.left ? r[2] : Math.min(r[2], G.lead); if (b > a) ctx.rect(a, r[1], b - a, r[3] - r[1]); }
      ctx.clip('evenodd'); ctx.fillStyle = `rgba(12,10,8,${dim})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    // sun: freely where no louver hangs, in vertical stripes between spread louvers, not through the stack
    const GL = glass(), rects: number[][] = [], h1 = GL.lo, h2 = GL.hi, edge = [Xm(FAB.x0), Xm(FAB.x1)];
    if (G.left) { if (Xm(G.lead) < GL.x1) rects.push([Math.max(GL.x0, Xm(G.lead)), GL.x1, h1, h2]); }
    else if (Xm(G.lead) > GL.x0) rects.push([GL.x0, Math.min(GL.x1, Xm(G.lead)), h1, h2]);
    const os = openAt(rad(clamp(e.rel, -85, 85)), rad(state.tilt), 1 / LOUVER_PITCH_RATIO);
    if (os > 0.01) for (const xc of G.xs) { const a = Xm(xc - G.pe / 2), b = a + os * G.pe / PXM; rects.push([Math.max(edge[0], a), Math.min(edge[1], b), h1, h2]); }
    sunRects(e, rects, mix(e.sunCol, f.c.rgb, 0.1), 0.85 * e.direct * P.day);
    // front light from the room, applied once (CLAUDE.md §4.6 rule 1)
    const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], ch = tint.map(v => 1 + (v / tl - 1) * 0.45);
    const lvl = clamp(Math.pow(P.room / 0.655, 0.6) * (1 - dim * 0.5), 0.3, 1.05) * 0.88;
    const skyN = clamp(P.sky / 0.68);
    const L: Look = { mul: ch.map(v => v * lvl) as RGB, near: 1, far: 0.8 + 0.1 * P.lamp, sky: 0.12 * skyN * P.day, edge: lvl * 1.05, night: P.day < 0.12 };
    // louvers, rail and chain as one layer, matched to the photo's softness and grain (camera, REALISM.md A3)
    layered(FAB.x0 - 40, CAS.y0 - 10, FAB.x1 + 40, FAB.bot + 10, () => {
      drawLouvers(f, G, L, roomPsi, y => y, false);
      shadowBand(Math.min(...G.xs, G.stack[0]) - 20, Math.max(...G.xs, G.stack[1]) + 20, CAS.y0 + RAIL_MM * MM, 18, 0.15 * (1 - dim * 0.5)); // A6: the rail shades the louvers' tops
      // behind the Ada valance the rail (and a motor head) is hidden: it starts higher than the valance and showed as a line over it
      if (!valanceOn()) drawRail(L);
      if (motorOn()) { if (!valanceOn()) drawMotorHead(G.left ? FAB.x0 - 10 : FAB.x1 + 10, CAS.y0, RAIL_MM * MM, mechColor().map((v, i) => v * L.mul[i]) as RGB, G.left); } else drawControls(f, G, L);
    });
    wallBounce(f.c.rgb, e.direct * P.day * clamp(f.Tv * 1.6) * covered); // A6
    return { P, pb };
  },

  drawOutside(e, f, day) {
    const ctx = R.ctx, G = geom(f.s, state.blind), P0 = PANES[0], X0 = XPANES[0];
    const yMap = (y: number) => X0[1] + (y - P0[1]) / (P0[3] - P0[1]) * (X0[3] - X0[1]);
    const covered = clamp((G.left ? G.lead - PANES[0][0] : PANES[PANES.length - 1][2] - G.lead) / (PANES[PANES.length - 1][2] - PANES[0][0]));
    const Iin = (1 - day) * 0.88 + 0.15 * day;
    const seeIn = clamp((covered * (f.open0 ?? 0) + (1 - covered)) * Iin / (Iin + 0.6 * day + 0.02));
    ctx.save(); ctx.beginPath(); for (const r of XPANES) ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); ctx.clip();
    const out = mix([60, 56, 62], [205, 205, 212], day).map(v => clamp(v * 1.2, 0, 255) / 255 * (1 - 0.22 * day)) as RGB;
    const L: Look = { mul: out, near: 1, far: 0.82, sky: (1 - day) * 0.18 * (1 - (f.open0 ?? 0)), edge: out[1], night: day < 0.5 };
    layered(XPANES[0][0] - 4, XPANES[0][1] - 4, XPANES[XPANES.length - 1][2] + 4, XPANES[0][3] + 4, () => drawLouvers(f, G, L, () => 0, yMap, true));
    if (day > 0.02) glassReflection(day);
    ctx.restore();
    // closed at night: less warm light spills onto the facade
    const shut = covered * (1 - (f.open0 ?? 0)) * 0.6;
    if (day < 0.9 && shut > 0.05) {
      const a = 0.95 * (1 - day) * shut, Gf = SCENE.facadeGlow;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(XPANES[0][0], XPANES[0][1], XPANES[XPANES.length - 1][2] - XPANES[0][0], XPANES[0][3] - XPANES[0][1]); ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'multiply';
      const rg = ctx.createRadialGradient(Gf.x, Gf.y0, Gf.r0, Gf.x, Gf.y1, Gf.r1);
      rg.addColorStop(0, css([255 - 150 * a, 255 - 140 * a, 255 - 110 * a])); rg.addColorStop(1, 'rgb(255,255,255)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    return { Iin, seeIn };
  },

  lightThrough(f) { return (1 - state.blind) + state.blind * f.Tv; },
  fabricArea() { return null; },
  /* dragging across the window draws the louvers out from the stack side */
  dragTo(y, x) { if (x === undefined) return; state.blind = clamp(state.vside === 'sag' ? (FAB.x1 - x) / (FAB.x1 - FAB.x0) : (x - FAB.x0) / (FAB.x1 - FAB.x0)); },
};
