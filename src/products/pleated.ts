/* Pleated blind (plise): accordion-folded fabric fitted to each glass pane (Oba: on the pane), cordless, moved by
   handles on its top and bottom profiles: top-down / bottom-up. state.ptop = top profile, state.blind = bottom
   profile, both as a share of the pane's height.
   The fabric folds every 15 mm (catalogue). Drawn as alternating faces: faces turned up take the room light from
   above, faces turned down are a little darker; light from the window glows through the cloth (diffuse, the
   cloth's colour). When raised, the folds close up into a pack on the profile.
   Honeycomb (petek, s.cell): the same fitting with a double layer; from the front each 16/25 mm cell shows as one
   soft bulge (lit at the top, shaded at the bottom, a crease between cells). Blackout cells: no light through, the
   room darkens, a thin line of light at the sides.
   From the catalogue: pleat/cell size, weight, thickness. Marked ASSUMPTION: profile sizes, face shading. */
import type { ProductRenderer } from './types';
import { R } from '../render/context';
import { W, H, CAS, FAB, PANES, XPANES, SCENE, metresAt, glass } from '../data/scene';
import { state } from '../state';
import { clamp, css, mix, scale, type RGB } from '../util';
import { sunPatch, wallBounce, shadowBand, glassReflection } from '../render/room';
import { layered } from '../render/layer';
import { mechColor } from '../render/mechanism';
import type { Fabric } from '../light/fabric';

const MM = SCENE.floor.pxPerM / 1000;
const HEAD_MM = 20;   // ASSUMPTION: fixed head profile on the glass bead
const PROF_MM = 16;   // ASSUMPTION: moving top / bottom profile
const MIN_GAP = 0.04; // the two profiles never meet: the folded pack sits between them (share of the pane)

/* window opening height in metres at scene y (same scale as the other blinds' sun patch) */
const mAt = metresAt;

interface PG { x0: number; x1: number; y0: number; y1: number; yt: number; yb: number; ft: number; fb: number; n: number; e: number }
/* one pane's pleat: head at the top of the glass, profiles at ptop / blind */
let PLEAT_MM = 15; // the selected series' fold / cell size (catalogue), set per draw
function paneGeo(r: number[], yMap = (y: number) => y): PG {
  const head = HEAD_MM * MM, P = PROF_MM * MM;
  const y0 = r[1] + head, y1 = r[3], span = y1 - y0;
  const top = clamp(state.ptop, 0, 1 - MIN_GAP), bot = clamp(Math.max(state.blind, top + MIN_GAP), 0, 1);
  const yt = y0 + top * span, yb = y0 + bot * span;
  const ft = yt + P, fb = Math.max(ft + 0.5, yb - P);
  const n = Math.max(2, Math.round(span / (PLEAT_MM * MM))); // faces (cells) of the fully let down cloth
  return { x0: r[0], x1: r[2], y0: yMap(y0), y1: yMap(y1), yt: yMap(yt), yb: yMap(yb), ft: yMap(ft), fb: yMap(fb), n, e: (yMap(fb) - yMap(ft)) / n };
}
/* share of the glass the cloth covers */
const covered = () => { const g = paneGeo(PANES[0]); return clamp((g.yb - g.yt) / (g.y1 - g.y0)); };

interface Look { mul: RGB; up: number; down: number; glow: number; glowCol: RGB }
/* the profiles (head, top, bottom): extruded aluminium in the chosen colour, lit like the wall */
function profile(x0: number, x1: number, y: number, h: number, L: Look, handle: boolean) {
  const ctx = R.ctx, mc = mechColor(), c = [mc[0] * L.mul[0], mc[1] * L.mul[1], mc[2] * L.mul[2]];
  ctx.fillStyle = css(c); ctx.fillRect(x0, y, x1 - x0, h);
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.30)');
  ctx.fillStyle = g; ctx.fillRect(x0, y, x1 - x0, h);
  if (handle) { // a small moulded grip in the middle of the moving profile
    const hw = 34 * MM, cx = (x0 + x1) / 2;
    ctx.fillStyle = css(scale(c, 0.72)); ctx.fillRect(cx - hw / 2, y + h * 0.25, hw, h * 0.5);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(cx - hw / 2, y + h * 0.25, hw, 0.6);
  }
}
/* the folded cloth between the profiles: alternating faces, crease lines; averaged when folds are sub-pixel */
function cloth(f: Fabric, g: PG, L: Look, overGlass: boolean) {
  const ctx = R.ctx, k = Math.abs(ctx.getTransform().d), base = f.c.rgb, x0 = g.x0, wd = g.x1 - g.x0;
  const col = (s: number) => [base[0] * L.mul[0] * s, base[1] * L.mul[1] * s, base[2] * L.mul[2] * s] as RGB;
  // an opaque base first: the fold bands below meet at fractional pixels, and two half-covered edges would let the
  // photo show through as fine lines
  ctx.fillStyle = css(col((L.up + L.down) / 2)); ctx.fillRect(x0, g.ft, wd, g.fb - g.ft);
  if (g.e * k < 1.4) { // folds packed tighter than the pixels: their average, with a faint fold texture
    ctx.fillStyle = css(col((L.up + L.down) / 2)); ctx.fillRect(x0, g.ft, wd, g.fb - g.ft);
    ctx.fillStyle = 'rgba(0,0,0,.10)'; for (let y = g.ft; y < g.fb; y += Math.max(g.e * 2, 1.2 / k)) ctx.fillRect(x0, y, wd, 0.5 / k);
  } else if (f.s.cell) { // honeycomb: one soft bulge per cell, a crease between cells
    for (let i = 0; i < g.n; i++) {
      const y = g.ft + i * g.e, gr = ctx.createLinearGradient(0, y, 0, y + g.e);
      gr.addColorStop(0, css(col(L.up * 1.04))); gr.addColorStop(0.45, css(col((L.up + L.down) / 2 + 0.04))); gr.addColorStop(1, css(col(L.down * 0.96)));
      ctx.fillStyle = gr; ctx.fillRect(x0, y, wd, g.e + 0.05);
      if (i) { ctx.fillStyle = 'rgba(0,0,0,.20)'; ctx.fillRect(x0, y - 0.35, wd, 0.7); }
    }
  } else {
    for (let i = 0; i < g.n; i++) {
      const y = g.ft + i * g.e;
      ctx.fillStyle = css(col(i % 2 ? L.down : L.up)); ctx.fillRect(x0, y, wd, g.e + 0.05);
    }
    // creases: the folds towards the room catch a thin highlight, the folds away from it a thin shadow
    for (let i = 1; i < g.n; i++) {
      const y = g.ft + i * g.e;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'; ctx.fillRect(x0, y - 0.3, wd, 0.6);
    }
  }
  // light from the window glows through the cloth in front of the glass, in its colour
  if (overGlass && L.glow > 0.004) {
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = css(L.glowCol, L.glow); ctx.fillRect(x0, g.ft, wd, g.fb - g.ft);
    ctx.globalCompositeOperation = 'source-over';
  }
  // side edges: the tension cords and a faint shade where the cloth meets the frame
  ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(x0, g.ft, 2.5, g.fb - g.ft); ctx.fillRect(x0 + wd - 2.5, g.ft, 2.5, g.fb - g.ft);
  ctx.fillStyle = css(scale([226, 226, 222], L.mul[1]), 0.5); ctx.fillRect(x0 + 5, g.y0, 0.7, g.y1 - g.y0); ctx.fillRect(x0 + wd - 5.7, g.y0, 0.7, g.y1 - g.y0);
}

export const pleated: ProductRenderer = {
  id: 'plise',
  controls: ['mcol', 'ptop', 'blind'],

  drawInside(e, f, pb, P) {
    PLEAT_MM = f.s.pleat || 15;
    const ctx = R.ctx, tint = P.roomRGB, cov = covered(), G = PANES.map(r => paneGeo(r));
    // room dims as the glass is covered in daylight (a blackout honeycomb as much as a blackout roller)
    const dim = f.blackout ? cov * P.day * 0.62 : cov * (1 - Math.min(1, f.Tv * 2.4)) * P.day * 0.38;
    if (dim > 0.004) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const g of G) { if (g.yt > g.y0) ctx.rect(g.x0, g.y0, g.x1 - g.x0, g.yt - g.y0); if (g.y1 > g.yb) ctx.rect(g.x0, g.yb, g.x1 - g.x0, g.y1 - g.yb); }
      ctx.clip('evenodd'); ctx.fillStyle = `rgba(12,10,8,${dim})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    // sun: freely through the open parts of the glass, softened and coloured through the cloth
    const g0 = G[0], a = 0.85 * e.direct * P.day, GL = glass(), hi = (y: number) => clamp(mAt(y), GL.lo, GL.hi);
    sunPatch(e, hi(g0.yt), hi(g0.y0), e.sunCol, a);
    sunPatch(e, hi(g0.y1), hi(g0.yb), e.sunCol, a);
    sunPatch(e, hi(g0.yb), hi(g0.yt), mix(e.sunCol, f.c.rgb, 0.4), a * clamp(f.Tv * 2.2));
    // front light from the room, applied once (CLAUDE.md §4.6 rule 1)
    const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], ch = tint.map(v => 1 + (v / tl - 1) * 0.45);
    const lvl = clamp(Math.pow(P.room / 0.655, 0.6) * (1 - dim * 0.5), 0.3, 1.05) * 0.88, skyN = clamp(P.sky / 0.68);
    const L: Look = { mul: ch.map(v => v * lvl) as RGB, up: 1.02, down: 0.80 + 0.08 * P.lamp,
      glow: f.blackout ? 0 : clamp((0.62 * skyN + e.direct * 0.3 * P.day) * (f.gk ?? 1) * 0.55), glowCol: f.c.rgb };
    layered(PANES[0][0] - 10, PANES[0][1] - 10, PANES[PANES.length - 1][2] + 10, PANES[0][3] + 10, () => {
      for (const g of G) {
        cloth(f, g, L, true);
        profile(g.x0, g.x1, g.y0 - HEAD_MM * MM, HEAD_MM * MM, L, false);
        profile(g.x0, g.x1, g.yt, PROF_MM * MM, L, true);
        profile(g.x0, g.x1, g.yb - PROF_MM * MM, PROF_MM * MM, L, true);
        shadowBand(g.x0, g.x1, g.yt + PROF_MM * MM, 10, 0.14 * (1 - dim * 0.5)); // A6: under the top profile
        if (f.blackout && P.day > 0.05) { // blackout: daylight shows only as a thin line where the cloth meets the frame
          ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,246,228,${0.35 * skyN * P.day})`;
          ctx.fillRect(g.x0, g.ft, 1.6, g.fb - g.ft); ctx.fillRect(g.x1 - 1.6, g.ft, 1.6, g.fb - g.ft); ctx.globalCompositeOperation = 'source-over';
        }
      }
    });
    wallBounce(f.c.rgb, e.direct * P.day * clamp(f.Tv * 2.2) * cov); // A6
    return { P, pb };
  },

  drawOutside(e, f, day) {
    PLEAT_MM = f.s.pleat || 15;
    const ctx = R.ctx, P0 = PANES[0], X0 = XPANES[0], cov = covered();
    const yMap = (y: number) => X0[1] + (y - P0[1]) / (P0[3] - P0[1]) * (X0[3] - X0[1]);
    const G = XPANES.map((xr, i) => { const g = paneGeo(PANES[i], yMap); return { ...g, x0: xr[0], x1: xr[2] }; });
    const Iin = (1 - day) * 0.88 + 0.15 * day;
    const seeIn = clamp((1 - cov) * Iin / (Iin + 0.6 * day + 0.02));
    ctx.save(); ctx.beginPath(); for (const r of XPANES) ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); ctx.clip();
    const out = mix([60, 56, 62], [205, 205, 212], day).map(v => clamp(v * 1.2, 0, 255) / 255 * (1 - 0.22 * day)) as RGB;
    // at night the lit room glows warm through the cloth; it hides people (diffuse), like a plain roller fabric
    const L: Look = { mul: out, up: 1, down: 0.86, glow: f.blackout ? 0 : clamp((1 - day) * 0.75 * (f.gk ?? 1)), glowCol: mix(f.c.rgb, [255, 205, 150], 0.35) };
    layered(XPANES[0][0] - 4, X0[1] - 30, XPANES[XPANES.length - 1][2] + 4, X0[3] + 4, () => {
      for (const g of G) { cloth(f, g, L, true); profile(g.x0, g.x1, g.yt, PROF_MM * MM * 0.8, L, false); profile(g.x0, g.x1, g.yb - PROF_MM * MM * 0.8, PROF_MM * MM * 0.8, L, false); }
    });
    // a blackout fitted on the glass is still a few millimetres short of the frame: thin warm slits down both sides at night
    if (f.blackout && day < 0.6) {
      ctx.globalCompositeOperation = 'screen'; const a = (1 - day / 0.6) * 0.5, w = 12;
      for (const g of G) for (const [xe, dir] of [[g.x0, 1], [g.x1, -1]] as [number, number][]) {
        const gr = ctx.createLinearGradient(xe, 0, xe + dir * w, 0); gr.addColorStop(0, `rgba(255,205,150,${a})`); gr.addColorStop(1, 'rgba(255,205,150,0)');
        ctx.fillStyle = gr; ctx.fillRect(Math.min(xe, xe + dir * w), g.yt, w, g.yb - g.yt); }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (day > 0.02) glassReflection(day);
    ctx.restore();
    const shut = cov * (f.blackout ? 1 : 0.5); // a closed blackout puts the room's light out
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

  lightThrough(f) { PLEAT_MM = f.s.pleat || 15; const c = covered(); return (1 - c) + c * f.Tv; },
  fabricArea() { return null; },
  /* dragging on the window moves the nearer profile (top or bottom) */
  dragTo(y) {
    const g = paneGeo(PANES[0]), fr = clamp((y - g.y0) / (g.y1 - g.y0));
    if (Math.abs(fr - state.ptop) < Math.abs(fr - state.blind)) state.ptop = clamp(Math.min(fr, state.blind - MIN_GAP), 0, 1 - MIN_GAP);
    else state.blind = clamp(Math.max(fr, state.ptop + MIN_GAP));
  },
};
