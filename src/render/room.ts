/* Room effects shared by every product type: photo blend, sun patch on the floor, glow behind the glass,
   light leaking round an opaque fabric. */
import { R, blurC, blurX, patchC, patchX } from './context';
import { glSun } from './gl';
import { W, H, FAB, PANES, XPANES, SCENE, projF, glass, type Rect } from '../data/scene';
import { clamp, css, mix, sstep, type RGB } from '../util';
import { state } from '../state';
import type { Sun, Blend } from '../light/sun';

export function drawBlend(pb: number, keyA: string, keyB: string) {
  const ctx = R.ctx, photos = R.photos;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(photos[keyA], 0, 0, W, H);
  if (pb > 0.001 && keyB !== keyA) { ctx.globalAlpha = pb; ctx.drawImage(photos[keyB], 0, 0, W, H); ctx.globalAlpha = 1; }
}
/* blurred copy of the scene, for the colour of the light behind the glass */
export function blurCopy(keyA: string, keyB: string, t: number) {
  blurX.globalAlpha = 1; blurX.drawImage(R.photos[keyA], 0, 0, blurC.width, blurC.height);
  if (t > 0.001 && keyB !== keyA) { blurX.globalAlpha = t; blurX.drawImage(R.photos[keyB], 0, 0, blurC.width, blurC.height); blurX.globalAlpha = 1; }
}
export function drawRoom(pb: Blend) {
  drawBlend(pb.t, pb.a, pb.b);
  blurCopy(pb.a, pb.b, pb.t);
}
/* outside: night photo with the day photo over it */
export function drawFacade(day: number) {
  const ctx = R.ctx, { day: D, night: N } = SCENE.outside;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(R.photos[N], 0, 0, W, H);
  if (day > 0.001) { ctx.globalAlpha = day; ctx.drawImage(R.photos[D], 0, 0, W, H); ctx.globalAlpha = 1; }
  blurCopy(N, D, day);
}

/* sunlight through the window onto the floor, between heights h1 and h2 (m) of the window opening */
export function sunPatch(e: Sun, h1: number, h2: number, color: RGB, alpha: number) {
  if (e.direct <= 0 || alpha <= 0.004 || h2 <= h1) return;
  const ctx = R.ctx, A = SCENE.sunArea;
  const ta = Math.tan(Math.max(3, e.alt) * Math.PI / 180), tr = Math.tan(clamp(e.rel, -78, 78) * Math.PI / 180);
  const pt = (X: number, h: number) => { const D = Math.min(4.6, h / ta); return projF(X - D * tr, 0, D); };
  const g = glass(), p = [pt(g.x0, h2), pt(g.x1, h2), pt(g.x1, h1), pt(g.x0, h1)];
  patchX.setTransform(1, 0, 0, 1, 0, 0); patchX.clearRect(0, 0, patchC.width, patchC.height);
  patchX.setTransform(patchC.width / W, 0, 0, patchC.height / H, 0, 0);
  patchX.fillStyle = css(color, 1); patchX.beginPath(); p.forEach((q, i) => i ? patchX.lineTo(q[0], q[1]) : patchX.moveTo(q[0], q[1])); patchX.closePath(); patchX.fill();
  // mullion shadow (a single sash has none)
  patchX.globalCompositeOperation = 'destination-out'; patchX.fillStyle = 'rgba(0,0,0,.9)';
  if (!isNaN(g.mid)) { const m = [pt(g.mid - 0.025, h2), pt(g.mid + 0.025, h2), pt(g.mid + 0.025, h1), pt(g.mid - 0.025, h1)]; patchX.beginPath(); m.forEach((q, i) => i ? patchX.lineTo(q[0], q[1]) : patchX.moveTo(q[0], q[1])); patchX.closePath(); patchX.fill(); }
  // feather the sides so the patch never ends in a hard edge near the sofa or the plant
  patchX.globalCompositeOperation = 'destination-in';
  const fm = patchX.createLinearGradient(A.x0, 0, A.x1, 0); fm.addColorStop(0, 'rgba(0,0,0,0)'); fm.addColorStop(0.14, 'rgba(0,0,0,1)'); fm.addColorStop(0.86, 'rgba(0,0,0,1)'); fm.addColorStop(1, 'rgba(0,0,0,0)');
  patchX.fillStyle = fm; patchX.fillRect(0, 0, W, H);
  patchX.globalCompositeOperation = 'source-over';
  composeSun(patchC, color, alpha);
}
/* put a sun mask (whole scene, coverage in alpha) on the floor: in linear light on the WebGL stage, else 2D */
function composeSun(mask: HTMLCanvasElement, color: RGB, alpha: number) {
  const ctx = R.ctx, A = SCENE.sunArea;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(A.x0, A.y0); ctx.lineTo(A.x1, A.y0); ctx.lineTo(A.x1, H); ctx.lineTo(A.x0, H); ctx.closePath(); ctx.clip();
  if (!glSun(ctx, mask, W, H, color, alpha, A.x0, A.y0, A.x1, H)) {
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = alpha; ctx.drawImage(mask, 0, 0, W, H);
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = alpha * 0.32; ctx.drawImage(mask, 0, 0, W, H);
  }
  ctx.restore();
}

/* sunlight through many horizontal gaps (venetian slats): one band per gap, [h1, h2] in metres of the window
   opening. Drawn at half scene resolution (a 50 mm slat gives stripes ≈10 scene px apart on the floor), then
   softened by the sun's penumbra: 0.53° over ≈2.7 m of light path ≈ 2.5 cm, ≈6 scene px on the floor. */
const bandC = document.createElement('canvas'); bandC.width = Math.round(W / 2); bandC.height = Math.round(H / 2);
const bandX = bandC.getContext('2d') as CanvasRenderingContext2D;
const bandT = document.createElement('canvas'); bandT.width = bandC.width; bandT.height = bandC.height;
const bandTX = bandT.getContext('2d') as CanvasRenderingContext2D;
export function sunBands(e: Sun, bands: number[][], color: RGB, alpha: number) {
  const g = glass(); sunRects(e, bands.map(([h1, h2]) => [g.x0, g.x1, h1, h2]), color, alpha);
}
/* the same for any rectangles of the window opening: [X0, X1] metres across (camera axis = 0; glass() gives the edges),
   [h1, h2] metres up. Vertical louvers give tall narrow rectangles. */
export function sunRects(e: Sun, rects: number[][], color: RGB, alpha: number) {
  if (e.direct <= 0 || alpha <= 0.004 || !rects.length) return;
  const ctx = R.ctx, A = SCENE.sunArea;
  const ta = Math.tan(Math.max(3, e.alt) * Math.PI / 180), tr = Math.tan(clamp(e.rel, -78, 78) * Math.PI / 180);
  const pt = (X: number, h: number) => { const D = Math.min(4.6, h / ta); return projF(X - D * tr, 0, D); };
  const poly = (x: CanvasRenderingContext2D, X0: number, X1: number, h1: number, h2: number) => {
    const p = [pt(X0, h2), pt(X1, h2), pt(X1, h1), pt(X0, h1)]; x.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) x.lineTo(p[i][0], p[i][1]); x.closePath();
  };
  bandX.setTransform(1, 0, 0, 1, 0, 0); bandX.clearRect(0, 0, bandC.width, bandC.height);
  bandX.setTransform(bandC.width / W, 0, 0, bandC.height / H, 0, 0);
  bandX.fillStyle = css(color, 1); bandX.beginPath();
  for (const [X0, X1, h1, h2] of rects) if (h2 > h1 && X1 > X0) poly(bandX, X0, X1, h1, h2);
  bandX.fill();
  bandX.globalCompositeOperation = 'destination-out'; bandX.fillStyle = 'rgba(0,0,0,.9)'; // mullion shadow
  const hMin = Math.min(...rects.map(b => b[2])), hMax = Math.max(...rects.map(b => b[3]));
  const gm = glass().mid; if (!isNaN(gm)) { bandX.beginPath(); poly(bandX, gm - 0.025, gm + 0.025, hMin, hMax); bandX.fill(); }
  bandX.globalCompositeOperation = 'destination-in';
  const fm = bandX.createLinearGradient(A.x0, 0, A.x1, 0); fm.addColorStop(0, 'rgba(0,0,0,0)'); fm.addColorStop(0.14, 'rgba(0,0,0,1)'); fm.addColorStop(0.86, 'rgba(0,0,0,1)'); fm.addColorStop(1, 'rgba(0,0,0,0)');
  bandX.fillStyle = fm; bandX.fillRect(0, 0, W, H);
  bandX.globalCompositeOperation = 'source-over';
  // penumbra: the further the floor from the window, the softer the stripes; one average blur is enough here
  bandTX.clearRect(0, 0, bandT.width, bandT.height);
  try { bandTX.filter = `blur(${(3 * (bandC.width / W)).toFixed(2)}px)`; } catch (err) { }
  bandTX.drawImage(bandC, 0, 0); try { bandTX.filter = 'none'; } catch (err) { }
  composeSun(bandT, color, alpha);
}

/* smooth glow per pane: average brightness behind the glass, as a soft vertical gradient,
   tinted by the yarn colour (diffuse transmission carries no image detail) */
export function paneGlow(panes: Rect[], rgb: RGB, warm?: boolean) {
  const ctx = R.ctx, stops = paneGlowStops(panes, rgb, warm);
  panes.forEach((p, j) => {
    const g = ctx.createLinearGradient(0, p[1], 0, p[3]);
    stops[j].forEach((c, i) => g.addColorStop(i / 4, css(c)));
    ctx.fillStyle = g; ctx.fillRect(p[0], p[1], p[2] - p[0], p[3] - p[1]);
  });
}
/* the glow colours: 5 per pane, top to bottom, from the blurred scene behind the glass */
export function paneGlowStops(panes: Rect[], rgb: RGB, warm?: boolean): RGB[][] {
  const d = blurX.getImageData(0, 0, blurC.width, blurC.height).data, bw = blurC.width, sx = bw / W, sy = blurC.height / H;
  return panes.map(p => [0, 1, 2, 3, 4].map(i => {
    const y = Math.min(blurC.height - 1, Math.round((p[1] + (p[3] - p[1]) * i / 4) * sy));
    let r = 0, gg = 0, b = 0, n = 0;
    for (let x = Math.round(p[0] * sx); x <= Math.round(p[2] * sx); x++) { const k = (y * bw + x) * 4; r += d[k]; gg += d[k + 1]; b += d[k + 2]; n++; }
    const lum = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / n / 255;
    return warm ? [rgb[0] * r / n / 255 * 1.6, rgb[1] * gg / n / 255 * 1.6, rgb[2] * b / n / 255 * 1.6] : [rgb[0] * lum * 1.1, rgb[1] * lum * 1.1, rgb[2] * lum * 1.1];
  }));
}

/* opaque fabric: light escapes only around the sides and glows on the wall */
export function lightLeak(k: number, y0: number, y1: number) {
  if (k < 0.02 || y1 - y0 < 4) return;
  const ctx = R.ctx;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const N = 24, hh = (y1 - y0) / N;
  for (const [xe, dir] of [[FAB.x0, -1], [FAB.x1, 1]]) {
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, a = k * Math.pow(Math.sin(Math.PI * t), 0.7); // fades out at top and bottom
      const g = ctx.createLinearGradient(xe, 0, xe + dir * 46, 0);
      g.addColorStop(0, `rgba(255,244,226,${0.34 * a})`); g.addColorStop(0.3, `rgba(255,244,226,${0.12 * a})`); g.addColorStop(1, 'rgba(255,244,226,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.min(xe, xe + dir * 46), y0 + i * hh, 46, hh + 0.5);
      ctx.fillStyle = `rgba(255,248,236,${0.3 * a})`; ctx.fillRect(dir < 0 ? xe - 1.5 : xe, y0 + i * hh, 1.5, hh + 0.5);
    }
  }
  ctx.restore();
}

/* soft contact shadow under a horizontal edge (cassette, rail): a band [x0, x1] from y down by `depth` scene px,
   optionally shifted sideways (a low sun moves a rail's shadow along the sill) */
export function shadowBand(x0: number, x1: number, y: number, depth: number, alpha: number, shift = 0) {
  if (alpha < 0.005) return;
  const ctx = R.ctx;
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + depth); g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(0.35, `rgba(0,0,0,${alpha * 0.45})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 + shift + 6, y); ctx.lineTo(x1 + shift - 6, y); ctx.lineTo(x1 + shift * 1.6, y + depth); ctx.lineTo(x0 + shift * 1.6, y + depth); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* sunlight through a fabric takes its colour and bounces faintly onto the wall around the window and the floor in
   front of it (REALISM.md A6). amount: direct sun × daylight × transmission, 0..1 */
export function wallBounce(rgb: RGB, amount: number) {
  if (amount < 0.01) return;
  const ctx = R.ctx, [x0, y0, x1] = [PANES[0][0], PANES[0][1], PANES[PANES.length - 1][2]], y1 = PANES[0][3], cx = (x0 + x1) / 2, a = Math.min(0.16, amount * 0.22);
  ctx.save(); ctx.globalCompositeOperation = 'soft-light';
  // a broad, soft glow round the reveal, strongest just below the window
  const g = ctx.createRadialGradient(cx, y1 + 40, 120, cx, y1 + 40, (x1 - x0) * 0.85);
  g.addColorStop(0, css(rgb, a)); g.addColorStop(1, css(rgb, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.fill('evenodd');
  ctx.restore();
}

/* outside view by day: the sky and garden mirrored in the glass, laid over the blind behind it. A third of the photo's
   glass is enough: more than that also brings back the photo's dark room and buries a light blind that the sun is
   lighting from the outside (which reads clearly through real glass). Over bare glass it changes nothing (same photo). */
export function glassReflection(day: number) {
  const ctx = R.ctx; ctx.globalAlpha = 0.32 * day; ctx.drawImage(R.photos[SCENE.outside.day], 0, 0, W, H); ctx.globalAlpha = 1;
}

/* The facade by hour (outside view). There are two facade photos only (day, night), so the hour lives here: the day
   photo is taken as the wall in shade (soft sky light); on top of it
   - the light level and colour of the sky: dimmer, bluer and finally dusky as the sun nears the horizon, a warm cast in
     the golden hour, so morning, midday, evening and dusk no longer look alike;
   - direct sun when it stands in front of this facade on a clear day: warm light on the wall, the eave's shadow on its
     top edge (deeper the higher the sun) and the window reveal's shadow on the sun side of the frame.
   The glass is left out: the blind and the room behind it are the product's to draw. Photo lines (scene px, measured):
   per room (SCENE.facadeLines): the living room's facade has sky above 172, eave 172..205, wall to 1370, garden below. */
export function facadeLight(e: Sun, day: number) {
  if (day < 0.01) return;
  const { sky: SKY_Y, eave: EAVE_Y, ground: GROUND_Y } = SCENE.facadeLines;
  const ctx = R.ctx, low = 1 - sstep(1, 28, e.alt), dusk = 1 - sstep(-4, 6, e.alt);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
  for (const r of XPANES) ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
  ctx.clip('evenodd');
  // sky light: level and colour (multiply, weighted by how much of the day photo is showing)
  const lvl = 1 - 0.22 * low - 0.3 * dusk;
  const amb = mix([255 * lvl, 255 * lvl, 255 * lvl], [255 * lvl, 228 * lvl, 196 * lvl], 0.55 * e.gold);
  const ambDusk = mix(amb, [196, 196, 232].map(v => v * lvl), 0.6 * dusk);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = day;
  ctx.fillStyle = css(ambDusk); ctx.fillRect(0, SKY_Y, W, H - SKY_Y);
  // the sky band itself: warmer at the horizon side in the golden hour, deeper blue at dusk
  ctx.fillStyle = css(mix(mix([255, 255, 255], [255, 214, 178], 0.7 * e.gold), [150, 160, 215], 0.7 * dusk)); ctx.fillRect(0, 0, W, SKY_Y);
  const sun = e.direct * day;
  if (sun > 0.01) {
    // sunlit wall: warm light (soft-light: the pale render lifts and warms, the dark frame stays dark), strongest when the
    // sun faces the wall
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 1;
    ctx.fillStyle = css(e.sunCol, 0.85 * sun); ctx.fillRect(0, EAVE_Y, W, GROUND_Y - EAVE_Y);
    ctx.fillStyle = css(e.sunCol, 0.6 * sun); ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    // the eave's shadow on the top of the wall: ≈0.35 m overhang, 426 px per m at the wall
    ctx.globalCompositeOperation = 'multiply';
    const depth = clamp(0.35 * Math.tan(e.alt * Math.PI / 180) / Math.max(0.2, Math.cos(e.rel * Math.PI / 180)), 0, 2.2) * 426;
    const sh = ctx.createLinearGradient(0, EAVE_Y, 0, EAVE_Y + depth + 30);
    sh.addColorStop(0, `rgba(150,158,182,${0.75 * sun})`); sh.addColorStop(depth / (depth + 30), `rgba(170,176,198,${0.6 * sun})`); sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(0, EAVE_Y, W, depth + 30);
    // the reveal: the frame stands ≈12 cm deep in the wall, so the sun-side edge of the opening throws a strip of shade
    const side = Math.sign(e.rel) || 1, w = clamp(0.12 * Math.tan(Math.abs(e.rel) * Math.PI / 180), 0.01, 0.3) * 426;
    const x0 = XPANES[0][0] - 18, x1 = XPANES[XPANES.length - 1][2] + 18, y0 = XPANES[0][1] - 18, y1 = XPANES[0][3] + 6;
    ctx.fillStyle = `rgba(140,148,172,${0.55 * sun})`;
    if (side > 0) ctx.fillRect(x0, y0, w, y1 - y0); else ctx.fillRect(x1 - w, y0, w, y1 - y0);
    const top = clamp(0.12 * Math.tan(e.alt * Math.PI / 180), 0.01, 0.4) * 426; ctx.fillRect(x0, y0, x1 - x0, top);
  } else if (state.weather !== 'bulutlu') {
    // clear day, sun behind the house: the wall is in shade, a little cooler than the photo's flat light
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = day * (1 - dusk);
    ctx.fillStyle = 'rgb(232,238,250)'; ctx.fillRect(0, EAVE_Y, W, H - EAVE_Y);
  }
  ctx.restore();
}
