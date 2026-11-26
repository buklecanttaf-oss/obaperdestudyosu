/* Venetian blind on the 3D stage (render/three3d.ts): slats as real boards at their catalogue width, tilted, carrying the Oba scan
   texture; the stack lying on the bottom rail; ladder tapes (or cords) running over the slats' front and back edges, so they move
   as the slats turn; the cassette as a box with eased edges. The room light comes from above and in front (hemisphere + a key light
   that casts the shadows: slat on slat, slats and tapes on the wall). Positions come from the 2D geometry (geom() in venetian.ts,
   photo pixels), turned into metres on the plane the blind hangs in, so the 3D drawing lines up with everything else.
   ASSUMPTIONS (not catalogue values): the blind hangs 45 mm from the wall (centre of the slats), slat thickness 2.6 mm (wood) /
   0.8 mm (aluminium), tape 38 mm, the light split between hemisphere and key light. */
import { THREE, renderRegion, wx, wy, lightColor, UNIT, T3, roomEnv, finish } from '../render/three3d';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CAS, FAB, PANES } from '../data/scene';
import { state } from '../state';
import { TAPE_COLORS, BLIND_CASSETTE, MECH_COLORS } from '../data/options';
import { slatSource } from '../render/slatTexture';
import { rad } from '../light/slats';
import { hex, type RGB } from '../util';
import type { Fabric } from '../light/fabric';

const DC = 0.045;                 // ASSUMPTION: slat centre line, metres in front of the wall
const TAPE_M = 0.038;             // ASSUMPTION: fabric ladder tape width
export interface Geo3 { wood: boolean; n: number; nh: number; ys: number[]; top: number; stackTop: number; railY: number; t: number; rail: number }

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
const key = new THREE.DirectionalLight(0xffffff, 1);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.0015; key.shadow.radius = 3;
Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
scene.add(hemi, key, key.target);

const slatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0 });
const tapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
const boxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
let slats: THREE.InstancedMesh | null = null, slatKey = '';
const rail = new THREE.Mesh(new THREE.BufferGeometry(), slatMat); rail.castShadow = rail.receiveShadow = true;
const cassette = new THREE.Mesh(new THREE.BufferGeometry(), boxMat); cassette.castShadow = cassette.receiveShadow = true;
const tapes = new THREE.Mesh(new THREE.BufferGeometry(), tapeMat); tapes.castShadow = true; // receiving its own shadow, a thin ribbon would go black
// the wall around the window takes the shadows (glass excluded: the light behind it is far brighter)
const wallShadow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShadowMaterial({ opacity: 0.3 })); wallShadow.receiveShadow = true;
scene.add(rail, cassette, tapes, wallShadow);

let texFor = '', tex: THREE.CanvasTexture | null = null;
function slatTexture(f: Fabric) {
  if (texFor === f.c.id && tex) return tex;
  const img = slatSource(f.s, f.c); if (!img) return null; // loading: render() runs again when it is ready
  tex?.dispose(); tex = new THREE.CanvasTexture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8; texFor = f.c.id; return tex;
}

function wallFrame() {
  const g = wallShadow.geometry as THREE.BufferGeometry; if (g.attributes.position) return;
  const P = [PANES[0][0], PANES[0][1], PANES[1][2], PANES[0][3]], z = 0.001;
  const sh = new THREE.Shape(); sh.moveTo(wx(FAB.x0 - 260, z), wy(CAS.y0 - 200, z)); sh.lineTo(wx(FAB.x1 + 260, z), wy(CAS.y0 - 200, z));
  sh.lineTo(wx(FAB.x1 + 260, z), wy(FAB.bot + 220, z)); sh.lineTo(wx(FAB.x0 - 260, z), wy(FAB.bot + 220, z));
  const hole = new THREE.Path(); hole.moveTo(wx(P[0], z), wy(P[1], z)); hole.lineTo(wx(P[0], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[1], z));
  sh.holes.push(hole); wallShadow.geometry = new THREE.ShapeGeometry(sh); wallShadow.position.z = z;
}

/* a strip of width w (x from cx − w/2 to cx + w/2) through a path of (y, z) points */
function ribbon(cxs: number[], w: number, path: number[][], into: number[], idx: number[]) {
  for (const cx of cxs) {
    const base = into.length / 3;
    for (const [y, z] of path) into.push(cx - w / 2, y, z, cx + w / 2, y, z);
    for (let i = 0; i < path.length - 1; i++) { const a = base + 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
}

/* look: front light colour × level (0..1 per channel, the 2D `L.mul`), under-face share; win: hardware light factor; mc: cassette colour */
export function drawBlind3D(f: Fabric, G: Geo3, look: { mul: RGB; under: number }, dim: number): boolean {
  if (!T3.ok) return false;
  const wood = G.wood, w = f.s.slat / 1000, th = (wood ? 2.6 : 0.8) / 1000, tt = rad(state.tilt);
  const xA = wx(FAB.x0, DC), xB = wx(FAB.x1, DC), len = xB - xA, xc = (xA + xB) / 2;
  // materials
  const tx = slatTexture(f);
  slatMat.map = tx; slatMat.color.set(tx ? 0xffffff : `rgb(${f.c.rgb.join(',')})`);
  slatMat.roughness = wood ? 0.72 : 0.38; slatMat.metalness = wood ? 0 : 0.12;
  if (tx) { const img = tx.image as HTMLCanvasElement, ppm = f.c.texPxPerMm || 6; tx.repeat.set(len * 1000 * ppm / img.width, 1 / 0.6); }
  slatMat.needsUpdate = true;
  // slats: hanging ones tilted at their ladder rungs, raised ones lying flat on the stack
  const n = G.n;
  if (!slats || slatKey !== `${n}|${w}|${th}|${len}`) {
    if (slats) { scene.remove(slats); slats.geometry.dispose(); }
    slats = new THREE.InstancedMesh(new THREE.BoxGeometry(len, th, w), slatMat, n); slats.castShadow = slats.receiveShadow = true; scene.add(slats); slatKey = `${n}|${w}|${th}|${len}`;
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1);
  const front: number[][] = [], back: number[][] = [];
  let k = 0;
  for (let i = 0; i < G.nh; i++, k++) {
    const y = wy(G.ys[i], DC);
    q.setFromEuler(e.set(tt, 0, 0)); m.compose(new THREE.Vector3(xc, y, DC), q, s1); slats.setMatrixAt(k, m);
    // the tape runs over the edges: front edge (room side) and back edge (wall side) of this slat
    const c = Math.cos(tt), sn = Math.sin(tt), hw = w / 2 + th / 2 + 0.0006;
    front.push([y - sn * hw, DC + c * hw]); back.push([y + sn * hw, DC - c * hw]);
  }
  const yStackTop = wy(G.stackTop, DC), yRail = wy(G.railY, DC), step = (yStackTop - yRail) / Math.max(1, n - G.nh);
  // raised slats do not lie flat: each rests a little tilted on the one below, so they overlap and the stack reads as one block
  q.setFromEuler(e.set(Math.asin(Math.min(1, step * 1.25 / w)), 0, 0));
  for (let j = 0; k < n; k++, j++) { m.compose(new THREE.Vector3(xc, yStackTop - (j + 0.5) * step, DC), q, s1); slats.setMatrixAt(k, m); }
  slats.count = n; slats.instanceMatrix.needsUpdate = true;
  // bottom rail: the slats' material, a board with eased edges
  const railH = G.rail / 1000, railKey = `${len}|${w}|${railH}`;
  if (rail.userData.k !== railKey) { rail.geometry.dispose(); rail.geometry = new RoundedBoxGeometry(len + 0.004, railH, w * (wood ? 1 : 0.9), 3, Math.min(railH, w) * 0.3); rail.userData.k = railKey; }
  rail.position.set(xc, yRail - railH / 2, DC);
  // cassette (its catalogue size, ASSUMPTION for the venetian blind: see BLIND_CASSETTE)
  const K = BLIND_CASSETTE, cd = K.w / 1000, chh = K.h / 1000, cz = cd / 2 + 0.002;
  const cx0 = wx(CAS.x0, cd), cx1 = wx(CAS.x1, cd), cyB = wy(CAS.y1, cd), cKey = `${cx1 - cx0}|${cd}|${chh}`;
  if (cassette.userData.k !== cKey) { cassette.geometry.dispose(); cassette.geometry = new RoundedBoxGeometry(cx1 - cx0, chh, cd, 3, 0.0025); cassette.userData.k = cKey; }
  cassette.position.set((cx0 + cx1) / 2, cyB + chh / 2, cz);
  finish(boxMat, MECH_COLORS[state.mcol].id, MECH_COLORS[state.mcol].hex, roomEnv(look.mul.map(v => v * 255 / Math.max(...look.mul)), Math.max(...look.mul), 0.5));
  // ladder: fabric tapes (wood, Truwood with "bant") or thin cords, in front and behind, from the cassette down to the rail
  const taped = (f.s.cat === 'ahsap' || f.s.cat === 'truwood') && state.ladder === 'bant';
  const tw = taped ? TAPE_M : 0.0016, lx = [0.1, 0.37, 0.63, 0.9].map(a => xA + a * len);
  const yTop = cyB, yBot = yRail - railH, zf = DC + w / 2 + 0.0008, zb = DC - w / 2 - 0.0008;
  const pathF = [[yTop, zf], ...front, [yStackTop, zf], [yBot, zf]], pathB = [[yTop, zb], ...back, [yStackTop, zb], [yBot, zb]];
  const pos: number[] = [], idx: number[] = [];
  ribbon(lx, tw, pathF, pos, idx); ribbon(lx, tw, pathB, pos, idx);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  tapes.geometry.dispose(); tapes.geometry = tg;
  const tc = taped ? hex(TAPE_COLORS[state.lcol].hex) : f.c.rgb.map(v => v * 0.65 + 235 * 0.35);
  tapeMat.color.set(`rgb(${tc.map(Math.round).join(',')})`);
  // light: the 2D drawing's front light (colour × level, applied once). In linear light a face turned up gets 1, one turned down
  // `under`, one facing the room ≈ the 2D front level: hemisphere sky 0.64 / ground under, key light 0.45 from above and in front
  const L = lightColor(look.mul), U = Math.pow(look.under, 2.2);
  hemi.color.copy(L).multiplyScalar(0.64); hemi.groundColor.copy(L).multiplyScalar(U); hemi.intensity = UNIT;
  key.color.copy(L).multiplyScalar(0.45); key.intensity = UNIT;
  key.position.set(xc + 0.4, wy(CAS.y1, DC) + 2.2, 2.4); key.target.position.set(xc, (yTop + yBot) / 2, DC); key.target.updateMatrixWorld();
  wallFrame(); (wallShadow.material as THREE.ShadowMaterial).opacity = 0.28 * (1 - dim * 0.5);
  return renderRegion(scene, FAB.x0 - 60, CAS.y1 - K.h * 0.426 - 30, FAB.x1 + 60, FAB.bot + 80);
}
