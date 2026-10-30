/* Venetian blind (jaluzi): horizontal slats on ladder strings under a headrail, tilted by state.tilt and raised
   into a stack on the bottom rail.
   Each slat is drawn as the face the camera sees: a slat of width w at tilt t, seen from elevation φ, shows a band
   w·sin(φ − t)/cos φ high (its underside when > 0, its top when < 0). The gaps show the photo behind.
   Slats are a few device pixels apart, so the blind is drawn 4× taller off-screen and averaged down (no moiré).
   Values from the catalogue: slat width, stack heights (wood). Marked ASSUMPTION: everything else. */
import type { ProductRenderer } from './types';
import { R } from '../render/context';
import { W, H, FAB, CAS, PANES, XPANES, SCENE } from '../data/scene';
import { state } from '../state';
import { clamp, css, mix, scale, hex, type RGB } from '../util';
import { TAPE_COLORS } from '../data/options';
import { sunPatch, sunBands } from '../render/room';
import { loadTex } from '../render/fabric';
import { render } from '../render/scene';
import { PITCH_RATIO, openAt, rad } from '../light/slats';
import { drawMechanism } from '../render/mechanism';
import { SERIES } from '../data/catalog';

/* drawMechanism follows state.mech (a roller setting); for the venetian blind it is always the cassette */
function withCassette(fn: () => void) { const keep = state.mech; state.mech = 'kaset'; try { fn(); } finally { state.mech = keep; } }
import type { Fabric } from '../light/fabric';
import type { Series, Color } from '../data/catalog';

const PXM = SCENE.floor.pxPerM, MM = PXM / 1000; // scene px per metre / per mm at the window wall
const TAPE_MM = 38; // ASSUMPTION: fabric ladder tape width

/* wooden and Truwood blinds can hang on thin cords or on fabric tapes; aluminium always on cords */
export const hasLadderChoice = (s: Series) => s.cat === 'ahsap' || s.cat === 'truwood';
const SS = 4;                                     // vertical supersampling

/* window opening height in metres at scene y (same scale as the roller blind's sun patch) */
const mAt = (y: number) => 2.37 - (y - CAS.y1) / (FAB.bot - CAS.y1) * (2.37 - 0.54);

/* stack height (cm) for a drop (cm): catalogue table for wood; aluminium has none in the catalogue */
const ALU_STACK_PER_SLAT_MM = 0.75; // ASSUMPTION: 0.2 mm slat + ladder rungs, packed
function stackCm(s: Series, dropCm: number, n: number) {
  const T = s.stack;
  if (!T || !T.length) return n * ALU_STACK_PER_SLAT_MM / 10;
  if (dropCm <= T[0][0]) return T[0][1] * dropCm / T[0][0];
  for (let i = 1; i < T.length; i++) if (dropCm <= T[i][0]) { const [d0, s0] = T[i - 1], [d1, s1] = T[i]; return s0 + (s1 - s0) * (dropCm - d0) / (d1 - d0); }
  return T[T.length - 1][1];
}

interface Geo {
  wood: boolean; w: number; p: number; th: number; head: number; rail: number; top: number;
  n: number; nh: number; t: number; railY: number; stackTop: number; pe: number; ys: number[];
}
function geom(s: Series, c: number): Geo {
  const wood = s.cat === 'ahsap' || s.cat === 'truwood'; // thick slats (wood, PVC wood look)
  // a venetian blind always comes with a cassette (Oba): the slats hang from the same box as the roller blind
  const head = CAS.y1 - CAS.y0;
  const rail = (wood ? 28 : 12) * MM;   // ASSUMPTION: bottom rail height
  const th = (wood ? 2.6 : 0.6) * MM;   // ASSUMPTION: visible slat edge (wood ≈ 2.6 mm; aluminium drawn at 0.6 mm)
  const top = CAS.y0 + head, w = s.slat * MM, p = w * PITCH_RATIO;
  const n = Math.max(1, Math.floor((FAB.bot - rail - top) / p));
  const dropCm = (FAB.bot - CAS.y0) / PXM * 100;
  const t = Math.min(p * 0.9, stackCm(s, dropCm, n) * 10 * MM / n);
  const railY = top + n * t + c * (n * p - n * t);
  const nh = clamp(Math.floor((railY - top - n * t) / (p - t) + 1e-6), 0, n);
  const stackTop = railY - (n - nh) * t, pe = nh ? (stackTop - top) / nh : p;
  const ys: number[] = []; for (let i = 0; i < nh; i++) ys.push(top + (i + 0.5) * pe);
  return { wood, w, p, th, head, rail, top, n, nh, t, railY, stackTop, pe, ys };
}

/* ---------- slat texture: catalogue swatch turned so its length runs along the slat ---------- */
/* the crop is not a repeating tile: blend it with a copy shifted by half its length under a sine window,
   so it repeats along the slat without a visible seam (across the slat it never repeats on screen) */
function seamlessX(src: HTMLCanvasElement) {
  const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.drawImage(src, 0, 0); const A = x.getImageData(0, 0, w, h);
  x.drawImage(src, -(w / 2 | 0), 0); x.drawImage(src, w - (w / 2 | 0), 0);
  const B = x.getImageData(0, 0, w, h), a = A.data, b = B.data;
  for (let i = 0; i < w; i++) { const t = Math.sin(Math.PI * (i + 0.5) / w);
    for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; b[k] = a[k] * t + b[k] * (1 - t); b[k + 1] = a[k + 1] * t + b[k + 1] * (1 - t); b[k + 2] = a[k + 2] * t + b[k + 2] * (1 - t); b[k + 3] = 255; } }
  x.putImageData(B, 0, 0); return c;
}
/* the catalogue photos carry thin seams across the strip (stitched scans); a short box blur along the slat
   (≈1.5 mm, wrapping round as the tile repeats) removes them and keeps the grain, which runs along the slat */
function smoothX(c: HTMLCanvasElement, r: number) {
  if (r < 1) return c;
  const w = c.width, h = c.height, x = c.getContext('2d'), D = x.getImageData(0, 0, w, h), d = D.data, row = new Float32Array(w * 3), n = 2 * r + 1;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; row[i * 3] = d[k]; row[i * 3 + 1] = d[k + 1]; row[i * 3 + 2] = d[k + 2]; }
    for (let ch = 0; ch < 3; ch++) { let sum = 0; for (let i = -r; i <= r; i++) sum += row[((i % w) + w) % w * 3 + ch];
      for (let i = 0; i < w; i++) { d[(j * w + i) * 4 + ch] = sum / n; sum += row[((i + r + 1) % w) * 3 + ch] - row[((i - r + w) % w) * 3 + ch]; } }
  }
  x.putImageData(D, 0, 0); return c;
}
/* the catalogue photo is lit unevenly along the strip; repeated along a slat that would show as soft bands.
   Divide each column by the slowly varying brightness along the length (flat field), keep everything else */
function flattenX(c: HTMLCanvasElement) {
  const w = c.width, h = c.height, x = c.getContext('2d'), D = x.getImageData(0, 0, w, h), d = D.data;
  const col = new Float32Array(w); let all = 0;
  for (let i = 0; i < w; i++) { let s = 0; for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; s += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; } col[i] = s / h; all += col[i]; }
  all /= w; const r = Math.max(4, Math.round(w / 6)), sm = new Float32Array(w);
  for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) { s += col[q]; n++; } sm[i] = s / n; }
  for (let i = 0; i < w; i++) { const g = all / Math.max(1, sm[i]); for (let j = 0; j < h; j++) { const k = (j * w + i) * 4; d[k] *= g; d[k + 1] *= g; d[k + 2] *= g; } }
  x.putImageData(D, 0, 0); return c;
}
const texImg: Record<string, HTMLCanvasElement | 'loading'> = {};
/* grain runs along a wooden (or wood-printed) slat; aluminium is uniform along its length */
const grained = (s: Series) => s.cat === 'ahsap' || !!s.woodgrain; // Truwood is marked woodgrain in the spec
function slatImage(s: Series, c: Color) {
  const v = texImg[c.id];
  if (v && v !== 'loading') return v;
  if (!v) { texImg[c.id] = 'loading';
    loadTex(c).then(im => { const r = document.createElement('canvas'); r.width = im.height; r.height = im.width; const x = r.getContext('2d');
      x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(im, 0, 0); texImg[c.id] = smoothX(seamlessX(flattenX(r)), Math.round((c.texPxPerMm || 6) * (grained(s) ? 1.5 : 8))); render(); }).catch(() => { delete texImg[c.id]; }); }
  return null;
}
/* halve each axis separately until just above the target, then one last smooth step: no moiré (CLAUDE.md §4.6) */
function stepDown2(src: HTMLCanvasElement, tw: number, th: number) {
  let c = src, w = src.width, h = src.height;
  while (w / 2 >= tw * 1.0001 || h / 2 >= th * 1.0001) {
    const nw = w / 2 >= tw * 1.0001 ? Math.round(w / 2) : w, nh = h / 2 >= th * 1.0001 ? Math.round(h / 2) : h;
    const n = document.createElement('canvas'); n.width = nw; n.height = nh; const x = n.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, nw, nh); c = n; w = nw; h = nh;
  }
  const o = document.createElement('canvas'); o.width = Math.max(2, Math.round(tw)); o.height = Math.max(2, Math.round(th));
  const x = o.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o;
}
const patCache = new Map<string, { q: CanvasPattern; base: DOMMatrix }>();
function slatPattern(s: Series, c: Color, kx: number, ky: number) {
  const src = slatImage(s, c); if (!src) return null;
  const key = `${c.id}|${kx.toFixed(4)}|${ky.toFixed(4)}`;
  let v = patCache.get(key);
  if (!v) {
    const S = MM / (c.texPxPerMm || 6);  // scene px per tile px
    const T = stepDown2(src, src.width * S * kx, src.height * S * ky);
    const q = R.ctx.createPattern(T, 'repeat');
    v = { q, base: new DOMMatrix([S * src.width / T.width, 0, 0, S * src.height / T.height, 0, 0]) };
    patCache.set(key, v); if (patCache.size > 60) patCache.delete(patCache.keys().next().value);
  }
  return v;
}

/* ---------- supersampled drawing of a scene rectangle ---------- */
const ssC = document.createElement('canvas'), ssX = ssC.getContext('2d') as CanvasRenderingContext2D;
const h1C = document.createElement('canvas'), h1X = h1C.getContext('2d') as CanvasRenderingContext2D;
const h2C = document.createElement('canvas'), h2X = h2C.getContext('2d') as CanvasRenderingContext2D;
function supersampled(x0: number, y0: number, x1: number, y1: number, draw: (o: CanvasRenderingContext2D, kx: number, ky: number) => void) {
  const ctx = R.ctx, T = ctx.getTransform(), cw = ctx.canvas.width, chh = ctx.canvas.height;
  const dx0 = Math.max(0, Math.floor(T.a * x0 + T.e)), dx1 = Math.min(cw, Math.ceil(T.a * x1 + T.e));
  const dy0 = Math.max(0, Math.floor(T.d * y0 + T.f)), dy1 = Math.min(chh, Math.ceil(T.d * y1 + T.f));
  const w = dx1 - dx0, h = dy1 - dy0; if (w <= 0 || h <= 0) return;
  for (const [c, x, hh] of [[ssC, ssX, h * SS], [h1C, h1X, h * 2], [h2C, h2X, h]] as [HTMLCanvasElement, CanvasRenderingContext2D, number][]) {
    if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, hh); }
  }
  ssX.setTransform(T.a, 0, 0, T.d * SS, T.e - dx0, (T.f - dy0) * SS);
  ssX.globalAlpha = 1; ssX.globalCompositeOperation = 'source-over'; ssX.imageSmoothingEnabled = true;
  draw(ssX, T.a, T.d * SS);
  for (const x of [h1X, h2X]) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; }
  h1X.drawImage(ssC, 0, 0, w, h * SS, 0, 0, w, h * 2);
  h2X.drawImage(h1C, 0, 0, w, h * 2, 0, 0, w, h);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(h2C, dx0, dy0); ctx.restore();
}

/* fill a rectangle with the slat material: texture (foreshortened to height fsh of the full slat) or flat colour,
   then light it: mul = light colour 0..1 per channel (multiply), add = extra light (screen) */
function material(o: CanvasRenderingContext2D, f: Fabric, pat: ReturnType<typeof slatPattern>, x: number, y: number, w: number, h: number, fsh: number, mul: RGB, add?: [RGB, number]) {
  if (h <= 0) return;
  if (pat) { try { pat.q.setTransform(new DOMMatrix().translate(0, y).scale(1, Math.max(0.02, fsh)).multiply(pat.base)); } catch (err) { } o.fillStyle = pat.q; }
  else o.fillStyle = css(f.c.rgb);
  o.fillRect(x, y, w, h);
  o.globalCompositeOperation = 'multiply'; o.fillStyle = css([255 * mul[0], 255 * mul[1], 255 * mul[2]]); o.fillRect(x, y, w, h);
  if (add && add[1] > 0.004) { o.globalCompositeOperation = 'screen'; o.fillStyle = css(add[0], add[1]); o.fillRect(x, y, w, h); }
  o.globalCompositeOperation = 'source-over';
}

/* ---------- the blind ---------- */
interface Look { mul: RGB; under: number; top: number; sky: number; edge: number; night: boolean }
function drawBlind(o: CanvasRenderingContext2D, f: Fabric, G: Geo, L: Look, kx: number, ky: number, phiOf: (y: number) => number, yMap: (y: number) => number, outside: boolean) {
  // seen from outside the slat's near edge is the window-side one, so the tilt turns the other way
  const pat = slatPattern(f.s, f.c, kx, ky), x0 = FAB.x0, x1 = FAB.x1, wd = x1 - x0, tt = (outside ? -1 : 1) * rad(state.tilt);
  const lit = (k: number): RGB => [clamp(L.mul[0] * k, 0, 1), clamp(L.mul[1] * k, 0, 1), clamp(L.mul[2] * k, 0, 1)];
  const sk = yMap(1) - yMap(0); // outside the photo scale differs a little
  // ladders: thin cords, or fabric tapes running down the back and the front of the slats
  const ladders = [0.1, 0.37, 0.63, 0.9].map(a => x0 + a * wd);
  const taped = hasLadderChoice(f.s) && state.ladder === 'bant';
  const tape = (k: number, yEnd: number) => {
    const col = hex(TAPE_COLORS[state.lcol].hex), tw = TAPE_MM * MM, y0 = yMap(G.top);
    for (const lx of ladders) {
      o.fillStyle = css([col[0] * L.mul[0] * k, col[1] * L.mul[1] * k, col[2] * L.mul[2] * k]); o.fillRect(lx - tw / 2, y0, tw, yEnd - y0);
      const g = o.createLinearGradient(lx - tw / 2, 0, lx + tw / 2, 0); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(0.18, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
      o.fillStyle = g; o.fillRect(lx - tw / 2, y0, tw, yEnd - y0);
    }
  };
  if (taped) tape(0.72, yMap(G.stackTop));
  else {
    o.fillStyle = css(scale(mix(f.c.rgb, [235, 232, 226], 0.35), 0.8 * L.mul[1]), 0.75);
    for (const lx of ladders) { o.fillRect(lx - 0.8, yMap(G.top), 1.6, yMap(G.stackTop) - yMap(G.top)); o.fillRect(lx + 2.6, yMap(G.top), 0.9, yMap(G.stackTop) - yMap(G.top)); }
  }
  // hanging slats, back to front where they overlap
  const order = G.ys.map((_, i) => i); if (tt > 0) order.reverse();
  const closed = G.ys.length > 1 && G.w * Math.abs(Math.sin(phiOf(G.ys[0]) - tt)) >= G.pe * 0.98;
  for (const i of order) {
    const yc = yMap(G.ys[i]), phi = phiOf(G.ys[i]);
    const h = G.w * Math.sin(phi - tt) / Math.cos(phi) * sk; // > 0: underside visible
    const a = Math.min(yc - h / 2, yc + h / 2), hh = Math.abs(h);
    const under = h > 0;
    const k = under ? L.under : L.top;
    material(o, f, pat, x0, a, wd, hh, hh / (G.w * sk), lit(k), [f.c.rgb, under ? L.sky * 0.25 : L.sky]);
    // the slat is curved (aluminium) or eased at the edges (wood): lighter towards one edge, darker towards the other
    if (hh > 0.4) { const cg = o.createLinearGradient(0, a, 0, a + hh), m = G.wood ? 0.5 : 1;
      cg.addColorStop(0, `rgba(255,255,255,${0.10 * m})`); cg.addColorStop(0.45, 'rgba(255,255,255,0)'); cg.addColorStop(1, `rgba(0,0,0,${0.18 * m})`);
      o.fillStyle = cg; o.fillRect(x0, a, wd, hh); }
    // the slat's edge facing the camera catches a little more light
    const ey = outside ? (under ? a : a + hh - G.th) : (under ? a + hh - G.th : a);
    o.fillStyle = css(scale(f.c.rgb, Math.min(1.1, L.edge)), 0.85); o.fillRect(x0, ey, wd, Math.max(G.th, 0.35));
  }
  // closed but not blackout: thin lines of light where neighbouring slats meet
  if (closed && !f.s.blackout && L.sky > 0.01) {
    o.globalCompositeOperation = 'screen'; o.fillStyle = css(L.night ? [255, 205, 150] : [255, 246, 228], Math.min(0.5, L.sky * 1.6));
    for (let i = 0; i < G.ys.length - 1; i++) o.fillRect(x0, yMap((G.ys[i] + G.ys[i + 1]) / 2) - 0.3, wd, 0.6);
    o.globalCompositeOperation = 'source-over';
  }
  // ladder strings in front (a front tape is drawn last: it also wraps the stack and the bottom rail)
  if (!taped) { o.fillStyle = css(scale(mix(f.c.rgb, [235, 232, 226], 0.35), 0.95 * L.mul[1]), 0.9);
    for (const lx of ladders) o.fillRect(lx - 0.8, yMap(G.top), 1.6, yMap(G.stackTop) - yMap(G.top)); }
  // stack of raised slats resting on the bottom rail
  const sh = yMap(G.railY) - yMap(G.stackTop);
  if (sh > 0.2) {
    material(o, f, pat, x0, yMap(G.stackTop), wd, sh, 0.15, lit(L.top * 0.9));
    o.fillStyle = 'rgba(0,0,0,.22)';
    const step = Math.max(G.t * sk, 0.25);
    for (let y = yMap(G.stackTop) + step * 0.7; y < yMap(G.railY); y += step) o.fillRect(x0, y, wd, step * 0.3);
  }
  // bottom rail: same material as the slats, rounded front (the cassette is drawn by drawMechanism)
  const rail = (y: number, hgt: number, k: number) => {
    material(o, f, pat, x0 - 2, y, wd + 4, hgt, hgt / (G.w * sk), lit(k));
    const g = o.createLinearGradient(0, y, 0, y + hgt); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    o.fillStyle = g; o.fillRect(x0 - 2, y, wd + 4, hgt);
  };
  rail(yMap(G.railY), G.rail * sk, L.top);
  if (taped) tape(1, yMap(G.railY) + G.rail * sk);
  if (!outside) {
    const sg = o.createLinearGradient(0, yMap(G.railY) + G.rail * sk, 0, yMap(G.railY) + G.rail * sk + 12); sg.addColorStop(0, 'rgba(0,0,0,.18)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = sg; o.fillRect(x0 + 4, yMap(G.railY) + G.rail * sk, wd - 8, 12);
  }
}

/* tilt wand (left) and lift cord with its weight (right), room side only. Like the roller's chain they are drawn a
   little heavier than life (a 2 mm cord would vanish at this scale) so they read clearly in the scene. */
function drawControls(o: CanvasRenderingContext2D, f: Fabric, G: Geo, L: Look, c: number) {
  const span = FAB.bot - G.top, lit = (rgb: RGB, k = 1) => [rgb[0] * L.mul[0] * k, rgb[1] * L.mul[1] * k, rgb[2] * L.mul[2] * k] as RGB;
  // wand: clear acrylic rod with a knob
  const wx = FAB.x0 + 16, wy1 = G.top + span * 0.6;
  o.fillStyle = 'rgba(0,0,0,.12)'; o.fillRect(wx + 2, G.top + 4, 6, wy1 - G.top);
  const wg = o.createLinearGradient(wx - 3.5, 0, wx + 3.5, 0); wg.addColorStop(0, css(lit([200, 208, 214]), 0.75)); wg.addColorStop(0.35, css(lit([250, 252, 255]), 0.9)); wg.addColorStop(1, css(lit([170, 178, 186]), 0.8));
  o.fillStyle = wg; o.fillRect(wx - 3.5, G.top, 7, wy1 - G.top);
  o.fillStyle = css(lit([214, 220, 226]), 0.95); o.beginPath(); o.roundRect ? o.roundRect(wx - 5, wy1 - 2, 10, 16, 4) : o.rect(wx - 5, wy1 - 2, 10, 16); o.fill();
  // lift cord: two strands down the right side, longer the higher the blind is pulled, ending in a weight
  const cx = FAB.x1 - 16, cy1 = Math.max(G.railY + G.rail + 40, G.top + span * (0.55 + 0.4 * (1 - c)));
  const col = mix(f.c.rgb, [238, 234, 226], 0.45), lc = lit(col);
  o.lineCap = 'round';
  o.strokeStyle = 'rgba(0,0,0,.14)'; o.lineWidth = 3; o.beginPath(); o.moveTo(cx - 1, G.top + 4); o.lineTo(cx - 1, cy1 + 4); o.moveTo(cx + 5, G.top + 4); o.lineTo(cx + 5, cy1 + 4); o.stroke();
  o.strokeStyle = css(scale(lc, 0.7)); o.lineWidth = 2.6; o.beginPath(); o.moveTo(cx - 2.5, G.top); o.lineTo(cx - 2.5, cy1); o.moveTo(cx + 2.5, G.top); o.lineTo(cx + 2.5, cy1); o.stroke();
  o.strokeStyle = css(lc); o.lineWidth = 1.6; o.beginPath(); o.moveTo(cx - 2.8, G.top); o.lineTo(cx - 2.8, cy1); o.moveTo(cx + 2.2, G.top); o.lineTo(cx + 2.2, cy1); o.stroke();
  const g = o.createLinearGradient(cx - 6, 0, cx + 6, 0); g.addColorStop(0, css(scale(lc, 0.7))); g.addColorStop(0.4, css(scale(lc, 1.1))); g.addColorStop(1, css(scale(lc, 0.6)));
  o.fillStyle = 'rgba(0,0,0,.16)'; o.fillRect(cx - 4, cy1 + 4, 13, 30);
  o.fillStyle = g; o.beginPath(); o.roundRect ? o.roundRect(cx - 6, cy1, 12, 28, 5) : o.rect(cx - 6, cy1, 12, 28); o.fill();
}

const roomPhi = (y: number) => Math.atan2(SCENE.floor.cy - y, PXM * SCENE.floor.Z0); // elevation of a slat seen from the camera

export const venetian: ProductRenderer = {
  id: 'jaluzi',
  // always with a cassette (only its colour is chosen); wood and Truwood also choose the ladder
  controls: () => ['mcol', ...(hasLadderChoice(SERIES[state.series]) ? ['ladder', ...(state.ladder === 'bant' ? ['lcol'] : [])] : []), 'blind', 'tilt'],

  drawInside(e, f, pb, P) {
    const ctx = R.ctx, c = state.blind, G = geom(f.s, c), tint = P.roomRGB;
    const yBot = G.railY + G.rail;
    // room dims as the blind closes in daylight
    const dim = c * (1 - Math.min(1, f.Tv * 2.4)) * P.day * 0.38;
    if (dim > 0.004) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const r of PANES) { const y0 = Math.max(r[1], yBot); if (r[3] > y0) ctx.rect(r[0], y0, r[2] - r[0], r[3] - y0); }
      ctx.clip('evenodd'); ctx.fillStyle = `rgba(12,10,8,${dim})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    // sun: freely below the bottom rail, in stripes between the slats
    sunPatch(e, 0.56, mAt(yBot), e.sunCol, 0.85 * e.direct * P.day);
    const os = openAt(rad(Math.max(0, e.alt)), rad(state.tilt));
    if (os > 0.01 && G.nh > 1) {
      const bands: number[][] = [];
      for (let i = 0; i < G.nh; i++) {
        const yA = G.ys[i], yB = i + 1 < G.nh ? G.ys[i + 1] : G.stackTop;
        const m2 = Math.min(2.33, mAt(yA)), m1 = Math.max(0.56, mAt(yB)); if (m2 <= m1) continue;
        bands.push([m2 - (m2 - m1) * os, m2]);
      }
      sunBands(e, bands, mix(e.sunCol, f.c.rgb, 0.12), 0.85 * e.direct * P.day);
    }
    // front light from the room, applied once (CLAUDE.md §4.6 rule 1), as for the roller fabric
    const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], ch = tint.map(v => 1 + (v / tl - 1) * 0.45);
    const lvl = clamp(Math.pow(P.room / 0.655, 0.6) * (1 - dim * 0.5), 0.3, 1.05) * 0.88;
    const skyN = clamp(P.sky / 0.68);
    const L: Look = { mul: ch.map(v => v * lvl) as RGB, top: 1, under: 0.74 + 0.12 * P.lamp, sky: 0.16 * skyN * P.day, edge: lvl * 1.05, night: P.day < 0.12 };
    supersampled(FAB.x0 - 8, CAS.y0 - 4, FAB.x1 + 8, FAB.bot + 40, (o, kx, ky) => {
      drawBlind(o, f, G, L, kx, ky, roomPhi, y => y, false);
      drawControls(o, f, G, L, c);
    });
    withCassette(() => drawMechanism(tint, 1 - dim * 0.8, c)); // the roller's cassette, lit by the room the same way
    return { P, pb };
  },

  drawOutside(e, f, day) {
    const ctx = R.ctx, c = state.blind, G = geom(f.s, c);
    const P0 = PANES[0], X0 = XPANES[0];
    const yMap = (y: number) => X0[1] + (y - P0[1]) / (P0[3] - P0[1]) * (X0[3] - X0[1]);
    const frac = clamp((G.railY + G.rail - P0[1]) / (P0[3] - P0[1]));
    const Iin = (1 - day) * 0.88 + 0.15 * day;
    const seeIn = clamp((f.open0 ?? 0) * Iin / (Iin + 0.6 * day + 0.02));
    ctx.save(); ctx.beginPath(); for (const r of XPANES) ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); ctx.clip();
    // daylight on the outer faces; at night only the street light, the room shows between the slats
    const out = mix([60, 56, 62], [205, 205, 212], day).map(v => clamp(v * 1.2, 0, 255) / 255 * (1 - 0.22 * day)) as RGB;
    const L: Look = { mul: out, top: 1, under: 0.8, sky: (1 - day) * 0.18 * (1 - (f.open0 ?? 0)), edge: out[1], night: day < 0.5 };
    supersampled(XPANES[0][0] - 4, X0[1] - 40, XPANES[1][2] + 4, X0[3] + 10, (o, kx, ky) => {
      drawBlind(o, f, G, L, kx, ky, () => rad(4), yMap, true);
    });
    if (day > 0.02) { ctx.globalAlpha = 0.55 * day; ctx.drawImage(R.photos[SCENE.outside.day], 0, 0, W, H); ctx.globalAlpha = 1; }
    ctx.restore();
    // closed at night: the warm light spilling onto the facade and garden goes down with it
    const shut = (1 - (f.open0 ?? 0)) * (f.s.blackout ? 1 : 0.6);
    if (day < 0.9 && shut > 0.05) {
      const a = 0.95 * frac * (1 - day) * shut, Gf = SCENE.facadeGlow;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(XPANES[0][0], XPANES[0][1], XPANES[1][2] - XPANES[0][0], XPANES[0][3] - XPANES[0][1]); ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'multiply';
      const rg = ctx.createRadialGradient(Gf.x, Gf.y0, Gf.r0, Gf.x, Gf.y1, Gf.r1);
      rg.addColorStop(0, css([255 - 150 * a, 255 - 140 * a, 255 - 110 * a])); rg.addColorStop(1, 'rgb(255,255,255)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    return { Iin, seeIn };
  },

  lightThrough(f) { return (1 - state.blind) + state.blind * f.Tv; },
  fabricArea() { return null; },
  dragTo(y) { state.blind = clamp((y - CAS.y1) / (FAB.bot - CAS.y1)); },
};
