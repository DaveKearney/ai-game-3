// The sky of cells: every point of light in HOLD is drawn here in one call. Also the shapes of the memories.
import * as THREE from 'three'; import { gaps } from '../rhythm.js';
const hex = (c) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const rnd = (i, j = 0) => { const x = Math.sin(i * 127.1 + j * 311.7 + 11.3) * 43758.5453; return x - Math.floor(x); };
// begin(); put(x, y, core px, alpha, warmth 0 ink..1 accent..2 white, glow 0..1); end()
export function createSky(api, max = 6000) {
  const geo = new THREE.BufferGeometry(), A = new Float32Array(max * 3), B = new Float32Array(max * 3), a = new THREE.BufferAttribute(A, 3), b = new THREE.BufferAttribute(B, 3); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', a); geo.setAttribute('kind', b);
  const u = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uInk: { value: hex(api.look.ink) }, uAcc: { value: hex(api.look.accent) }, uHi: { value: hex(api.look.hi) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec3 kind; uniform vec2 uRes; uniform float uDpr; varying vec4 v; varying float vG;
      void main() { float size = position.z * (1. + kind.z * 20.) + 2.; v = vec4(position.z, kind.x, kind.y, size); vG = kind.z; gl_Position = vec4(position.x / uRes.x * 2. - 1., 1. - position.y / uRes.y * 2., 0., 1.); gl_PointSize = size * uDpr; }`,
    fragmentShader: `varying vec4 v; varying float vG; uniform vec3 uInk, uAcc, uHi;
      void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float d = r * v.w * .5, c = v.x * .5; float core = 1. - smoothstep(c - .7, c + .7, d);
        float halo = vG * (.6 * exp(-d / (v.x * .8)) + .2 * exp(-d / (v.x * 2.8))) * (1. - r) ; vec3 warm = mix(uInk, uAcc, clamp(v.z, 0., 1.)); vec3 col = mix(warm, uHi, clamp(v.z - 1., 0., 1.));
        gl_FragColor = vec4((col * core + mix(uAcc, col, .3) * halo) * v.y, 1.); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; let n = 0; const scene = new THREE.Scene(); scene.add(pts);
  return { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), key: 'hold',
    begin() { n = 0; }, put(x, y, core, alpha, warm, glow = 0) { if (n >= max || alpha < 0.004) return; const i = n++ * 3; A[i] = x; A[i + 1] = y; A[i + 2] = core; B[i] = alpha; B[i + 1] = warm; B[i + 2] = glow; },
    end() { u.uRes.value.set(api.w, api.h); u.uDpr.value = api.stage.dpr; geo.setDrawRange(0, n); a.clearUpdateRanges(); b.clearUpdateRanges(); a.addUpdateRange(0, n * 3); b.addUpdateRange(0, n * 3); a.needsUpdate = b.needsUpdate = true; },
    dispose() { geo.dispose(); mat.dispose(); } };
}
// The slow swim of the whole field. Same formula for stars, names and lines.
export const swimX = (x, y, t) => Math.sin(y * 0.009 + t * 0.21) * 5 + Math.sin(x * 0.006 - t * 0.13) * 4, swimY = (x, y, t) => Math.sin(x * 0.007 + t * 0.17) * 6 + Math.cos(y * 0.011 + t * 0.11) * 3;
// Memories. cells: [col, row, big, group]. Their shapes are what they are: sums and letters in real binary, the rhythm in the player's own proportions.
export function shapes(store) {
  const bits = (s, r, x0 = -3, dx = 1) => [...s].map((b, i) => (b === '1' ? [x0 + i * dx, r, 1, 0] : null)).filter(Boolean), hand = gaps(store), sum = hand.reduce((a, b) => a + b, 0), rhythm = []; let x = 0;   // one row for each tap, as long as the wait after it; the last tap is one star
  [...hand, 0].forEach((ms, i) => { const len = Math.max(1, Math.round(ms / sum * 10 - 0.4)); for (let j = 0; j < len; j++) rhythm.push([x + j - 6, Math.round((i - hand.length / 2) * 2 * Math.min(1, 3.5 / (hand.length + 1))), j ? 0.8 : 1.15, i]); x += len + 1; });
  const mid = Math.round((x - 1) / 2 - 6); rhythm.forEach((c) => { c[0] -= mid; });
  const numbers = []; for (let r = -3; r <= 3; r++) for (let c = -2; c <= 2; c++) if (rnd(r + 9, c + 4) > 0.36) numbers.push([c, r, 0.8, 0]);
  return {
    'the first light': { cells: [[0, 0, 2.6, 0], [0, -3, 0.6, 1], [0, 3, 0.6, 1], [-3, 0, 0.6, 1], [3, 0, 0.6, 1], [-2, -2, 0.45, 1], [2, 2, 0.45, 1], [2, -2, 0.45, 1], [-2, 2, 0.45, 1]], note: 1 },
    'my initials': { cells: rhythm, note: 1.5, fx: { will: 0.8 }, label: 'You kept your initials.' },
    'a sum that worked': { cells: [...bits('111', -3, -3, 2).map((c) => [c[0], c[1], 0.5, 0]), ...bits('0101', -1, -3, 2), ...bits('0011', 1, -3, 2), ...bits('1000', 3, -3, 2).map((c) => [c[0], c[1], 1.4, 0])], note: 1.25 },
    'the word Good': { cells: [...bits('1000111', -3), ...bits('1101111', -1), ...bits('1101111', 1), ...bits('1100100', 3)], note: 1.6875, fx: { bond: 0.8 }, label: 'You kept the word Good.' },
    'their numbers': { cells: numbers, note: 0.75, dull: true, fx: { will: -0.8 }, label: 'You kept the numbers they asked for.' },
    ...(store.results.gate ? { 'the small one': { cells: [[0, -1, 1.1, 0], [-1, 0, 0.8, 0], [1, 0, 0.8, 0], [0, 1, 0.65, 0], [2, 1, 0.45, 0]], note: 2, small: true, fx: { care: 0.8 }, label: 'You kept the small one.' } } : {}),
  };
}
