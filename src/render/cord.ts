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
export const ELW = 20 * MM * 1.3; // the elçek's drawn width: 20 mm, a little heavier than life like the chain
const BEAD_MM = { pz: 4.5, mz: 3.2 }, PITCH_MM = { pz: 6, mz: 4 }, CORD_MM = 3.5;

export function drawChain(_top: number, tint: RGB, k: number, left = false, dy = 0) {
  const ctx = R.ctx;
  const type = state.cord, base = hex(CORD_COLORS[state.ccol].hex), col = mixTint(base, tint, k), metal = type === 'mz' || CORD_COLORS[state.ccol].metalOnly;
  const top = state.mech === 'kaset' ? CAS.y1 - 4 : CAS.y0 + 22 + dy, x1 = left ? FAB.x0 - 17 : FAB.x1 + 4, x2 = x1 + 13, bot = SCENE.chainBottom, cx = (x1 + x2) / 2, rr = (x2 - x1) / 2;
  // the strands' path: with an elçek both strands run into its cap (pinched together, as in the photos), else a loop round the bottom
  const EH = ELW * 3.3, et = bot - EH * 0.55, pin = 2.2; // the elçek's top and the gap between the strands where they enter it
  const path: number[][] = state.elcek
    ? [[x1, top], [x1, et - 26], [cx - pin, et + 1], null as unknown as number[], [cx + pin, et + 1], [x2, et - 26], [x2, top]]
    : [[x1, top], [x1, bot], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI - Math.PI * (i + 1) / 14; return [cx + rr * Math.cos(a), bot + rr * Math.sin(a)]; }), [x2, bot], [x2, top]];
  const trace = (dx = 0, dy = 0) => { let pen = false; for (const q of path) { if (!q) { pen = false; continue; } pen ? ctx.lineTo(q[0] + dx, q[1] + dy) : ctx.moveTo(q[0] + dx, q[1] + dy); pen = true; } };
  // a soft shadow on the wall behind the strands
  ctx.save(); ctx.globalAlpha = 0.12 * k; ctx.strokeStyle = '#000'; ctx.lineWidth = BEAD_MM.pz * MM * 1.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); trace(2, 3); ctx.stroke(); ctx.restore();
  // points along the strands at the real bead pitch
  const pts: number[][] = [], step = (type === 'ip' ? 1.5 : PITCH_MM[type]) * MM;
  for (let i = 1, carry = 0; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; if (!a || !b) { carry = 0; continue; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = carry;
    for (; d <= L; d += step) pts.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]);
    carry = d - L;
  }
  const elcek = () => drawElcek(ctx, cx, et, ELW, elcekColour(tint, k), k, state.elcek === 'oval');
  if (type === 'ip') {
    // braided cord, ≈3.5 mm: a round strand with a fine diagonal twist
    const cw = CORD_MM * MM;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = () => { ctx.beginPath(); trace(); ctx.stroke(); };
    ctx.strokeStyle = css(scale(col, 0.62)); ctx.lineWidth = cw * 1.15; stroke();
    ctx.strokeStyle = css(col); ctx.lineWidth = cw * 0.8; stroke();
    ctx.strokeStyle = css(scale(col, 1.15), 0.5); ctx.lineWidth = cw * 0.25; ctx.setLineDash([cw * 0.5, cw * 0.8]); ctx.lineDashOffset = 0; stroke(); ctx.setLineDash([]);
    ctx.restore();
    if (state.elcek) { elcek(); return; }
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
  ctx.save(); ctx.strokeStyle = css(scale(col, 0.6), 0.8); ctx.lineWidth = 0.35; ctx.beginPath(); trace(); ctx.stroke(); ctx.restore();
  const shade = css(scale(col, 0.5), 0.75), body = css(scale(col, metal ? 0.9 : 1)), hi = css(scale(col, metal ? 1.6 : 1.2), 0.9);
  ctx.fillStyle = shade; ctx.beginPath(); for (const [bx, by] of pts) { ctx.moveTo(bx + 0.3 + r, by + 0.35); ctx.arc(bx + 0.3, by + 0.35, r * 1.08, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = body; ctx.beginPath(); for (const [bx, by] of pts) { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = hi; ctx.beginPath(); for (const [bx, by] of pts) { const hx = bx - r * 0.3, hy = by - r * 0.35; ctx.moveTo(hx + r * 0.38, hy); ctx.arc(hx, hy, r * 0.38, 0, Math.PI * 2); } ctx.fill();
  if (state.elcek) { elcek(); return; }
  // a small stopper on each strand (≈8 × 13 mm)
  const sw = 8 * MM, sh = 13 * MM;
  for (const [sx, sy] of [[x1, bot - 60], [x2, bot - 44]]) {
    const g = ctx.createLinearGradient(sx - sw / 2, 0, sx + sw / 2, 0); g.addColorStop(0, css(scale(col, 0.75))); g.addColorStop(0.45, css(scale(col, 1.1))); g.addColorStop(1, css(scale(col, 0.65)));
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(sx - sw / 2 + 1, sy + 1, sw, sh);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx - sw / 2, sy, sw, sh, sw * 0.4) : ctx.rect(sx - sw / 2, sy, sw, sh); ctx.fill();
  }
}

/* "Elçek" (Ada Collection s.13; ray kataloğu s.8 "Ada kare / oval zincir ağırlığı"; the user's photos of it on Oba blinds):
   a slim weight the cord or chain runs into — a matt body in the hardware's colour with a polished chrome cap on top (about a
   quarter of its height, a slot in front where the strands enter) and the Oba script in white low on the front. Oval: a rounded
   section that rolls the light like a cylinder; kare: flat faces. ASSUMPTION (no dimensions given): 20 mm wide, 66 mm tall.
   `top`: where the strands enter; `w`: its drawn width (scene px); `body`: its lit colour. */
export function drawElcek(ctx: CanvasRenderingContext2D, cx: number, top: number, w: number, body: RGB, light: number, oval: boolean) {
  const h = w * 3.3, x = cx - w / 2, cap = h * 0.27, r = oval ? w * 0.32 : w * 0.1;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.roundRect(x + 2, top + 2, w, h, r); ctx.fill(); // on the wall behind
  const across = (stops: [number, RGB][]) => { const g = ctx.createLinearGradient(x, 0, x + w, 0); for (const [o, c] of stops) g.addColorStop(o, css(c)); return g; };
  // matt body
  ctx.fillStyle = oval ? across([[0, scale(body, 0.62)], [0.3, scale(body, 1.08)], [0.55, scale(body, 1)], [1, scale(body, 0.56)]])
                       : across([[0, scale(body, 0.8)], [0.12, scale(body, 1.04)], [0.88, scale(body, 0.96)], [1, scale(body, 0.66)]]);
  ctx.beginPath(); ctx.roundRect(x, top + cap, w, h - cap, [0, 0, r, r]); ctx.fill();
  // polished chrome cap: the room mirrored in it, bright band and dark band
  const ch: RGB = [228 * light, 230 * light, 234 * light];
  ctx.fillStyle = across([[0, scale(ch, 0.42)], [0.14, scale(ch, 1.12)], [0.24, scale(ch, 1.18)], [0.4, scale(ch, 0.7)], [0.66, scale(ch, 0.98)], [0.84, scale(ch, 0.55)], [1, scale(ch, 0.38)]]);
  ctx.beginPath(); ctx.roundRect(x, top, w, cap, [r * 0.6, r * 0.6, 0, 0]); ctx.fill();
  ctx.fillStyle = css(scale(ch, 0.35), 0.5); ctx.fillRect(x, top + cap - 0.5, w, 0.8); // the seam between cap and body
  ctx.fillStyle = css(scale(body, 0.18), 0.9); ctx.fillRect(cx - w * 0.11, top, w * 0.22, cap * 0.7); // the slot the strands enter
  // the Oba script, white, low on the front
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = `italic 700 ${Math.max(2, w * 0.5)}px 'Snell Roundhand', 'Segoe Script', 'Brush Script MT', cursive`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Oba', cx + w * 0.04, top + h * 0.8);
  ctx.restore();
}
/* the weight's colour: the hardware's (the valance's when there is one), lit like the chain */
export function elcekColour(tint: RGB, k: number): RGB { const C = MECH_COLORS[valanceOn() ? state.acol : state.mcol]; return mixTint(hex(C.surf?.f0 || C.hex), tint, k); }
