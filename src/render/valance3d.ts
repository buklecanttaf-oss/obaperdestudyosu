/* Decorative hardware on the 3D stage, drawn over the product:
   - the Ada Collection valance (alınlık): the catalogue profile (92 mm front panel, top and bottom lips), 5 cm wider than the blind,
     13 cm off the wall, its lower edge just covering the headrail;
   - the roller's decorative side caps (Ada s.10–11), oval or square, at both ends of an open roll (single or double).
   Lit by the room's front light like the rest (light once, CLAUDE.md §4.6), plus the window's light on faces turned down towards the
   glass; a key light from above casts their shadows on the wall around the window (not on the glass: the light behind it is far
   brighter). */
import { THREE, renderRegion, wx, wy, lightColor, UNIT, T3, roomEnv, finish } from './three3d';
import { CAS, FAB, PANES } from '../data/scene';
import { state, dualOn } from '../state';
import { MECH_COLORS, VALANCES, VALANCE, type Valance } from '../data/options';
import { SERIES, typeOf } from '../data/catalog';
import { mechLight, DUAL_DY } from './mechanism';
import { valanceShape, capShape, extrudeX, CAP } from './profiles';
import { shadowBand } from './room';
import type { Light } from '../light/sun';

/* the valance the product on screen can take (Ada 10 only for wooden and Truwood venetian blinds) */
export function valanceFor(): Valance | null {
  const s = SERIES[state.series], type = typeOf(s);
  return VALANCES.find(v => v.type === type && (!v.cats || v.cats.includes(s.cat))) || null;
}
export const valanceOn = () => state.ada && !!valanceFor();
/* decorative side caps: a roller blind without cassette, not hidden behind a valance */
export const capsOn = () => !!state.kapak && typeOf(SERIES[state.series]) === 'stor' && state.mech !== 'kaset' && !valanceOn();

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 1), win = new THREE.DirectionalLight(0xffffff, 1);
key.castShadow = true; key.shadow.mapSize.set(2048, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.002; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 0.6, bottom: -0.6, near: 0.5, far: 6 });
scene.add(hemi, key, key.target, win, win.target);
const satin = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0 }); // powder coat
const valMat = satin(), capMat = satin();
const valance = new THREE.Mesh(new THREE.BufferGeometry(), valMat); valance.castShadow = true;
const caps = [new THREE.Mesh(new THREE.BufferGeometry(), capMat), new THREE.Mesh(new THREE.BufferGeometry(), capMat)]; caps.forEach(c => { c.castShadow = true; });
const wallShadow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShadowMaterial({ opacity: 0.3 })); wallShadow.receiveShadow = true;
scene.add(valance, ...caps, wallShadow);
const keys = { val: '', caps: '' };
let env: THREE.Texture | null = null; // the room's reflection for metallic finishes (render/three3d.ts roomEnv)

/* the wall round the window takes the shadows */
function wallFrame() {
  if (wallShadow.geometry.attributes.position) return;
  const z = 0.0015, P = [PANES[0][0], PANES[0][1], PANES[1][2], PANES[0][3]], sh = new THREE.Shape();
  sh.moveTo(wx(FAB.x0 - 300, z), wy(CAS.y0 - 220, z)); sh.lineTo(wx(FAB.x1 + 300, z), wy(CAS.y0 - 220, z));
  sh.lineTo(wx(FAB.x1 + 300, z), wy(FAB.bot + 200, z)); sh.lineTo(wx(FAB.x0 - 300, z), wy(FAB.bot + 200, z));
  const hole = new THREE.Path(); hole.moveTo(wx(P[0], z), wy(P[1], z)); hole.lineTo(wx(P[0], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[3], z)); hole.lineTo(wx(P[2], z), wy(P[1], z));
  sh.holes.push(hole); wallShadow.geometry = new THREE.ShapeGeometry(sh); wallShadow.position.z = z;
}

/* returns the photo rows it occupies (for the render region), or null */
function placeValance(): [number, number] | null {
  valance.visible = valanceOn() && state.view === 'in'; if (!valance.visible) return null;
  const zf = VALANCE.bracket / 1000, half = VALANCE.wider / 2000;
  const x0 = wx(FAB.x0, zf) - half, x1 = wx(FAB.x1, zf) + half, ypx = CAS.y1 + 3, yb = wy(ypx, zf); // its lower edge just below the headrail
  const k = `${x0}|${x1}`; if (keys.val !== k) { valance.geometry.dispose(); valance.geometry = extrudeX(valanceShape(), x1 - x0); keys.val = k; }
  valance.position.set(x0, yb, zf);
  const VC = MECH_COLORS[state.acol] || MECH_COLORS[0]; finish(valMat, VC.id, VC.hex, env);
  shadowBand(FAB.x0 - 20, FAB.x1 + 20, ypx, 34, 0.16); // its shadow on the blind below (the blind is not on the 3D stage)
  return [ypx - VALANCE.h * 0.426 * 1.03 - 16, ypx + 60];
}
function placeCaps(): [number, number] | null {
  const on = capsOn() && state.view === 'in'; caps.forEach(c => { c.visible = on; }); if (!on) return null;
  const dual = dualOn(), oval = state.kapak === 'oval', h = (dual ? CAP.hDual : CAP.h) / 1000, t = CAP.t / 1000, zr = 0.045;
  const k = `${oval}|${dual}`; if (keys.caps !== k) { const g = extrudeX(capShape(oval, dual), t, 0.0006); caps.forEach(c => { c.geometry.dispose(); c.geometry = g; }); keys.caps = k; }
  // centred on the roll (between the two rolls of a double blind); outside the fabric, as the catalogue's 5 cm allowance says
  const rollPx = CAS.y0 + 22 + (dual ? DUAL_DY / 2 : 0), y0 = wy(rollPx, zr) - h / 2;
  caps[0].position.set(wx(FAB.x0, zr) - t, y0, 0.001); caps[1].position.set(wx(FAB.x1, zr), y0, 0.001);
  finish(capMat, MECH_COLORS[state.mcol].id, MECH_COLORS[state.mcol].hex, env);
  const hp = h * 1000 * 0.426; return [rollPx - hp / 2 - 16, rollPx + hp / 2 + 50];
}

/* draw over the product. P: the photo's light (front light colour and level, as the products use it) */
export function drawValance(P: Light) {
  if (!T3.ok) return;
  const tint0 = P.roomRGB, lvl0 = Math.min(1.05, Math.max(0.3, Math.pow(P.room / 0.655, 0.6))) * 0.88;
  env = roomEnv(tint0, lvl0, Math.min(1, P.sky / 0.68) * P.day);
  const a = placeValance(), b = placeCaps(); if (!a && !b) return;
  wallFrame();
  // front light from the room, applied once (the 2D products' L.mul): colour cast kept at 45 %, level compressed (power 0.6)
  const tint = P.roomRGB, tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], lvl = Math.min(1.05, Math.max(0.3, Math.pow(P.room / 0.655, 0.6))) * 0.88;
  const L = lightColor(tint.map(v => (1 + (v / tl - 1) * 0.45) * lvl)), xc = wx((FAB.x0 + FAB.x1) / 2, 0.1), yc = wy(CAS.y1, 0.1);
  hemi.color.copy(L).multiplyScalar(0.64); hemi.groundColor.copy(L).multiplyScalar(Math.pow(0.74 + 0.12 * P.lamp, 2.2)); hemi.intensity = UNIT;
  key.color.copy(L).multiplyScalar(0.45); key.intensity = UNIT; key.position.set(xc + 0.4, yc + 2.2, 2.4); key.target.position.set(xc, yc, 0.1); key.target.updateMatrixWorld();
  // daylight from the glass below and behind: lights the faces turned down (the valance's lower lip, the caps' undersides)
  win.color.copy(lightColor([1, 0.99, 0.97])).multiplyScalar(0.35 * mechLight.win); win.intensity = UNIT;
  win.position.set(xc, yc - 1.2, -1.5); win.target.position.set(xc, yc, 0.1); win.target.updateMatrixWorld();
  (wallShadow.material as THREE.ShadowMaterial).opacity = 0.32;
  const rows = [a, b].filter(Boolean) as [number, number][];
  renderRegion(scene, FAB.x0 - 90, Math.min(...rows.map(r => r[0])), FAB.x1 + 90, Math.max(...rows.map(r => r[1])));
}
