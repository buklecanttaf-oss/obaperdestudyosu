/* 3D stage (three.js) for the hardware and the slats: real geometry, lit by the room photo's light, shadows computed.
   The camera is the room photo's own (scenes.json `floor`): a pinhole camH m above the floor, Z0 m from the window wall, looking
   straight at it, focal length pxPerM·Z0 photo pixels, principal point (cx, cy). World: x right, y up (metres, floor = 0),
   z from the wall towards the camera. A scene rectangle is rendered supersampled, stepped down (no moiré, CLAUDE.md §4.6) and put
   on the scene with the photo's softness and grain (putLayer). If WebGL is missing, the products keep their 2D drawing. */
import * as THREE from 'three';
import { R } from './context';
import { SCENE, CAS, FAB, PANES, geoVer } from '../data/scene';
import { putLayer } from './layer';
import { srgbToLin as lin } from '../util';
import { POWDER, type MechColor } from '../data/options';

const F = SCENE.floor, FOCAL = F.pxPerM * F.Z0;
/* photo pixel (u, v) on the plane z metres in front of the wall → world x / y; photo px per mm at the wall */
export const PX_PER_MM = F.pxPerM / 1000;
export const wx = (u: number, z: number) => (u - F.cx) * (F.Z0 - z) / FOCAL;
export const wy = (v: number, z: number) => F.camH - (v - F.cy) * (F.Z0 - z) / FOCAL;

let renderer: THREE.WebGLRenderer | null = null, failed = false;
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, F.camH, F.Z0); camera.lookAt(0, F.camH, 0); camera.updateMatrixWorld();
export const T3 = { get ok() { return !failed && !!getRenderer(); } };
function getRenderer() {
  if (renderer || failed) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: true, premultipliedAlpha: false }); // read back in the same task: no preserveDrawingBuffer
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // filtered with each light's shadow.radius (soft edges)
    renderer.setClearColor(0x000000, 0);
  } catch (e) { failed = true; renderer = null; }
  return renderer;
}

/* light units: a white surface lit by intensity 1 shows 1/π (three.js is physical). `level` is the share of white the 2D drawing
   would give (sRGB, per channel): in linear light that is level^2.2, so the intensity for it is π·lin(level). */
export function lightColor(rgb01: number[]) { return new THREE.Color(lin(Math.min(1, rgb01[0])), lin(Math.min(1, rgb01[1])), lin(Math.min(1, rgb01[2]))); }
export const UNIT = Math.PI;

const SS = 2; // supersampling per axis before the 2×2 averaging steps
const half = document.createElement('canvas'), halfX = half.getContext('2d') as CanvasRenderingContext2D;
/* render `scene` for the photo rectangle x0..x1, y0..y1 (photo px) at the device resolution R.ctx draws it, then put it on R.ctx */
export function renderRegion(scene: THREE.Scene, x0: number, y0: number, x1: number, y1: number): boolean {
  const rd = getRenderer(); if (!rd) return false;
  const ctx = R.ctx, T = ctx.getTransform(), cw = ctx.canvas.width, ch = ctx.canvas.height;
  const dx0 = Math.max(0, Math.floor(T.a * x0 + T.e)), dx1 = Math.min(cw, Math.ceil(T.a * x1 + T.e));
  const dy0 = Math.max(0, Math.floor(T.d * y0 + T.f)), dy1 = Math.min(ch, Math.ceil(T.d * y1 + T.f));
  const w = dx1 - dx0, h = dy1 - dy0; if (w <= 0 || h <= 0) return true;
  // the photo rectangle those device pixels show (exact, so the 3D lines up with the 2D drawing to the pixel)
  const u0 = (dx0 - T.e) / T.a, u1 = (dx1 - T.e) / T.a, v0 = (dy0 - T.f) / T.d, v1 = (dy1 - T.f) / T.d;
  const n = 0.05, fr = 50;
  camera.projectionMatrix.makePerspective((u0 - F.cx) * n / FOCAL, (u1 - F.cx) * n / FOCAL, (F.cy - v0) * n / FOCAL, (F.cy - v1) * n / FOCAL, n, fr);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const W2 = w * SS, H2 = h * SS;
  if (rd.domElement.width !== W2 || rd.domElement.height !== H2) rd.setSize(W2, H2, false);
  rd.render(scene, camera);
  // 2×2 averaging down to the device size (no moiré from the slat pitch against the pixel grid)
  if (half.width !== w || half.height !== h) { half.width = w; half.height = h; } else halfX.clearRect(0, 0, w, h);
  halfX.imageSmoothingEnabled = true; halfX.imageSmoothingQuality = 'high'; halfX.drawImage(rd.domElement, 0, 0, W2, H2, 0, 0, w, h);
  putLayer(ctx, half, dx0, dy0);
  return true;
}
/* What a shiny (anodised, satin) part reflects: the room around it, built from the photo's light. Ceiling above, the walls (the room's
   tint and level), the wooden floor below, and the window behind the parts (the bright sky by day). ASSUMPTION: the floor's colour
   and the share of each, matched by eye to Oba's showroom photos of the Ada valance. Cached per light (rounded). */
const envCache = new Map<string, THREE.Texture>();
let pmrem: THREE.PMREMGenerator | null = null;
export function roomEnv(roomRGB: number[], level: number, sky: number): THREE.Texture | null {
  const rd = getRenderer(); if (!rd) return null;
  const q = (v: number) => Math.round(v * 10) / 10, // coarse: a drag of the hour slider must not rebuild it every frame
    key = [...roomRGB.map(v => q(v / 255)), q(level), q(sky)].join('|');
  let t = envCache.get(key); if (t) return t;
  if (!pmrem) pmrem = new THREE.PMREMGenerator(rd);
  const env = new THREE.Scene(), g = new THREE.SphereGeometry(10, 48, 24), col: number[] = [], p = g.attributes.position;
  // in linear light (values over 1 are allowed: a reflection of the bright ceiling or a lamp is brighter than a lit wall)
  const wall = roomRGB.map(v => lin(Math.min(1, v / 255 * level))), floor = [0.55, 0.42, 0.3].map(v => lin(v * level) * 0.55);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10, up = Math.max(0, y), dn = Math.max(0, -y);
    // the ceiling brightens towards the zenith (lit by the window's bounce); the floor darkens downwards
    col.push(...wall.map((w, k) => w * (1 - dn) * (1 + 2.2 * up * up) + floor[k] * dn));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // the window behind (−z): the sky's brightness, a little above eye level
  const w = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(lin(0.95), lin(0.97), lin(1)).multiplyScalar(0.4 + 2.4 * sky) }));
  w.position.set(0, 0.6, -9.5); env.add(w);
  // ceiling lights over the room, behind the viewer: the soft highlights a satin metal shows (Oba showroom photos)
  for (const x of [-3, 3]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(lin(1), lin(0.96), lin(0.9)).multiplyScalar(3.5 * level), side: THREE.DoubleSide }));
    l.position.set(x, 8.5, 4.5); l.lookAt(x, 0, 2); env.add(l); }
  t = pmrem.fromScene(env, 0.02).texture; envCache.set(key, t);
  if (envCache.size > 24) { const k0 = envCache.keys().next().value!; envCache.get(k0)!.dispose(); envCache.delete(k0); }
  g.dispose(); return t;
}
/* the finish of a powder-coated or anodised part: a `metal` colour (bronze) is a satin metal reflecting the room (`env`, asked for
   only then), the others satin powder coat without it (it would light them a second time: light once, CLAUDE.md §4.6). The material
   is recompiled only when the finish really changes */
export function finish(m: THREE.MeshStandardMaterial, C: MechColor, env: () => THREE.Texture | null) {
  const S = C.surf || POWDER, e = env();
  m.color.set(S.f0 || C.hex); m.metalness = S.metal; m.roughness = S.rough; m.envMapIntensity = S.env;
  if (m.envMap !== e) { m.envMap = e; m.needsUpdate = true; }
}

/* the room's light on a 3D stage: hemisphere + key light from above in front (casts the shadows) + the window's light from below
   behind (faces turned down towards the glass), and the wall round the window taking the shadows (not the glass: the light behind
   it is far brighter). One rig for every product so "light once" lives in one place. */
export interface Stage { scene: THREE.Scene; hemi: THREE.HemisphereLight; key: THREE.DirectionalLight; win: THREE.DirectionalLight; wall: THREE.Mesh; ver?: number }
/* the wall round the window that takes the shadows, with the glass cut out (built for the room's window; rebuilt when it changes) */
function wallShape() {
  const z = 0.0015, sh = new THREE.Shape();
  sh.moveTo(wx(FAB.x0 - 300, z), wy(CAS.y0 - 220, z)); sh.lineTo(wx(FAB.x1 + 300, z), wy(CAS.y0 - 220, z));
  sh.lineTo(wx(FAB.x1 + 300, z), wy(FAB.bot + 220, z)); sh.lineTo(wx(FAB.x0 - 300, z), wy(FAB.bot + 220, z));
  for (const r of PANES) { const hole = new THREE.Path(); hole.moveTo(wx(r[0], z), wy(r[1], z)); hole.lineTo(wx(r[0], z), wy(r[3], z)); hole.lineTo(wx(r[2], z), wy(r[3], z)); hole.lineTo(wx(r[2], z), wy(r[1], z)); sh.holes.push(hole); }
  return new THREE.ShapeGeometry(sh);
}
export function makeStage(shadow: { size: [number, number]; box: [number, number] }): Stage {
  const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, UNIT), key = new THREE.DirectionalLight(0xffffff, UNIT), win = new THREE.DirectionalLight(0xffffff, UNIT);
  key.castShadow = true; key.shadow.mapSize.set(...shadow.size); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.002; key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -shadow.box[0], right: shadow.box[0], top: shadow.box[1], bottom: -shadow.box[1], near: 0.5, far: 8 });
  const wall = new THREE.Mesh(wallShape(), new THREE.ShadowMaterial({ opacity: 0.3 })); wall.position.z = 0.0015; wall.receiveShadow = true;
  scene.add(hemi, key, key.target, win, win.target, wall);
  return { scene, hemi, key, win, wall, ver: geoVer.n };
}
/* mul: the front light (frontLight(), 0..1 per channel) as hemisphere sky 0.64 / ground `under` + key light 0.45, so in linear light a
   face turned up gets 1, one turned down `under`, one facing the room ≈ the 2D level; win: daylight reaching the hardware (0 at night).
   (xc, yc, zc): the middle of what is lit */
export function lightStage(st: Stage, mul: number[], under: number, win: number, xc: number, yc: number, zc: number) {
  if (st.ver !== geoVer.n) { st.wall.geometry.dispose(); st.wall.geometry = wallShape(); st.ver = geoVer.n; }
  const L = lightColor(mul);
  // EXPOSURE: matched to the room photo — a white profile facing the room reads a little lighter than the lit wall beside it, not
  // optical white (at 0.64 / 0.45 a white headrail sat at 250 next to a 176 wall and looked pasted on; user, Kasım 2026)
  const EXP = 0.82;
  st.hemi.color.copy(L).multiplyScalar(0.64 * EXP); st.hemi.groundColor.copy(L).multiplyScalar(Math.pow(under, 2.2) * EXP);
  st.key.color.copy(L).multiplyScalar(0.45 * EXP); st.key.position.set(xc + 0.4, wy(CAS.y1, zc) + 2.2, 2.4); st.key.target.position.set(xc, yc, zc); st.key.target.updateMatrixWorld();
  st.win.color.copy(lightColor([1, 0.99, 0.97])).multiplyScalar(0.35 * win); st.win.position.set(xc, yc - 1.2, -1.5); st.win.target.position.set(xc, yc, zc); st.win.target.updateMatrixWorld();
}
export { THREE };
