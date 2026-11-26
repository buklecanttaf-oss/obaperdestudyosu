/* Cross-sections of the aluminium parts, from the Oba catalogue drawings, as three.js shapes in metres:
   u = distance from the wall (towards the room), v = height (0 at the part's lower edge). Extruded along x they give the 3D parts used
   in the room scene and in the close-up viewer. Wall thickness 1.5 mm (cassettes) / 1.3 mm (Ada valance, catalogue) is drawn;
   the clip-in grooves inside are left out (never seen). Side-cap sizes are not in the catalogue: ASSUMPTION from its photos. */
import { THREE } from './three3d';
import { VALANCE, type Cassette } from '../data/options';

const mm = 0.001;
/* a closed polyline outline (u, v in mm) → shape in metres */
function outline(pts: number[][]) { const s = new THREE.Shape(); pts.forEach(([u, v], i) => i ? s.lineTo(u * mm, v * mm) : s.moveTo(u * mm, v * mm)); s.closePath(); return s; }

/* rounded cassette front as shares of its depth: where the top ends, the curve's control point, where it meets the bottom */
const ROUND = { top: 0.6, bulge: 1.18, foot: 0.72 };
/* closed cassette: square (top plate + flat front, small lip turned in at the bottom) or rounded (top plate + front bulging out) */
export function cassetteShape(K: Cassette): THREE.Shape {
  const d = K.w, h = K.h, t = 1.5;
  if (K.shape === 'kare') return outline([[0, h], [d, h], [d, 0], [d - 9, 0], [d - 9, t], [d - t, t], [d - t, h - t], [0, h - t]]);
  // rounded front (5001, 5002): the top runs ≈ 60 % out, then the face curves out to the full depth half way down and back in
  const s = new THREE.Shape(), a = d * ROUND.top;
  s.moveTo(0, h * mm); s.lineTo(a * mm, h * mm);
  s.quadraticCurveTo(d * ROUND.bulge * mm, h * 0.5 * mm, d * ROUND.foot * mm, 0);
  s.lineTo((d * ROUND.foot - t) * mm, 0);
  s.quadraticCurveTo((d * ROUND.bulge - 2 * t) * mm, h * 0.5 * mm, (a - t) * mm, (h - t) * mm);
  s.lineTo(0, (h - t) * mm); s.closePath(); return s;
}

/* the cassette's outer outline, filled: its end cap */
export function cassetteOuter(K: Cassette): THREE.Shape {
  const d = K.w * mm, h = K.h * mm, s = new THREE.Shape();
  if (K.shape === 'kare') { s.moveTo(0, 0); s.lineTo(d, 0); s.lineTo(d, h); s.lineTo(0, h); s.closePath(); return s; }
  s.moveTo(0, h); s.lineTo(d * ROUND.top, h); s.quadraticCurveTo(d * ROUND.bulge, h * 0.5, d * ROUND.foot, 0); s.lineTo(0, 0); s.closePath(); return s;
}

/* Ada valance (catalogue s.5): front panel, top lip 16.8 mm and bottom lip 5.5 mm turned towards the wall; u = 0 is its front face */
export function valanceShape(): THREE.Shape {
  const h = VALANCE.h, t = VALANCE.wall, a = VALANCE.topLip, b = VALANCE.botLip;
  return outline([[0, 0], [0, h], [-a, h], [-a, h - t], [-t, h - t], [-t, t], [-b, t], [-b, 0]]);
}

/* decorative side cap (Ada catalogue s.10–11; Oba showroom photos): a thin aluminium plate at each end of the roll, across its axis, so
   its shape shows from the side — a "D" with the flat side on the wall and the round side to the room (oval), or a square with eased
   corners (kare) — and it is larger than the roll, covering its end. Its outer face is `out` = 50 mm beyond the fabric's edge (the
   catalogue's "5 cm between the cap's outside and the fabric"); the roll runs up to it. ASSUMPTION from the photos: 8 mm thick,
   90 mm high (140 mm for the double cap), 100 mm deep */
export const CAP = { h: 90, hDual: 140, d: 100, t: 8, out: 50 };
/* the cap's side outline (u = off the wall, v = up, metres) */
export function capShape(oval: boolean, dual: boolean): THREE.Shape {
  const h = (dual ? CAP.hDual : CAP.h) * mm, d = CAP.d * mm, r = h / 2, c = 0.008, s = new THREE.Shape();
  if (oval) { s.moveTo(0, 0); s.lineTo(d - r, 0); s.absarc(d - r, r, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0, h); s.closePath(); return s; }
  s.moveTo(0, 0); s.lineTo(d - c, 0); s.quadraticCurveTo(d, 0, d, c); s.lineTo(d, h - c); s.quadraticCurveTo(d, h, d - c, h); s.lineTo(0, h); s.closePath(); return s;
}
/* the plate: the outline extruded across the roll's axis (x), CAP.t thick, edges eased */
export const capGeometry = (oval: boolean, dual: boolean) => extrudeX(capShape(oval, dual), CAP.t * mm, 0.0012);

/* extrude a cross-section along x (length L, starting at x = 0): the shape's u becomes z (off the wall), v becomes y */
export function extrudeX(shape: THREE.Shape, L: number, bevel = 0.0004): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  g.rotateY(-Math.PI / 2); g.translate(L, 0, 0); // (u, v, w) → (x = L − w, y = v, z = u); a rotation keeps the faces' winding (a mirror would turn them inside out)
  return g;
}
