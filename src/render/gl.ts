/* WebGL2 stage for the roller fabric (REALISM.md, Faz A). The fabric is shaded per device pixel in a fragment
   shader that also reads the scene behind it, so light can be computed per pixel. The result is copied back into
   the 2D canvas under the fabric's clip. Without WebGL2 (or for an unknown pattern) the caller keeps the 2D path.
   A1: reproduces the 2D result exactly in intent: (fabric·a + scene·(1−a)) · frontLight. */

export interface TileInfo { T: HTMLCanvasElement; m: DOMMatrix } // pre-filtered tile and its pattern matrix (tile px → scene px)
export const tileInfo = new WeakMap<CanvasPattern, TileInfo>();
export const glState = { ok: null as boolean | null, uses: 0 };

const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D tile;      // fabric tile, repeated
uniform sampler2D bg;        // the scene drawn so far (the 2D canvas)
uniform bool hasTile;
uniform vec3 flatCol;        // fabric colour while its tile loads (0..1)
uniform vec4 xf;             // device → scene: scene = (dev - xf.zw) / xf.xy
uniform vec2 tileScale;      // scene → tile px: tile = scene / tileScale
uniform vec2 tileSize;
uniform vec2 org;            // device pixel of this framebuffer's top-left
uniform float fbH;
uniform float alpha;         // fabric coverage (1 - see-through)
uniform vec3 mul;            // front light, 0..1 per channel
out vec4 o;
void main() {
  vec2 dev = vec2(org.x + gl_FragCoord.x, org.y + fbH - gl_FragCoord.y); // device pixel centre, y down
  vec2 scene = (dev - xf.zw) / xf.xy;
  vec3 fab = hasTile ? texture(tile, scene / tileScale / tileSize).rgb : flatCol;
  vec3 behind = texelFetch(bg, ivec2(floor(dev)), 0).rgb;
  o = vec4((fab * alpha + behind * (1.0 - alpha)) * mul, 1.0);
}`;

let canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, prog: WebGLProgram, U: Record<string, WebGLUniformLocation>;
let bgTex: WebGLTexture;
const tileTex = new WeakMap<HTMLCanvasElement, WebGLTexture>();

function init() {
  glState.ok = false;
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, alpha: false }) as WebGL2RenderingContext;
    if (!gl) return;
    const sh = (type: number, src: string) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = {};
    for (const n of ['tile', 'bg', 'hasTile', 'flatCol', 'xf', 'tileScale', 'tileSize', 'org', 'fbH', 'alpha', 'mul']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.tile, 0); gl.uniform1i(U.bg, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    bgTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bgTex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    glState.ok = true;
  } catch (err) { console.warn('WebGL fabric disabled:', err); glState.ok = false; }
}

function texFor(T: HTMLCanvasElement) {
  let t = tileTex.get(T);
  if (!t) {
    t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, T);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    tileTex.set(T, t);
  }
  return t;
}

/* Draw the fabric into ctx over the scene rectangle [x0,x1]×[y0,y1] (the caller has set the clip).
   pattern: the scene pattern (or null while it loads; flat colour is used). mul: front light 0..255 per channel.
   Returns false when the 2D path must be used instead. */
export function glFabric(ctx: CanvasRenderingContext2D, pattern: CanvasPattern | null, flat: number[], alpha: number, mul: number[], x0: number, y0: number, x1: number, y1: number) {
  if (glState.ok === null) init();
  if (!glState.ok) return false;
  const info = pattern ? tileInfo.get(pattern) : null;
  if (pattern && !info) return false; // a pattern this stage does not know (e.g. the magnifier's macro tile)
  const M = ctx.getTransform();
  if (Math.abs(M.b) > 1e-9 || Math.abs(M.c) > 1e-9 || (info && (Math.abs(info.m.b) > 1e-9 || Math.abs(info.m.c) > 1e-9 || info.m.e || info.m.f))) return false;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const dx0 = Math.max(0, Math.floor(M.a * x0 + M.e)), dx1 = Math.min(cw, Math.ceil(M.a * x1 + M.e));
  const dy0 = Math.max(0, Math.floor(M.d * y0 + M.f)), dy1 = Math.min(ch, Math.ceil(M.d * y1 + M.f));
  const w = dx1 - dx0, h = dy1 - dy0; if (w <= 0 || h <= 0) return true;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
  if (info) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texFor(info.T)); }
  gl.uniform1i(U.hasTile, info ? 1 : 0);
  gl.uniform3f(U.flatCol, flat[0] / 255, flat[1] / 255, flat[2] / 255);
  gl.uniform4f(U.xf, M.a, M.d, M.e, M.f);
  if (info) { gl.uniform2f(U.tileScale, info.m.a, info.m.d); gl.uniform2f(U.tileSize, info.T.width, info.T.height); }
  gl.uniform2f(U.org, dx0, dy0); gl.uniform1f(U.fbH, h);
  gl.uniform1f(U.alpha, alpha); gl.uniform3f(U.mul, mul[0] / 255, mul[1] / 255, mul[2] / 255);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, dx0, dy0); ctx.restore();
  glState.uses++;
  return true;
}
