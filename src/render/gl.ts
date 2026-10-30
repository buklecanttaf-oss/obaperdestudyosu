/* WebGL2 stage (REALISM.md, Faz A). Light is computed per device pixel in fragment shaders that also read the
   scene drawn so far; the result is copied back into the 2D canvas under the caller's clip. Without WebGL2 (or
   for an unknown pattern) the caller keeps its 2D path.
   A1: the roller fabric: fabric · a + scene · (1 − a), lit by the front light.
   A2: in linear light (sRGB decoded, mixed, lit, then encoded with a soft highlight shoulder), with the light
       transmitted through the fabric in front of the glass, and the sun patch on the floor. */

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
uniform vec4 pane[2];        // glass panes (scene x0, y0, x1, y1)
uniform vec3 glow[10];       // per pane, 5 colours top → bottom (0..1 sRGB)
uniform vec2 span;           // fabric top and bottom (scene y)
out vec4 o;
vec3 glowAt(int i, float t) {
  float f = clamp(t, 0.0, 1.0) * 4.0; int a = int(min(floor(f), 3.0));
  return mix(glow[i * 5 + a], glow[i * 5 + a + 1], f - float(a));
}
void main() {
  vec2 dev = devPx(), scene = (dev - xf.zw) / xf.xy;
  vec3 fab = toLin(hasTile ? texture(tile, scene / tileScale / tileSize).rgb : flatCol);
  vec3 behind = toLin(texelFetch(bg, ivec2(floor(dev)), 0).rgb);
  vec3 c = (fab * alpha + behind * (1.0 - alpha)) * toLin(mul);
  if (glowA > 0.0) for (int i = 0; i < 2; i++) {
    vec4 p = pane[i];
    if (scene.x >= p.x && scene.x <= p.z && scene.y >= max(p.y, span.x) && scene.y <= min(p.w, span.y))
      c += toLin(glowAt(i, (scene.y - p.y) / (p.w - p.y))) * glowA; // transmitted light adds to the reflected
  }
  o = vec4(toSrgb(shoulder(c)), 1.0);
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
let fab: Prog, sun: Prog, bgTex: WebGLTexture, maskTex: WebGLTexture;
const tileTex = new WeakMap<HTMLCanvasElement, WebGLTexture>();

function program(fs: string, names: string[]): Prog {
  const sh = (type: number, src: string) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u: Record<string, WebGLUniformLocation> = {};
  for (const n of ['xf', 'org', 'fbH', 'bg', ...names]) u[n] = gl.getUniformLocation(p, n);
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
    gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, alpha: false }) as WebGL2RenderingContext;
    if (!gl) return;
    fab = program(FABRIC, ['tile', 'hasTile', 'flatCol', 'tileScale', 'tileSize', 'alpha', 'mul', 'glowA', 'pane', 'glow', 'span']);
    sun = program(SUN, ['mask', 'sceneSize', 'sunCol', 'amount']);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE1); bgTex = texture(gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE2); maskTex = texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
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
  return { empty: false, dx0, dy0 };
}
function end(ctx: CanvasRenderingContext2D, dx0: number, dy0: number) {
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, dx0, dy0); ctx.restore();
  glState.uses++;
}

export interface Glow { a: number; panes: number[][]; stops: number[][][] } // stops: per pane 5 colours 0..255

/* Draw the fabric into ctx over the scene rectangle [x0,x1]×[y0,y1] (the caller has set the clip).
   pattern: the scene pattern (or null while it loads; flat colour is used). mul: front light 0..255 per channel.
   glow: light transmitted in front of the glass (drawn in the same pass). Returns false → use the 2D path. */
export function glFabric(ctx: CanvasRenderingContext2D, pattern: CanvasPattern | null, flat: number[], alpha: number, mul: number[], x0: number, y0: number, x1: number, y1: number, glow?: Glow) {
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
  gl.uniform1f(u.glowA, glow ? glow.a : 0);
  if (glow) {
    gl.uniform4fv(u.pane, glow.panes.flat());
    gl.uniform3fv(u.glow, glow.stops.flat(2).map(v => Math.max(0, Math.min(255, v)) / 255));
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
