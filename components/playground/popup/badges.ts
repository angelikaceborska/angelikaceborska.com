// The pop-up tile's badges (popup-tile.ts), drawn with WebGL2. A lazy chunk:
// the tile imports it as the collage nears the screen.
//
// Each badge is Camerall's mark, its pixel asterisk, made of the stuff of
// the badges in Angelika's recording (glass "verified" stars there): a thick
// slab with a frosted face in a soft iridescent gradient, a clear glass rim
// raised round the face, and rounded sides that show as iridescent chrome
// when it turns edge-on. It is a signed distance function, ray-marched inside
// a square round the badge, so its outline and its surface are as smooth as
// the screen allows. The look comes from a made-up studio, `env`, reflected
// off the surface: a white sky, blue to the left, lavender to the right, a
// pink floor and a few bright strips that run across the sides as it turns.
//
// One renderer draws every copy of the tile. It renders a copy's header into
// its own canvas, which is then copied into that copy's 2D canvas, so any
// number of copies can be live with one WebGL context. Badges out of focus
// (all but the middle one) are drawn small into a framebuffer of their own,
// blurred there, and laid back over the header, as the recording's depth of
// field has them. The rest go straight onto the canvas.

export interface Badge {
  x: number; // centre on the header, artboard px (y down)
  y: number;
  size: number; // tip to tip, artboard px
  blur: number; // depth-of-field blur (σ), artboard px
  // The face's gradient: four colours (RGB, 0…1, flat) at four stops along
  // `angle` (radians, the way it runs), in tip radii from the middle.
  colors: Float32Array;
  stops: readonly [number, number, number, number];
  angle: number;
  rx: number; // orientation, radians: Rz · Rx · Ry
  ry: number;
  rz: number;
  scale: number;
  opacity: number;
  sheen: number; // shifts the face's gradient along itself
}

export interface BadgeRenderer {
  // Draws `badges` on a header `w` × `h` artboard px at `ratio` canvas px per
  // artboard px, into `ctx`'s canvas (which it clears).
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, ratio: number, badges: readonly Badge[]): void;
  destroy(): void;
}

// A frame's pause between the costly steps of building the renderer.
export const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// ─── The mark ───────────────────────────────────────────────────────────────
// Camerall's mark, its pixel asterisk: 92 squares on a 14 × 14 grid (as in
// scripts/camerall-faces.py), ±1 across in object units (a tip radius), y up
// (the axis a badge spins about), z to the eye. Its profile, in grid squares:
// a slab GRID_Z thick, every edge rounded by GRID_ROUND; a rim RIM wide round
// the outline; and inside it, the face, sunk SINK below the rim's crest, its
// edges filleted by FILLET.
const GRID_Z = 2.6;
const GRID_ROUND = 0.5;
const RIM = 0.32;
const SINK = 0.3;
const FILLET = 0.14;
// The mark lies within this radius.
const BOUND = 1.12;

// ─── The camera ─────────────────────────────────────────────────────────────
// The header's plane maps 1:1 onto the canvas; the eye is CAM header-widths
// in front of it, so a badge keeps a little perspective as it turns.
const CAM = 2.4;

// The square a badge is marched in, round its centre on the header.
const VS = `#version 300 es
in vec2 aQ;
uniform vec2 uCentre;
uniform float uHalf;
uniform mat4 uViewProj;
out vec3 vWorld;
void main() {
  vWorld = vec3(uCentre + (aQ * 2.0 - 1.0) * uHalf, 0.0);
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform vec3 uEye;
uniform vec2 uCentre;
uniform float uS; // world px per object unit
uniform mat3 uRot; // object to world
uniform vec3 uRamp[4];
uniform vec4 uStops;
uniform vec2 uGrad;
uniform float uSheen;
uniform float uOpacity;
out vec4 outColor;

const float BOUND = ${BOUND.toFixed(3)};
const float HZ = ${(GRID_Z / 2).toFixed(3)};
const float RE = ${GRID_ROUND.toFixed(3)};
const float RIM = ${RIM.toFixed(3)};
const float SINK = ${SINK.toFixed(3)};
const float FILLET = ${FILLET.toFixed(3)};

// A box's distance, its centre c and half size h.
float box(vec2 p, vec2 c, vec2 h) {
  vec2 q = abs(p - c) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

// The distance from the mark's outline drawn in by RE (grid squares from the
// middle). Folded into an eighth of the mark (x >= y >= 0), the outline drawn
// in is four boxes, each a part of the mark that overlaps its neighbours
// enough to stay joined: the arm across, the middle, and two squares stepping
// out along the diagonal.
float core(vec2 p) {
  p = abs(p);
  if (p.y > p.x) p = p.yx;
  vec2 r = vec2(RE);
  float d = box(p, vec2(0.0), vec2(7.0, 1.0) - r);
  d = min(d, box(p, vec2(0.0), vec2(3.0) - r));
  d = min(d, box(p, vec2(3.0), vec2(1.0) - r));
  d = min(d, box(p, vec2(4.0), vec2(1.0) - r));
  return d;
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// The slab: the core grown out by RE in every direction, so its faces are
// flat, every edge is rounded, the outline's outward corners are rounded and
// its inward ones stay sharp, like the mark's. Then the face is sunk inside
// the rim, front and back, with its edges filleted.
float map(vec3 p) {
  p *= 7.0;
  float e = core(p.xy);
  float z = abs(p.z);
  vec2 w = vec2(e, z - (HZ - RE));
  float slab = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - RE;
  float rest = smin(RE - RIM - e, z - (HZ - SINK), FILLET); // all but the sunk face's pocket
  return -smin(-slab, -rest, FILLET) / 7.0;
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.0006;
  return normalize(
    k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e)
  );
}

// The frosted face: the badge's gradient, shifted along itself.
vec3 faceColor(vec2 p, float shift) {
  float s = dot(p, uGrad) + shift;
  if (s < uStops.y) return mix(uRamp[0], uRamp[1], smoothstep(uStops.x, uStops.y, s));
  if (s < uStops.z) return mix(uRamp[1], uRamp[2], smoothstep(uStops.y, uStops.z, s));
  return mix(uRamp[2], uRamp[3], smoothstep(uStops.z, uStops.w, s));
}

// The studio the badge reflects, by direction (x right, y up, z to the eye).
vec3 env(vec3 R) {
  float y = R.y;
  vec3 c = mix(vec3(0.56, 0.75, 1.0), vec3(0.86, 0.92, 1.0), smoothstep(0.05, 0.85, y));
  c = mix(c, vec3(0.99, 0.71, 0.86), smoothstep(-0.05, -0.7, y));
  c = mix(c, vec3(0.74, 0.65, 1.0), 0.5 * smoothstep(0.2, 0.95, R.x));
  c = mix(c, vec3(0.36, 0.60, 1.0), 0.45 * smoothstep(0.2, 0.95, -R.x));
  c += 0.75 * exp(-pow((y - 0.45) / 0.1, 2.0));
  c += 0.3 * exp(-pow((y + 0.32) / 0.08, 2.0));
  c += 0.25 * exp(-pow((R.x - 0.58) / 0.09, 2.0));
  return min(c, vec3(1.0));
}

void main() {
  mat3 inv = transpose(uRot);
  vec3 ro = inv * (uEye - vec3(uCentre, 0.0)) / uS;
  vec3 D = normalize(vWorld - uEye);
  vec3 rd = inv * D;
  float b = dot(ro, rd);
  float disc = b * b - dot(ro, ro) + BOUND * BOUND;
  if (disc < 0.0) discard;
  float t = -b - sqrt(disc);
  float tEnd = -b + sqrt(disc);
  // object units per pixel, for the edge's coverage
  float px = fwidth(vWorld.x) / uS;
  float best = 1e9;
  float tBest = t;
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    float d = map(ro + rd * t);
    if (d < best) {
      best = d;
      tBest = t;
    }
    if (d < 0.0004) {
      hit = true;
      break;
    }
    t += d * 0.9;
    if (t > tEnd) break;
  }
  float cover = hit ? 1.0 : 1.0 - smoothstep(0.0, px, best);
  if (cover <= 0.0) discard;
  vec3 p = ro + rd * (hit ? t : tBest);
  vec3 n = normalAt(p);
  vec3 N = normalize(uRot * n);

  vec3 V = -D;
  vec3 R = reflect(D, N);
  float NdV = clamp(dot(N, V), 0.0, 1.0);
  float F = pow(1.0 - NdV, 3.0);
  vec3 E = env(R);
  vec3 L = normalize(vec3(-0.45, 0.7, 0.55));
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 90.0);

  // The back carries the same face, reading the right way round from behind.
  vec2 q = p.z < 0.0 ? vec2(-p.x, p.y) : p.xy;
  // Where on the profile: e from the core (the face inside RE - RIM, the
  // rim's crest about halfway out, the side at RE), z up from the middle.
  float e = core(p.xy * 7.0);
  float z = abs(p.z * 7.0);

  // The face, shifting along its gradient as it tilts.
  float tilt = dot(N.xy, uGrad);
  vec3 face = faceColor(q, uSheen + 0.55 * tilt);
  face = mix(face, E, 0.02 + 0.4 * F);

  // The clear rim: a blue glass, lavender towards the bottom right, with a
  // bright line where it rises off the face and another along its crest;
  // and the sides' iridescent chrome.
  float diag = dot(normalize(q + 1e-5), vec2(0.7071, -0.7071));
  vec3 tint = mix(vec3(0.50, 0.70, 1.0), vec3(0.72, 0.62, 1.0), smoothstep(-0.6, 0.8, diag));
  vec3 rim = mix(tint, E, 0.45);
  float rimA = 0.14 + 0.55 * F;
  // The crest is a little out from where the rim rises off the face.
  float crestE = RE - RIM + 0.08;
  float foot = exp(-pow((e - (RE - RIM)) / 0.05, 2.0));
  float crest = exp(-pow((e - crestE) / 0.05, 2.0));
  rim = mix(rim, vec3(1.0), 0.75 * foot + 0.7 * crest);
  rimA = max(rimA, 0.8 * max(foot, crest));
  // The sides: chrome in the badge's blue and lavender, deeper towards the
  // outline, clear like the rim at the top and turning solid going down.
  vec3 deep = mix(vec3(0.36, 0.52, 0.98), vec3(0.58, 0.46, 0.96), smoothstep(-0.6, 0.8, diag));
  vec3 side = mix(mix(tint, deep, smoothstep(0.3, 0.9, F)), E, 0.55);
  float sideA = mix(rimA, 1.0, smoothstep(HZ - 0.12, HZ - RE, z));

  float toRim = smoothstep(RE - RIM - 0.1, RE - RIM + 0.02, e);
  float toSide = smoothstep(crestE - 0.02, crestE + 0.08, e);
  vec3 col = mix(mix(face, rim, toRim), side, toSide);
  float a = mix(mix(1.0, rimA, toRim), sideA, toSide);
  col += spec * 0.7;
  a = clamp(a + spec * 0.5, 0.0, 1.0);
  outColor = vec4(min(col, vec3(1.0)) * a, a) * cover * uOpacity;
}`;

const QUAD_VS = `#version 300 es
in vec2 aQ;
uniform vec4 uRect;
uniform vec2 uUv;
out vec2 vUv;
void main() {
  vUv = aQ * uUv;
  gl_Position = vec4(mix(uRect.xy, uRect.zw, aQ), 0.0, 1.0);
}`;

// A Gaussian along one direction (premultiplied colour).
const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 o;
void main() {
  vec4 acc = texture(uTex, vUv);
  float sum = 1.0;
  for (int i = 1; i <= 8; i++) {
    float fi = float(i);
    float w = exp(-0.5 * fi * fi / (uSigma * uSigma));
    acc += w * (texture(uTex, vUv + uStep * fi) + texture(uTex, vUv - uStep * fi));
    sum += 2.0 * w;
  }
  o = acc / sum;
}`;

const COPY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uOpacity;
out vec4 o;
void main() {
  o = texture(uTex, vUv) * uOpacity;
}`;

// ─── Matrices (column-major) ────────────────────────────────────────────────

type M4 = Float32Array;

function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}

// Rz · Rx · Ry, as a 3 × 3 (column-major).
function rotation(rx: number, ry: number, rz: number): Float32Array {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  // Rx · Ry
  const xy = [
    [cy, sx * sy, -cx * sy],
    [0, cx, sx],
    [sy, -sx * cy, cx * cy],
  ]; // columns
  const o = new Float32Array(9);
  for (let c = 0; c < 3; c++) {
    const [x, y, z] = xy[c];
    o[c * 3] = cz * x - sz * y;
    o[c * 3 + 1] = sz * x + cz * y;
    o[c * 3 + 2] = z;
  }
  return o;
}

// ─── The renderer ───────────────────────────────────────────────────────────

interface Target {
  w: number;
  h: number;
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  tmp: WebGLTexture;
  tmpFb: WebGLFramebuffer;
}

// Resolves to null without WebGL2, if a shader fails, or if the context is
// lost on the way. Built in steps a frame apart, so no step holds up a frame
// for long: the context (7–20ms in Chrome, one call), then the shaders. The
// first draw costs more than the rest (popup-tile.ts
// makes one ahead).
export async function createBadgeRenderer(onLost: () => void): Promise<BadgeRenderer | null> {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    onLost();
  });
  // Compiling the shaders is the costly part. Asking whether they compiled
  // blocks until they have, so where the browser can compile them in the
  // background (KHR_parallel_shader_compile), this waits a frame at a time
  // until they are done before asking.
  await nextFrame();
  if (lost) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    const uni = new Map<string, WebGLUniformLocation | null>();
    const u = (n: string) => {
      if (!uni.has(n)) uni.set(n, gl.getUniformLocation(p, n));
      return uni.get(n) ?? null;
    };
    return { p, u };
  };
  const badge = program(VS, FS);
  const blur = program(QUAD_VS, BLUR_FS);
  const copy = program(QUAD_VS, COPY_FS);
  type Program = typeof badge;
  const programs = [badge, blur, copy];
  if (parallel)
    while (!programs.every(({ p }) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      await nextFrame();
      if (lost) return null;
    }
  if (!programs.every(({ p }) => gl.getProgramParameter(p, gl.LINK_STATUS))) return null;

  // A unit quad, for the badges and for the blur and copy passes.
  const quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  const qb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  for (const prog of programs) {
    const loc = gl.getAttribLocation(prog.p, "aQ");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  const texture = (w: number, h: number) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const framebuffer = (tex: WebGLTexture) => {
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return fb;
  };
  const targets: (Target | null)[] = [];
  const freeTarget = (t: Target) => {
    gl.deleteTexture(t.tex);
    gl.deleteTexture(t.tmp);
    gl.deleteFramebuffer(t.fb);
    gl.deleteFramebuffer(t.tmpFb);
  };
  // A framebuffer (with a second for the blur's other pass) at least w × h.
  const target = (i: number, w: number, h: number): Target => {
    const old = targets[i];
    if (old && old.w >= w && old.h >= h && old.w <= w * 1.5 && old.h <= h * 1.5) return old;
    if (old) freeTarget(old);
    const tw = Math.ceil(w / 16) * 16;
    const th = Math.ceil(h / 16) * 16;
    const tex = texture(tw, th);
    const tmp = texture(tw, th);
    const t = { w: tw, h: th, tex, fb: framebuffer(tex), tmp, tmpFb: framebuffer(tmp) };
    targets[i] = t;
    return t;
  };

  // The square round a badge, in artboard px: its bound, with room for the
  // perspective of the parts nearest the eye.
  const halfOf = (b: Badge) => (b.size / 2) * b.scale * BOUND * 1.1;

  const drawBadge = (
    b: Badge,
    viewProj: M4,
    eye: [number, number, number],
    wx: number,
    wy: number,
    opacity: number,
  ) => {
    gl.useProgram(badge.p);
    gl.uniformMatrix4fv(badge.u("uViewProj"), false, viewProj);
    gl.uniform2f(badge.u("uCentre"), wx, wy);
    gl.uniform1f(badge.u("uHalf"), halfOf(b));
    gl.uniform1f(badge.u("uS"), (b.size / 2) * b.scale);
    gl.uniformMatrix3fv(badge.u("uRot"), false, rotation(b.rx, b.ry, b.rz));
    gl.uniform3fv(badge.u("uEye"), eye);
    gl.uniform3fv(badge.u("uRamp"), b.colors);
    gl.uniform4fv(badge.u("uStops"), b.stops);
    gl.uniform2f(badge.u("uGrad"), Math.cos(b.angle), Math.sin(b.angle));
    gl.uniform1f(badge.u("uSheen"), b.sheen);
    gl.uniform1f(badge.u("uOpacity"), opacity);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const quad = (prog: Program, rect: [number, number, number, number], uv: [number, number]) => {
    gl.uniform4fv(prog.u("uRect"), rect);
    gl.uniform2fv(prog.u("uUv"), uv);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const renderer: BadgeRenderer = {
    draw(ctx, w, h, ratio, badges) {
      if (lost) return;
      const cw = Math.max(1, Math.round(w * ratio));
      const ch = Math.max(1, Math.round(h * ratio));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      // The camera: the header's plane at z = 0, seen from CAM widths away.
      const dist = CAM * w;
      const f = (2 * dist) / h;
      const near = dist * 0.6;
      const far = dist * 1.4;
      const proj = new Float32Array(16);
      proj[0] = f / (w / h);
      proj[5] = f;
      proj[10] = (far + near) / (near - far);
      proj[11] = -1;
      proj[14] = (2 * far * near) / (near - far);
      const view = new Float32Array(16);
      view[0] = view[5] = view[10] = view[15] = 1;
      view[14] = -dist;
      const viewProj = mul(proj, view);
      const eye: [number, number, number] = [0, 0, dist];

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cw, ch);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      badges.forEach((b, i) => {
        if (b.opacity <= 0.001) return;
        const wx = b.x - w / 2;
        const wy = h / 2 - b.y;
        const sigma = b.blur * ratio; // canvas px
        if (sigma < 0.6) {
          drawBadge(b, viewProj, eye, wx, wy, b.opacity);
          return;
        }
        // Out of focus: drawn small into its own framebuffer, blurred there,
        // and laid over the header.
        const half = halfOf(b) + 3 * b.blur + 2; // artboard px
        const down = Math.max(1, sigma / 2.4);
        const fw = Math.max(8, Math.ceil((2 * half * ratio) / down));
        const fh = fw;
        const t = target(i, fw, fh);
        const cx = (2 * wx) / w;
        const cy = (2 * wy) / h;
        const hx = (2 * half) / w;
        const hy = (2 * half) / h;
        // Crops the header's clip space to the badge's square.
        const crop = new Float32Array(16);
        crop[0] = 1 / hx;
        crop[5] = 1 / hy;
        crop[10] = 1;
        crop[15] = 1;
        crop[12] = -cx / hx;
        crop[13] = -cy / hy;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.viewport(0, 0, fw, fh);
        gl.clear(gl.COLOR_BUFFER_BIT);
        drawBadge(b, mul(crop, viewProj), eye, wx, wy, 1);
        const uv: [number, number] = [fw / t.w, fh / t.h];
        const s = sigma / down;
        gl.disable(gl.BLEND);
        gl.useProgram(blur.p);
        gl.uniform1i(blur.u("uTex"), 0);
        gl.uniform1f(blur.u("uSigma"), s);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.tmpFb);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.uniform2f(blur.u("uStep"), 1 / t.w, 0);
        quad(blur, [-1, -1, 1, 1], uv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.bindTexture(gl.TEXTURE_2D, t.tmp);
        gl.uniform2f(blur.u("uStep"), 0, 1 / t.h);
        quad(blur, [-1, -1, 1, 1], uv);
        gl.enable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, cw, ch);
        gl.useProgram(copy.p);
        gl.uniform1i(copy.u("uTex"), 0);
        gl.uniform1f(copy.u("uOpacity"), b.opacity);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        quad(copy, [cx - hx, cy - hy, cx + hx, cy + hy], uv);
      });

      const out = ctx.canvas;
      if (out.width !== cw || out.height !== ch) {
        out.width = cw;
        out.height = ch;
      } else ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(canvas, 0, 0);
    },
    destroy() {
      for (const t of targets) if (t) freeTarget(t);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };

  return renderer;
}
