/* Roller blind hardware on the 3D stage (render/three3d.ts): the closed cassette as the catalogue profile with its end caps, or the
   open roll (wound with the blind's own fabric) on its brackets; the bottom bar (etek çıtası). The fabric itself stays on the fabric
   stage (render/fabric.ts, gl.ts); the parts line up with it because positions come from the same photo-pixel geometry.
   Light as for the venetian blind: the room's front light applied once, a key light from above for the shadows on the wall, the
   window's light on faces turned down; the room's reflection only on metal (bronze). */
import { THREE, renderRegion, wx, wy, lightColor, UNIT, T3, roomEnv, finish } from '../render/three3d';
import { tileInfo } from '../render/gl';
import { CAS, FAB, PANES } from '../data/scene';
import { state, dualOn } from '../state';
import { MECH_COLORS, type Cassette } from '../data/options';
import { activeCassette, activeBar, mechLight, DUAL_DY } from '../render/mechanism';
import { cassetteShape, extrudeX } from '../render/profiles';
import type { Light } from '../light/sun';

const MMPX = 0.426; // photo px per mm at the window wall (scenes.json floor.pxPerM / 1000)
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1), win = new THREE.DirectionalLight(0xffffff, 1);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.002; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
scene.add(hemi, key, key.target, win, win.target);
const mat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0 });
const hwMat = mat(), barMat = mat(), capMat = mat();
const cassette = new THREE.Mesh(new THREE.BufferGeometry(), hwMat), ends = [new THREE.Mesh(new THREE.BufferGeometry(), capMat), new THREE.Mesh(new THREE.BufferGeometry(), capMat)];
const bar = new THREE.Mesh(new THREE.BufferGeometry(), barMat);
const rolls = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })));
const brackets = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry(), hwMat));
for (const m of [cassette, ...ends, bar, ...rolls, ...brackets]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
// the wall round the window takes the shadows (not the glass: the light behind it is far brighter)
const wallShadow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShadowMaterial({ opacity: 0.3 })); wallShadow.receiveShadow = true; scene.add(wallShadow);
const keys: Record<string, string> = {};
const once = (k: string, v: string, make: () => void) => { if (keys[k] !== v) { keys[k] = v; make(); } };

function wallFrame() {
  if (wallShadow.geometry.attributes.position) return;
  const z = 0.0015, P = [PANES[0][0], PANES[0][1], PANES[1][2], PANES[0][3]], sh = new THREE.Shape();
  sh.moveTo(wx(FAB.x0 - 300, z), wy(CAS.y0 - 220, z)); sh.lineTo(wx(FAB.x1 + 300, z), wy(CAS.y0 - 220, z));
  sh.lineTo(wx(FAB.x1 + 300, z), wy(FAB.bot + 200, z)); sh.lineTo(wx(FAB.x0 - 300, z), wy(FAB.bot + 200, z));
  const hole = new THREE.Path(); hole.moveTo(wx(P[0], z), wy(P[1], z)); hole.lineTo(wx(P[0], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[1], z));
  sh.holes.push(hole); wallShadow.geometry = new THREE.ShapeGeometry(sh); wallShadow.position.z = z;
}
/* the cassette's end cap: its cross-section filled (the profile itself is only the aluminium wall) */
function endShape(K: Cassette) {
  const mm = 0.001, d = K.w * mm, h = K.h * mm, s = new THREE.Shape();
  if (K.shape === 'kare') { s.moveTo(0, 0); s.lineTo(d, 0); s.lineTo(d, h); s.lineTo(0, h); s.closePath(); return s; }
  s.moveTo(0, h); s.lineTo(d * 0.6, h); s.quadraticCurveTo(d * 1.18, h * 0.5, d * 0.72, 0); s.lineTo(0, 0); s.closePath(); return s;
}
/* the fabric wound on the roll: its scene tile (already scaled to the device) round the tube */
const rollTex = new WeakMap<HTMLCanvasElement, THREE.CanvasTexture>(); // one upload per tile
function rollMap(pattern: CanvasPattern | null, lenM: number, r: number) {
  const info = pattern ? tileInfo.get(pattern) : null; if (!info) return null;
  let tx = rollTex.get(info.T); if (!tx) { tx = new THREE.CanvasTexture(info.T); rollTex.set(info.T, tx); } tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  // tile px → scene px (info.m.a) → mm; along the roll is the fabric's width (the tile's x), round it the fabric's length
  const mmPerTile = info.T.width * info.m.a / MMPX, mmPerTileY = info.T.height * info.m.d / MMPX;
  tx.center.set(0.5, 0.5); tx.rotation = Math.PI / 2; tx.repeat.set(2 * Math.PI * r * 1000 / mmPerTileY, lenM * 1000 / mmPerTile);
  return tx;
}

export interface RollerHw {
  c: number; yb: number; pattern: CanvasPattern | null; rgb: number[];
  back?: { c: number; pattern: CanvasPattern | null; rgb: number[] };
  mech: boolean; rail: boolean; railColour: number; P: Light; mul: number[]; under: number;
}
/* returns false when there is no 3D stage (the 2D drawing then does it all) */
export function drawRoller3D(o: RollerHw): boolean {
  if (!T3.ok) return false;
  const mm = 0.001, kaset = state.mech === 'kaset', dual = dualOn(), MC = MECH_COLORS[state.mcol], env = roomEnv(o.mul.map(v => v * 255 / Math.max(1e-3, ...o.mul)), Math.max(...o.mul), Math.min(1, o.P.sky / 0.68) * o.P.day);
  finish(hwMat, MC.id, MC.hex, env); finish(capMat, MC.id, MC.hex, env); capMat.color.multiplyScalar(MC.id === 'bronz' ? 1 : 0.93);
  let top = CAS.y0 - 20;
  // closed cassette: the catalogue profile, bottom edge at CAS.y1 where the fabric leaves it, grown upwards; end caps close it
  const showCas = o.mech && kaset;
  cassette.visible = showCas; ends.forEach(e => { e.visible = showCas; });
  if (showCas) {
    const K = activeCassette(), d = K.w * mm, h = K.h * mm, x0 = wx(CAS.x0, d), x1 = wx(CAS.x1, d);
    once('cas', `${K.id}|${x1 - x0}`, () => { cassette.geometry.dispose(); cassette.geometry = extrudeX(cassetteShape(K), x1 - x0 - 0.008);
      const eg = extrudeX(endShape(K), 0.004, 0.0005); ends.forEach(e => { e.geometry.dispose(); e.geometry = eg; }); });
    const y0 = wy(CAS.y1, d);
    cassette.position.set(x0 + 0.004, y0, 0); ends[0].position.set(x0, y0, 0); ends[1].position.set(x1 - 0.004, y0, 0);
    top = Math.min(top, CAS.y1 - K.h * MMPX - 24);
  }
  // open roll: tube(s) wound with the fabric, between the brackets (the decorative side caps are drawn by render/valance3d.ts)
  const showRoll = o.mech && !kaset;
  rolls.forEach(r => { r.visible = false; }); brackets.forEach(b => { b.visible = false; });
  if (showRoll) {
    const zr = 0.045, xa = state.kapak ? FAB.x0 : CAS.x0 + 22, xb = state.kapak ? FAB.x1 : CAS.x1 - 22;
    const list = [...(o.back ? [{ c: o.back.c, dy: 0, pattern: o.back.pattern, rgb: o.back.rgb }] : []), { c: o.c, dy: dual ? DUAL_DY : 0, pattern: o.pattern, rgb: o.rgb }];
    list.forEach((L, i) => {
      const R0 = rolls[i], rpx = 13 + 16 * (1 - L.c), r = rpx / MMPX * mm, cy = wy(CAS.y0 + 22 + L.dy, zr), x0 = wx(xa, zr), x1 = wx(xb, zr);
      once('roll' + i, `${r.toFixed(4)}|${x1 - x0}`, () => { R0.geometry.dispose(); R0.geometry = new THREE.CylinderGeometry(r, r, x1 - x0, 48, 1, false); R0.geometry.rotateZ(Math.PI / 2); });
      const m = R0.material as THREE.MeshStandardMaterial, tx = rollMap(L.pattern, x1 - x0, r);
      m.map = tx; m.color.set(tx ? '#ffffff' : `rgb(${L.rgb.join(',')})`); m.needsUpdate = true;
      R0.position.set((x0 + x1) / 2, cy, zr); R0.visible = true;
    });
    if (!state.kapak) { // brackets: die-cast plates on the wall carrying the roll's pins (a double bracket is taller)
      const bh = (62 + (dual ? DUAL_DY : 0)) / MMPX * mm, bw = 22 / MMPX * mm, bd = 0.07, yTop = wy(CAS.y0 - 8, bd);
      once('br', `${bh}`, () => { brackets.forEach(b => { b.geometry.dispose(); b.geometry = new THREE.BoxGeometry(bw, bh, bd); }); });
      brackets[0].position.set(wx(CAS.x0, bd) + bw / 2, yTop - bh / 2, bd / 2); brackets[1].position.set(wx(CAS.x1, bd) - bw / 2, yTop - bh / 2, bd / 2);
      brackets.forEach(b => { b.visible = true; });
    }
  }
  // bottom bar (etek çıtası): the flat 2028 bar or the round 2037 tube, in the hem pocket at the fabric's lower edge
  bar.visible = o.rail;
  let bottom = top + 40;
  if (o.rail) {
    const B = activeBar(), zb = 0.05, x0 = wx(FAB.x0 - 3, zb), x1 = wx(FAB.x1 + 3, zb), h = B.h * mm;
    once('bar', `${B.id}|${x1 - x0}`, () => { bar.geometry.dispose();
      bar.geometry = B.shape === 'kare' ? new THREE.BoxGeometry(x1 - x0, h, B.d * mm) : new THREE.CylinderGeometry(h / 2, h / 2, x1 - x0, 40).rotateZ(Math.PI / 2); });
    const RC = MECH_COLORS[o.railColour]; finish(barMat, RC.id, RC.hex, env);
    bar.position.set((x0 + x1) / 2, wy(o.yb + 6, zb) + h / 2, zb);
    bottom = o.yb + 40;
  } else bottom = Math.max(bottom, CAS.y1 + 60);
  // light: the 2D drawing's front light (colour × level, once) as hemisphere + key, the window's light from below behind
  const L = lightColor(o.mul), xc = wx((FAB.x0 + FAB.x1) / 2, 0.05), yc = wy((CAS.y1 + o.yb) / 2, 0.05);
  hemi.color.copy(L).multiplyScalar(0.64); hemi.groundColor.copy(L).multiplyScalar(Math.pow(o.under, 2.2)); hemi.intensity = UNIT;
  key.color.copy(L).multiplyScalar(0.45); key.intensity = UNIT; key.position.set(xc + 0.4, wy(CAS.y1, 0.05) + 2.2, 2.4); key.target.position.set(xc, yc, 0.05); key.target.updateMatrixWorld();
  win.color.copy(lightColor([1, 0.99, 0.97])).multiplyScalar(0.35 * mechLight.win); win.intensity = UNIT; win.position.set(xc, yc - 1.2, -1.5); win.target.position.set(xc, yc, 0.05); win.target.updateMatrixWorld();
  wallFrame();
  return renderRegion(scene, FAB.x0 - 90, top, FAB.x1 + 90, Math.max(bottom, CAS.y1 + 60));
}
