/* Headrail (cassette or open roll with brackets) and bottom rail: powder-coated / anodised aluminium,
   lit like the white wall in the photo (mixTint), never drawn as pure white or pure colour. */
import { R } from './context';
import { state, motorOn } from '../state';
import { CAS, FAB, SCENE } from '../data/scene';
import { MECH_COLORS } from '../data/options';
import { css, scale, hex, type RGB } from '../util';
import { fabric } from '../light/fabric';

export function mechColor() { return hex(MECH_COLORS[state.mcol].hex); }
function mechMat() { const m = MECH_COLORS[state.mcol]; return { col: hex(m.hex), metal: !!m.metal, light: m.id === 'beyaz' || m.id === 'bej' }; }
/* a material reads at the brightness the white wall shows in the photo (white wall ≈ white profile). The eye adapts
   to dim and warm light just as for the fabric (CLAUDE.md §4.6 rule 1): the level is compressed (power 0.6) and only
   45 % of the colour cast is kept, so a white cassette stays a white cassette at night instead of taking the lamp's
   orange or the dusk's violet. */
export function mixTint(col: RGB, tint: RGB, k: number): RGB {
  const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], lvl = Math.pow(tl / 212, 0.6);
  return [0, 1, 2].map(i => col[i] * (1 + (tint[i] / tl - 1) * 0.45) * lvl * k);
}
/* one extruded profile seen from the front: lit top edge, soft roll-off, darker underside lip, end caps */
function profile(x0: number, y0: number, w: number, h: number, tint: RGB, k: number, round: boolean) {
  const ctx = R.ctx, M = mechMat(), mc = mixTint(M.col, tint, k);
  // contact shadow on the wall / fabric below
  const sh = ctx.createLinearGradient(0, y0 + h, 0, y0 + h + 16); sh.addColorStop(0, 'rgba(0,0,0,.20)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(x0 + 4, y0 + h, w - 8, 16);
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
  if (round) { g.addColorStop(0, css(scale(mc, 0.86))); g.addColorStop(0.22, css(scale(mc, 1.04))); g.addColorStop(0.5, css(scale(mc, 0.98))); g.addColorStop(0.85, css(scale(mc, 0.80))); g.addColorStop(1, css(scale(mc, 0.66))); }
  else { g.addColorStop(0, css(scale(mc, 1.03))); g.addColorStop(0.12, css(scale(mc, 1.0))); g.addColorStop(0.65, css(scale(mc, 0.95))); g.addColorStop(0.9, css(scale(mc, 0.86))); g.addColorStop(1, css(scale(mc, 0.66))); }
  ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
  // light falls off toward both ends (the window is the brightest source and sits in the middle)
  const hg = ctx.createLinearGradient(x0, 0, x0 + w, 0); hg.addColorStop(0, 'rgba(0,0,0,.10)'); hg.addColorStop(0.18, 'rgba(0,0,0,0)'); hg.addColorStop(0.82, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,.10)');
  ctx.fillStyle = hg; ctx.fillRect(x0, y0, w, h);
  if (M.metal) { // anodised: fine horizontal brushing and a soft sheen band
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    for (let i = 0; i < h; i += 2) { ctx.fillStyle = `rgba(${i % 4 ? 0 : 255},${i % 4 ? 0 : 255},${i % 4 ? 0 : 255},${0.012 + 0.008 * Math.sin(i * 2.3)})`; ctx.fillRect(x0, y0 + i, w, 1); }
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + h); sg.addColorStop(0.2, 'rgba(255,255,255,0)'); sg.addColorStop(0.32, `rgba(255,255,255,${0.10 * k})`); sg.addColorStop(0.44, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(x0, y0, w, h); ctx.restore();
  }
  // crisp top edge catching light, dark seam under the lip
  ctx.fillStyle = css(scale(mc, M.light ? 1.04 : 1.25), 0.9); ctx.fillRect(x0, y0, w, 1.5);
  ctx.fillStyle = css(scale(mc, 0.45), 0.85); ctx.fillRect(x0, y0 + h - 1.5, w, 1.5);
  // end caps: moulded, slightly matte and darker
  const cap = css(scale(mc, 0.84)); ctx.fillStyle = cap; ctx.fillRect(x0, y0, 9, h); ctx.fillRect(x0 + w - 9, y0, 9, h);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x0 + 9, y0, 1, h); ctx.fillRect(x0 + w - 10, y0, 1, h);
}

/* where the fabric leaves the headrail: under the cassette, or under the roll (which shrinks as it unrolls) */
export const fabricTop = (c: number) => state.mech === 'kaset' ? CAS.y1 : (CAS.y0 + 22 + (13 + 16 * (1 - c)) * 0.55);

export function drawMechanism(tint: RGB, lightK: number, c: number) {
  const ctx = R.ctx;
  if (state.mech === 'kaset') {
    profile(CAS.x0, CAS.y0, CAS.x1 - CAS.x0, CAS.y1 - CAS.y0, tint, lightK, false);
    if (motorOn()) drawMotorHead(CAS.x1, CAS.y0, CAS.y1 - CAS.y0, mixTint(mechMat().col, tint, lightK));
    return CAS.y1;
  } else {
    const r = 13 + 16 * (1 - c), cy = CAS.y0 + 22, x0 = CAS.x0 + 22, x1 = CAS.x1 - 22;
    // roll of fabric
    if (R.pattern) { ctx.save(); ctx.beginPath(); ctx.rect(x0, cy - r, x1 - x0, 2 * r); ctx.clip(); ctx.fillStyle = R.pattern; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); ctx.restore(); }
    else { ctx.fillStyle = css(fabric().c.rgb); ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); }
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.3, 'rgba(255,255,255,.10)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r);
    ctx.fillStyle = css(tint, 0.25); ctx.globalCompositeOperation = 'multiply'; ctx.fillRect(x0, cy - r, x1 - x0, 2 * r); ctx.globalCompositeOperation = 'source-over';
    // brackets: small die-cast end supports
    const mc = mixTint(mechMat().col, tint, lightK);
    for (const bx of [CAS.x0, CAS.x1 - 22]) {
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(bx + 3, CAS.y0 - 4, 22, 62);
      const bg = ctx.createLinearGradient(bx, 0, bx + 22, 0); bg.addColorStop(0, css(scale(mc, 0.78))); bg.addColorStop(0.4, css(scale(mc, 0.98))); bg.addColorStop(1, css(scale(mc, 0.70)));
      ctx.fillStyle = bg; ctx.fillRect(bx, CAS.y0 - 8, 22, 62);
      ctx.fillStyle = css(scale(mc, 1.1), 0.8); ctx.fillRect(bx, CAS.y0 - 8, 22, 1.5);
      ctx.fillStyle = css(scale(mc, 0.5)); ctx.beginPath(); ctx.arc(bx + 11, cy, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (motorOn()) drawMotorHead(CAS.x1, CAS.y0 - 8, 62, mc); // the motor head sits in the right bracket
    return cy + r * 0.55;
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

export function drawRail(y: number, tint: RGB, k: number) {
  profile(FAB.x0 - 3, y - 14, FAB.x1 - FAB.x0 + 6, 20, tint, k, true);
}
