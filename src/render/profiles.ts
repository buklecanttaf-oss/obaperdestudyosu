/* Cross-sections of the aluminium parts, from the Oba catalogue drawings, as three.js shapes in metres:
   u = distance from the wall (towards the room), v = height (0 at the part's lower edge). Extruded along x they give the 3D parts used
   in the room scene and in the close-up viewer. Wall thickness 1.5 mm (cassettes) / 1.3 mm (Ada valance, catalogue) is drawn;
   the clip-in grooves inside are left out (never seen). Side-cap sizes are not in the catalogue: ASSUMPTION from its photos. */
import { THREE } from './three3d';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VALANCE, type Cassette } from '../data/options';

const mm = 0.001;
/* a closed polyline outline (u, v in mm) → shape in metres */
function outline(pts: number[][]) { const s = new THREE.Shape(); pts.forEach(([u, v], i) => i ? s.lineTo(u * mm, v * mm) : s.moveTo(u * mm, v * mm)); s.closePath(); return s; }
/* like outline, but the corners listed in `round` (point indices) are rounded with radius r mm: extruded aluminium is never knife-sharp,
   and the small radius is what catches the light along a profile's edge (a sharp corner reads as painted card) */
function rounded(pts: number[][], round: number[], r: number) {
  const s = new THREE.Shape(), n = pts.length, P = (i: number) => pts[(i + n) % n];
  const toward = (a: number[], b: number[], d: number) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
  pts.forEach((p, i) => {
    if (!round.includes(i)) { i ? s.lineTo(p[0] * mm, p[1] * mm) : s.moveTo(p[0] * mm, p[1] * mm); return; }
    const a = toward(p, P(i - 1), r), b = toward(p, P(i + 1), r);
    i ? s.lineTo(a[0] * mm, a[1] * mm) : s.moveTo(a[0] * mm, a[1] * mm); s.quadraticCurveTo(p[0] * mm, p[1] * mm, b[0] * mm, b[1] * mm);
  });
  s.closePath(); return s;
}

/* rounded cassette front as shares of its depth: where the top ends, the curve's control point, where it meets the bottom */
const ROUND = { top: 0.6, bulge: 1.18, foot: 0.72 };
/* closed cassette: square (top plate + flat front, small lip turned in at the bottom) or rounded (top plate + front bulging out) */
export function cassetteShape(K: Cassette): THREE.Shape {
  const d = K.w, h = K.h, t = 1.5;
  if (K.shape === 'kare') return rounded([[0, h], [d, h], [d, 0], [d - 9, 0], [d - 9, t], [d - t, t], [d - t, h - t], [0, h - t]], [1, 2], 2.5); // ASSUMPTION: 2.5 mm front radii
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
  return rounded([[0, 0], [0, h], [-a, h], [-a, h - t], [-t, h - t], [-t, t], [-b, t], [-b, 0]], [0, 1], 1.2); // ASSUMPTION: 1.2 mm front radii
}

/* decorative side cap (Ada catalogue s.10–11; the user's close photo of the Oba showroom, Kasım 2026): a thin aluminium plate facing
   the room in front of each end of the roll. Seen from the room it is a "D": the flat side outwards, 5 cm beyond the fabric's edge
   (the catalogue's "5 cm between the cap's outside and the fabric"), the round side inwards over the roll's end (oval), or a square
   with eased corners (kare). Behind it a small body carries it to the wall (the box in the catalogue's product photo).
   ASSUMPTION from the photos, scaled 1.5× by the user: plate 8 mm thick, 150 mm high (225 mm for the double cap), 165 mm wide, its
   face 95 mm off the wall; body 60 mm wide, 60 % of the plate's height */
export const CAP = { h: 150, hDual: 225, w: 165, out: 50, t: 8, z: 95, body: 60 }; // 1.5 × the first estimate (user, Kasım 2026)
/* the plate's front outline (x, y in metres): x from 0 (the flat outer side) inwards to dir·w (dir = +1 for the left cap, −1 for the right) */
export function capShape(oval: boolean, dual: boolean, dir: 1 | -1): THREE.Shape {
  const h = (dual ? CAP.hDual : CAP.h) * mm, w = CAP.w * mm, r = Math.min(h / 2, w), c = 0.008, s = new THREE.Shape();
  if (oval) { s.moveTo(0, 0); s.lineTo(dir * (w - r), 0); s.absarc(dir * (w - r), h / 2, h / 2, -Math.PI / 2, Math.PI / 2, dir < 0); s.lineTo(0, h); s.closePath(); return s; }
  s.moveTo(0, 0); s.lineTo(dir * (w - c), 0); s.quadraticCurveTo(dir * w, 0, dir * w, c); s.lineTo(dir * w, h - c); s.quadraticCurveTo(dir * w, h, dir * (w - c), h); s.lineTo(0, h); s.closePath(); return s;
}
/* plate + body as one geometry, x from 0 at the flat outer side, y from 0 at its lower edge, z from the wall (0) to the plate's face */
export function capGeometry(oval: boolean, dual: boolean, dir: 1 | -1): THREE.BufferGeometry {
  const h = (dual ? CAP.hDual : CAP.h) * mm, t = CAP.t * mm, z = CAP.z * mm;
  const plate = new THREE.ExtrudeGeometry(capShape(oval, dual, dir), { depth: t, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 32 });
  plate.translate(0, 0, z - t);
  const bw = CAP.body * mm, bh = h * 0.6, body = new THREE.BoxGeometry(bw, bh, z - t);
  body.translate(dir * bw / 2, h / 2, (z - t) / 2);
  return mergeGeometries([plate.toNonIndexed(), body.toNonIndexed()])!;
}

/* extrude a cross-section along x (length L, starting at x = 0): the shape's u becomes z (off the wall), v becomes y */
/* A flat front face seen from across the room reflects one single point of the room, so a metal or satin finish reads as flat paint.
   Real extruded fronts are never optically flat: tilt the face's normals a little, up at its top edge and down at its bottom, so the top
   catches the bright ceiling and the bottom the darker floor (the soft gradient seen on Oba's showroom profiles). ASSUMPTION: ±20°. */
export function bendFront(g: THREE.BufferGeometry, k = 0.36) {
  const p = g.attributes.position, n = g.attributes.normal; let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n.count; i++) if (n.getZ(i) > 0.9) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  if (y1 - y0 < 1e-4) return g;
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) if (n.getZ(i) > 0.9) { v.set(n.getX(i), n.getY(i) + k * (2 * (p.getY(i) - y0) / (y1 - y0) - 1), n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  n.needsUpdate = true; return g;
}
export function extrudeX(shape: THREE.Shape, L: number, bevel = 0.0004): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  g.rotateY(-Math.PI / 2); g.translate(L, 0, 0); // (u, v, w) → (x = L − w, y = v, z = u); a rotation keeps the faces' winding (a mirror would turn them inside out)
  return bendFront(g);
}
