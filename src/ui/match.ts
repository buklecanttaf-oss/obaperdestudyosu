/* "Renk uyumu: Otomatik" (user, Aralık 2026: pick the hardware that suits the chosen blind; whoever does not like it changes it by
   hand). On every change of product, colour or mechanism model the mechanism / cassette colour, the ladder tape, the Ada valance
   and the chain take the colour nearest the fabric or slat (CIELAB ΔE), among what the catalogue offers for that model only.
   A colour changed by hand switches it to "Elle" (by hand) and is kept; "Otomatik" matches again. Ready looks set their own colours. */
import { state } from '../state';
import { SERIES, thickSlat } from '../data/catalog';
import { MECH_COLORS, TAPE_COLORS, CORD_COLORS, VALANCE_COLORS, cordColOk } from '../data/options';
import { mechChoices } from '../render/mechanism';

type RGB = number[];
const rgbOf = (hex: string): RGB => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function lab(c: RGB) {
  const [r, g, b] = c.map(v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; });
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/* the candidate (by index) nearest to the target colour */
function nearest(target: RGB, cands: { i: number; rgb: RGB }[]) {
  const t = lab(target); let best = cands[0]?.i ?? 0, bd = Infinity;
  for (const c of cands) { const l = lab(c.rgb), d = (l[0] - t[0]) ** 2 + (l[1] - t[1]) ** 2 + (l[2] - t[2]) ** 2; if (d < bd) { bd = d; best = c.i; } }
  return best;
}
const mech = (i: number) => ({ i, rgb: rgbOf(MECH_COLORS[i].hex) });

export function autoMatch() {
  if (!state.autoHw) return;
  const sel = state.sel.A, s = SERIES[sel.series], col = s.colors[sel.color].rgb; // the front (room-side) blind sets the look
  const ok = mechChoices(); if (ok.length) state.mcol = nearest(col, ok.map(mech));
  if (thickSlat(s)) state.lcol = nearest(col, TAPE_COLORS.map((c, i) => ({ i, rgb: rgbOf(c.hex) })));
  state.acol = nearest(col, VALANCE_COLORS.map(id => MECH_COLORS.findIndex(m => m.id === id)).filter(i => i >= 0).map(mech));
  const cords = CORD_COLORS.map((c, i) => ({ i, rgb: rgbOf(c.hex) })).filter(c => cordColOk(state.cord, c.i));
  if (cords.length) state.ccol = nearest(col, cords);
}
