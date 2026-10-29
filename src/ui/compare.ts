/* Compare mode: one fabric per side, sharing the room, time and mechanism. */
import { state, save } from '../state';
import { $, clamp } from '../util';
import { SERIES } from '../data/catalog';
import { render } from '../render/scene';
import { setHint } from './text';
import { buildPanel } from './panel';

export function placeSplit() {
  const on = state.cmp; $('box').classList.toggle('cmp', on); $('split').hidden = !on; $('labA').hidden = !on; $('labB').hidden = !on;
  if (on) $('split').style.left = (state.split * 100) + '%';
}
export function setCompare(on: boolean) {
  state.cmp = on; $('cmpBtn').setAttribute('aria-pressed', String(on));
  if (on) { const a = state.sel.A, s = SERIES[a.series];
    if (state.sel.B.series === a.series && state.sel.B.color === a.color) state.sel.B = { series: a.series, color: (a.color + 1) % s.colors.length };
    state.side = 'B';
  } else state.side = 'A';
  setHint(); buildPanel(); render(); save();
}
export function bindCompare() {
  let splitDrag = false;
  $('split').addEventListener('pointerdown', ev => { splitDrag = true; $('split').setPointerCapture(ev.pointerId); ev.stopPropagation(); });
  $('split').addEventListener('pointermove', ev => { if (!splitDrag) return; const r = $('box').getBoundingClientRect(); state.split = clamp((ev.clientX - r.left) / r.width, 0.08, 0.92); render(); });
  $('split').addEventListener('pointerup', () => { splitDrag = false; });
  $('split').addEventListener('pointercancel', () => { splitDrag = false; });
  $('split').addEventListener('keydown', ev => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { state.split = clamp(state.split + (ev.key === 'ArrowLeft' ? -0.03 : 0.03), 0.08, 0.92); render(); ev.preventDefault(); } });
  $('cmpBtn').addEventListener('click', () => setCompare(!state.cmp));
  $('side').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.side = b.dataset.v; buildPanel(); });
}
