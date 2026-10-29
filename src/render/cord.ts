/* Operating chain / cord: a closed loop hanging from the right end of the headrail. */
import { R } from './context';
import { state } from '../state';
import { CAS, FAB, SCENE } from '../data/scene';
import { CORD_COLORS } from '../data/options';
import { css, scale, hex, type RGB } from '../util';
import { mixTint } from './mechanism';

export function drawChain(_top: number, tint: RGB, k: number) {
  const ctx = R.ctx;
  const type = state.cord, base = hex(CORD_COLORS[state.ccol].hex), col = mixTint(base, tint, k), metal = type === 'mz' || CORD_COLORS[state.ccol].metalOnly;
  const top = state.mech === 'kaset' ? CAS.y1 - 4 : CAS.y0 + 22, x1 = FAB.x1 + 4, x2 = FAB.x1 + 17, bot = SCENE.chainBottom, cx = (x1 + x2) / 2, rr = (x2 - x1) / 2;
  // a soft shadow on the wall behind the loop
  ctx.save(); ctx.globalAlpha = 0.14 * k; ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1 + 4, top + 6); ctx.lineTo(x1 + 4, bot + 4); ctx.arc(cx + 4, bot + 4, rr, Math.PI, 0, true); ctx.lineTo(x2 + 4, top + 6); ctx.stroke(); ctx.restore();
  // points along the loop: down the left strand, round the bottom, up the right strand
  const pts: number[][] = [], step = type === 'mz' ? 8.5 : type === 'pz' ? 10.5 : 3;
  for (let y = top; y <= bot; y += step) pts.push([x1, y]);
  const arcN = Math.max(3, Math.round(Math.PI * rr / step));
  for (let i = 1; i < arcN; i++) { const a = Math.PI - Math.PI * i / arcN; pts.push([cx + rr * Math.cos(a), bot + rr * Math.sin(a)]); }
  for (let y = bot; y >= top; y -= step) pts.push([x2, y]);
  if (type === 'ip') {
    // braided cord: a round strand with a fine diagonal twist
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(x1, top); ctx.lineTo(x1, bot); ctx.arc(cx, bot, rr, Math.PI, 0, true); ctx.lineTo(x2, top); };
    ctx.strokeStyle = css(scale(col, 0.62)); ctx.lineWidth = 5.2; path(); ctx.stroke();
    ctx.strokeStyle = css(col); ctx.lineWidth = 3.6; path(); ctx.stroke();
    ctx.strokeStyle = css(scale(col, 1.15), 0.55); ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]); ctx.lineDashOffset = 0; path(); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    // cord weight: a small turned cylinder holding both ends
    const wy = bot - 34, g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
    g.addColorStop(0, css(scale(col, 0.7))); g.addColorStop(0.4, css(scale(col, 1.08))); g.addColorStop(1, css(scale(col, 0.62)));
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(cx - 4, wy + 3, 13, 26);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - 6.5, wy, 13, 24, 5) : ctx.rect(cx - 6.5, wy, 13, 24); ctx.fill();
    return;
  }
  // bead chain: a thin link between beads, then the beads
  ctx.save(); ctx.strokeStyle = css(scale(col, 0.6), 0.8); ctx.lineWidth = 1; ctx.beginPath();
  pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.restore();
  const r = type === 'mz' ? 2.7 : 3.4;
  for (const [bx, by] of pts) {
    ctx.fillStyle = css(scale(col, 0.5), 0.9); ctx.beginPath(); ctx.arc(bx + 0.8, by + 0.9, r + 0.3, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.1, bx, by, r);
    if (metal) { g.addColorStop(0, css(scale(col, 1.6))); g.addColorStop(0.35, css(scale(col, 1.05))); g.addColorStop(1, css(scale(col, 0.45))); }
    else { g.addColorStop(0, css(scale(col, 1.18))); g.addColorStop(0.6, css(col)); g.addColorStop(1, css(scale(col, 0.72))); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  }
  // chain connector / stop at the bottom of the loop
  const g = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0); g.addColorStop(0, css(scale(col, 0.75))); g.addColorStop(0.45, css(scale(col, 1.1))); g.addColorStop(1, css(scale(col, 0.65)));
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x1 - 3, bot - 58, x2 - x1 + 8, 12);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x1 - 4, bot - 60, x2 - x1 + 8, 10, 3) : ctx.rect(x1 - 4, bot - 60, x2 - x1 + 8, 10); ctx.fill();
}
