// The chip: one drawing, the circuit of four gates the player has just worked, set out about one and a half million times.
// tile: that drawing, made by the same code that draws the level (gate-draw.js). plan: one dot for every copy, which says where there is a copy and where there is wiring.
// Both are textures with smaller and smaller copies of themselves, averaged in linear light, so nothing crawls or sparkles as it shrinks.
import * as THREE from 'three';
export const CW = 1.16, DIE = 12.2;                                          // the pitch of a circuit, in circuits; the width of the working part of the chip, in millimetres
const COPIES = 2.12e6;
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// x0 y0 x1 y1, from the middle, where the player is. m: memory. The rest is logic.
const BLOCKS = [[-0.17, -0.2, 0.28, 0.12], [-0.5, 0.14, 0.14, 0.5, 'm'], [-0.5, -0.5, -0.19, -0.12], [-0.5, -0.1, -0.19, 0.12], [-0.17, -0.5, 0.06, -0.22], [0.08, -0.5, 0.28, -0.22], [0.3, -0.5, 0.5, -0.22, 'm'], [0.3, -0.2, 0.5, 0.12], [0.16, 0.14, 0.5, 0.3], [0.16, 0.32, 0.34, 0.5], [0.36, 0.32, 0.5, 0.5, 'm']];
export function makePlan(ch) {
  const cols = Math.round(Math.sqrt(COPIES * ch / CW)) & ~1, rows = Math.round(COPIES / cols) & ~1, N = cols * rows, d = new Uint8Array(N * 4), r = rng(4117), mx = cols >> 1, my = rows >> 1;   // the player's own copy is mx, my
  const fill = (x0, y0, x1, y1, a, b, c, t) => { for (let y = Math.max(0, y0); y < Math.min(rows, y1); y++) for (let x = Math.max(0, x0), i = (y * cols + x) * 4; x < Math.min(cols, x1); x++, i += 4) { d[i] = a; d[i + 1] = b; d[i + 2] = c; d[i + 3] = t; } };
  const gx = 7, gy = Math.round(gx * CW / ch); fill(0, 0, cols, rows, 0, 255, 255, 120);
  const logic = (x0, y0, x1, y1, deep, base) => {
    const w = x1 - x0, h = y1 - y0, lim = 20 + r() * 26; if (w > lim || h * ch > lim * 1.1 * CW) { const g = deep < 2 ? 3 : deep < 4 ? 2 : 1, hg = Math.max(2, Math.round(g * CW / ch)), at = 0.34 + 0.32 * r(); if (w * CW > h * ch) { let c = Math.round(x0 + w * at); if (Math.abs(c - mx) < 7 && y0 < my && y1 > my) c = mx + (c < mx ? -8 : 7); fill(c, y0, c + g, y1, 0, 0, 255, 110); logic(x0, y0, c, y1, deep + 1, base); logic(c + g, y0, x1, y1, deep + 1, base); } else { let c = Math.round(y0 + h * at); if (Math.abs(c - my) < 16 && x0 < mx && x1 > mx) c = my + (c < my ? -18 : 15); fill(x0, c, x1, c + hg, 0, 255, 0, 110); logic(x0, y0, x1, c, deep + 1, base); logic(x0, c + hg, x1, y1, deep + 1, base); } return; }
    const tone = base + (r() - 0.5) * 70, ragged = 0.1 + r() * 0.35, holes = r() * 0.1; fill(x0, y0, x1, y1, 255, 0, 0, tone);
    for (let y = y0; y < y1; y++) { const near = Math.abs(y - my) < 9, a = Math.floor(r() * r() * ragged * w), b = Math.floor(r() * r() * ragged * w); if (near && x0 <= mx && x1 > mx) continue; fill(x0, y, x0 + a, y + 1, 0, 255, 0, tone - 20); fill(x1 - b, y, x1, y + 1, 0, 255, 0, tone - 20); if (r() < holes * 6) { const c = x0 + Math.floor(r() * w), n = 1 + Math.floor(r() * 4); fill(c, y, Math.min(x1, c + n), y + 1, 0, 255, 0, tone - 20); } }
  };
  const bw = 32, bh = Math.round(bw * CW / ch * 0.62);
  const memory = (x0, y0, x1, y1) => { fill(x0, y0, x1, y1, 0, 0, 255, 30); const nx = Math.max(1, Math.round((x1 - x0) / bw)), ny = Math.max(1, Math.round((y1 - y0) / bh)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = (k) => Math.round(x0 + (x1 - x0) * k / nx), Y = (k) => Math.round(y0 + (y1 - y0) * k / ny), sx = (i % 4 === 3) ? 3 : 1, sy = (j % 4 === 3) ? 6 : 2; fill(X(i), Y(j), X(i + 1) - sx, Y(j + 1) - sy, 255, 0, 0, 60); } };
  for (const [a, b, c, e, m] of BLOCKS) { const x0 = a <= -0.5 ? 0 : Math.round((a + 0.5) * cols) + (gx >> 1), x1 = Math.round((c + 0.5) * cols) - (c >= 0.5 ? 0 : gx >> 1), y0 = b <= -0.5 ? 0 : Math.round((b + 0.5) * rows) + (gy >> 1), y1 = Math.round((e + 0.5) * rows) - (e >= 0.5 ? 0 : gy >> 1); if (m) memory(x0, y0, x1, y1); else logic(x0, y0, x1, y1, 0, 150 + r() * 60); }
  const sum = new Uint32Array((cols + 1) * (rows + 1)); for (let y = 0; y < rows; y++) { let a = 0; for (let x = 0; x < cols; x++) { a += d[(y * cols + x) * 4] >> 7; sum[(y + 1) * (cols + 1) + x + 1] = sum[y * (cols + 1) + x + 1] + a; } }
  const at = (x, y) => { x = Math.max(0, Math.min(cols, x)); y = Math.max(0, Math.min(rows, y)); const i = Math.min(cols - 1, x | 0), j = Math.min(rows - 1, y | 0), u = x - i, v = y - j, k = j * (cols + 1) + i, K = k + cols + 1; return (sum[k] * (1 - u) + sum[k + 1] * u) * (1 - v) + (sum[K] * (1 - u) + sum[K + 1] * u) * v; };
  return { cols, rows, mx, my, data: d, ch, unit: DIE / (cols * CW), count: (x0, y0, x1, y1) => (x1 <= x0 || y1 <= y0 ? 0 : at(x1, y1) - at(x0, y1) - at(x1, y0) + at(x0, y0)) };   // how many copies really stand in a piece of it
}
const FRAG = `precision highp float; precision highp int;
  uniform sampler2D tTile, tPlan; uniform vec2 uCell, uSize, uMid, uGate[4]; uniform vec4 uR[9]; uniform vec3 uEye, uSun, uSkin; uniform float uT, uA, uRad, uGain, uLight, uUnit, uLive, uWake;
  varying vec2 vC; varying vec3 vW;
  float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
  float busy(vec2 p, float t) { float n = floor(t); return mix(soft(p + n * 7.3), soft(p + n * 7.3 + 7.3), smoothstep(.0, 1., fract(t))); }
  float spark(vec2 g, vec2 c, float t) { vec2 i = floor(g / c), f = fract(g / c); float a = t + h1(i) * 19., n = floor(a), k = fract(a); vec2 e = smoothstep(vec2(0.), vec2(.12, .2), f) * smoothstep(vec2(0.), vec2(.12, .2), 1. - f); return step(.86, h1(i + n * 1.73)) * smoothstep(0., .25, k) * (1. - smoothstep(.35, 1., k)) * e.x * e.y; }   // one run in seven, lit for a moment
  float win(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) * (1. - smoothstep(c, d, x)); }
  float lin(float s) { return s * s * (.305306 * s + .682171) + .012523 * s; }
  void main() {
    vec2 k = vC / uCell + .5, g = k + uMid, id = floor(g), q = (fract(k) - .5) * uCell; vec2 dx = dFdx(k), dy = dFdy(k);
    vec2 pw = vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))) * uCell; float px = max(pw.x, pw.y), size = uCell.y / px;          // one pixel, in circuits; one circuit, in pixels
    vec4 T = textureGrad(tTile, k, dx, dy), P = texture2D(tPlan, g / uSize); float shape = T.g, lights = 0., near = smoothstep(1.8, 8., size), age = uT * .36 + h1(id + 3.7), ph = fract(age), n = floor(age);
    // who is busy: single copies, rows of them, and whole districts. Each of these is always there; it only goes when it is too small to be seen
    float act = 1.; if (size < 30.) act *= mix(1., .25 + 1.5 * pow(.5 + .5 * sin(6.283 * (uT * .5 * (.6 + h1(id + 5.)) + h1(id))), 2.) * 1.35, smoothstep(1.6, 3.2, size));
    { float v = busy(vec2(P.a * 255. * .61, 4.5), uT * .55 + P.a * 9.); act *= .45 + 1.5 * v * v;
      // runs of copies in a row that fire together: short ones, longer ones, whole rows
      float run = 0.; vec2 c = vec2(4., 1.); for (int i = 0; i < 5; i++) { float tall = size * c.y; run += spark(g + float(i) * 77., c, uT * (1.1 - float(i) * .1)) * smoothstep(.8, 3., tall) * mix(1., .25, smoothstep(9., 26., tall)) * (1. + .3 * float(i)); c *= i < 2 ? vec2(3., 2.5) : vec2(1.9, 2.4); }
      act *= mix(1., .26, smoothstep(9., 2., size)) + run * 2.2 * smoothstep(40., 9., size); }
    if (near > 0.) {
      float a = step(.3, h1(id + n * 1.37)), b = step(.3, h1(id + n * 2.11 + 9.)), both = a * b, any = max(a, b), one = any - both; if (id == uMid && n == floor(h1(uMid + 3.7))) { a = 1.; b = 0.; both = 0.; any = 1.; one = 1.; }
      float op[4]; op[0] = any * win(ph, .21, .26, .32, .40); op[1] = both * win(ph, .21, .26, .32, .40); op[2] = (1. - both) * win(ph, .46, .51, .56, .63); op[3] = one * win(ph, .68, .73, .78, .86); vec2 c = q + vec2(.5, 0.);
      for (int i = 0; i < 4; i++) { vec2 e = c - uGate[i]; if (abs(e.x) < .05 && abs(e.y) < uSkin.x * 1.02) { float o = op[i] * uLive, d = abs(e.y), gap = o * 30. * uSkin.y, near1 = exp(-pow((d - gap) / (26. * uSkin.y), 2.)), f = max(0., d - gap) / (uSkin.x - gap) * uSkin.x; vec2 w = vec2(e.x - near1 * o * 13. * uSkin.y, sign(e.y) * f) + uGate[i] - vec2(.5, 0.); shape = textureGrad(tTile, w / uCell + .5, dx, dy).g * smoothstep(gap - px, gap + px, d) * (1. + 1.6 * o); } }
      float r = max(uRad, 1.15 * px), rr = uRad * uRad / (r * r);
      for (int i = 0; i < 9; i++) { float t0 = i < 4 ? 0. : i < 7 ? .27 : i == 7 ? .52 : .74, t1 = i < 4 ? .23 : i == 6 ? .97 : i < 6 ? .48 : i == 7 ? .69 : .97, on = i == 0 || i == 2 ? a : i == 1 || i == 3 ? b : i == 4 ? any : i < 7 ? both : i == 7 ? 1. - both : one, off = i == 4 ? .76 : i == 6 || i == 8 ? 1. : t1 + .04;
        on *= smoothstep(t0, t0 + .04, ph) * (1. - smoothstep(off - .04, off, ph)); if (on <= 0.) continue; float f = clamp((ph - t0) / (t1 - t0), 0., 1.), m = 1. - f, xm = .5 * (uR[i].x + uR[i].z); f = f; vec2 w = vec2(m * m * m * uR[i].x + 3. * m * f * xm + f * f * f * uR[i].z, mix(uR[i].y, uR[i].w, f * f * (3. - 2. * f))); float d = length(c - w);
        lights += on * (exp(-d / (.5 * r)) * .9 + 1. - smoothstep(r - .7 * px, r + .7 * px, d)) * pow(rr, .4); }
      lights *= uLive; }
    float here = P.r, mean = .0145; lights = mix(mean, lights, near) * mix(1., act, 1. - near * .75) * here;
    float lines = T.r * here + shape * here + (T.b * P.g + T.a * P.b) * .42;
    vec3 warm = vec3(1., .955, .87), e = warm * (lines + lights) * uGain;
    // from here on it is a thing that light falls on: dull metal under glass, memory a little colder than logic
    vec3 v = normalize(uEye - vW), N = vec3(0., 1., 0.), R = reflect(-v, N); float tone = P.a, mem = 1. - smoothstep(.2, .32, tone);
    vec3 skin = mix(mix(vec3(.20, .185, .16), vec3(.34, .305, .25), smoothstep(.35, .9, tone)), vec3(.13, .135, .17), mem); float wires = max(P.g, P.b); skin = mix(skin, vec3(.12, .115, .11), wires * .8);
    float sheen = pow(max(0., dot(R, uSun)), 7.) * 1.5 + pow(max(0., dot(R, uSun)), 60.) * 1.3;
    vec3 body = skin * (.10 + sheen * .4) * uLight; vec2 edge = uSize * .5 - abs(g - uSize * .5);
    e *= id == uMid ? 1. : smoothstep(-.5, .5, uWake - length((id - uMid) * uCell));   // at the very start the player's own four are alone; the others come up from beside them
    gl_FragColor = vec4((e + body) * uA, 1.); }`;
export function createDie() {
  const V2 = () => new THREE.Vector2(), u = { tTile: { value: null }, tPlan: { value: null }, uCell: { value: V2() }, uSize: { value: V2() }, uMid: { value: V2() }, uGate: { value: [V2(), V2(), V2(), V2()] }, uR: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSkin: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 0 }, uRad: { value: 0.007 }, uGain: { value: 1 }, uLight: { value: 0 }, uUnit: { value: 1 }, uLive: { value: 1 }, uWake: { value: 1 }, uSpan: { value: 1 } };
  const geo = new THREE.PlaneGeometry(2, 2), mat = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: FRAG, vertexShader: `uniform vec2 uCell, uSize, uMid; uniform float uSpan, uUnit; varying vec2 vC; varying vec3 vW; void main() { vec2 a = -(uMid + .5) * uCell, b = (uSize - uMid - .5) * uCell; vC = clamp(vec2(position.x, -position.y) * uSpan, a, b); vW = vec3(vC.x * uUnit, 0., vC.y * uUnit); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }` }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; let plan = null;
  const free = (t) => { t.value?.dispose(); t.value = null; };
  return { mesh, u, get plan() { return plan; },
    // t: what gate-draw.js says the circuit looks like on this screen
    fit(t, aniso) { free(u.tTile); const T = new THREE.DataTexture(t.data, t.w, t.h, THREE.RGBAFormat); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = aniso; T.needsUpdate = true; u.tTile.value = T;
      if (!plan || Math.abs(plan.ch - t.ch) > 1e-3) { free(u.tPlan); plan = makePlan(t.ch); const P = new THREE.DataTexture(plan.data, plan.cols, plan.rows, THREE.RGBAFormat); P.magFilter = THREE.NearestFilter; P.minFilter = THREE.LinearMipmapLinearFilter; P.generateMipmaps = true; P.anisotropy = aniso; P.needsUpdate = true; u.tPlan.value = P; }
      u.uCell.value.set(CW, t.ch); u.uSize.value.set(plan.cols, plan.rows); u.uMid.value.set(plan.mx, plan.my); u.uUnit.value = plan.unit; u.uRad.value = t.r; u.uSkin.value.set(t.len, t.k, 0); t.gates.forEach((g, i) => u.uGate.value[i].set(...g)); t.routes.forEach((q, i) => u.uR.value[i].set(...q)); },
    dispose() { free(u.tTile); free(u.tPlan); geo.dispose(); mat.dispose(); } };
}
