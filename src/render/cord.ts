/* Operating chain / cord: a closed loop hanging from the right end of the headrail (a double blind's back layer:
   from the left end, ASSUMPTION; `dy` lowers it to the front roll on a double bracket). */
import { R } from './context';
import { state } from '../state';
import { CAS, FAB, SCENE } from '../data/scene';
import { CORD_COLORS, MECH_COLORS } from '../data/options';
import { valanceOn } from './valance3d';
import { css, scale, hex, type RGB } from '../util';
import { mixTint } from './mechanism';

/* real sizes (mm): bead diameter and pitch of plastic (pz) and metal (mz) bead chain; braided cord (ip) diameter */
const MM = SCENE.floor.pxPerM / 1000;
const BEAD_MM = { pz: 4.5, mz: 3.2 }, PITCH_MM = { pz: 6, mz: 4 }, CORD_MM = 3.5;

export function drawChain(_top: number, tint: RGB, k: number, left = false, dy = 0) {
  const ctx = R.ctx;
  const type = state.cord, base = hex(CORD_COLORS[state.ccol].hex), col = mixTint(base, tint, k), metal = type === 'mz' || CORD_COLORS[state.ccol].metalOnly;
  const top = state.mech === 'kaset' ? CAS.y1 - 4 : CAS.y0 + 22 + dy, x1 = left ? FAB.x0 - 17 : FAB.x1 + 4, x2 = x1 + 13, bot = SCENE.chainBottom, cx = (x1 + x2) / 2, rr = (x2 - x1) / 2;
  // a soft shadow on the wall behind the loop
  ctx.save(); ctx.globalAlpha = 0.12 * k; ctx.strokeStyle = '#000'; ctx.lineWidth = BEAD_MM.pz * MM * 1.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1 + 2, top + 3); ctx.lineTo(x1 + 2, bot + 2); ctx.arc(cx + 2, bot + 2, rr, Math.PI, 0, true); ctx.lineTo(x2 + 2, top + 3); ctx.stroke(); ctx.restore();
  // points along the loop: down the left strand, round the bottom, up the right strand (real bead pitch)
  const pts: number[][] = [], step = (type === 'ip' ? 1.5 : PITCH_MM[type]) * MM;
  for (let y = top; y <= bot; y += step) pts.push([x1, y]);
  const arcN = Math.max(3, Math.round(Math.PI * rr / step));
  for (let i = 1; i < arcN; i++) { const a = Math.PI - Math.PI * i / arcN; pts.push([cx + rr * Math.cos(a), bot + rr * Math.sin(a)]); }
  for (let y = bot; y >= top; y -= step) pts.push([x2, y]);
  if (type === 'ip') {
    // braided cord, ≈3.5 mm: a round strand with a fine diagonal twist
    const cw = CORD_MM * MM;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(x1, top); ctx.lineTo(x1, bot); ctx.arc(cx, bot, rr, Math.PI, 0, true); ctx.lineTo(x2, top); };
    ctx.strokeStyle = css(scale(col, 0.62)); ctx.lineWidth = cw * 1.15; path(); ctx.stroke();
    ctx.strokeStyle = css(col); ctx.lineWidth = cw * 0.8; path(); ctx.stroke();
    ctx.strokeStyle = css(scale(col, 1.15), 0.5); ctx.lineWidth = cw * 0.25; ctx.setLineDash([cw * 0.5, cw * 0.8]); ctx.lineDashOffset = 0; path(); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    // cord weight holding both ends: a small turned cylinder, ≈14 × 40 mm
    const ww = 14 * MM, wh = 40 * MM, wy = bot - wh - 8, g = ctx.createLinearGradient(cx - ww / 2, 0, cx + ww / 2, 0);
    g.addColorStop(0, css(scale(col, 0.7))); g.addColorStop(0.4, css(scale(col, 1.08))); g.addColorStop(1, css(scale(col, 0.62)));
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(cx - ww / 2 + 1.5, wy + 1.5, ww, wh);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - ww / 2, wy, ww, wh, ww * 0.35) : ctx.rect(cx - ww / 2, wy, ww, wh); ctx.fill();
    return;
  }
  // bead chain at real size (plastic 4.5 mm beads every 6 mm, metal 3.2 mm every 4 mm): a hair-thin link, then
  // each bead as a small disc with a contact shade and a highlight (gradients are invisible at this size)
  const r = BEAD_MM[type] / 2 * MM;
  ctx.save(); ctx.strokeStyle = css(scale(col, 0.6), 0.8); ctx.lineWidth = 0.35; ctx.beginPath();
  pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.restore();
  const shade = css(scale(col, 0.5), 0.75), body = css(scale(col, metal ? 0.9 : 1)), hi = css(scale(col, metal ? 1.6 : 1.2), 0.9);
  ctx.fillStyle = shade; ctx.beginPath(); for (const [bx, by] of pts) { ctx.moveTo(bx + 0.3 + r, by + 0.35); ctx.arc(bx + 0.3, by + 0.35, r * 1.08, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = body; ctx.beginPath(); for (const [bx, by] of pts) { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = hi; ctx.beginPath(); for (const [bx, by] of pts) { const hx = bx - r * 0.3, hy = by - r * 0.35; ctx.moveTo(hx + r * 0.38, hy); ctx.arc(hx, hy, r * 0.38, 0, Math.PI * 2); } ctx.fill();
  if (state.elcek) drawElcek(cx, bot, x2 - x1, tint, k);
  // a small stopper on each strand (≈8 × 13 mm)
  const sw = 8 * MM, sh = 13 * MM;
  for (const [sx, sy] of [[x1, bot - 60], [x2, bot - 44]]) {
    const g = ctx.createLinearGradient(sx - sw / 2, 0, sx + sw / 2, 0); g.addColorStop(0, css(scale(col, 0.75))); g.addColorStop(0.45, css(scale(col, 1.1))); g.addColorStop(1, css(scale(col, 0.65)));
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(sx - sw / 2 + 1, sy + 1, sw, sh);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx - sw / 2, sy, sw, sh, sw * 0.4) : ctx.rect(sx - sw / 2, sy, sw, sh); ctx.fill();
  }
}

/* "Elçek" (Ada Collection s.13; ray kataloğu s.8 "Ada kare / oval zincir ağırlığı"): a slim aluminium weight the chain loop runs
   through, hanging at its foot, in the hardware's colour (the valance's when there is one), the Oba logo engraved. Square or
   D-shaped (oval) section. ASSUMPTION (no dimensions in the catalogues): 70 mm tall, 16 mm wide, drawn a little heavier than life
   like the chain; the loop's foot sits a fifth of the way down inside it. */
function drawElcek(cx: number, bot: number, loopW: number, tint: RGB, k: number) {
  const ctx = R.ctx, C = MECH_COLORS[valanceOn() ? state.acol : state.mcol], col = mixTint(hex(C.surf?.f0 || C.hex), tint, k);
  const w = Math.max(16 * MM * 1.3, loopW + 4), h = 70 * MM * 1.3, x = cx - w / 2, y = bot - h * 0.2, oval = state.elcek === 'oval', metal = !!C.metal;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 2, y + 2, w, h, oval ? w / 2 : w * 0.12) : ctx.rect(x + 2, y + 2, w, h); ctx.fill(); // its shadow on the wall
  // body: lit from the room in front, a little from the window side; the oval rolls the light like a cylinder, the square shows two faces
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  if (oval) { g.addColorStop(0, css(scale(col, 0.62))); g.addColorStop(0.32, css(scale(col, metal ? 1.35 : 1.1))); g.addColorStop(0.55, css(scale(col, 1))); g.addColorStop(1, css(scale(col, 0.58))); }
  else { g.addColorStop(0, css(scale(col, 0.78))); g.addColorStop(0.14, css(scale(col, metal ? 1.25 : 1.06))); g.addColorStop(0.86, css(scale(col, 0.96))); g.addColorStop(1, css(scale(col, 0.66))); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, oval ? [w / 2, w / 2, w * 0.3, w * 0.3] : w * 0.1) : ctx.rect(x, y, w, h); ctx.fill();
  // the slot at the top where the chain enters, and the engraved logo low on the front
  ctx.fillStyle = css(scale(col, 0.35), 0.85); ctx.fillRect(cx - w * 0.18, y + 1, w * 0.36, Math.max(1.5, h * 0.06));
  ctx.fillStyle = css(scale(col, metal ? 0.8 : 0.86), 0.7); ctx.fillRect(cx - w * 0.22, y + h * 0.82, w * 0.44, Math.max(0.8, h * 0.035));
  ctx.restore();
}
