/* 3D view of the chosen blind (panel, "3D görünüm" step): the whole blind on a window, at the size entered in the size step
   (120 × 150 cm when none), turned with a drag, zoomed with the wheel / a pinch. "Mekanizma ucu" flies to one end, where the
   cassette's cross-section, end cap and finish show (it used to show only that 34 cm end piece — user: looked broken).
   Built from the same catalogue profiles as the room scene (render/profiles.ts). The blind can be downloaded (GLB / OBJ) for
   architects' own models, at real size in metres. */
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
import { ALLOW, blindSize } from './size';
import type { Color } from '../data/catalog';
import type { MechColor } from '../data/options';

let L = 1.3; // width of the blind shown, m (set in build)
let renderer: THREE.WebGLRenderer | null = null, camera: THREE.PerspectiveCamera, controls: OrbitControls, failed = false;
const scene = new THREE.Scene(), group = new THREE.Group(), env = new THREE.Group(); scene.add(group, env); group.name = 'Oba perde';
const texCache: Record<string, THREE.Texture> = {}; // one texture per image (the fabric's own, loaded once by render/fabric.ts)
let lastKey = '', retry = 0, key: THREE.DirectionalLight;
/* the blind size typed in the 3D box (cm; null = follow the size step) and whether it hangs fully down or half way */
let typed: { w: number; h: number } | null = null, dropMode: 'half' | 'full' = 'half', headFix = 0.06; // headFix: head + bottom bar height, measured after a build
const views = { all: { t: new THREE.Vector3(), p: new THREE.Vector3() }, end: { t: new THREE.Vector3(), p: new THREE.Vector3() } };

function init(cv: HTMLCanvasElement) {
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { failed = true; return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(0.9, 1.4, 1.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 0.5));
  camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.01, 30);
  controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 0.15; controls.minAzimuthAngle = -1.2; controls.maxAzimuthAngle = 1.2; controls.maxPolarAngle = Math.PI * 0.62;
  controls.addEventListener('change', draw);
  new ResizeObserver(() => size()).observe(cv);
  $('detailBox').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.dv) look(b.dataset.dv as 'all' | 'end'); else if (b.dataset.dl) download(b.dataset.dl as 'glb' | 'obj');
    else if (b.dataset.dd) { dropMode = b.dataset.dd as 'half' | 'full'; updateDetail(); } else if (b.id === 'dFrom') { typed = null; updateDetail(); } });
  for (const id of ['dW', 'dH']) { const i = $(id); i.addEventListener('change', readSize); i.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter') readSize(); }); }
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
  return { type, V, key: [state.series, state.color, state.mech, state.kasa, state.etek, state.kapak, state.mcol, state.acol, state.ada, state.dual, state.sel.K.series, state.sel.K.color, state.lcol, state.ladder, type, !!V, state.win.w, state.win.h, state.win.mount, typed?.w, typed?.h, dropMode].join('|') };
}

/* the window the blind hangs on: wall with an opening, its reveals, a white frame and the glass (not part of the download) */
function windowOn(W: number, H: number, yTop: number, D: number) {
  for (const c of [...env.children]) { env.remove(c); const m = c as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); }
  const x0 = -W / 2, x1 = W / 2, y1 = yTop, y0 = yTop - H;
  const sh = new THREE.Shape([new THREE.Vector2(-8, -6), new THREE.Vector2(8, -6), new THREE.Vector2(8, 3), new THREE.Vector2(-8, 3)]);
  sh.holes.push(new THREE.Path([new THREE.Vector2(x0, y0), new THREE.Vector2(x0, y1), new THREE.Vector2(x1, y1), new THREE.Vector2(x1, y0)]));
  const wm = new THREE.MeshStandardMaterial({ color: 0xc9c1b4, roughness: 0.95 }); // greige: white and cream hardware still stands out
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = o.castShadow = true; env.add(o); return o; };
  put(new THREE.ShapeGeometry(sh), wm, 0, 0, 0);
  const rm = new THREE.MeshStandardMaterial({ color: 0xbfb6a8, roughness: 0.95 }); // the reveals, a shade darker
  put(new THREE.BoxGeometry(0.01, H, D), rm, x0 - 0.005, (y0 + y1) / 2, -D / 2); put(new THREE.BoxGeometry(0.01, H, D), rm, x1 + 0.005, (y0 + y1) / 2, -D / 2);
  put(new THREE.BoxGeometry(W + 0.02, 0.01, D), rm, 0, y1 + 0.005, -D / 2); put(new THREE.BoxGeometry(W + 0.06, 0.025, D + 0.04), new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.5 }), 0, y0 - 0.0125, -D / 2 + 0.02); // sill
  const fm = new THREE.MeshStandardMaterial({ color: 0xf4f3f0, roughness: 0.45 }), fw = 0.06, fz = -D + 0.035, fd = 0.07;
  put(new THREE.BoxGeometry(W, fw, fd), fm, 0, y1 - fw / 2, fz); put(new THREE.BoxGeometry(W, fw, fd), fm, 0, y0 + fw / 2, fz);
  put(new THREE.BoxGeometry(fw, H, fd), fm, x0 + fw / 2, (y0 + y1) / 2, fz); put(new THREE.BoxGeometry(fw, H, fd), fm, x1 - fw / 2, (y0 + y1) / 2, fz);
  if (W > 1) put(new THREE.BoxGeometry(fw * 1.3, H, fd), fm, 0, (y0 + y1) / 2, fz); // two sashes on a wide window
  const glass = put(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0xcfe3f2, roughness: 0.15, metalness: 0, emissive: 0xbfd8ee, emissiveIntensity: 0.55 }), 0, (y0 + y1) / 2, fz - 0.01);
  glass.castShadow = false;
}

function build(again = true) {
  for (const c of [...group.children]) { // free what the last build made: geometry, material, the material's texture clone
    group.remove(c); const m = c as THREE.Mesh, mt = m.material as THREE.MeshStandardMaterial; m.geometry?.dispose(); mt?.map?.dispose(); mt?.dispose(); }
  const { type, V } = spec(), mc = MECH_COLORS[state.mcol], f = fabric(), mm = 0.001;
  // the window: the size step's (cm), else a common 120 × 150; mounted on the wall (blind 5 cm wider each side, above the frame)
  // or inside the recess (blind 1 cm narrower, recessed with its depth showing)
  // the blind's size: typed here, else the size step's (window + the mounting's allowance), else a 120 × 150 window;
  // the window drawn behind it is that size minus the allowance
  const a = ALLOW[state.win.mount], bs = typed ?? blindSize() ?? { w: 120 + a.w, h: 150 + a.h };
  showSize(bs);
  L = bs.w / 100; const Hb = bs.h / 100, W = Math.max(0.2, (bs.w - a.w) / 100), H = Math.max(0.2, (bs.h - a.h) / 100);
  const inside = state.win.mount === 'ic', D = inside ? 0.22 : 0.08;
  const yTop = inside ? 0 : -0.07;
  windowOn(W, H, yTop, D);
  group.position.set(-L / 2, 0, inside ? -D + 0.075 : 0);
  // fully down: the whole blind height under its head; half: part-way, so the window shows under it
  const drop = dropMode === 'full' ? Math.max(0.1, Hb - headFix) : H * 0.62;
  let low = Math.min(yTop - H, -drop - 0.08); // the lowest point shown (window sill or the blind's foot), for framing
  let label = '', end = new THREE.Vector3(L, -0.06, 0.05), far = 1; // end: the right end's close-up focus; far: back off for a big part
  if (type === 'stor') {
    if (state.mech === 'kaset') { // closed cassette: the catalogue cross-section, closed at both ends by a cap of the same shape
      const K = activeCassette(), h = K.h * mm;
      add(new THREE.Mesh(extrudeX(cassetteShape(K), L), satin(mc))).position.set(0, -h, 0);
      const capM = new THREE.MeshStandardMaterial({ color: new THREE.Color(mc.surf?.f0 || mc.hex).multiplyScalar(0.92), roughness: 0.6 });
      add(new THREE.Mesh(extrudeX(cassetteShape(K), 0.003, 0.0005), capM)).position.set(L, -h, 0);
      add(new THREE.Mesh(extrudeX(cassetteShape(K), 0.003, 0.0005), capM.clone())).position.set(-0.003, -h, 0);
      const zc = K.w * mm * 0.55;
      if (dualOn()) { const b = withSide('K', fabric); cloth(b, 0.004, L - 0.008, -h, drop, zc * 0.55); cloth(f, 0.004, L - 0.008, -h, drop, zc * 1.15); }
      else cloth(f, 0.004, L - 0.008, -h, drop, zc);
      label = `${i18n.lang === 'en' ? K.en : K.name} · ${K.id}`; end.set(L, -h * 0.6, K.w * mm * 0.5);
      bottomBar(L, -h - drop, zc * (dualOn() ? 1.15 : 1), V ? MECH_COLORS[state.acol] : mc);
    } else { // open roll: a tube of rolled fabric, on plain brackets or in the decorative side caps (fabric then leaves it in front)
      const dual = dualOn(), r = 0.021, zr = 0.045, rollY = -0.05;
      const rolls = dual ? [[rollY + 0.032, zr - 0.012, withSide('K', fabric)], [rollY - 0.016, zr + 0.01, f]] as const : [[rollY, zr, f]] as const;
      for (const [y, z, ff] of rolls) {
        const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, L - 0.004, 40), new THREE.MeshStandardMaterial({ map: tex(ff.c, 100, 2 * Math.PI * r, L), roughness: 0.9 })));
        tube.rotation.z = Math.PI / 2; tube.position.set(L / 2, y, z);
        cloth(ff, 0.002, L - 0.004, y, drop, z + (state.kapak ? r : -r) * 0.98);
      }
      if (state.kapak) { const oval = state.kapak === 'oval', ch = (dual ? CAP.hDual : CAP.h) * mm, cy = (dual ? rollY + 0.008 : rollY) - ch / 2;
        add(new THREE.Mesh(capGeometry(oval, dual, -1), satin(mc))).position.set(L + CAP.out * mm, cy, 0); // right end
        add(new THREE.Mesh(capGeometry(oval, dual, 1), satin(mc))).position.set(-CAP.out * mm, cy, 0); // left end
        const C = SIDE_CAPS.find(c => c.id === state.kapak)!; label = (i18n.lang === 'en' ? C.en : C.name) + ` (${t(dual ? 'kapakCift' : 'kapakTek')})`;
      } else { // plain bracket: an L plate screwed to the wall at each end, the roll's pin in it
        for (const x of [L + 0.002, -0.002]) add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.07, 0.07), satin(mc))).position.set(x, rollY, 0.035);
        label = t('kapak_');
      }
      end.set(L, rollY, 0.04); if (state.kapak) far = dual ? 1.6 : 1.25; // the side caps are large (a double one most)
      bottomBar(L, rollY - drop, zr + (state.kapak ? r : -r), V ? MECH_COLORS[state.acol] : mc);
    }
  } else if (type === 'jaluzi') {
    const K = BLIND_CASSETTE, h = K.h * mm, w = SERIES[state.series].slat! * mm, pitch = w * 0.86, n = Math.min(80, Math.max(4, Math.floor((drop - 0.04) / pitch)));
    add(new THREE.Mesh(new THREE.BoxGeometry(L, h, K.w * mm), satin(mc))).position.set(L / 2, -h / 2, K.w * mm / 2);
    const st = slatMap(f, L, false), sm = new THREE.MeshStandardMaterial({ map: st, color: st ? 0xffffff : css(f.c.rgb), roughness: 0.6 }), sg = new THREE.BoxGeometry(L - 0.01, 0.0026, w);
    for (let i = 0; i < n; i++) { const s = add(new THREE.Mesh(sg, sm)); s.position.set(L / 2, -h - 0.02 - i * pitch, 0.045); s.rotation.x = 0.45; }
    add(new THREE.Mesh(new THREE.BoxGeometry(L - 0.01, 0.012, w * 0.9), satin(mc))).position.set(L / 2, -h - 0.03 - n * pitch, 0.045); // bottom rail
    const taped = state.ladder === 'bant' && (f.s.cat === 'ahsap' || f.s.cat === 'truwood'), tc = taped ? TAPE_COLORS[state.lcol].hex : '#e8e4dc';
    const nt = Math.max(2, Math.round(L / 0.55)), tm = new THREE.MeshStandardMaterial({ color: tc, roughness: 0.95, side: THREE.DoubleSide }), tg = new THREE.PlaneGeometry(taped ? 0.038 : 0.002, n * pitch + 0.02);
    for (let i = 0; i < nt; i++) { const tp = add(new THREE.Mesh(tg, tm)); tp.position.set(0.1 + i * (L - 0.2) / (nt - 1), -h - 0.02 - (n - 1) * pitch / 2, 0.045 + w / 2 + 0.002); }
    label = `${mname(MECH_COLORS[state.mcol])} ${t('kaset').toLowerCase()}`; end.set(L, -h, 0.05);
  } else if (type === 'dikey') {
    const Hl = Hb - 0.035, n = Math.max(3, Math.floor(L / 0.075));
    const rail = add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.03, 0.045), satin(mc))); rail.position.set(L / 2, -0.015, 0.035);
    const lt = slatMap(f, Hl, true), lm = new THREE.MeshStandardMaterial({ map: lt, color: lt ? 0xffffff : css(f.c.rgb), roughness: 0.55, side: THREE.DoubleSide }), lg = new THREE.PlaneGeometry(0.089, Hl);
    for (let i = 0; i < n; i++) { const l = add(new THREE.Mesh(lg, lm)); l.position.set(0.04 + i * (L - 0.08) / (n - 1), -0.035 - Hl / 2, 0.04); l.rotation.y = 0.9; }
    low = Math.min(low, -0.035 - Hl);
    label = t('rail_open'); end.set(L - 0.1, -0.05, 0.04);
  }
  if (V) { // Ada valance in front, 13 cm off the wall on its brackets, a little longer than the blind
    const zf = VALANCE.bracket * mm, h = VALANCE.h * mm, yb = -0.075;
    add(new THREE.Mesh(extrudeX(valanceShape(), L + 0.05), satin(MECH_COLORS[state.acol]))).position.set(-0.025, yb, zf);
    for (const x of [0.03, L - 0.03]) add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, zf), satin(MECH_COLORS[state.acol]))).position.set(x, yb + h - 0.006, zf / 2);
    label = `${V.name} · ${mname(MECH_COLORS[state.acol])} · 92 mm`; end.set(L, yb + h / 2, zf);
  }
  if (!V && type !== 'dikey') label += ` · ${mname(mc)}`;
  $('detailName').textContent = `${label} · ${bs.w} × ${bs.h} cm`;
  // light and shadow cover the whole blind
  const yMid = (0.03 + low) / 2, span = Math.max(L, 0.1 - low);
  key.target.position.set(0, yMid, 0); key.position.set(span * 0.7, yMid + span * 1.1, span * 1.3);
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: span * 5 }); key.shadow.camera.updateProjectionMatrix();
  // two views: the whole blind, and the right end close up (the old view)
  // far enough that the whole height and width fit the 30° view (4:3 frame), with a margin
  const dist = Math.max(0.1 - low, (L + 0.1) / (4 / 3)) / (2 * Math.tan(THREE.MathUtils.degToRad(15))) * 1.25;
  views.all.t.set(0, yMid + 0.05, group.position.z + 0.05); views.all.p.copy(views.all.t).add(new THREE.Vector3(0.35, 0.12, 1).normalize().multiplyScalar(dist));
  views.end.t.copy(end).add(group.position); views.end.p.copy(views.end.t).add(new THREE.Vector3(0.24, -0.06, 0.36).multiplyScalar(far));
  controls.maxDistance = dist * 1.5;
  // fully down, the model's overall height must be the size typed: measure what head and bottom bar added, build once more
  if (dropMode === 'full' && again) { const bx = new THREE.Box3().setFromObject(group), over = bx.max.y - bx.min.y - Hb;
    if (Math.abs(over) > 0.002) { headFix += over; return build(false); } }
  look(mode);
}
let mode: 'all' | 'end' = 'all';
function look(m: 'all' | 'end') {
  mode = m; controls.target.copy(views[m].t); camera.position.copy(views[m].p); controls.update(); draw();
  document.querySelectorAll('#detailBox [data-dv]').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.dv === m)));
}
/* the size fields show what is built; "from the size step" when nothing was typed */
function showSize(bs: { w: number; h: number }) {
  for (const [id, v] of [['dW', bs.w], ['dH', bs.h]] as const) { const i = $(id) as HTMLInputElement; if (document.activeElement !== i) i.value = String(v); }
  $('dFrom').hidden = !typed;
  document.querySelectorAll('#detailBox [data-dd]').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.dd === dropMode)));
}
function readSize() {
  const w = Math.round(+($('dW') as HTMLInputElement).value), h = Math.round(+($('dH') as HTMLInputElement).value);
  if (w >= 20 && w <= 600 && h >= 20 && h <= 600) { typed = { w, h }; updateDetail(); }
}
/* the blind as a file for an architect's model: GLB (with colours and textures) or OBJ (geometry), real size in metres */
async function download(kind: 'glb' | 'obj') {
  const bs = typed ?? blindSize() ?? { w: 120 + ALLOW[state.win.mount].w, h: 150 + ALLOW[state.win.mount].h };
  const name = `oba-${(SERIES[state.series].name || 'perde').toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, '-')}-${bs.w}x${bs.h}cm${dropMode === 'full' ? '' : '-yari'}`;
  const save = (blob: Blob, ext: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const copy = group.clone(); copy.position.set(-L / 2, 0, 0); // standing on the wall plane, centred on x
  if (kind === 'glb') {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const out = await new GLTFExporter().parseAsync(copy, { binary: true, onlyVisible: true });
    save(new Blob([out as ArrayBuffer], { type: 'model/gltf-binary' }), 'glb');
  } else {
    const { OBJExporter } = await import('three/examples/jsm/exporters/OBJExporter.js');
    copy.updateMatrixWorld(true); save(new Blob([new OBJExporter().parse(copy)], { type: 'text/plain' }), 'obj');
  }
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
