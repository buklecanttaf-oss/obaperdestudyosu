/* Decorative hardware on the 3D stage, drawn over the product:
   - the Ada Collection valance (alınlık): the catalogue profile (92 mm front panel, top and bottom lips), 5 cm wider than the blind,
     13 cm off the wall, its lower edge just covering the headrail;
   - the roller's decorative side caps (Ada s.10–11), oval or square, at both ends of an open roll (single or double).
   Lit by the shared stage rig (three3d.ts makeStage / lightStage: the room's front light once, the window's light on faces turned
   down, their shadows on the wall round the window). */
import { THREE, renderRegion, wx, wy, T3, roomEnv, finish, makeStage, lightStage, PX_PER_MM } from './three3d';
import { CAS, FAB } from '../data/scene';
import { state, dualOn } from '../state';
import { MECH_COLORS, VALANCES, VALANCE, type Valance } from '../data/options';
import { SERIES, typeOf } from '../data/catalog';
import { mechLight, DUAL_DY } from './mechanism';
import { valanceShape, capGeometry, extrudeX, CAP } from './profiles';
import { shadowBand } from './room';
import { frontLight, frontLevel, type Light } from '../light/sun';

/* the valance the product on screen can take (Ada 10 only for wooden and Truwood venetian blinds) */
export function valanceFor(): Valance | null {
  const s = SERIES[state.series], type = typeOf(s);
  return VALANCES.find(v => v.type === type && (!v.cats || v.cats.includes(s.cat))) || null;
}
export const valanceOn = () => state.ada && !!valanceFor();
/* decorative side caps: a roller blind without cassette, not hidden behind a valance */
export const capsOn = () => !!state.kapak && typeOf(SERIES[state.series]) === 'stor' && state.mech !== 'kaset' && !valanceOn();

const st = makeStage({ size: [2048, 1024], box: [1.8, 0.6] });
const satin = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0 }); // powder coat
const valMat = satin(), capMat = satin();
const valance = new THREE.Mesh(new THREE.BufferGeometry(), valMat); valance.castShadow = true;
const caps = [new THREE.Mesh(new THREE.BufferGeometry(), capMat), new THREE.Mesh(new THREE.BufferGeometry(), capMat)]; caps.forEach(c => { c.castShadow = true; });
st.scene.add(valance, ...caps);
const keys = { val: '', caps: '' };
let env: () => THREE.Texture | null = () => null; // the room's reflection, built only for a metal finish (render/three3d.ts roomEnv)

/* returns the photo rows it occupies (for the render region), or null */
function placeValance(): [number, number] | null {
  valance.visible = valanceOn() && state.view === 'in'; if (!valance.visible) return null;
  const zf = VALANCE.bracket / 1000, half = VALANCE.wider / 2000;
  const x0 = wx(FAB.x0, zf) - half, x1 = wx(FAB.x1, zf) + half, ypx = CAS.y1 + 3, yb = wy(ypx, zf); // its lower edge just below the headrail
  const k = `${x0}|${x1}`; if (keys.val !== k) { valance.geometry.dispose(); valance.geometry = extrudeX(valanceShape(), x1 - x0); keys.val = k; }
  valance.position.set(x0, yb, zf);
  finish(valMat, MECH_COLORS[state.acol] || MECH_COLORS[0], env);
  shadowBand(FAB.x0 - 20, FAB.x1 + 20, ypx, 34, 0.16); // its shadow on the blind below (the blind is not on the 3D stage)
  return [ypx - VALANCE.h * PX_PER_MM * 1.03 - 16, ypx + 60];
}
function placeCaps(): [number, number] | null {
  const on = capsOn() && state.view === 'in'; caps.forEach(c => { c.visible = on; }); if (!on) return null;
  const dual = dualOn(), oval = state.kapak === 'oval', h = (dual ? CAP.hDual : CAP.h) / 1000, zr = 0.045, over = CAP.over / 1000;
  const k = `${oval}|${dual}`;
  if (keys.caps !== k) { caps.forEach((c, i) => { c.geometry.dispose(); c.geometry = capGeometry(oval, dual, i ? 1 : -1); }); keys.caps = k; }
  // seen from the room a "D" at each end, centred on the roll (between the two rolls of a double blind), its flat side over the
  // fabric's top corner and reaching 5 cm beyond its edge (catalogue)
  const rollPx = CAS.y0 + 22 + (dual ? DUAL_DY / 2 : 0), y0 = wy(rollPx, zr) - h / 2;
  caps[0].position.set(wx(FAB.x0, zr) + over, y0, 0.0015); caps[1].position.set(wx(FAB.x1, zr) - over, y0, 0.0015);
  finish(capMat, MECH_COLORS[state.mcol], env);
  const hp = h * 1000 * PX_PER_MM; return [rollPx - hp / 2 - 16, rollPx + hp / 2 + 50];
}

/* draw over the product. P: the photo's light (front light colour and level, as the products use it) */
export function drawValance(P: Light) {
  if (!T3.ok) return;
  env = () => roomEnv(P.roomRGB, frontLevel(P), Math.min(1, P.sky / 0.68) * P.day);
  const a = placeValance(), b = placeCaps(); if (!a && !b) return;
  const xc = wx((FAB.x0 + FAB.x1) / 2, 0.1);
  lightStage(st, frontLight(P), 0.74 + 0.12 * P.lamp, mechLight.win, xc, wy(CAS.y1, 0.1), 0.1);
  (st.wall.material as THREE.ShadowMaterial).opacity = 0.32;
  const rows = [a, b].filter(Boolean) as [number, number][];
  renderRegion(st.scene, FAB.x0 - 90, Math.min(...rows.map(r => r[0])), FAB.x1 + 90, Math.max(...rows.map(r => r[1])));
}
