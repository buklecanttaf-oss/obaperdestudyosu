/* WebGL2 stage (REALISM.md, Faz A). Light is computed per device pixel in fragment shaders that also read the
   scene drawn so far; the result is copied back into the 2D canvas under the caller's clip. Without WebGL2 (or
   for an unknown pattern) the caller keeps its 2D path.
   A1: the roller fabric: fabric · a + scene · (1 − a), lit by the front light.
   A2: in linear light (sRGB decoded, mixed, lit, then encoded with a soft highlight shoulder), with the light
       transmitted through the fabric in front of the glass, and the sun patch on the floor.
   A3: camera matching: the fabric (and any 2D-drawn layer: slats, louvers, cassette, rail, chain) is softened to
       the photo's measured sharpness and given grain of the photo's strength (render/camera.ts).
   A4: fabric geometry: a height field (soft waves, tension lines from the bottom rail, the bend out of the roll,
       a slight curl at the edges) tilts the surface; each tilt is lit by the room (light from above by day, from
       the floor lamp at night). The shape is fixed to the cloth, so it moves up and down with the blind.
   A5: yarn relief: a height map from the tile's luminance (dark = the gaps between yarns), taken from the softened
       tile so it is never sharper than the photo, adds to the cloth's normal; PVC-coated screens and blackouts get
       a faint specular sheen along the same normal.
   A6: ambient occlusion: the top 3–5 cm under the cassette/roll and the edges next to the wall are a little darker.
   A7: camera consistency: the photo's black level and a gentle vignette on what is drawn over it; the fabric's side
       edges fade over a few device px instead of ending in a cut. */

import { cam, VIGNETTE } from './camera';

export interface TileInfo { T: HTMLCanvasElement; m: DOMMatrix } // pre-filtered tile and its pattern matrix (tile px → scene px)
export const tileInfo = new WeakMap<CanvasPattern, TileInfo>();
export const glState = { ok: null as boolean | null, uses: 0 };

/* shared GLSL: exact sRGB transfer functions and a highlight shoulder that keeps mid-tones untouched */
const COMMON = `#version 300 es
precision highp float;
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 shoulder(vec3 c) { // luminance above 0.75 rolls off smoothly towards 1 instead of clipping
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (l <= 0.75) return c;
  float m = 0.75 + 0.25 * (1.0 - exp(-(l - 0.75) / 0.25));
  return c * (m / l);
}
uniform vec4 xf;   // device → scene: scene = (dev - xf.zw) / xf.xy
uniform vec2 org;  // device pixel of this framebuffer's top-left
uniform float fbH;
uniform sampler2D bg; // the scene drawn so far (the 2D canvas)
vec2 devPx() { return vec2(org.x + gl_FragCoord.x, org.y + fbH - gl_FragCoord.y); } // device pixel centre, y down
uniform vec2 cvs;    // whole canvas size, device px
uniform float black; // the photo's black level (sRGB 0..1)
uniform float vig;   // vignette strength at the corners
// the camera's look on a colour (sRGB): lifted blacks like the photo, its corners a touch darker
vec3 cameraLook(vec3 c, vec2 dev) {
  vec2 r = (dev / cvs - 0.5) * 2.0;
  return (black + c * (1.0 - black)) * (1.0 - vig * dot(r, r) * 0.5);
}
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// static, roughly gaussian grain with unit standard deviation, fixed to the device pixel like a sensor's
float grainAt(vec2 p) { return (h1(p) + h1(p + 17.31) + h1(p + 41.07) - 1.5) * 2.0; }
// 3×3 gaussian weights at a spacing of 1.35σ (gives variance ≈ σ²)
const float GW[3] = float[3](0.3679, 0.6065, 1.0);
`;
const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FABRIC = COMMON + `
uniform sampler2D tile;      // fabric tile, repeated
uniform bool hasTile;
uniform vec3 flatCol;        // fabric colour while its tile loads (0..1 sRGB)
uniform vec2 tileScale;      // scene → tile px: tile = scene / tileScale
uniform vec2 tileSize;
uniform float alpha;         // fabric coverage (1 - see-through)
uniform vec3 mul;            // front light, 0..1 per channel (calibrated as an sRGB factor)
uniform float glowA;         // light through the fabric in front of the glass (0 = none)
uniform float glowTex;       // 0: the transmitted light is even (seen from the room); 1: it comes through the yarns (seen from outside at night)
uniform vec4 pane[2];        // glass panes (scene x0, y0, x1, y1)
uniform vec3 glow[10];       // per pane, 5 colours top → bottom (0..1 sRGB)
uniform vec2 span;           // fabric top and bottom (scene y)
uniform float blurS;         // extra softness for the fabric, gaussian sigma in device px (0 = none)
uniform float grain;         // grain strength, standard deviation in 0..255
uniform float geoA;          // wave height, scene px (0 = flat)
uniform vec4 geoBox;         // fabric x0, x1, top (roll exit), bottom (rail) in scene px
uniform vec3 geoL;           // direction the front light comes from (x right, y down, z towards the camera)
uniform float geoGain;       // how strongly a tilt shows (grazing light on cloth)
uniform float relief;        // yarn relief strength (0 = none)
uniform vec2 spec;           // specular strength and sharpness (0 = matte)
uniform vec2 ao;             // occlusion strength under the head (top) and at the side edges
uniform float edgeW;         // soft side edges: width in device px (0 = hard)
out vec4 o;
/* height of the cloth (scene px) at a scene point; material-fixed: v is measured up from the bottom rail */
float height(vec2 s) {
  float u = (s.x - geoBox.x) / (geoBox.y - geoBox.x), v = geoBox.w - s.y;
  float h = 0.55 * sin(6.2832 * (u * 2.3 + 0.13) + 0.6 * sin(v * 0.004))   // broad, slow undulation
          + 0.35 * sin(6.2832 * (u * 5.1 + 0.70)) * exp(-v / 220.0)        // tension lines from the rail's weight
          + 0.25 * sin(v * 0.012 + u * 3.0);                               // a gentle diagonal
  h *= geoA;
  float d = s.y - geoBox.z;                    // the bend out of the roll: the top 2 cm lean back
  if (d < 18.0) h -= geoA * 0.45 * pow(1.0 - max(d, 0.0) / 18.0, 2.0);
  float e = min(s.x - geoBox.x, geoBox.y - s.x); // edges curl slightly towards the room
  if (e < 12.0) h += geoA * 0.4 * pow(1.0 - max(e, 0.0) / 12.0, 2.0);
  return h;
}
vec3 fabricAt(vec2 scene) { return hasTile ? texture(tile, scene / tileScale / tileSize).rgb : flatCol; }
float lumAt(vec2 scene) { return dot(fabricAt(scene), vec3(0.2126, 0.7152, 0.0722)); }
vec3 glowAt(int i, float t) {
  float f = clamp(t, 0.0, 1.0) * 4.0; int a = int(min(floor(f), 3.0));
  return mix(glow[i * 5 + a], glow[i * 5 + a + 1], f - float(a));
}
void main() {
  vec2 dev = devPx(), scene = (dev - xf.zw) / xf.xy;
  vec3 fab;
  if (blurS > 0.05 && hasTile) {
    vec3 acc = vec3(0.0); float ws = 0.0; float s = 1.35 * blurS;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      float w = GW[2 - abs(i) - abs(j)]; // centre 1, sides .61, corners .37
      acc += toLin(fabricAt(scene + vec2(float(i), float(j)) * s / xf.xy)) * w; ws += w;
    }
    fab = acc / ws;
  } else fab = toLin(fabricAt(scene));
  vec3 behind = toLin(texelFetch(bg, ivec2(floor(dev)), 0).rgb);
  float shade = 1.0, cover = alpha, sp = 0.0;
  if (geoA > 0.0) {
    float hx = height(scene + vec2(1.0, 0.0)) - height(scene - vec2(1.0, 0.0));
    float hy = height(scene + vec2(0.0, 1.0)) - height(scene - vec2(0.0, 1.0));
    vec3 n = normalize(vec3(-hx * 0.5, -hy * 0.5, 1.0));
    shade = clamp(1.0 + geoGain * (dot(n, geoL) - geoL.z), 0.78, 1.14); // tilts towards the light are lighter
    cover = 1.0 - (1.0 - alpha) * n.z;                            // seen at a slant, the weave closes a little
    if (hasTile && relief > 0.0) {
      // yarn relief from the tile, differenced over a wide baseline (≥2 px, ≥2.2× the camera softness): a slope
      // measured that wide carries no finer detail than the photo has (A3), only the weave's broader relief
      vec2 d = vec2(max(2.0, 2.2 * blurS)) / xf.xy;
      float rx = lumAt(scene + vec2(d.x, 0.0)) - lumAt(scene - vec2(d.x, 0.0));
      float ry = lumAt(scene + vec2(0.0, d.y)) - lumAt(scene - vec2(0.0, d.y));
      vec3 nr = normalize(vec3(-rx * relief, -ry * relief, 1.0));
      // zero-mean: only the slope term, so the relief lights and shades locally without changing the overall tone
      shade *= clamp(1.0 + (nr.x * geoL.x + nr.y * geoL.y) * 1.5, 0.85, 1.12);
      n = normalize(n + nr - vec3(0.0, 0.0, 1.0));
    }
    if (spec.x > 0.0) { vec3 hv = normalize(geoL + vec3(0.0, 0.0, 1.0)); sp = spec.x * pow(max(dot(n, hv), 0.0), spec.y); }
  }
  if (geoA > 0.0 && (ao.x > 0.0 || ao.y > 0.0)) {
    // the cassette and the roll shade the cloth just below them (≈4 cm), the reveal shades its side edges (≈2 cm)
    float top = max(scene.y - geoBox.z, 0.0), side = max(min(scene.x - geoBox.x, geoBox.y - scene.x), 0.0);
    shade *= (1.0 - ao.x * exp(-top / 9.0)) * (1.0 - ao.y * exp(-side / 5.0));
  }
  vec3 c = (fab * cover * shade + behind * (1.0 - cover)) * toLin(mul) + vec3(sp) * cover * toLin(mul);
  // backlit from outside, the light comes through the yarns: lighter yarns glow more, the openings show the room instead
  float yl = dot(fab, vec3(0.2126, 0.7152, 0.0722)), fl = max(dot(toLin(flatCol), vec3(0.2126, 0.7152, 0.0722)), 0.02);
  float tw = mix(1.0, cover * clamp(yl / fl, 0.35, 1.9), glowTex);
  if (glowA > 0.0) for (int i = 0; i < 2; i++) {
    vec4 p = pane[i];
    if (scene.x >= p.x && scene.x <= p.z && scene.y >= max(p.y, span.x) && scene.y <= min(p.w, span.y))
      c += toLin(glowAt(i, (scene.y - p.y) / (p.w - p.y))) * glowA * tw; // transmitted light adds to the reflected
  }
  vec3 outc = cameraLook(toSrgb(shoulder(c)), dev) + grainAt(dev) * grain / 255.0 * alpha;
  if (edgeW > 0.0 && geoA > 0.0) { // fade into the scene over the side edges (A7)
    float e = min(scene.x - geoBox.x, geoBox.y - scene.x) * xf.x;
    outc = mix(texelFetch(bg, ivec2(floor(dev)), 0).rgb, outc, smoothstep(-0.5 * edgeW, 0.5 * edgeW, e));
  }
  o = vec4(outc, 1.0);
}`;

/* a 2D-drawn layer (slats, louvers, cassette, rail, chain) at device resolution, with transparency: softened in
   premultiplied form (no dark fringes) and given grain where it is opaque */
const LAYER = COMMON + `
uniform sampler2D layer;
uniform vec2 size;
uniform float blurS;
uniform float grain;
out vec4 o;
vec4 at(vec2 px) { vec4 c = texture(layer, vec2(px.x, size.y - px.y) / size); return vec4(c.rgb * c.a, c.a); }
void main() {
  vec2 px = gl_FragCoord.xy; vec4 acc;
  if (blurS > 0.05) {
    acc = vec4(0.0); float ws = 0.0; float s = 1.35 * blurS;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      float w = GW[2 - abs(i) - abs(j)];
      acc += at(px + vec2(float(i), float(j)) * s) * w; ws += w;
    }
    acc /= ws;
  } else acc = at(px);
  if (acc.a < 0.002) { o = vec4(0.0); return; }
  vec3 c = cameraLook(acc.rgb / acc.a, devPx()) + grainAt(devPx()) * grain / 255.0;
  o = vec4(clamp(c, 0.0, 1.0), acc.a);
}`;

/* wall repaint: the photo × (new paint / old paint) in linear light, where the wall mask says wall */
const WALL = COMMON + `
uniform sampler2D maskA;
uniform sampler2D maskB;
uniform float mixT;
uniform vec3 ratio;
uniform vec2 sceneSize;
out vec4 o;
void main() {
  vec2 dev = devPx(), scene = (dev - xf.zw) / xf.xy, uv = scene / sceneSize;
  float m = mix(texture(maskA, uv).a, texture(maskB, uv).a, mixT);
  vec3 b = texelFetch(bg, ivec2(floor(dev)), 0).rgb;
  o = vec4(mix(b, toSrgb(shoulder(toLin(b) * ratio)), m), 1.0);
}`;

const SUN = COMMON + `
uniform sampler2D mask;      // the patch drawn over the whole scene at reduced size; coverage in alpha
uniform vec2 sceneSize;
uniform vec3 sunCol;         // 0..1 sRGB
uniform float amount;        // direct sun strength × daylight
out vec4 o;
void main() {
  vec2 dev = devPx(), scene = (dev - xf.zw) / xf.xy;
  float m = texture(mask, scene / sceneSize).a;
  vec3 b = toLin(texelFetch(bg, ivec2(floor(dev)), 0).rgb);
  // sunlight adds to the light the floor already receives: lit floor = albedo × (room light + sun)
  vec3 c = b * (1.0 + 1.2 * amount * m * toLin(sunCol) / max(0.2, dot(toLin(sunCol), vec3(0.2126, 0.7152, 0.0722))));
  o = vec4(toSrgb(shoulder(c)), 1.0);
}`;

let canvas: HTMLCanvasElement, gl: WebGL2RenderingContext;
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation> }
let fab: Prog, sun: Prog, lay: Prog, wal: Prog, wTexA: WebGLTexture, wTexB: WebGLTexture, bgTex: WebGLTexture, maskTex: WebGLTexture, layTex: WebGLTexture;
const tileTex = new WeakMap<HTMLCanvasElement, WebGLTexture>();

function program(fs: string, names: string[]): Prog {
  const sh = (type: number, src: string) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u: Record<string, WebGLUniformLocation> = {};
  for (const n of ['xf', 'org', 'fbH', 'bg', 'cvs', 'black', 'vig', ...names]) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}
function texture(filter: number, wrap: number) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function init() {
  glState.ok = false;
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, alpha: true }) as WebGL2RenderingContext;
    if (!gl) return;
    fab = program(FABRIC, ['tile', 'hasTile', 'flatCol', 'tileScale', 'tileSize', 'alpha', 'mul', 'glowA', 'glowTex', 'pane', 'glow', 'span', 'blurS', 'grain', 'geoA', 'geoBox', 'geoL', 'geoGain', 'relief', 'spec', 'ao', 'edgeW']);
    lay = program(LAYER, ['layer', 'size', 'blurS', 'grain']);
    sun = program(SUN, ['mask', 'sceneSize', 'sunCol', 'amount']);
    wal = program(WALL, ['maskA', 'maskB', 'mixT', 'ratio', 'sceneSize']);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE1); bgTex = texture(gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE2); maskTex = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE3); layTex = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE4); wTexA = texture(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE5); wTexB = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    glState.ok = true;
  } catch (err) { console.warn('WebGL light stage disabled:', err); glState.ok = false; }
}

function texFor(T: HTMLCanvasElement) {
  let t = tileTex.get(T);
  if (!t) { gl.activeTexture(gl.TEXTURE0); t = texture(gl.LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, T); tileTex.set(T, t); }
  return t;
}

/* common set-up: device box of a scene rectangle, framebuffer, the scene behind; returns the box or null */
function begin(ctx: CanvasRenderingContext2D, P: Prog, x0: number, y0: number, x1: number, y1: number) {
  const M = ctx.getTransform();
  if (Math.abs(M.b) > 1e-9 || Math.abs(M.c) > 1e-9) return null;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const dx0 = Math.max(0, Math.floor(M.a * x0 + M.e)), dx1 = Math.min(cw, Math.ceil(M.a * x1 + M.e));
  const dy0 = Math.max(0, Math.floor(M.d * y0 + M.f)), dy1 = Math.min(ch, Math.ceil(M.d * y1 + M.f));
  const w = dx1 - dx0, h = dy1 - dy0; if (w <= 0 || h <= 0) return { empty: true, dx0, dy0 };
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(P.p);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
  gl.uniform1i(P.u.bg, 1); gl.uniform4f(P.u.xf, M.a, M.d, M.e, M.f); gl.uniform2f(P.u.org, dx0, dy0); gl.uniform1f(P.u.fbH, h);
  look(P, cw, ch);
  return { empty: false, dx0, dy0 };
}
/* the camera's look (A7): black level and vignette of the photo being drawn over; none in the magnifier */
function look(P: Prog, cw: number, ch: number) {
  gl.uniform2f(P.u.cvs, cw, ch);
  const on = cam.sigma > 0.05 || cam.grain > 0.05;
  gl.uniform1f(P.u.black, on ? cam.black : 0); gl.uniform1f(P.u.vig, on ? VIGNETTE : 0);
}
function end(ctx: CanvasRenderingContext2D, dx0: number, dy0: number) {
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, dx0, dy0); ctx.restore();
  glState.uses++;
}

/* cloth shape: wave height (scene px), fabric box, light direction (unit), shading gain */
export interface Geo { amp: number; x0: number; x1: number; top: number; bot: number; light: number[]; gain: number; relief: number; spec: number[]; ao: number[] }
export interface Glow { a: number; panes: number[][]; stops: number[][][]; tex?: number } // stops: per pane 5 colours 0..255; tex: 1 = through the yarns

/* Draw the fabric into ctx over the scene rectangle [x0,x1]×[y0,y1] (the caller has set the clip).
   pattern: the scene pattern (or null while it loads; flat colour is used). mul: front light 0..255 per channel.
   glow: light transmitted in front of the glass (drawn in the same pass). Returns false → use the 2D path. */
export function glFabric(ctx: CanvasRenderingContext2D, pattern: CanvasPattern | null, flat: number[], alpha: number, mul: number[], x0: number, y0: number, x1: number, y1: number, glow?: Glow, camera?: { blur: number; grain: number }, geo?: Geo) {
  if (glState.ok === null) init();
  if (!glState.ok) return false;
  const info = pattern ? tileInfo.get(pattern) : null;
  if (pattern && !info) return false; // a pattern this stage does not know (e.g. the magnifier's macro tile)
  if (info && (Math.abs(info.m.b) > 1e-9 || Math.abs(info.m.c) > 1e-9 || info.m.e || info.m.f)) return false;
  const B = begin(ctx, fab, x0, y0, x1, y1); if (!B) return false; if (B.empty) return true;
  const u = fab.u;
  if (info) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texFor(info.T)); gl.uniform2f(u.tileScale, info.m.a, info.m.d); gl.uniform2f(u.tileSize, info.T.width, info.T.height); }
  gl.uniform1i(u.tile, 0); gl.uniform1i(u.hasTile, info ? 1 : 0);
  gl.uniform3f(u.flatCol, flat[0] / 255, flat[1] / 255, flat[2] / 255);
  gl.uniform1f(u.alpha, alpha); gl.uniform3f(u.mul, mul[0] / 255, mul[1] / 255, mul[2] / 255);
  gl.uniform2f(u.span, y0, y1);
  gl.uniform1f(u.blurS, camera ? camera.blur : 0); gl.uniform1f(u.grain, camera ? camera.grain : 0);
  gl.uniform1f(u.geoA, geo ? geo.amp : 0);
  if (geo) { gl.uniform4f(u.geoBox, geo.x0, geo.x1, geo.top, geo.bot); gl.uniform3f(u.geoL, geo.light[0], geo.light[1], geo.light[2]); gl.uniform1f(u.geoGain, geo.gain);
    gl.uniform1f(u.relief, geo.relief); gl.uniform2f(u.spec, geo.spec[0], geo.spec[1]); gl.uniform2f(u.ao, geo.ao[0], geo.ao[1]); }
  gl.uniform1f(u.edgeW, geo && camera ? Math.max(1.5, 2.2 * camera.blur + 1) : 0);
  gl.uniform1f(u.glowA, glow ? glow.a : 0); gl.uniform1f(u.glowTex, glow && glow.tex ? glow.tex : 0);
  if (glow) {
    // the shader takes two panes: a single-sash window repeats its one (else the last room's second pane would stay set)
    const two = <T,>(a: T[]) => [a[0], a[a.length > 1 ? 1 : 0]];
    gl.uniform4fv(u.pane, two(glow.panes).flat());
    gl.uniform3fv(u.glow, two(glow.stops).flat(2).map(v => Math.max(0, Math.min(255, v)) / 255));
  }
  end(ctx, B.dx0, B.dy0);
  return true;
}

/* Sun patch on the floor in linear light. mask: canvas covering the whole scene (W×H) at any size, patch coverage
   in its alpha. The rectangle is where the patch may fall (it is also the clip). Returns false → 2D path. */
export function glSun(ctx: CanvasRenderingContext2D, mask: HTMLCanvasElement, W: number, H: number, color: number[], amount: number, x0: number, y0: number, x1: number, y1: number) {
  if (glState.ok === null) init();
  if (!glState.ok) return false;
  const B = begin(ctx, sun, x0, y0, x1, y1); if (!B) return false; if (B.empty) return true;
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  const u = sun.u;
  gl.uniform1i(u.mask, 2); gl.uniform2f(u.sceneSize, W, H);
  gl.uniform3f(u.sunCol, color[0] / 255, color[1] / 255, color[2] / 255); gl.uniform1f(u.amount, amount);
  end(ctx, B.dx0, B.dy0);
  return true;
}

/* Put a 2D-drawn layer (device-sized canvas with transparency) onto ctx at device (dx0, dy0), softened by `blur`
   (gaussian sigma, device px) and with grain `grain` (0..255). Returns false → draw the layer as it is. */
export function glLayer(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, dx0: number, dy0: number, blur: number, grain: number) {
  if (glState.ok === null) init();
  if (!glState.ok) return false;
  const w = layer.width, h = layer.height; if (!w || !h) return true;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(lay.p);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, layTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer);
  const u = lay.u;
  gl.uniform1i(u.layer, 3); gl.uniform2f(u.size, w, h); gl.uniform1f(u.blurS, blur); gl.uniform1f(u.grain, grain);
  gl.uniform2f(u.org, dx0, dy0); gl.uniform1f(u.fbH, h); look(lay, ctx.canvas.width, ctx.canvas.height);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, dx0, dy0); ctx.restore();
  glState.uses++;
  return true;
}

/* repaint the walls over the whole canvas (WebGL stage only; without it the photo keeps its wall colour) */
const wallUp = new WeakMap<HTMLCanvasElement, WebGLTexture>();
export function glWall(ctx: CanvasRenderingContext2D, maskA: HTMLCanvasElement, maskB: HTMLCanvasElement, t: number, ratio: number[]) {
  if (glState.ok === null) init();
  if (!glState.ok) return false;
  const W = 2528, H = 1696;
  const B = begin(ctx, wal, 0, 0, W, H); if (!B) return false; if (B.empty) return true;
  const up = (unit: number, tex: WebGLTexture, c: HTMLCanvasElement) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (wallUp.get(c) !== tex) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); wallUp.set(c, tex); } };
  up(4, wTexA, maskA); up(5, wTexB, maskB);
  const u = wal.u;
  gl.uniform1i(u.maskA, 4); gl.uniform1i(u.maskB, 5); gl.uniform1f(u.mixT, maskB === maskA ? 0 : t);
  gl.uniform3f(u.ratio, ratio[0], ratio[1], ratio[2]); gl.uniform2f(u.sceneSize, W, H);
  end(ctx, B.dx0, B.dy0);
  return true;
}
