// TOUCH: the floor from beneath. A real wave equation on a small grid (2 cm cells), so rings spread, cross, bend through the doorway and die, and walls only show where a ripple stops.
import * as THREE from 'three'; import { LAB } from '../config.js';
const X0 = -6.2, Z0 = -3.2, SX = 12.4, SZ = 8, NX = 620, NZ = 400, HZ = 240, C = 2.6, MAX = 14;
const VS = 'varying vec2 v; void main(){ v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export function createQuad() { // one full-screen quad shared by every pass
  const scene = new THREE.Scene(), camera = new THREE.Camera(), geo = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(geo); mesh.frustumCulled = false; scene.add(mesh);
  return { scene, camera, mat: (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o }), draw(r, m, target = null) { mesh.material = m; r.setRenderTarget(target); r.render(scene, camera); }, dispose() { geo.dispose(); } };
}
export const target = (w, h, type = THREE.HalfFloatType, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false });
const walls = () => { // r: open floor. g: nearness to a wall
  const d = new Uint8Array(NX * NZ * 4), R = LAB.rack, open = (x, z) => { const room = x > LAB.x[0] && x < LAB.x[1] && z > LAB.z[0] && z < LAB.z[1] - 0.06, hall = x > LAB.corridor.x[0] && x < LAB.corridor.x[1] && z > LAB.z[1] + 0.06 && z < LAB.corridor.z[1], gap = Math.abs(x - LAB.door.x) < LAB.door.w / 2 && Math.abs(z - 3) < 0.1, you = Math.abs(x - R.x) < R.w / 2 && Math.abs(z - R.z) < R.d / 2; return (room || hall || gap) && !you; };
  const o = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) o[j * NX + i] = open(X0 + (i + 0.5) / NX * SX, Z0 + (j + 0.5) / NZ * SZ) ? 1 : 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; d[k * 4] = o[k] * 255; d[k * 4 + 3] = 255; if (!o[k]) continue; let n = 9; for (let a = 1; a < 6; a++) if (!o[k - a] || !o[k + a] || !o[k - a * NX] || !o[k + a * NX]) { n = a; break; } d[k * 4 + 1] = n < 9 ? 255 - n * 40 : 0; }
  const t = new THREE.DataTexture(d, NX, NZ); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
};
export function createFloor({ renderer, quad, look }) {
  const gl = renderer.getContext(), full = !!(gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear')), type = full ? THREE.FloatType : THREE.HalfFloatType;
  let a = target(NX, NZ, type), b = target(NX, NZ, type); const mask = walls(), src = Array.from({ length: MAX }, () => new THREE.Vector4()), wave = []; let clock = 0, owed = 0, clean = false;
  const step = quad.mat(`varying vec2 v; uniform sampler2D s, m; uniform vec4 q[${MAX}]; uniform int n; uniform float damp;
    float at(ivec2 p, float u){ return texelFetch(m, p, 0).r > 0.5 ? texelFetch(s, p, 0).r : u; }
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 w = texelFetch(m, p, 0); if (w.r < 0.5) { gl_FragColor = vec4(0.0); return; }
      vec2 c = texelFetch(s, p, 0).rg; float lap = at(p + ivec2(1,0), c.r) + at(p - ivec2(1,0), c.r) + at(p + ivec2(0,1), c.r) + at(p - ivec2(0,1), c.r) - 4.0 * c.r;
      float k = damp - w.g * 0.05; c.g = (c.g + ${((C / HZ / (SX / NX)) ** 2).toFixed(5)} * lap) * k; c.r = (c.r + c.g) * damp;
      vec2 x = vec2(${X0.toFixed(2)} + v.x * ${SX.toFixed(2)}, ${Z0.toFixed(2)} + v.y * ${SZ.toFixed(2)});
      for (int i = 0; i < ${MAX}; i++) { if (i >= n) break; vec2 d = x - q[i].xy; c.r += q[i].w * exp(-dot(d, d) * q[i].z); }
      gl_FragColor = vec4(c, 0.0, 1.0); }`, { s: { value: null }, m: { value: mask }, q: { value: src }, n: { value: 0 }, damp: { value: 0.9984 } });
  const V = { cx: 0, cz: 0.8, s: 90, rot: 0 }, focus = { x: 0, z: 0, k: 0 };
  const show = quad.mat(`varying vec2 v; uniform sampler2D s, m; uniform vec2 res, c; uniform float px, rot, gain, self, t, warm; uniform vec3 focus, ink, hi, acc;
    vec4 cubic(float f){ vec4 n = vec4(1.0,2.0,3.0,4.0) - f, q = n*n*n; float x = q.x, y = q.y - 4.0*q.x, z = q.z - 4.0*q.y + 6.0*q.x; return vec4(x, y, z, 6.0 - x - y - z) / 6.0; }
    vec4 smoothTex(sampler2D k, vec2 uv){ vec2 R = vec2(${NX}.0, ${NZ}.0), p = uv * R - 0.5, f = fract(p); p -= f; vec4 x = cubic(f.x), y = cubic(f.y); vec4 c = p.xxyy + vec2(-0.5, 1.5).xyxy, w = vec4(x.xz + x.yw, y.xz + y.yw), o = c + vec4(x.yw, y.yw) / w; o *= (1.0 / R).xxyy;
      float sx = w.x / (w.x + w.y), sy = w.z / (w.z + w.w); return mix(mix(texture2D(k, o.yw), texture2D(k, o.xw), sx), mix(texture2D(k, o.yz), texture2D(k, o.xz), sx), sy); }
    void main(){ vec2 q = (v - 0.5) * res / px, x = c + vec2(q.x * cos(rot) + q.y * sin(rot), -q.x * sin(rot) + q.y * cos(rot)), uv = (x - vec2(${X0.toFixed(2)}, ${Z0.toFixed(2)})) / vec2(${SX.toFixed(2)}, ${SZ.toFixed(2)});
      vec3 col = vec3(0.0); if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) {
        float u = smoothTex(s, uv).r; vec4 w = smoothTex(m, uv); vec2 d = x - focus.xy; float near = focus.z * exp(-dot(d, d) * 0.55), g = gain * (0.62 + near * 0.75);
        float up = max(u, 0.0) * g, dn = max(-u, 0.0) * g, edge = smoothstep(0.35, 1.0, w.g) * smoothstep(0.0, 0.7, w.r);
        float line = smoothstep(0.004, 0.075, up) * up / (0.17 + up); line *= 0.55 + line; line *= 1.0 / (1.0 + up * up * 0.9); col = mix(acc * 0.9, hi, smoothstep(0.12, 0.75, line)) * line * 1.7 + ink * smoothstep(0.01, 0.12, dn) * dn / (0.25 + dn) * 0.55;
        col += mix(acc, hi, 0.35) * edge * min(abs(u) * g * 4.5, 0.9); }
      vec2 r = abs(x - vec2(${LAB.rack.x}, ${LAB.rack.z})) - vec2(${LAB.rack.w / 2}, ${LAB.rack.d / 2}); float e = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0), hum = 0.75 + 0.25 * sin(t * 9.0 + x.y * 23.0) * sin(t * 6.3 - x.y * 11.0 + x.x * 9.0);
      col += acc * self * hum * (exp(-abs(e) * px * 0.55) * 0.55 + exp(-abs(e) * 7.0) * 0.10);
      col *= warm; float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(col + (n - 0.5) / 255.0 * step(0.002, col.r), 1.0); }`,
    { s: { value: null }, m: { value: mask }, res: { value: new THREE.Vector2() }, c: { value: new THREE.Vector2() }, px: { value: 90 }, rot: { value: 0 }, gain: { value: 1 }, self: { value: 0 }, t: { value: 0 }, warm: { value: 1 }, focus: { value: new THREE.Vector3() }, ink: { value: rgb(look.ink) }, hi: { value: rgb(look.hi) }, acc: { value: rgb(look.accent) } });
  const ricker = (s, f) => { const q = (Math.PI * f * s) ** 2; return (1 - 2 * q) * Math.exp(-q); };
  return {
    V, focus, set gain(v) { show.uniforms.gain.value = v; }, set self(v) { show.uniforms.self.value = v; }, get self() { return show.uniforms.self.value; }, set light(v) { show.uniforms.warm.value = v; }, get light() { return show.uniforms.warm.value; },
    // something touches the floor. f: ripples a second, r: size in metres, drag: metres a second it slides, secs: how long it goes on
    hit({ x, z, amp = 1, f = 9, r = 0.08, vx = 0, vz = 0, secs = 0, f1 = f }) { if (wave.length >= MAX) wave.shift(); wave.push({ x, z, amp, f, f1, k: 1 / (r * r), vx, vz, secs, t: clock }); },
    simulate(dt) {
      owed = Math.min(owed + dt * HZ, 16); const r = renderer, U = step.uniforms, old = r.autoClear; r.autoClear = false;
      if (!clean) { const c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 1); for (const q of [a, b]) { r.setRenderTarget(q); r.clear(); } r.setClearColor(c, al); clean = true; }
      while (owed >= 1) { owed--; clock += 1 / HZ; let n = 0;
        for (let i = wave.length - 1; i >= 0; i--) { const w = wave[i], s = clock - w.t, half = 1 / w.f; if (s > (w.secs || 2 * half)) { wave.splice(i, 1); continue; }
          let v; if (w.secs) { const q = s / w.secs, f = w.f + (w.f1 - w.f) * q / 2; v = Math.sin(s * f * Math.PI * 2) * Math.sin(q * Math.PI) * 0.55; } else v = ricker(s - half, w.f); src[n++].set(w.x + w.vx * s, w.z + w.vz * s, w.k, w.amp * v * w.f * 0.05); }
        U.n.value = n; U.s.value = a.texture; quad.draw(r, step, b); [a, b] = [b, a]; }
      r.autoClear = old;
    },
    render(w, h, t) { const U = show.uniforms; U.s.value = a.texture; U.res.value.set(w, h); U.c.value.set(V.cx, V.cz); U.px.value = V.s; U.rot.value = V.rot; U.t.value = t; U.focus.value.set(focus.x, focus.z, focus.k); quad.draw(renderer, show); },
    toScreen(x, z, w, h) { const dx = (x - V.cx) * V.s, dz = (z - V.cz) * V.s, c = Math.cos(V.rot), s = Math.sin(V.rot); return [w / 2 + dx * c - dz * s, h / 2 - (dx * s + dz * c)]; },
    toWorld(px, py, w, h) { const a1 = (px - w / 2) / V.s, b1 = (h / 2 - py) / V.s, c = Math.cos(V.rot), s = Math.sin(V.rot); return [V.cx + a1 * c + b1 * s, V.cz - a1 * s + b1 * c]; },
    dispose() { a.dispose(); b.dispose(); mask.dispose(); step.dispose(); show.dispose(); },
  };
}
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
