/* 3D stage (three.js) for the hardware and the slats: real geometry, lit by the room photo's light, shadows computed.
   The camera is the room photo's own (scenes.json `floor`): a pinhole camH m above the floor, Z0 m from the window wall, looking
   straight at it, focal length pxPerM·Z0 photo pixels, principal point (cx, cy). World: x right, y up (metres, floor = 0),
   z from the wall towards the camera. A scene rectangle is rendered supersampled, stepped down (no moiré, CLAUDE.md §4.6) and put
   on the scene with the photo's softness and grain (putLayer). If WebGL is missing, the products keep their 2D drawing. */
import * as THREE from 'three';
import { R } from './context';
import { SCENE } from '../data/scene';
import { putLayer } from './layer';

const F = SCENE.floor, FOCAL = F.pxPerM * F.Z0;
/* photo pixel (u, v) on the plane z metres in front of the wall → world point */
export const toWorld = (u: number, v: number, z: number) => { const k = (F.Z0 - z) / FOCAL; return new THREE.Vector3((u - F.cx) * k, F.camH - (v - F.cy) * k, z); };
export const wx = (u: number, z: number) => (u - F.cx) * (F.Z0 - z) / FOCAL;
export const wy = (v: number, z: number) => F.camH - (v - F.cy) * (F.Z0 - z) / FOCAL;

let renderer: THREE.WebGLRenderer | null = null, failed = false;
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, F.camH, F.Z0); camera.lookAt(0, F.camH, 0); camera.updateMatrixWorld();
export const T3 = { get ok() { return !failed && !!getRenderer(); } };
function getRenderer() {
  if (renderer || failed) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
  } catch (e) { failed = true; renderer = null; }
  return renderer;
}

/* light units: a white surface lit by intensity 1 shows 1/π (three.js is physical). `level` is the share of white the 2D drawing
   would give (sRGB, per channel): in linear light that is level^2.2, so the intensity for it is π·lin(level). */
const lin = (v: number) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
export function lightColor(rgb01: number[], k = 1) { return new THREE.Color(lin(Math.min(1, rgb01[0] * k)), lin(Math.min(1, rgb01[1] * k)), lin(Math.min(1, rgb01[2] * k))); }
export const UNIT = Math.PI;

const SS = 2; // supersampling per axis before the 2×2 averaging steps
const out = document.createElement('canvas'), outX = out.getContext('2d') as CanvasRenderingContext2D;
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
  if (out.width !== w || out.height !== h) { out.width = w; out.height = h; } else outX.clearRect(0, 0, w, h);
  outX.drawImage(half, 0, 0);
  putLayer(ctx, out, dx0, dy0);
  return true;
}
/* What a shiny (anodised, satin) part reflects: the room around it, built from the photo's light. Ceiling above, the walls (the room's
   tint and level), the wooden floor below, and the window behind the parts (the bright sky by day). ASSUMPTION: the floor's colour
   and the share of each, matched by eye to Oba's showroom photos of the Ada valance. Cached per light (rounded). */
const envCache = new Map<string, THREE.Texture>();
let pmrem: THREE.PMREMGenerator | null = null;
export function roomEnv(roomRGB: number[], level: number, sky: number): THREE.Texture | null {
  const rd = getRenderer(); if (!rd) return null;
  const q = (v: number) => Math.round(v * 20) / 20, key = [...roomRGB.map(v => q(v / 255)), q(level), q(sky)].join('|');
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
/* the finish of a powder-coated or anodised part. Bronz is a satin metallic (Oba showroom photos: champagne-bronze, strong highlights);
   the others are satin powder coat */
export function finish(m: THREE.MeshStandardMaterial, id: string, hex: string, env: THREE.Texture | null) {
  const metal = id === 'bronz';
  m.color.set(metal ? BRONZE : hex); m.metalness = metal ? 0.9 : 0.0; m.roughness = metal ? 0.27 : 0.4;
  // only the metal gets the room's reflection: on powder coat it would light the part a second time (light once, CLAUDE.md §4.6)
  m.envMap = metal ? env : null; m.envMapIntensity = 1; m.needsUpdate = true;
}
/* measured on Oba's showroom photos of the Ada valance (highlights #f4eedf … shade #71675d): the metal's own colour */
export const BRONZE = '#b8a37e';
export { THREE };
