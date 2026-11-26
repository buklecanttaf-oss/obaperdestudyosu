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

/* decorative side cap (Ada catalogue s.10–11, Oba showroom photos): seen from the room it is a "D" — flat side over the fabric's top corner,
   rounded side outwards (oval) or a square with eased corners (kare); it stands `d` deep off the wall and holds the roll's end.
   The catalogue's "5 cm between the cap's outside and the fabric": `out` = 50 mm beyond the fabric's edge, `over` = 30 mm over it.
   ASSUMPTION from the photos: 75 mm high (125 mm for the double cap), 85 mm deep */
export const CAP = { h: 75, hDual: 125, out: 50, over: 30, d: 85 };
/* the cap's front outline in metres: x from 0 (its inner, flat side) to ±(over + out) (dir = +1 for the right cap, −1 for the left) */
export function capShape(oval: boolean, dual: boolean, dir: 1 | -1): THREE.Shape {
  const h = (dual ? CAP.hDual : CAP.h) * mm, w = (CAP.over + CAP.out) * mm, r = Math.min(h / 2, w), c = 0.006, s = new THREE.Shape();
  if (oval) { s.moveTo(0, 0); s.lineTo(dir * (w - r), 0); s.absarc(dir * (w - r), h / 2, h / 2, -Math.PI / 2, Math.PI / 2, dir < 0); s.lineTo(0, h); s.closePath(); return s; }
  s.moveTo(0, 0); s.lineTo(dir * (w - c), 0); s.quadraticCurveTo(dir * w, 0, dir * w, c); s.lineTo(dir * w, h - c); s.quadraticCurveTo(dir * w, h, dir * (w - c), h); s.lineTo(0, h); s.closePath(); return s;
}
/* the cap as a solid: the outline extruded from the wall (z = 0) to its depth, edges eased */
export function capGeometry(oval: boolean, dual: boolean, dir: 1 | -1) {
  return new THREE.ExtrudeGeometry(capShape(oval, dual, dir), { depth: CAP.d * mm, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 32 });
}

/* extrude a cross-section along x (length L, starting at x = 0): the shape's u becomes z (off the wall), v becomes y */
export function extrudeX(shape: THREE.Shape, L: number, bevel = 0.0004): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  g.rotateY(-Math.PI / 2); g.translate(L, 0, 0); // (u, v, w) → (x = L − w, y = v, z = u); a rotation keeps the faces' winding (a mirror would turn them inside out)
  return g;
}
