/* Decorative hardware on the 3D stage, drawn over the product:
   - the Ada Collection valance (alınlık): the catalogue profile (92 mm front panel, top and bottom lips), 5 cm wider than the blind,
     13 cm off the wall, its lower edge just covering the headrail;
   - the roller's decorative side caps (Ada s.10–11), oval or square, at both ends of an open roll (single or double).
   Lit by the shared stage rig (three3d.ts makeStage / lightStage: the room's front light once, the window's light on faces turned
   down, their shadows on the wall round the window). */
import { THREE, renderRegion, wx, wy, T3, roomEnv, finish, makeStage, lightStage, lightColor, PX_PER_MM } from './three3d';
import { CAS, FAB } from '../data/scene';
import { state, dualOn } from '../state';
import { MECH_COLORS, VALANCES, VALANCE, CURTAIN, type Valance } from '../data/options';
import { SERIES, typeOf } from '../data/catalog';
import { mechLight, DUAL_DY } from './mechanism';
import { valanceShape, capGeometry, extrudeX, CAP } from './profiles';
import { shadowBand } from './room';
import { loadImage } from './context';
import { render } from './scene';
import { frontLight, frontLevel, type Light } from '../light/sun';

/* the valance the product on screen can take (Ada 10 only for wooden and Truwood venetian blinds) */
export function valanceFor(): Valance | null {
  const s = SERIES[state.series], type = typeOf(s);
  return VALANCES.find(v => v.type === type && (!v.cats || v.cats.includes(s.cat))) || null;
}
export const valanceOn = () => state.ada && !!valanceFor();
/* the representative sheer under the valance (no fabric choice: Oba does not make sheers) */
export const curtainOn = () => valanceOn() && state.tul;
/* decorative side caps: a roller blind without cassette, not hidden behind a valance */
export const capsOn = () => !!state.kapak && typeOf(SERIES[state.series]) === 'stor' && state.mech !== 'kaset' && !valanceOn();

const st = makeStage({ size: [2048, 1024], box: [1.8, 0.6] });
const satin = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0 }); // powder coat
const valMat = satin(), capMat = satin();
const valance = new THREE.Mesh(new THREE.BufferGeometry(), valMat); valance.castShadow = true;
const caps = [new THREE.Mesh(new THREE.BufferGeometry(), capMat), new THREE.Mesh(new THREE.BufferGeometry(), capMat)]; caps.forEach(c => { c.castShadow = true; });
st.scene.add(valance, ...caps);
/* the blind hangs in front of the wall but is drawn on the 2D stage: an invisible sheet in its place keeps the valance's shadow on the
   WALL from showing on top of the cloth (the wall has a hole for the panes, so that shadow showed as a stray dark square in a corner).
   The valance's shadow on the blind itself is the 2D shadowBand below it. */
const blindSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ colorWrite: false }));
st.scene.add(blindSheet);
function placeSheet() {
  const type = typeOf(SERIES[state.series]), drop = type === 'dikey' ? 1 : Math.max(state.blind, dualOn() ? state.bblind : 0);
  const z = 0.03, y0 = CAS.y0 - 10, y1 = FAB.top + drop * (FAB.bot - FAB.top);
  blindSheet.visible = drop > 0.02 && state.view === 'in'; if (!blindSheet.visible) return;
  const x0 = wx(FAB.x0, z), x1 = wx(FAB.x1, z), a = wy(y0, z), b = wy(y1, z);
  blindSheet.scale.set(x1 - x0, a - b, 1); blindSheet.position.set((x0 + x1) / 2, (a + b) / 2, z);
}
const keys = { val: '', caps: '', curtain: '' };
let env: () => THREE.Texture | null = () => null; // the room's reflection, built only for a metal finish (render/three3d.ts roomEnv)

/* returns the photo rows it occupies (for the render region), or null */
function placeValance(): [number, number] | null {
  valance.visible = valanceOn() && state.view === 'in'; if (!valance.visible) return null;
  const zf = (curtainOn() ? VALANCE.bracketCurtain : VALANCE.bracket) / 1000, half = VALANCE.wider / 2000; // the 18 cm bracket with a curtain
  const x0 = wx(FAB.x0, zf) - half, x1 = wx(FAB.x1, zf) + half, ypx = CAS.y1 + 3, yb = wy(ypx, zf); // its lower edge just below the headrail
  const k = `${x0}|${x1}`; if (keys.val !== k) { valance.geometry.dispose(); valance.geometry = extrudeX(valanceShape(), x1 - x0); keys.val = k; }
  valance.position.set(x0, yb, zf);
  finish(valMat, MECH_COLORS[state.acol] || MECH_COLORS[0], env);
  shadowBand(FAB.x0 - 20, FAB.x1 + 20, ypx, 34, 0.16); // its shadow on the blind below (the blind is not on the 3D stage)
  return [ypx - VALANCE.h * PX_PER_MM * 1.03 - 16, ypx + 60];
}
function placeCaps(): [number, number] | null {
  const on = capsOn() && state.view === 'in'; caps.forEach(c => { c.visible = on; }); if (!on) return null;
  const dual = dualOn(), oval = state.kapak === 'oval', h = (dual ? CAP.hDual : CAP.h) / 1000, zr = 0.045, out = CAP.out / 1000;
  const k = `${oval}|${dual}`;
  if (keys.caps !== k) { caps.forEach((c, i) => { c.geometry.dispose(); c.geometry = capGeometry(oval, dual, i ? -1 : 1); }); keys.caps = k; }
  // a "D" facing the room at each end, centred on the roll (between the two rolls of a double blind): the flat side 5 cm beyond the
  // fabric's edge, the round side over the roll's end
  const rollPx = CAS.y0 + 22 + (dual ? DUAL_DY / 2 : 0), y0 = wy(rollPx, zr) - h / 2;
  caps[0].position.set(wx(FAB.x0, zr) - out, y0, 0); caps[1].position.set(wx(FAB.x1, zr) + out, y0, 0);
  finish(capMat, MECH_COLORS[state.mcol], env);
  const hp = h * 1000 * PX_PER_MM; return [rollPx - hp / 2 - 16, rollPx + hp / 2 + 50];
}

/* the sheer: a cloth hanging from the valance to the floor, drawn to the left in pinch pleats. Its folds deepen and drift a little
   towards the hem, as real cloth does; it is a little see-through */
const curtainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide, transparent: true, vertexColors: true, depthWrite: false });
const curtain = new THREE.Mesh(new THREE.BufferGeometry(), curtainMat); st.scene.add(curtain); // no shadow: a sheer would cast a solid one on the wall
let curtainTex: THREE.Texture | null = null;
function curtainGeometry(x0: number, top: number, bottom: number) {
  const W = CURTAIN.width, H = top - bottom, nx = 160, ny = 24, g = new THREE.PlaneGeometry(W, H, nx, ny), p = g.attributes.position;
  const k = 2 * Math.PI / CURTAIN.pitch, col: number[] = [], a0 = CURTAIN.opacity;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + W / 2) / W, v = (p.getY(i) + H / 2) / H, low = 1 - v, x = u * W; // v = 1 at the top
    // folds of uneven width (gathered cloth is never regular), wandering and opening out a little towards the hem
    const ph = k * x + 0.9 * Math.sin(k * x / 3.7 + 1.2) + 0.7 * Math.sin(2.3 * u + 1.7) * low;
    const A = CURTAIN.depth / 2 * (0.85 + 0.3 * low) * (0.8 + 0.2 * Math.sin(k * x / 2.3)), s = Math.sin(ph);
    p.setXYZ(i, x0 + x * (1 + 0.08 * low) - 0.015 * low, bottom + v * H, CURTAIN.z + A * s);
    // light the folds as the photos show them: the hollows towards the wall darker (they see less of the room), and the cloth
    // denser where it turns away from the eye (cos of the slope: the sheer's layers add up along the line of sight)
    const slope = A * k * Math.cos(ph), cos = 1 / Math.sqrt(1 + slope * slope), shade = 0.5 + 0.5 * (0.5 + 0.5 * s) ** 0.8;
    col.push(shade, shade, shade, Math.min(0.97, 1 - (1 - a0) ** (1 / cos)));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals(); return g;
}
function placeCurtain(): [number, number, number] | null {
  curtain.visible = curtainOn() && state.view === 'in'; if (!curtain.visible) return null;
  const top = wy(CAS.y1 + 3, VALANCE.bracketCurtain / 1000), bottom = 0.01, x0 = wx(FAB.x0, CURTAIN.z) - VALANCE.wider / 2000 + 0.01;
  const k = `${x0}|${top}`; if (keys.curtain !== k) { curtain.geometry.dispose(); curtain.geometry = curtainGeometry(x0, top, bottom); keys.curtain = k; }
  if (!curtainTex) { const t = curtainTex = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    loadImage(CURTAIN.tile).then(im => { t.image = im; t.needsUpdate = true;
      // the tile is 80 % of a 300 dpi scan (9.45 px/mm): repeat it at its real size over the cloth's length along its folds (~1.45 × the width it hangs in)
      t.repeat.set(CURTAIN.width * 1.45 * 9450 / im.width, (top - bottom) * 9450 / im.height); curtainMat.map = t; curtainMat.needsUpdate = true; render(); }).catch(() => { }); }
  // photo pixels it covers: from the valance to the floor, on the left
  const xr = FAB.x0 + (CURTAIN.width * 1.12) * 1000 * PX_PER_MM + 40;
  return [FAB.x0 - 60, xr, CAS.y1 - 10];
}

/* draw over the product. P: the photo's light (front light colour and level, as the products use it) */
export function drawValance(P: Light) {
  if (!T3.ok) return;
  env = () => roomEnv(P.roomRGB, frontLevel(P), Math.min(1, P.sky / 0.68) * P.day);
  const a = placeValance(), b = placeCaps(), c = placeCurtain(); if (!a && !b) return;
  placeSheet();
  const xc = wx((FAB.x0 + FAB.x1) / 2, 0.1);
  lightStage(st, frontLight(P), 0.74 + 0.12 * P.lamp, mechLight.win, xc, wy(CAS.y1, 0.1), 0.1);
  (st.wall.material as THREE.ShadowMaterial).opacity = 0.32;
  // a sheer glows with the light it lets through (from the window behind it) and scatters inside it: ASSUMPTION, matched by eye to
  // the showroom photos, where the sheer reads as bright as the wall or brighter
  if (c) curtainMat.emissive.copy(lightColor(frontLight(P))).multiplyScalar(0.2 + 0.22 * mechLight.win);
  const rows = [a, b].filter(Boolean) as [number, number][];
  renderRegion(st.scene, FAB.x0 - 90, Math.min(...rows.map(r => r[0])), FAB.x1 + 90, Math.max(...rows.map(r => r[1])));
  if (c) renderRegion(st.scene, c[0], Math.max(...rows.map(r => r[1])), c[1], 1360); // the curtain below the valance's strip, down to the floor
}
