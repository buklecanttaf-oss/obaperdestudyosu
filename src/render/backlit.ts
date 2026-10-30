/* Panel close-up of the swatch: "front light" or "hold to the light". */
import { state } from '../state';
import { clamp } from '../util';
import { fabric, type Fabric } from '../light/fabric';
import { loadTex } from './fabric';
import { i18n, t, pct } from '../i18n';
import { PERF_OPEN } from '../light/slats';
import { isSlatLike } from '../data/catalog';
import { lightPct } from '../ui/text';

const lc = document.getElementById('loupe') as HTMLCanvasElement, lx = lc.getContext('2d') as CanvasRenderingContext2D;
export const loupeCanvas = lc;

/* "hold to the light": per pixel, light reaches the eye through the gaps between yarns (pixels darker than
   their surroundings in the front-lit photo) and diffusely through the yarn itself, tinted by its colour.
   Exposure is set like a camera pointed at a window, so open weaves show bright pinholes and dense
   fabrics glow evenly. */
function backlit(im: CanvasImageSource & { width: number; height: number }, dx: number, dy: number, sc: number, W2: number, H2: number, f: Fabric, label: string) {
  const oc = document.createElement('canvas'); oc.width = W2; oc.height = H2; const ox = oc.getContext('2d', { willReadFrequently: true });
  ox.drawImage(im, dx, dy, im.width * sc, im.height * sc);
  let A: ImageData; try { A = ox.getImageData(0, 0, W2, H2); } catch (e) { lx.drawImage(im, dx, dy, im.width * sc, im.height * sc); return; }
  const sm = document.createElement('canvas'); sm.width = Math.max(4, W2 / 14 | 0); sm.height = Math.max(4, H2 / 14 | 0);
  const smx = sm.getContext('2d'); smx.imageSmoothingEnabled = true; smx.imageSmoothingQuality = 'high'; smx.drawImage(oc, 0, 0, sm.width, sm.height);
  ox.clearRect(0, 0, W2, H2); ox.imageSmoothingEnabled = true; ox.drawImage(sm, 0, 0, W2, H2); const B = ox.getImageData(0, 0, W2, H2);
  const a = A.data, m = B.data, n = W2 * H2, diff = f.s.diff ?? 0.32, o = f.o;
  const G = new Float32Array(n), R = new Float32Array(n); let gs = 0;
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const l = 0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2], mm = 0.2126 * m[k] + 0.7152 * m[k + 1] + 0.0722 * m[k + 2] + 1, r = l / mm;
    R[i] = r; const g = Math.pow(clamp((0.98 - r) * 2.4), 1.6); G[i] = g; gs += g; }
  const gm = gs / n > 0.004 ? gs / n : 1;
  const out = new Float32Array(n * 3); let lum = 0;
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const yarn = diff * clamp(1.7 - 0.85 * R[i], 0.35, 1.6), hole = 0.7 * o * G[i] / gm;
    for (let c = 0; c < 3; c++) { const v = hole + yarn * Math.pow(a[k + c] / 255, 0.85); out[i * 3 + c] = v; }
    lum += 0.2126 * out[i * 3] + 0.7152 * out[i * 3 + 1] + 0.0722 * out[i * 3 + 2]; }
  lum /= n; const target = 0.18 + 0.7 * Math.pow(f.L, 0.75) + 0.12 * Math.min(1, o * 8), E = target / Math.max(lum, 1e-4), L = [255, 247, 232];
  for (let i = 0, k = 0; i < n; i++, k += 4) { for (let c = 0; c < 3; c++) { const v = out[i * 3 + c] * E; a[k + c] = L[c] * (v / (1 + 0.28 * v)) * 1.28; } a[k + 3] = 255; }
  ox.putImageData(A, 0, 0); const d0 = Math.min(2, window.devicePixelRatio || 1);
  try { lx.filter = `blur(${0.45 * d0}px)`; } catch (e) { } lx.drawImage(oc, 0, 0); try { lx.filter = 'none'; } catch (e) { }
  // how much light gets through, written on the swatch
  lx.font = `600 ${Math.round(12 * Math.min(2, window.devicePixelRatio || 1))}px "JetBrains Mono", monospace`;
  const txt = (i18n.lang === 'en' ? 'light ' : 'ışık ') + label, d2 = Math.min(2, window.devicePixelRatio || 1);
  const tw = lx.measureText(txt).width; lx.fillStyle = 'rgba(14,16,20,.6)'; lx.fillRect(8 * d2, 8 * d2, tw + 12 * d2, 20 * d2);
  lx.fillStyle = '#fff'; lx.textBaseline = 'middle'; lx.fillText(txt, 14 * d2, 18 * d2);
}

export function drawLoupe() {
  const r = lc.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  lc.width = Math.max(1, Math.round(r.width * d)); lc.height = Math.max(1, Math.round(r.height * d));
  const f = fabric();
  // slats: the swatch is turned so the slat runs across; the slat itself lets light through only if perforated
  const slat = isSlatLike(f.model), label = slat ? (f.s.perforated ? '≈ ' + pct(PERF_OPEN * 100) + ' (' + t('est') + ')' : pct(0)) : lightPct(f);
  loadTex(f.c).then(im0 => { if (fabric().c.id !== f.c.id) return;
    let im: any = im0;
    if (slat) { const r = document.createElement('canvas'); r.width = im0.height; r.height = im0.width; const x = r.getContext('2d'); x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(im0, 0, 0); im = r; }
    const W2 = lc.width, H2 = lc.height, sc = Math.max(W2 / im.width, H2 / im.height) * 1.35;
    lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1;
    const dx = (W2 - im.width * sc) / 2, dy = (H2 - im.height * sc) / 2;
    if (state.lit === 'back' && (f.blackout || (slat && !f.s.perforated))) {
      lx.drawImage(im, dx, dy, im.width * sc, im.height * sc);
      lx.fillStyle = 'rgba(8,7,6,.82)'; lx.fillRect(0, 0, W2, H2);
      const g = lx.createLinearGradient(0, 0, W2 * 0.03, 0); g.addColorStop(0, 'rgba(255,240,215,.45)'); g.addColorStop(1, 'rgba(255,240,215,0)');
      lx.globalCompositeOperation = 'screen'; lx.fillStyle = g; lx.fillRect(0, 0, W2 * 0.03, H2); lx.globalCompositeOperation = 'source-over';
      lx.font = `600 ${Math.round(12 * Math.min(2, window.devicePixelRatio || 1))}px "JetBrains Mono", monospace`;
      { const d2 = Math.min(2, window.devicePixelRatio || 1), txt = (i18n.lang === 'en' ? 'light ' : 'ışık ') + label, tw = lx.measureText(txt).width;
        lx.fillStyle = 'rgba(255,255,255,.14)'; lx.fillRect(8 * d2 + W2 * 0.03, 8 * d2, tw + 12 * d2, 20 * d2); lx.fillStyle = '#fff'; lx.textBaseline = 'middle'; lx.fillText(txt, 14 * d2 + W2 * 0.03, 18 * d2); }
    } else if (state.lit === 'back') {
      backlit(im, dx, dy, sc, W2, H2, slat ? { ...f, o: PERF_OPEN, s: { ...f.s, diff: 0.02 } } : f, label);
    } else {
      lx.drawImage(im, dx, dy, im.width * sc, im.height * sc);
      const g = lx.createLinearGradient(0, 0, W2, H2); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); lx.fillStyle = g; lx.fillRect(0, 0, W2, H2);
    }
  }).catch(() => { });
}
