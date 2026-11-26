/* Roller blind hardware on the 3D stage (render/three3d.ts): the closed cassette as the catalogue profile with its end caps, or the
   open roll (wound with the blind's own fabric) on its brackets; the bottom bar (etek çıtası). The fabric itself stays on the fabric
   stage (render/fabric.ts, gl.ts); the parts line up with it because positions come from the same photo-pixel geometry.
   Light: the shared stage rig (three3d.ts makeStage / lightStage); the room's reflection only on metal (bronze). */
import { THREE, renderRegion, wx, wy, T3, roomEnv, finish, makeStage, lightStage, PX_PER_MM } from '../render/three3d';
import { tileInfo } from '../render/gl';
import { CAS, FAB } from '../data/scene';
import { state, dualOn } from '../state';
import { MECH_COLORS } from '../data/options';
import { activeCassette, activeBar, mechLight, DUAL_DY } from '../render/mechanism';
import { cassetteShape, cassetteOuter, extrudeX, CAP } from '../render/profiles';
import { css } from '../util';
import type { Light } from '../light/sun';

const st = makeStage({ size: [2048, 2048], box: [1.8, 1.6] }); st.key.shadow.radius = 9; st.key.shadow.blurSamples = 16;
const mat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0 });
const hwMat = mat(), barMat = mat(), capMat = mat();
const cassette = new THREE.Mesh(new THREE.BufferGeometry(), hwMat), ends = [new THREE.Mesh(new THREE.BufferGeometry(), capMat), new THREE.Mesh(new THREE.BufferGeometry(), capMat)];
const bar = new THREE.Mesh(new THREE.BufferGeometry(), barMat);
/* the fabric itself is drawn on the 2D stage, but it hangs in front of the wall: here it is an invisible sheet that hides the wall's
   shadows behind it (without it the cassette's / brackets' shadow on the wall showed on top of the cloth as a dark band) and takes a
   lighter shadow of its own, close under the headrail */
const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.1 })); cloth.receiveShadow = true;
const rolls = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })));
const brackets = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry(), hwMat));
for (const m of [cassette, ...ends, bar, ...rolls, ...brackets]) { m.castShadow = true; m.receiveShadow = true; st.scene.add(m); }
st.scene.add(cloth);
const keys: Record<string, string> = {};
const once = (k: string, v: string, make: () => void) => { if (keys[k] !== v) { keys[k] = v; make(); } };

/* the fabric wound on roll i: its scene tile (already scaled to the device) round the tube; one texture per roll, replaced (and the
   old one freed) when the tile changes */
const rollTex: (THREE.CanvasTexture | null)[] = [null, null];
function rollMap(i: number, pattern: CanvasPattern | null, lenM: number, r: number) {
  const info = pattern ? tileInfo.get(pattern) : null; if (!info) return null;
  let tx = rollTex[i];
  if (!tx || tx.image !== info.T) { tx?.dispose(); tx = rollTex[i] = new THREE.CanvasTexture(info.T); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.center.set(0.5, 0.5); tx.rotation = Math.PI / 2; }
  // tile px → scene px (info.m.a) → mm; along the roll is the fabric's width (the tile's x), round it the fabric's length
  const mmPerTile = info.T.width * info.m.a / PX_PER_MM, mmPerTileY = info.T.height * info.m.d / PX_PER_MM;
  tx.repeat.set(2 * Math.PI * r * 1000 / mmPerTileY, lenM * 1000 / mmPerTile);
  return tx;
}

export interface Layer3 { c: number; pattern: CanvasPattern | null; rgb: number[] }
export interface RollerHw { front: Layer3; back?: Layer3 & { yb: number }; yb: number; mech: boolean; rail: boolean; railColour: number; P: Light; mul: number[]; under: number }
/* returns false when there is no 3D stage (the 2D drawing then does it all) */
export function drawRoller3D(o: RollerHw): boolean {
  if (!T3.ok) return false;
  const mm = 0.001, kaset = state.mech === 'kaset', dual = dualOn(), MC = MECH_COLORS[state.mcol];
  const env = () => roomEnv(o.mul.map(v => v * 255 / Math.max(1e-3, ...o.mul)), Math.max(...o.mul), Math.min(1, o.P.sky / 0.68) * o.P.day);
  finish(hwMat, MC, env); finish(capMat, MC, env); if (!MC.metal) capMat.color.multiplyScalar(0.93); // the plastic end caps, a touch darker
  let top = CAS.y0 - 20;
  // closed cassette: the catalogue profile, bottom edge at CAS.y1 where the fabric leaves it, grown upwards; end caps close it
  const showCas = o.mech && kaset;
  cassette.visible = showCas; ends.forEach(e => { e.visible = showCas; });
  if (showCas) {
    const K = activeCassette(), d = K.w * mm, x0 = wx(CAS.x0, d), x1 = wx(CAS.x1, d);
    once('cas', `${K.id}|${x1 - x0}`, () => { cassette.geometry.dispose(); cassette.geometry = extrudeX(cassetteShape(K), x1 - x0 - 0.008);
      const eg = extrudeX(cassetteOuter(K), 0.004, 0.0005); ends[0].geometry.dispose(); ends.forEach(e => { e.geometry = eg; }); });
    const y0 = wy(CAS.y1, d);
    cassette.position.set(x0 + 0.004, y0, 0); ends[0].position.set(x0, y0, 0); ends[1].position.set(x1 - 0.004, y0, 0);
    top = Math.min(top, CAS.y1 - K.h * PX_PER_MM - 24);
  }
  // open roll: tube(s) wound with the fabric, between the brackets (the decorative side caps are drawn by render/valance3d.ts)
  const showRoll = o.mech && !kaset;
  rolls.forEach(r => { r.visible = false; }); brackets.forEach(b => { b.visible = false; });
  if (showRoll) {
    const zr = 0.045, toCap = CAP.out / 1000 - 0.004; // with side caps the roll runs out to their bodies, else between the brackets
    const x0 = state.kapak ? wx(FAB.x0, zr) - toCap : wx(CAS.x0 + 22, zr), x1 = state.kapak ? wx(FAB.x1, zr) + toCap : wx(CAS.x1 - 22, zr);
    // a double bracket holds the back roll high against the wall and the front roll lower and further out, so it is seen in front
    // (ASSUMPTION: 4 cm between the tubes' axes in depth, as in Oba's double-bracket photos; the drop between them is DUAL_DY)
    const list = [...(o.back ? [{ ...o.back, dy: 0, z: zr - 0.015 }] : []), { ...o.front, dy: dual ? DUAL_DY : 0, z: dual ? zr + 0.025 : zr }];
    list.forEach((L, i) => {
      const R0 = rolls[i], r = (13 + 16 * (1 - L.c)) / PX_PER_MM * mm, cy = wy(CAS.y0 + 22 + L.dy, L.z);
      once('roll' + i, `${r.toFixed(4)}|${x1 - x0}`, () => { R0.geometry.dispose(); R0.geometry = new THREE.CylinderGeometry(r, r, x1 - x0, 48, 1, false); R0.geometry.rotateZ(Math.PI / 2); });
      const m = R0.material as THREE.MeshStandardMaterial, tx = rollMap(i, L.pattern, x1 - x0, r);
      if (m.map !== tx) { m.map = tx; m.needsUpdate = true; }
      m.color.set(tx ? '#ffffff' : css(L.rgb));
      R0.position.set((x0 + x1) / 2, cy, L.z); R0.visible = true;
    });
    if (!state.kapak) { // brackets: die-cast plates on the wall carrying the roll's pins (a double bracket is taller)
      const bh = (62 + (dual ? DUAL_DY : 0)) / PX_PER_MM * mm, bw = 22 / PX_PER_MM * mm, bd = dual ? 0.1 : 0.07, yTop = wy(CAS.y0 - 8, bd);
      once('br', `${bh}|${bd}`, () => { brackets[0].geometry.dispose(); const g = new THREE.BoxGeometry(bw, bh, bd); brackets.forEach(b => { b.geometry = g; }); });
      brackets[0].position.set(wx(CAS.x0, bd) + bw / 2, yTop - bh / 2, bd / 2); brackets[1].position.set(wx(CAS.x1, bd) - bw / 2, yTop - bh / 2, bd / 2);
      brackets.forEach(b => { b.visible = true; });
    }
  }
  // bottom bar (etek çıtası): the flat 2028 bar or the round 2037 tube, in the hem pocket at the fabric's lower edge
  bar.visible = o.rail;
  if (o.rail) {
    const B = activeBar(), zb = 0.05, x0 = wx(FAB.x0 - 3, zb), x1 = wx(FAB.x1 + 3, zb), h = B.h * mm;
    once('bar', `${B.id}|${x1 - x0}`, () => { bar.geometry.dispose();
      bar.geometry = B.shape === 'kare' ? new THREE.BoxGeometry(x1 - x0, h, B.d * mm) : new THREE.CylinderGeometry(h / 2, h / 2, x1 - x0, 40).rotateZ(Math.PI / 2); });
    finish(barMat, MECH_COLORS[o.railColour], env);
    bar.position.set((x0 + x1) / 2, wy(o.yb + 6, zb) + h / 2, zb);
  }
  // the cloth sheet: where the fabric leaves the headrail (inside a cassette about half its depth from the wall, else at the front roll)
  const zc = showCas ? activeCassette().w * mm * 0.5 : dual ? 0.07 : 0.045, ybc = Math.max(o.yb, o.back?.yb ?? 0), ytop = showCas ? CAS.y1 : CAS.y0 + 30;
  cloth.visible = o.mech && ybc > ytop + 2;
  if (cloth.visible) { const cx0 = wx(FAB.x0, zc), cx1 = wx(FAB.x1, zc), cy0 = wy(ytop, zc), cy1 = wy(ybc, zc);
    cloth.scale.set(cx1 - cx0, cy0 - cy1, 1); cloth.position.set((cx0 + cx1) / 2, (cy0 + cy1) / 2, zc); }
  lightStage(st, o.mul, o.under, mechLight.win, wx((FAB.x0 + FAB.x1) / 2, 0.05), wy((CAS.y1 + o.yb) / 2, 0.05), 0.05);
  // a headrail over a window is lit mostly from the ceiling and the room, not by a lamp at 45°: its shadow on the wall and the cloth
  // is short and soft (a key from higher up, blurred), not a hard dark band under it (the user found the bare mechanism odd)
  st.key.position.y += 2.5; (st.wall.material as THREE.ShadowMaterial).opacity = 0.22;
  // one region from the headrail to the bottom bar (two strips cost more: the renderer would resize its canvas twice a frame)
  return renderRegion(st.scene, FAB.x0 - 90, top, FAB.x1 + 90, o.rail ? o.yb + 40 : CAS.y1 + 60);
}
