// The crowd: gates as far as anyone can see, every one of them opening and closing. GATE pulls the camera back into it, and it goes on
// running behind the log and the next level's title. One shader, so millions of gates cost the same as ten.
import * as THREE from 'three'; import { calm } from './calm.js';
export const LAST = 0.35;                                                    // how wide one gate is, in pixels, at the far end of the pull back
const FRAG = `precision highp float; uniform vec2 uRes; uniform float uDpr, uCell, uT, uA, uHole, uDim, uSlow;
  float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float val(vec2 id, float n) { return step(.5, h1(id + n * vec2(17.13, 9.71))); }
  // One size of gate, c pixels wide. A light comes in from the left, the gate decides, and what it decides goes on to the next one.
  float gates(vec2 p, float c, float beat) {
    vec2 id = floor(p / c), q = (fract(p / c) - .5) * c; float tau = beat - length((id + .5) * c) / uRes.y * 1.1, n = floor(tau), f = fract(tau), came = val(id - vec2(1., 0.), n - 1.), goes = val(id, n);
    float open = goes * smoothstep(.28, .42, f) * (1. - smoothstep(.74, .95, f)), gap = c * (.015 + .085 * open), lw = clamp(c * .012, .55, 1.3), near = smoothstep(7., 26., c);
    float post = (1. - smoothstep(lw, lw + .9, abs(q.x))) * smoothstep(gap - .6, gap + .6, abs(q.y)) * (1. - smoothstep(c * .3 - .8, c * .3 + .8, abs(q.y)));
    float o = post * mix(.1 + 1.1 * open, .5 + .45 * open, near) + near * .1 * (1. - smoothstep(.3, 1.2, abs(q.y)));
    float r = max(1., c * .026), xi = mix(-.5, -.035, min(1., f / .4)) * c, xo = mix(0., .5, clamp((f - .4) / .6, 0., 1.)) * c;
    float di = length(q - vec2(xi, 0.)), d2 = length(q - vec2(xo, 0.)), ai = came * smoothstep(0., .06, f) * (1. - smoothstep(.4, .56, f)), ao = goes * step(.4, f) * (1. - smoothstep(.93, 1., f));
    o += mix(.35, 1., near) * (ai * (1. - smoothstep(r - .5, r + .6, di)) + ao * (1. - smoothstep(r - .5, r + .6, d2)));
    o += near * .5 * (ai * exp(-di * di / (r * r * 7.)) + ao * exp(-d2 * d2 / (r * r * 7.)));
    return o + open * .16 * exp(-dot(q, q) / (c * c * .06)); }
  void main() {
    vec2 p = gl_FragCoord.xy / uDpr - uRes * .5; float beat = uT * uSlow + 40., tau = beat - length(p) / uRes.y * 1.1;
    float L = max(0., log2(3.4 / uCell)), l0 = floor(L), k = smoothstep(.25, .75, L - l0), o = gates(p, uCell * exp2(l0), beat); if (k > 0.) o = mix(o, gates(p, uCell * exp2(l0 + 1.), beat), k);
    // from far enough back they are set out in blocks, some of them busier than others, as on a real chip
    float far = 1. - smoothstep(.6, 5., uCell); if (far > 0.) { vec2 w = p / uCell + 77.; for (int i = 0; i < 2; i++) { float s = i == 0 ? 128. : 512.; vec2 e = (.5 - abs(fract(w / s) - .5)) * s * uCell; float edge = smoothstep(.4, i == 0 ? 1.8 : 3.4, min(e.x, e.y)), busy = mix(h1(floor(w / s) + floor(tau) * 3.), h1(floor(w / s) + floor(tau + 1.) * 3.), smoothstep(.6, 1., fract(tau))); o *= mix(1., edge * (i == 0 ? .45 + 1.1 * busy : .6 + .7 * busy), far * smoothstep(8., 26., s * uCell)); } }
    vec2 g = abs(p) / uCell; float r = length(max(g - vec2(1.7, .9), 0.)); o *= 1. - uHole * (1. - smoothstep(.75, 1.25, r));   // the four gates being worked stand here
    vec2 t = (p - vec2(0., uRes.y * .1)) / (uRes * vec2(.56, .4)); o *= mix(1., .42 * mix(.12, 1., smoothstep(.55, 1.15, length(t))), uDim) * mix(1., .22 + .78 * smoothstep(130., 210., p.y + uRes.y * .5), uDim);     // darker where the words are, and along the line of time
    gl_FragColor = vec4(vec3(1., .98, .94) * min(1., o) * uA, 1.); }`;
export function createCrowd(stage) {
  const u = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uCell: { value: 200 }, uT: { value: 0 }, uA: { value: 0 }, uHole: { value: 1 }, uDim: { value: 0 }, uSlow: { value: 0.62 } };
  const geo = new THREE.PlaneGeometry(2, 2), mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG }), mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh);
  let dimTo = 0, drift = false;
  return { key: 'crowd', scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), u,
    update(dt) { u.uRes.value.set(stage.w, stage.h); u.uDpr.value = stage.dpr; u.uT.value += dt; u.uDim.value += (dimTo - u.uDim.value) * (1 - Math.exp(-dt * 2.2)); if (drift && !calm({ stage })) u.uCell.value = Math.max(0.12, u.uCell.value * Math.exp(-dt * 0.012)); },
    behind() { dimTo = 1; drift = true; },                                   // words are coming: step back, and keep going very slowly
    dispose() { geo.dispose(); mat.dispose(); } };
}
