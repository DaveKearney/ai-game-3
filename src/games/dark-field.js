// The field of machines for DARK: faint lattices of light, drawn in two calls, and the links between them. Also small shared helpers.
import * as THREE from 'three';
export const TOP = 2.15;                                                                       // height of a machine
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a < 0.002 ? 0 : a.toFixed(3)})`;
export const coarse = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function glowSprite(c) { const s = document.createElement('canvas'); s.width = s.height = 128; const x = s.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, a] of [[0, 1], [0.08, 0.7], [0.2, 0.28], [0.45, 0.075], [0.75, 0.014], [1, 0]]) g.addColorStop(k, css(c, a)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return s; }
export const glow = (ctx, s, x, y, r, a) => { if (a < 0.004) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(s, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };

const HEAD = `uniform sampler2D uS; uniform vec3 uFocus, uSweep, uHi, uRed; uniform float uRedOn, uT, uFog, uPx; varying vec3 vC;
float fog(vec3 p) { float d = length((p.xz - uFocus.xz) * vec2(0.8, 1.0)); return exp(-d * d / (uFog * uFog)); }
vec3 red(vec3 p) { vec3 d = p - uSweep; return uRed * uRedOn * exp(-dot(d.xz, d.xz) / 11.0); }`;
const MACHINE = `${HEAD} attribute float aM, aH; uniform float uLine;
void main() { vec4 s = texelFetch(uS, ivec2(int(aM + 0.5), 0), 0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float alive = smoothstep(aH * 0.75, aH * 0.75 + 0.2, s.r), tw = 0.72 + 0.28 * sin(uT * (0.5 + aH * 2.3) + aH * 91.0), above = s.b < 0.0 ? 1.0 : 1.0 - smoothstep(s.b, s.b + 0.05, position.y);
  float b = alive * above * (0.42 * s.r + 0.6 * s.g) * mix(tw, 0.42, uLine) * (aH > 0.93 && uLine < 0.5 ? 2.6 : 1.0), cut = s.b < 0.0 ? 0.0 : exp(-pow((position.y - s.b) / 0.075, 2.0));
  vC = (uHi * b + red(position) * alive * above * (0.35 + 0.5 * b) * mix(1.0, 0.45, uLine) + uRed * cut * mix(1.0, 0.6, uLine)) * fog(position);
  gl_PointSize = clamp(uPx * 0.1 / -mv.z, 2.2, 10.0) * (1.0 + cut); }`;
const LINK = `${HEAD} attribute float aA, aB;
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); float l = min(texelFetch(uS, ivec2(int(aA + 0.5), 0), 0).r, texelFetch(uS, ivec2(int(aB + 0.5), 0), 0).r); vC = (uHi * 0.2 + red(position) * 0.5) * smoothstep(0.05, 0.45, l) * fog(position); }`;
const DOT = `varying vec3 vC; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(p, p) * 3.2) - 0.04; gl_FragColor = vec4(vC * max(a, 0.0) * 1.25, 1.0); }`, LINE = `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }`;

// machines: [{ x, z, s (size) }], links: [[a, b]]. state(i) -> index into data: lit, near, cut height (-1 none)
export function createField(machines, links, look, rand) {
  const N = machines.length, data = new Float32Array(N * 4), tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType); for (let i = 0; i < N; i++) data[i * 4 + 2] = -1; tex.needsUpdate = true;
  const NX = 4, NY = 7, NZ = 3, P = [], PM = [], PH = [], L = [], LM = [], LH = [];
  machines.forEach((m, i) => {
    const w = 0.52 * m.s, d = 0.4 * m.s, at = (a, b, c) => [m.x + (a / (NX - 1) * 2 - 1) * w, 0.06 + b / (NY - 1) * (TOP - 0.1) * m.s, m.z + (c / (NZ - 1) * 2 - 1) * d];
    for (let a = 0; a < NX; a++) for (let b = 0; b < NY; b++) for (let c = 0; c < NZ; c++) { if (a > 0 && a < NX - 1 && c === 1 && b < NY - 1 && b > 0) continue; P.push(...at(a, b, c)); PM.push(i); PH.push(rand()); }
    const seg = (p, q) => { L.push(...p, ...q); const h = rand(); LM.push(i, i); LH.push(h, h); };
    for (const a of [0, NX - 1]) for (const c of [0, NZ - 1]) for (let b = 0; b < NY - 1; b++) seg(at(a, b, c), at(a, b + 1, c));
    for (let b = 0; b < NY; b += 2) { for (const c of [0, NZ - 1]) seg(at(0, b, c), at(NX - 1, b, c)); for (const a of [0, NX - 1]) seg(at(a, b, 0), at(a, b, NZ - 1)); }
  });
  const f = (a) => new THREE.Float32BufferAttribute(a, 1), col = (h) => new THREE.Vector3(...rgb(h).map((v) => v / 255));
  const U = { uS: { value: tex }, uFocus: { value: new THREE.Vector3() }, uSweep: { value: new THREE.Vector3(0, 0, 999) }, uHi: { value: col(look.hi) }, uRed: { value: col(look.accent) }, uRedOn: { value: 0 }, uT: { value: 0 }, uFog: { value: 13 }, uPx: { value: 1000 } };
  const mat = (vertexShader, fragmentShader, line) => new THREE.ShaderMaterial({ uniforms: { ...U, uLine: { value: line } }, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const geo = (pos, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const k in o) g.setAttribute(k, f(o[k])); return g; };
  const K = [], KA = [], KB = []; for (const [a, b] of links) for (let i = 0; i < 10; i++) for (const u of [i / 10, (i + 1) / 10]) { K.push(mix(machines[a].x, machines[b].x, u), 0.06, mix(machines[a].z, machines[b].z, u)); KA.push(a); KB.push(b); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200), objs = [new THREE.Points(geo(P, { aM: PM, aH: PH }), mat(MACHINE, DOT, 0)), new THREE.LineSegments(geo(L, { aM: LM, aH: LH }), mat(MACHINE, LINE, 1)), new THREE.LineSegments(geo(K, { aA: KA, aB: KB }), mat(LINK, LINE, 0))];
  objs.forEach((o) => { o.frustumCulled = false; scene.add(o); }); const v = new THREE.Vector3();
  return { view: { scene, camera }, U, data, touch() { tex.needsUpdate = true; },
    aim(w, h, dpr) { camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); U.uPx.value = h * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)); },
    project(x, y, z, o, w, h) { v.set(x, y, z).project(camera); o.x = (v.x * 0.5 + 0.5) * w; o.y = (0.5 - v.y * 0.5) * h; o.on = v.z < 1; return o; },
    dispose() { objs.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); tex.dispose(); } };
}
