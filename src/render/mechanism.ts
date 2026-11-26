/* Headrail (cassette or open roll with brackets) and bottom rail: powder-coated / anodised aluminium,
   lit like the white wall in the photo (mixTint), never drawn as pure white or pure colour. */
import { R } from './context';
import { state, motorOn, dualOn } from '../state';
import { CAS, FAB, SCENE } from '../data/scene';
import { MECH_COLORS, CASSETTES, DUAL_CASSETTE, BLIND_CASSETTE, BOTTOM_BARS, VERTICAL_RAIL_COLORS, SIDE_CAP_COLORS, type Cassette } from '../data/options';
import { SERIES, typeOf } from '../data/catalog';
import { css, scale, hex, type RGB } from '../util';
import { fabric } from '../light/fabric';

export function mechColor() { return hex(MECH_COLORS[state.mcol].hex); }
/* the cassette on screen: the roller's chosen model, the double cassette for the double blind, and the large square one for the
   venetian blind (its headrail is not in the catalogue) */
export function activeCassette(): Cassette {
  if (typeOf(SERIES[state.series]) !== 'stor') return BLIND_CASSETTE;
  return dualOn() ? DUAL_CASSETTE : CASSETTES.find(k => k.id === state.kasa) || CASSETTES[0];
}
export const activeBar = () => BOTTOM_BARS.find(b => b.id === state.etek) || BOTTOM_BARS[0];
/* colours the catalogue offers for what is on screen (indices into MECH_COLORS) */
export function mechChoices(): number[] {
  const type = typeOf(SERIES[state.series]);
  const ids = type === 'dikey' ? VERTICAL_RAIL_COLORS : type === 'stor' && state.mech !== 'kaset' ? (state.kapak ? SIDE_CAP_COLORS : activeBar().colors) : activeCassette().colors;
  return ids.map(id => MECH_COLORS.findIndex(m => m.id === id)).filter(i => i >= 0); // in the catalogue's order
}
/* keep the colour when the new model has it, else the nearest one it offers */
export function fitMcol() {
  const ok = mechChoices(); if (ok.includes(state.mcol)) return;
  const c = hex(MECH_COLORS[state.mcol].hex), d = (i: number) => { const h = hex(MECH_COLORS[i].hex); return (h[0] - c[0]) ** 2 + (h[1] - c[1]) ** 2 + (h[2] - c[2]) ** 2; };
  state.mcol = ok.reduce((a, b) => d(b) < d(a) ? b : a, ok[0]);
}
function mechMat(col = state.mcol) { const c = hex(MECH_COLORS[col].hex); return { col: c, light: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 190 }; }
/* a material reads at the brightness the white wall shows in the photo (white wall ≈ white profile). The eye adapts
   to dim and warm light just as for the fabric (CLAUDE.md §4.6 rule 1): the level is compressed (power 0.6) and only
   45 % of the colour cast is kept, so a white cassette stays a white cassette at night instead of taking the lamp's
   orange or the dusk's violet. */
export function mixTint(col: RGB, tint: RGB, k: number): RGB {
  const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], lvl = Math.pow(tl / 212, 0.6);
  return [0, 1, 2].map(i => col[i] * (1 + (tint[i] / tl - 1) * 0.45) * lvl * k);
}
/* daylight from the window reaching the hardware (0 at night): the products set it before drawing. The lower edge of a
   headrail faces the glass and catches it; the room light alone leaves it in shade. */
export const mechLight = { win: 0 };
/* one aluminium extrusion seen from the room, shaded by its cross-section (Oba catalogue drawings):
   kare  – closed square cassette: a flat front face, crisp top and bottom corners
   oval  – closed rounded cassette: the front bulges out, so the light runs across it (facing up at the top, down at the bottom)
   tube  – round bottom bar: a small cylinder
   bar   – flat bottom bar: a narrow upright strip */
type Shape = 'kare' | 'oval' | 'tube' | 'bar';
const SHADE: Record<Shape, [number, number][]> = {
  kare: [[0, 1.0], [0.06, 1.03], [0.5, 0.98], [0.9, 0.93], [1, 0.86]],
  oval: [[0, 0.74], [0.12, 0.95], [0.36, 1.07], [0.6, 1.0], [0.85, 0.86], [1, 0.74]],
  tube: [[0, 0.7], [0.25, 1.06], [0.5, 0.98], [0.85, 0.76], [1, 0.6]],
  bar: [[0, 1.02], [0.5, 0.98], [1, 0.9]],
};
function profile(x0: number, y0: number, w: number, h: number, tint: RGB, k: number, shape: Shape, col = state.mcol) {
  const ctx = R.ctx, M = mechMat(col), mc = mixTint(M.col, tint, k), big = shape === 'kare' || shape === 'oval';
  // it stands off the wall: a soft shadow under it and, for a cassette, a faint one above (ambient occlusion)
  const sd = big ? 30 : 14, sh = ctx.createLinearGradient(0, y0 + h, 0, y0 + h + sd); sh.addColorStop(0, `rgba(0,0,0,${big ? 0.24 : 0.2})`); sh.addColorStop(0.3, `rgba(0,0,0,${big ? 0.09 : 0.07})`); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(x0 + 2, y0 + h, w - 4, sd);
  if (big) { const sa = ctx.createLinearGradient(0, y0, 0, y0 - 9); sa.addColorStop(0, 'rgba(0,0,0,.10)'); sa.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sa; ctx.fillRect(x0 + 2, y0 - 9, w - 4, 9); }
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
  for (const [t, v] of SHADE[shape]) g.addColorStop(t, css(scale(mc, v)));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
  // light falls off toward both ends (the window is the brightest source and sits in the middle)
  const hg = ctx.createLinearGradient(x0, 0, x0 + w, 0); hg.addColorStop(0, 'rgba(0,0,0,.10)'); hg.addColorStop(0.18, 'rgba(0,0,0,0)'); hg.addColorStop(0.82, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,.10)');
  ctx.fillStyle = hg; ctx.fillRect(x0, y0, w, h);
  // powder coat is satin, not matte: a soft sheen where the face turns towards the ceiling light
  const at = shape === 'kare' || shape === 'bar' ? [0.04, 0.2, 0.42] : [0.2, 0.34, 0.48];
  const pg = ctx.createLinearGradient(0, y0, 0, y0 + h); pg.addColorStop(at[0], 'rgba(255,255,255,0)'); pg.addColorStop(at[1], `rgba(255,255,255,${(M.light ? 0.05 : 0.09) * k})`); pg.addColorStop(at[2], 'rgba(255,255,255,0)');
  ctx.fillStyle = pg; ctx.fillRect(x0, y0, w, h);
  // the lower part faces the glass: by day it catches the window's light (a curved face over a band, a square corner as a line)
  if (mechLight.win > 0.01 && shape !== 'bar') {
    const from = shape === 'kare' ? 0.9 : 0.62, a = (shape === 'kare' ? 0.26 : 0.32) * mechLight.win * (M.light ? 0.5 : 1);
    const lg = ctx.createLinearGradient(0, y0 + h * from, 0, y0 + h); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, `rgba(255,252,246,${a})`);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = lg; ctx.fillRect(x0 + 4, y0 + h * from, w - 8, h * (1 - from)); ctx.restore();
  }
  // the corners: a square box shows a crisp lit top edge and a dark line where the front meets the open bottom
  if (shape === 'kare') {
    ctx.fillStyle = css(scale(mc, M.light ? 1.04 : 1.3), 0.9); ctx.fillRect(x0, y0, w, 1.2);
    ctx.fillStyle = css(scale(mc, 0.5), 0.9); ctx.fillRect(x0, y0 + h - 1.2, w, 1.2);
  } else if (shape === 'oval') { ctx.fillStyle = css(scale(mc, 0.55), 0.7); ctx.fillRect(x0, y0 + h - 1, w, 1); }
  else if (shape === 'bar') { ctx.fillStyle = css(scale(mc, M.light ? 1.04 : 1.2), 0.8); ctx.fillRect(x0, y0, w, 0.8); ctx.fillStyle = css(scale(mc, 0.55), 0.8); ctx.fillRect(x0, y0 + h - 0.8, w, 0.8); }
  // end caps: a moulded plate a few mm thick at each end, a touch darker and matte
  const cw = big ? 4 : 2, cap = css(scale(mc, 0.86));
  ctx.fillStyle = cap; ctx.fillRect(x0, y0, cw, h); ctx.fillRect(x0 + w - cw, y0, cw, h);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x0 + cw, y0, 0.8, h); ctx.fillRect(x0 + w - cw - 0.8, y0, 0.8, h);
}

/* double roller blind: on a double bracket the front roll sits ≈80 mm below the back one (ASSUMPTION, not from an Oba drawing).
   With a cassette both rolls are in the double square cassette (3071, 12 cm). */
export const DUAL_DY = 34;
/* where the fabric leaves the headrail: under the cassette, or under the roll (which shrinks as it unrolls).
   `front`: the front layer of a double blind, on the lower roll */
export const fabricTop = (c: number, front = false) => state.mech === 'kaset' ? CAS.y1 : (CAS.y0 + 22 + (front ? DUAL_DY : 0) + (13 + 16 * (1 - c)) * 0.55);

/* roll of fabric on an open (cassette-less) headrail */
function roll(x0: number, x1: number, cy: number, r: number, pattern: CanvasPattern | null, rgb: number[], tint: RGB) {
  const ctx = R.ctx;
  if (pattern) { ctx.save(); ctx.beginPath(); ctx.rect(x0, cy - r, x1 - x0, 2 * r); ctx.clip(); ctx.fillStyle = pattern; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); ctx.restore(); }
  else { ctx.fillStyle = css(rgb); ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); }
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.3, 'rgba(255,255,255,.10)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = g; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r);
  ctx.fillStyle = css(tint, 0.25); ctx.globalCompositeOperation = 'multiply'; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); ctx.globalCompositeOperation = 'source-over';
}

/* the closed cassette (roller and venetian blinds): the catalogue height of the model; the fabric leaves its lower edge at CAS.y1, so the
   box grows upwards */
export function drawCassette(tint: RGB, lightK: number) {
  const K = activeCassette(), h = K.h * MM;
  profile(CAS.x0, CAS.y1 - h, CAS.x1 - CAS.x0, h, tint, lightK, K.shape);
  if (motorOn()) drawMotor(tint, lightK);
}
/* the motor head at the right end: of the cassette, or in the right bracket of an open roll (a double bracket's covers both motors) */
export function drawMotor(tint: RGB, lightK: number) {
  const mc = mixTint(mechMat().col, tint, lightK);
  if (state.mech === 'kaset' || typeOf(SERIES[state.series]) !== 'stor') { const h = activeCassette().h * MM; drawMotorHead(CAS.x1, CAS.y1 - h, h, mc); } // a venetian blind always has its cassette
  else drawMotorHead(CAS.x1, CAS.y0 - 8, 62 + (dualOn() ? DUAL_DY : 0), mc);
}
/* `back`: the back layer of a double blind (its drop and its fabric); the front layer is the current side */
export function drawMechanism(tint: RGB, lightK: number, c: number, back?: { c: number; pattern: CanvasPattern | null; rgb: number[] }) {
  const ctx = R.ctx;
  if (state.mech === 'kaset') { drawCassette(tint, lightK); return CAS.y1; }
  else {
    // the roll runs between the brackets, or right up to the decorative side caps at the fabric's edges
    const r = 13 + 16 * (1 - c), cy = CAS.y0 + 22, x0 = state.kapak ? FAB.x0 : CAS.x0 + 22, x1 = state.kapak ? FAB.x1 : CAS.x1 - 22, dy = back ? DUAL_DY : 0;
    // back roll first, the front roll hangs in front of it and of the back fabric
    if (back) roll(x0, x1, cy, 13 + 16 * (1 - back.c), back.pattern, back.rgb, tint);
    roll(x0, x1, cy + dy, r, R.pattern, fabric().c.rgb, tint);
    // brackets: small die-cast end supports (a double bracket is taller and holds both rolls); the decorative side caps replace them
    // (drawn on the 3D stage, render/valance3d.ts)
    const mc = mixTint(mechMat().col, tint, lightK);
    for (const bx of state.kapak ? [] : [CAS.x0, CAS.x1 - 22]) {
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(bx + 3, CAS.y0 - 4, 22, 62 + dy);
      const bg = ctx.createLinearGradient(bx, 0, bx + 22, 0); bg.addColorStop(0, css(scale(mc, 0.78))); bg.addColorStop(0.4, css(scale(mc, 0.98))); bg.addColorStop(1, css(scale(mc, 0.70)));
      ctx.fillStyle = bg; ctx.fillRect(bx, CAS.y0 - 8, 22, 62 + dy);
      ctx.fillStyle = css(scale(mc, 1.1), 0.8); ctx.fillRect(bx, CAS.y0 - 8, 22, 1.5);
      ctx.fillStyle = css(scale(mc, 0.5)); ctx.beginPath(); ctx.arc(bx + 11, cy, 4, 0, Math.PI * 2); ctx.fill();
      if (back) { ctx.beginPath(); ctx.arc(bx + 11, cy + dy, 4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (motorOn()) drawMotor(tint, lightK);
    return cy + dy + r * 0.55;
  }
}

/* motor head of the motorised option: the tubular motor hides inside the roll/headrail; from the room only its moulded end
   housing shows, a little wider and taller than a plain end cap, with the radio receiver's small status light. The size
   (≈55 mm wide) is a generic one, not from an Oba drawing. `mc` = the mechanism colour already lit by the room (light once). */
const MM = SCENE.floor.pxPerM / 1000;
export function drawMotorHead(xEnd: number, y0: number, h: number, mc: RGB, left = false) {
  const ctx = R.ctx, w = 55 * MM, pad = Math.max(2, h * 0.08), x = left ? xEnd : xEnd - w, top = y0 - pad, hh = h + 2 * pad;
  const box = () => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, top, w, hh, 3) : ctx.rect(x, top, w, hh); };
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + 2, top + 3, w, hh); // contact shadow on the wall
  const g = ctx.createLinearGradient(x, 0, x + w, 0); // a moulded, slightly rounded housing: lit on the window side
  const near = left ? 1 : 0, far = 1 - near;
  g.addColorStop(near, css(scale(mc, 0.95))); g.addColorStop(0.45, css(scale(mc, 0.88))); g.addColorStop(far, css(scale(mc, 0.66)));
  ctx.fillStyle = g; box(); ctx.fill();
  const vg = ctx.createLinearGradient(0, top, 0, top + hh); vg.addColorStop(0, 'rgba(255,255,255,.10)'); vg.addColorStop(0.2, 'rgba(255,255,255,0)'); vg.addColorStop(0.8, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.fillStyle = vg; box(); ctx.fill();
  ctx.fillStyle = css(scale(mc, 0.42), 0.8); ctx.fillRect(left ? x + w - 1.5 : x, top + 1, 1.5, hh - 2); // seam where it meets the profile
  ctx.fillStyle = css(scale(mc, 0.6), 0.7); ctx.fillRect(x + w * 0.3, top + hh * 0.62, w * 0.4, 1); // pairing-button groove
  const lx = x + w * 0.5, ly = top + hh * 0.78; // status light: a dim green point
  ctx.fillStyle = 'rgba(70,200,110,.25)'; ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,235,150,.9)'; ctx.beginPath(); ctx.arc(lx, ly, 1.1, 0, Math.PI * 2); ctx.fill();
}

/* bottom bar (etek çıtası) of a roller blind whose fabric ends at y: the flat bar (2028) stands 4.5 cm tall, the round one (2037)
   is a 2 cm tube; the fabric's hem pocket holds it, so the bar's centre sits a little above the hem line */
export function drawRail(y: number, tint: RGB, k: number, col = state.mcol) {
  const B = activeBar(), h = B.h * MM;
  profile(FAB.x0 - 3, y + 6 - h, FAB.x1 - FAB.x0 + 6, h, tint, k, B.shape === 'kare' ? 'bar' : 'tube', col);
}
