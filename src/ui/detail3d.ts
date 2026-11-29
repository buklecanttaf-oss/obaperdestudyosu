/* Close-up of the chosen hardware (panel, "Mechanism" step): one end of it, as in the catalogue photos, on a piece of wall, turned
   with a drag (zoom with the wheel / a pinch). From a room 5 m away a 9 cm cassette or a 2.5 cm side cap is a strip; here its
   cross-section, end cap and finish can be seen. Built from the same catalogue profiles as the room scene (render/profiles.ts). */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { state, dualOn, withSide } from '../state';
import { $ } from '../util';
import { i18n, t, mname } from '../i18n';
import { SERIES, typeOf } from '../data/catalog';
import { MECH_COLORS, SIDE_CAPS, BLIND_CASSETTE, TAPE_COLORS, VALANCE, POWDER } from '../data/options';
import { activeCassette, activeBar } from '../render/mechanism';
import { valanceFor, valanceOn } from '../render/valance3d';
import { cassetteShape, valanceShape, capGeometry, extrudeX, CAP } from '../render/profiles';
import { fabric } from '../light/fabric';
import { slatImage } from '../render/slatTexture';
import { loadTex } from '../render/fabric';
import { css } from '../util';
import type { Color } from '../data/catalog';
import type { MechColor } from '../data/options';

const L = 0.34; // length of the piece shown, m
let renderer: THREE.WebGLRenderer | null = null, camera: THREE.PerspectiveCamera, controls: OrbitControls, failed = false;
const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
const texCache: Record<string, THREE.Texture> = {}; // one texture per image (the fabric's own, loaded once by render/fabric.ts)
let lastKey = '', retry = 0;

function init(cv: HTMLCanvasElement) {
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { failed = true; return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(0.5, 0.9, 0.9); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0004; Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.1, far: 3 });
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 0.5));
  // a piece of painted wall behind it, to take its shadow (and show how far it stands off the wall)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshStandardMaterial({ color: 0xc9c1b4, roughness: 0.95 })); // greige: white and cream hardware still stands out (it vanished on near-white)
  wall.position.set(0, -0.15, 0); wall.receiveShadow = true; scene.add(wall);
  camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.01, 10);
  controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 0.18; controls.maxDistance = 0.9; controls.minAzimuthAngle = -1.2; controls.maxAzimuthAngle = 1.2; controls.maxPolarAngle = Math.PI * 0.62;
  controls.addEventListener('change', draw);
  new ResizeObserver(() => size()).observe(cv);
}
function size() {
  if (!renderer) return; const cv = renderer.domElement, w = cv.clientWidth, h = Math.round(w * 0.75); if (!w) return;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
}
let raf = 0;
/* render on demand; while the drag's damping is still moving the camera, keep drawing */
function draw() { if (!renderer) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const moving = controls.update(); renderer!.render(scene, camera); if (moving) draw(); }); }

/* the part's finish by its colour: a metal one (bronze, Oba showroom photos) is a satin metal, the rest satin powder coat (the studio's
   environment lights both here: this is a close-up, not the room) */
const satin = (C: MechColor) => { const S = C.surf || POWDER; return new THREE.MeshStandardMaterial({ color: S.f0 || C.hex, roughness: S.rough, metalness: S.metal, envMapIntensity: 1 + S.env * 0.7 }); };
/* the fabric's texture, repeated for a piece rx × ry metres (one image per colour; a clone per use for its own repeat) */
function tex(c: Color, mmPerTile: number, rx: number, ry: number) {
  let tx = texCache[c.id];
  if (!tx) { tx = texCache[c.id] = new THREE.Texture(); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
    const t = tx; loadTex(c).then(im => { t.image = im; t.needsUpdate = true; lastKey = ''; updateDetail(); }).catch(() => { }); }
  const k = tx.clone(); k.repeat.set(rx * 1000 / mmPerTile, ry * 1000 / mmPerTile); return k;
}
function add(m: THREE.Mesh) { m.castShadow = m.receiveShadow = true; group.add(m); return m; }
/* a piece of fabric hanging from y0 down, h tall, at depth z */
function cloth(f: ReturnType<typeof fabric>, x0: number, w: number, y0: number, h: number, z: number) {
  const m = new THREE.MeshStandardMaterial({ map: tex(f.c, 100, w, h), roughness: 0.9, side: THREE.DoubleSide });
  const p = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)); p.position.set(x0 + w / 2, y0 - h / 2, z); return p;
}

/* what is shown, and a key to rebuild only on change */
function spec() {
  const s = SERIES[state.series], type = typeOf(s), V = valanceOn() ? valanceFor() : null;
  return { type, V, key: [state.series, state.color, state.mech, state.kasa, state.etek, state.kapak, state.mcol, state.acol, state.ada, state.dual, state.sel.K.series, state.sel.K.color, state.lcol, state.ladder, type, !!V].join('|') };
}

function build() {
  for (const c of [...group.children]) { // free what the last build made: geometry, material, the material's texture clone
    group.remove(c); const m = c as THREE.Mesh, mt = m.material as THREE.MeshStandardMaterial; m.geometry?.dispose(); mt?.map?.dispose(); mt?.dispose(); }
  const { type, V } = spec(), mc = MECH_COLORS[state.mcol], f = fabric(), mm = 0.001;
  let label = '', focus = new THREE.Vector3(L, -0.06, 0.05), far = 1; // far: step the camera back for a large part
  if (type === 'stor') {
    if (state.mech === 'kaset') { // closed cassette: the catalogue cross-section, closed at the end by a cap of the same shape
      const K = activeCassette(), h = K.h * mm;
      add(new THREE.Mesh(extrudeX(cassetteShape(K), L), satin(mc))).position.set(0, -h, 0);
      add(new THREE.Mesh(extrudeX(cassetteShape(K), 0.003, 0.0005), new THREE.MeshStandardMaterial({ color: new THREE.Color(mc.surf?.f0 || mc.hex).multiplyScalar(0.92), roughness: 0.6 }))).position.set(L, -h, 0);
      const zc = K.w * mm * 0.55;
      if (dualOn()) { const b = withSide('K', fabric); cloth(b, 0.004, L - 0.008, -h, 0.2, zc * 0.55); cloth(f, 0.004, L - 0.008, -h, 0.2, zc * 1.15); }
      else cloth(f, 0.004, L - 0.008, -h, 0.2, zc);
      label = `${i18n.lang === 'en' ? K.en : K.name} · ${K.id}`; focus.set(L, -h * 0.6, K.w * mm * 0.5);
      bottomBar(L, -h - 0.2, zc * (dualOn() ? 1.15 : 1), V ? MECH_COLORS[state.acol] : mc);
    } else { // open roll: a tube of rolled fabric, on plain brackets or in the decorative side caps (fabric then leaves it in front)
      const dual = dualOn(), r = 0.021, zr = 0.045, rollY = -0.05;
      const rolls = dual ? [[rollY + 0.032, zr - 0.012, withSide('K', fabric)], [rollY - 0.016, zr + 0.01, f]] as const : [[rollY, zr, f]] as const;
      for (const [y, z, ff] of rolls) {
        const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, L - 0.004, 40), new THREE.MeshStandardMaterial({ map: tex(ff.c, 100, 2 * Math.PI * r, L), roughness: 0.9 })));
        tube.rotation.z = Math.PI / 2; tube.position.set(L / 2, y, z);
        cloth(ff, 0.002, L - 0.004, y, 0.2, z + (state.kapak ? r : -r) * 0.98);
      }
      if (state.kapak) { const oval = state.kapak === 'oval', ch = (dual ? CAP.hDual : CAP.h) * mm;
        add(new THREE.Mesh(capGeometry(oval, dual, -1), satin(mc))).position.set(L + CAP.out * mm, (dual ? rollY + 0.008 : rollY) - ch / 2, 0); // the right end's cap
        const C = SIDE_CAPS.find(c => c.id === state.kapak)!; label = (i18n.lang === 'en' ? C.en : C.name) + ` (${t(dual ? 'kapakCift' : 'kapakTek')})`;
      } else { // plain bracket: an L plate screwed to the wall, the roll's pin in it
        const br = add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.07, 0.07), satin(mc))); br.position.set(L + 0.002, rollY, 0.035);
        label = t('kapak_');
      }
      focus.set(L, rollY, 0.04); if (state.kapak) far = dual ? 1.6 : 1.25; // the side caps are large (a double one most)
      bottomBar(L, rollY - 0.2, zr + (state.kapak ? r : -r), V ? MECH_COLORS[state.acol] : mc);
    }
  } else if (type === 'jaluzi') {
    const K = BLIND_CASSETTE, h = K.h * mm, w = SERIES[state.series].slat! * mm;
    add(new THREE.Mesh(new THREE.BoxGeometry(L, h, K.w * mm), satin(mc))).position.set(L / 2, -h / 2, K.w * mm / 2);
    const st = slatMap(f, L, false), sm = new THREE.MeshStandardMaterial({ map: st, color: st ? 0xffffff : css(f.c.rgb), roughness: 0.6 });
    for (let i = 0; i < 6; i++) { const s = add(new THREE.Mesh(new THREE.BoxGeometry(L - 0.01, 0.0026, w), sm)); s.position.set(L / 2, -h - 0.02 - i * w * 0.86, 0.045); s.rotation.x = 0.45; }
    const taped = state.ladder === 'bant' && (f.s.cat === 'ahsap' || f.s.cat === 'truwood'), tc = taped ? TAPE_COLORS[state.lcol].hex : '#e8e4dc';
    const tape = add(new THREE.Mesh(new THREE.PlaneGeometry(taped ? 0.038 : 0.002, 6 * w * 0.86 + 0.02), new THREE.MeshStandardMaterial({ color: tc, roughness: 0.95, side: THREE.DoubleSide })));
    tape.position.set(L - 0.08, -h - 0.02 - 2.5 * w * 0.86, 0.045 + w / 2 + 0.002);
    label = `${mname(MECH_COLORS[state.mcol])} ${t('kaset').toLowerCase()}`; focus.set(L, -h, 0.05);
  } else if (type === 'dikey') {
    const rail = add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.03, 0.045), satin(mc))); rail.position.set(L / 2, -0.015, 0.035);
    const lt = slatMap(f, 0.3, true), lm = new THREE.MeshStandardMaterial({ map: lt, color: lt ? 0xffffff : css(f.c.rgb), roughness: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) { const l = add(new THREE.Mesh(new THREE.PlaneGeometry(0.089, 0.3), lm)); l.position.set(L - 0.06 - i * 0.08, -0.18, 0.04); l.rotation.y = 0.9; }
    label = t('rail_open'); focus.set(L - 0.1, -0.05, 0.04);
  }
  if (V) { // Ada valance in front, 13 cm off the wall on its bracket
    const zf = VALANCE.bracket * mm, h = VALANCE.h * mm, yb = -0.075;
    add(new THREE.Mesh(extrudeX(valanceShape(), L + 0.025), satin(MECH_COLORS[state.acol]))).position.set(0, yb, zf);
    const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, zf), satin(MECH_COLORS[state.acol]))); arm.position.set(L - 0.03, yb + h - 0.006, zf / 2);
    label = `${V.name} · ${mname(MECH_COLORS[state.acol])} · 92 mm`; focus.set(L, yb + h / 2, zf);
  }
  if (!V && type !== 'dikey') label += ` · ${mname(mc)}`;
  $('detailName').textContent = label;
  controls.target.copy(focus); camera.position.copy(focus).add(new THREE.Vector3(0.24, -0.06, 0.36).multiplyScalar(far)); controls.update();
}
/* slat / louver texture: the prepared image (length along x, 60 % of the slat's width across); null while it loads (the room
   scene's render then calls the panel again). `upright`: a vertical louver (length along the plane's v) */
function slatMap(f: ReturnType<typeof fabric>, len: number, upright: boolean) {
  const img = slatImage(f.s, f.c);
  if (!img) { clearTimeout(retry); retry = window.setTimeout(() => { lastKey = ''; updateDetail(); }, 400); return null; } // one pending retry while it loads
  const tx = new THREE.CanvasTexture(img); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
  tx.repeat.set(len * 1000 * (f.c.texPxPerMm || 6) / img.width, 1 / 0.6);
  if (upright) { tx.center.set(0.5, 0.5); tx.rotation = Math.PI / 2; }
  return tx;
}
/* the roller's bottom bar (etek çıtası) under the fabric piece */
function bottomBar(len: number, y: number, z: number, mc: MechColor) {
  const B = activeBar(), mm = 0.001;
  const g = B.shape === 'kare' ? new THREE.BoxGeometry(len, B.h * mm, B.d * mm) : new THREE.CylinderGeometry(B.h * mm / 2, B.h * mm / 2, len, 32);
  const m = add(new THREE.Mesh(g, satin(mc))); if (B.shape !== 'kare') m.rotation.z = Math.PI / 2;
  m.position.set(len / 2, y - (B.shape === 'kare' ? B.h * mm / 2 - 0.006 : 0), z);
}

/* call after any change of product, fabric or mechanism setting */
export function updateDetail() {
  const box = $('detailBox'), type = typeOf(SERIES[state.series]), show = type === 'stor' || type === 'jaluzi' || type === 'dikey';
  box.hidden = !show; if (!show || failed) return;
  if (!renderer) { init($('detailCv') as HTMLCanvasElement); if (failed) { box.hidden = true; return; } }
  // rebuilt and redrawn only when something shown changed (a tilt or hour drag calls this too); resizes come from the ResizeObserver
  const k = spec().key + i18n.lang; if (k !== lastKey) { lastKey = k; build(); size(); }
}
