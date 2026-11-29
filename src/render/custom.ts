/* "Kendi odan": the user's own window on an empty wall. The window is not in the photo: for every hour's photo of the empty room
   (photo/bos-<key>) a new picture is put together here — the wall, the window's reveal and sill, the view (the living room's own
   window photo at the same hour, so the light outside matches), the frame and mullions in the chosen colour — and used as that
   hour's room photo. Everything else (wall paint, light, camera softness, the blinds) then works as in the photographed rooms.
   The window geometry (PANES, FAB, CAS…) comes from the sizes in cm, through the camera: pxPerM at the wall, eye height camH. */
import { SCENE, setGeometry } from '../data/scene';
import { clamp } from '../util';

export interface Custom { w: number; h: number; sill: number; n: number; frame: 'beyaz' | 'antrasit' | 'siyah' }
export const FRAME_RGB = { beyaz: [236, 234, 229], antrasit: [58, 61, 64], siyah: [28, 28, 30] } as const;
const CEIL_M = 2.62, FT = 6; // highest window head that leaves room for a cassette under the ceiling (m); frame width (cm)

/* the sizes a window may have on this wall */
export function fitCustom(c: Custom): Custom {
  const w = clamp(Math.round(c.w) || 180, 40, 420), sill = clamp(Math.round(c.sill) || 0, 0, 200);
  const h = clamp(Math.round(c.h) || 140, 40, Math.round(CEIL_M * 100) - sill);
  return { w, h, sill, n: clamp(Math.round(c.n) || 2, 1, 3), frame: c.frame in FRAME_RGB ? c.frame : 'beyaz' };
}
/* scene rectangles of the window: outer frame, the glass of each sash */
export function customRects(c: Custom) {
  const F = SCENE.floor, k = F.pxPerM / 100, yAt = (m: number) => F.cy - (m - F.camH) * F.pxPerM;
  const x0 = F.cx - c.w / 2 * k, x1 = F.cx + c.w / 2 * k, y0 = yAt((c.sill + c.h) / 100), y1 = yAt(c.sill / 100), ft = FT * k;
  const gw = (x1 - x0 - ft * (c.n + 1)) / c.n, panes: number[][] = [];
  for (let i = 0; i < c.n; i++) { const a = x0 + ft + i * (gw + ft); panes.push([Math.round(a), Math.round(y0 + ft), Math.round(a + gw), Math.round(y1 - ft)]); }
  return { x0, x1, y0, y1, ft, panes };
}
/* the scene's window geometry for these sizes (the same offsets as the photographed living-room window) */
export function customGeometry(c: Custom) {
  const r = customRects(c), ceil = SCENE.ceilingY + 2;
  let casY1 = r.y0 - 30; if (casY1 - 46 < ceil) casY1 = ceil + 46;
  const fab = { x0: Math.round(r.x0 - 35), x1: Math.round(r.x1 + 35), top: Math.round(casY1), bot: Math.round(Math.min(SCENE.floorY - 4, r.y1 + 30)) };
  setGeometry({
    PANES: r.panes, FAB: fab, CAS: { x0: fab.x0 - 14, x1: fab.x1 + 14, y0: Math.round(casY1 - 46), y1: Math.round(casY1) },
    chainBottom: Math.round(Math.min(r.y1 - 40, SCENE.floorY - 60)), reveal: [Math.round(r.x0 - 24), Math.round(r.y0 - 24), Math.round(r.x1 + 24), Math.round(r.y1 + 20)],
  });
}
/* one hour's picture: empty wall + the window */
export function composeCustom(wall: CanvasImageSource, view: CanvasImageSource, viewRect: number[][], c: Custom, W: number, H: number, front: number[][] = []) {
  const cv = document.createElement('canvas'); cv.width = (wall as HTMLImageElement).width; cv.height = (wall as HTMLImageElement).height;
  const x = cv.getContext('2d', { willReadFrequently: true })!, s = cv.width / W; x.scale(s, s);
  x.drawImage(wall, 0, 0, W, H);
  const r = customRects(c);
  // the light on the wall round the window: its level sets how bright the frame and reveal are at this hour
  const d = x.getImageData(Math.round((r.x0 - 120) * s), Math.round(r.y0 * s), Math.max(1, Math.round(80 * s)), Math.max(1, Math.round((r.y1 - r.y0) * s))).data;
  let lum = 0; for (let i = 0; i < d.length; i += 4) lum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; lum = lum / (d.length / 4) / 200;
  const lit = (rgb: readonly number[], k = 1) => `rgb(${rgb.map(v => Math.round(Math.min(255, v * lum * k))).join(',')})`;
  // reveal: the wall turning into the opening, a little darker at the top (the head shades it), and the sill below
  const rv = 24; x.fillStyle = lit([214, 206, 196], 0.95); x.fillRect(r.x0 - rv, r.y0 - rv, r.x1 - r.x0 + 2 * rv, r.y1 - r.y0 + rv);
  const g = x.createLinearGradient(0, r.y0 - rv, 0, r.y0 + 40); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(r.x0 - rv, r.y0 - rv, r.x1 - r.x0 + 2 * rv, rv + 40);
  x.fillStyle = lit([240, 237, 231]); x.fillRect(r.x0 - rv - 10, r.y1, r.x1 - r.x0 + 2 * rv + 20, 16);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(r.x0 - rv - 10, r.y1 + 16, r.x1 - r.x0 + 2 * rv + 20, 4);
  // the view: the living room's two panes side by side, cropped to cover the glass (no parallax: a far garden)
  const gx0 = r.x0 + r.ft, gx1 = r.x1 - r.ft, gy0 = r.y0 + r.ft, gy1 = r.y1 - r.ft, gw = gx1 - gx0, gh = gy1 - gy0;
  const vw = viewRect.reduce((a, q) => a + q[2] - q[0], 0), vh = viewRect[0][3] - viewRect[0][1], sc = Math.max(gw / vw, gh / vh);
  x.save(); x.beginPath(); x.rect(gx0, gy0, gw, gh); x.clip();
  let ox = gx0 + (gw - vw * sc) / 2; const oy = gy0 + (gh - vh * sc) / 2, vs = (view as HTMLImageElement).width / W;
  for (const q of viewRect) { const qw = q[2] - q[0]; x.drawImage(view, q[0] * vs, q[1] * vs, qw * vs, vh * vs, ox, oy, qw * sc, vh * sc); ox += qw * sc; }
  const rg = x.createLinearGradient(gx0, gy0, gx1, gy1); rg.addColorStop(0, 'rgba(255,255,255,.06)'); rg.addColorStop(0.5, 'rgba(255,255,255,0)'); rg.addColorStop(1, 'rgba(255,255,255,.04)');
  x.fillStyle = rg; x.fillRect(gx0, gy0, gw, gh); x.restore();
  // frame and mullions, lit like the wall; a thin shade where the glass meets them
  const fr = FRAME_RGB[c.frame]; x.fillStyle = lit(fr, c.frame === 'beyaz' ? 0.98 : 1.2);
  x.beginPath(); x.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); for (const p of r.panes) x.rect(p[0], p[1], p[2] - p[0], p[3] - p[1]); x.fill('evenodd');
  x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 2; for (const p of r.panes) x.strokeRect(p[0] + 1, p[1] + 1, p[2] - p[0] - 2, p[3] - p[1] - 2);
  x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 2; x.strokeRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  // what stands in front of the wall (sofa, side table, plant) stays in front of a large window too
  if (front.length) {
    x.save(); x.beginPath(); for (const p of front) { for (let i = 0; i < p.length; i += 2) (i ? x.lineTo : x.moveTo).call(x, p[i], p[i + 1]); x.closePath(); } x.clip();
    x.drawImage(wall, 0, 0, W, H); x.restore();
  }
  return cv;
}
