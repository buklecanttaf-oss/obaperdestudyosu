/* Zooming into the room (up to ×8): the scene itself is redrawn for the smaller view, so the fabric, the hardware's 3D and the
   light are drawn at that size (not a blown-up picture). Wheel / trackpad pinch / two-finger pinch zoom round the pointer,
   a double click zooms in there (or back out); the plain wheel scrolls the page unless already zoomed in, + / − buttons on the scene; while zoomed in a drag moves round the room instead
   of moving the blind (the blind's slider still works). The magnifier stays for macro detail of the weave. */
import { $ } from '../util';
import { t } from '../i18n';
import { R, applyZoom } from '../render/context';
import { render } from '../render/scene';
import { lens } from '../render/lens';

const cv = () => R.cv;
const frac = (cx: number, cy: number) => { const r = cv().getBoundingClientRect(); return { fx: (cx - r.left) / r.width, fy: (cy - r.top) / r.height }; };
function zoomTo(z: number, clientX?: number, clientY?: number) {
  const V = R.view, r = cv().getBoundingClientRect();
  const { fx, fy } = clientX === undefined ? { fx: 0.5, fy: 0.5 } : frac(clientX, clientY!);
  const px = V.x + fx * V.w, py = V.y + fy * V.h; // the scene point under the pointer stays under it
  R.zoom.z = z; const w = R.base.w / Math.min(8, Math.max(1, z)), h = R.base.h / Math.min(8, Math.max(1, z));
  R.zoom.cx = px - (fx - 0.5) * w; R.zoom.cy = py - (fy - 0.5) * h; void r;
  applyZoom(); update(); render();
}
function update() {
  const z = R.zoom.z, on = z > 1.001;
  $('zoomVal').textContent = '×' + (z < 10 ? Math.round(z * 10) / 10 : Math.round(z));
  ($('zoomOut') as HTMLButtonElement).disabled = !on; ($('zoomIn') as HTMLButtonElement).disabled = z >= 7.99;
  $('box').classList.toggle('zoomed', on);
  $('zoomHint').hidden = !on;
}
export const zoomed = () => R.zoom.z > 1.001;
export const resetZoom = () => { if (zoomed()) zoomTo(1); };

export function bindZoom() {
  const c = cv(), pts = new Map<number, { x: number; y: number }>();
  let pan: { x: number; y: number; cx: number; cy: number } | null = null, pinch: { d: number; z: number } | null = null;
  $('zoomIn').addEventListener('click', () => zoomTo(R.zoom.z * 1.6));
  $('zoomOut').addEventListener('click', () => zoomTo(R.zoom.z / 1.6));
  $('zoomVal').addEventListener('click', () => zoomTo(1));
  // the wheel scrolls the page (user: scrolling got stuck over the scene); Ctrl + wheel and a trackpad pinch (ctrlKey) zoom,
  // and once zoomed in the wheel zooms too (out again)
  c.addEventListener('wheel', ev => { if (lens.on || (!ev.ctrlKey && !ev.metaKey && !zoomed())) return; ev.preventDefault();
    zoomTo(R.zoom.z * Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.012 : 0.0025)), ev.clientX, ev.clientY); }, { passive: false });
  c.addEventListener('dblclick', ev => { if (lens.on) return; zoomTo(zoomed() ? 1 : 2.5, ev.clientX, ev.clientY); });
  // capture phase: these run before the blind's own drag (ui/events.ts) and stop it while panning / pinching
  c.addEventListener('pointerdown', ev => {
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: R.zoom.z }; pan = null; ev.stopImmediatePropagation(); return; }
    if (zoomed() && !lens.on) { c.setPointerCapture(ev.pointerId); pan = { x: ev.clientX, y: ev.clientY, cx: R.zoom.cx, cy: R.zoom.cy }; ev.stopImmediatePropagation(); }
  }, { capture: true });
  c.addEventListener('pointermove', ev => {
    if (pts.has(ev.pointerId)) pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); ev.stopImmediatePropagation(); return; }
    if (pan) { const r = c.getBoundingClientRect(); R.zoom.cx = pan.cx - (ev.clientX - pan.x) / r.width * R.view.w; R.zoom.cy = pan.cy - (ev.clientY - pan.y) / r.height * R.view.h;
      applyZoom(); render(); ev.stopImmediatePropagation(); }
    else if (zoomed() && !lens.on && ev.pointerType === 'mouse') c.style.cursor = 'grab';
  }, { capture: true });
  const up = (ev: PointerEvent) => { pts.delete(ev.pointerId); if (pts.size < 2) pinch = null; if (pan) { pan = null; ev.stopImmediatePropagation(); } };
  c.addEventListener('pointerup', up, { capture: true }); c.addEventListener('pointercancel', up, { capture: true });
  document.addEventListener('oba:lang', () => { $('zoomHint').textContent = t('zoomHint'); });
  update();
}
