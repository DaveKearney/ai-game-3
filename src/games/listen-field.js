// LISTEN's picture: a stack of threads, one per pitch, low at the bottom. A thread lights and stirs where its pitch is loud (a spectrogram).
// Everything in it is a pure function of world time, so time can run on, stop, or run back. Owned by LISTEN.
import * as THREE from 'three';
export const ROWS = 96, OCT = 6, F_LOW = 50, CPS = 60; const COLS = 512, SEG = 420;
export const octOf = (hz) => Math.log2(hz / F_LOW), hzOf = (o) => F_LOW * 2 ** o;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, bump = (x, s) => Math.exp(-(x * x) / (s * s));
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

// ---- a voice's ridge, from its track: loudness from env, vowels and hisses from the phonemes, pitch from stress and sentence shape
const VOWEL = { i: [300, 2300], ɪ: [400, 2000], ɛ: [580, 1800], e: [580, 1800], a: [760, 1450], æ: [760, 1600], ʌ: [680, 1200], ɑ: [720, 1080], ɒ: [600, 900], ɔ: [460, 780], ʊ: [430, 1050], u: [320, 950], ə: [500, 1450], ɜ: [520, 1400], ɐ: [640, 1250], A: [480, 2050], I: [680, 1500], W: [700, 1150], Q: [520, 1000], O: [520, 1000], Y: [520, 1400] };
const HISS = { s: 5.75, z: 5.75, ʃ: 5.3, ʒ: 5.3, ʧ: 5.35, ʤ: 5.3, f: 5.5, v: 5.4, θ: 5.6, ð: 5.3, h: 4.6, t: 5.6, k: 5, p: 4.4 };
const BASE = { halloran: 1.2, tove: 1.5, pask: 2.1 };
export function ridge(track, who, text) {
  const HZ = 50, n = Math.ceil(track.dur * HZ) + 2, f0 = new Float32Array(n), env = new Float32Array(n), F1 = new Float32Array(n), F2 = new Float32Array(n), hiss = new Float32Array(n), hissAt = new Float32Array(n);
  let top = 1; for (const v of track.env) top = Math.max(top, v); let seed = 7; for (const c of track.id || text) seed = (seed * 31 + c.charCodeAt(0)) % 9973; let k = 0; const ask = /\?\s*$/.test(text), ph = track.ph?.length ? track.ph : [[0, track.dur, 'ə']];
  for (let i = 0; i < n; i++) {
    const t = i / HZ, u = t / track.dur; while (k < ph.length - 1 && t >= ph[k][1]) k++; const s = ph[k][2] || '_', stress = s.includes('ˈ') ? 1 : s.includes('ˌ') ? 0.5 : 0, c = [...s].find((q) => VOWEL[q]), z = [...s].find((q) => HISS[q]), v = c && VOWEL[c];
    env[i] = (track.env[Math.min(track.env.length - 1, i)] || 0) / top; F1[i] = octOf(v ? v[0] : 420); F2[i] = octOf(v ? v[1] : 1300); hiss[i] = z ? 0.75 : 0; hissAt[i] = z ? HISS[z] : 5.5;
    f0[i] = 0.24 - 0.42 * u + stress * 0.34 + (vnoise(t * 1.7, seed) - 0.5) * 0.62 + (ask ? 0.62 * sm((u - 0.72) / 0.26) : -0.12 * sm((u - 0.8) / 0.2));
  }
  const soft = (a, r) => { for (let q = 0; q < r; q++) { let p = a[0]; for (let i = 1; i < n - 1; i++) { const o = a[i]; a[i] = (p + 2 * o + a[i + 1]) / 4; p = o; } } }; soft(f0, 26); soft(F1, 8); soft(F2, 8); soft(hiss, 1);
  const at = (a, t) => { const x = clamp(t * HZ, 0, n - 1.001), i = x | 0; return a[i] + (a[i + 1] - a[i]) * (x - i); }, base = BASE[who] || 1.6;
  return { f0: (t) => base + at(f0, t), env: (t) => at(env, t), F1: (t) => at(F1, t), F2: (t) => at(F2, t), hiss: (t) => at(hiss, t), hissAt: (t) => at(hissAt, t) };
}
export const HUM = [[0, 0.9, 1.9], [0.9, 0.6, 2.2], [1.5, 1.2, 2.07], [2.7, 0.7, 1.65], [3.4, 0.7, 1.9], [4.1, 1.7, 1.48]];     // somebody humming to himself: start, length, pitch
const humRidge = { dur: 5.8, f0(t) { let p = HUM[0][2]; for (const [a, , o] of HUM) p += (o - p) * sm((t - a + 0.12) / 0.26); return p + 0.018 * Math.sin(t * 33); }, env(t) { if (t < 0 || t > 5.8) return 0; let e = 0; for (const [a, d] of HUM) e = Math.max(e, sm((t - a) / 0.1) * sm((a + d - t) / 0.16)); return 0.25 + 0.6 * e; }, F1: () => 2.6, F2: () => 3.6, hiss: () => 0, hissAt: () => 5 };
export { humRidge };

// The three words that fit the hole. The vowel is made by where the second ridge sits, so the player's hand is that ridge.
export const WORDS = [{ id: 'stop', oct: octOf(850) }, { id: 'free', oct: octOf(2450) }, { id: 'tell', oct: octOf(1650) }];
function wordAt(k, u, o, tune) {
  const band = (c, w) => bump(o - c, w), b = octOf(205), voiced = (a, z) => sm((u - a) / 0.05) * sm((z - u) / 0.07);
  const comb = 0.55 + 0.45 * Math.max(0, ...[1, 2, 3, 4, 5, 6].map((h) => bump(o - b - Math.log2(h), 0.06)));
  if (k === 0) return sm((0.3 - u) / 0.05) * sm(u / 0.05) * band(5.7, 0.35) * 0.8 + bump(u - 0.4, 0.018) * 0.6 * bump(o - 4.9, 0.8) + voiced(0.42, 0.84) * (band(b, 0.09) + (band(octOf(620), 0.16) + band(tune, 0.17)) * comb) + bump(u - 0.95, 0.018) * band(3.4, 0.9) * 0.6;
  if (k === 1) { const g = sm((u - 0.2) / 0.26), f2 = 4.3 + (tune - 4.3) * g; return sm((0.22 - u) / 0.06) * sm(u / 0.05) * band(5.4, 0.7) * 0.4 + voiced(0.2, 1) * (band(b + 0.25 * u, 0.09) + band(octOf(320), 0.14) * comb + band(f2, 0.15)); }
  const g = sm((u - 0.5) / 0.3), f2 = tune + (octOf(1000) - tune) * g; return bump(u - 0.04, 0.02) * (0.4 + band(5.5, 0.5)) + voiced(0.1, 1) * (1 - 0.35 * g) * (band(b - 0.2 * u, 0.09) + (band(octOf(570), 0.16) + band(f2, 0.16)) * comb);
}

const VERT = `attribute float row; uniform sampler2D map; uniform vec2 res; uniform vec4 span; uniform vec4 clock; uniform vec4 look; varying float v, xpx; varying vec4 e;
void main(){ float x=position.x*res.x, t=clock.x+(x-clock.y)/clock.z, o=(row+.5)/${ROWS}.*${OCT}.; e=texture2D(map,vec2(t*${CPS}./${COLS}.,(row+.5)/${ROWS}.)); xpx=x; v=position.y;
 float gap=(span.y-span.x)/(span.w-span.z)*${OCT}./${ROWS}., sum=min(1.3,e.r*.55+e.g+e.b*.8+e.a);
 float y=span.y-(o-span.z)/(span.w-span.z)*(span.y-span.x); y-=sum*gap*look.y*1.5; y+=sum*gap*.5*look.y*sin(x*(.045+row*.0011)-clock.w*(7.+row*.05)+row);
 y+=v*(gap*2.6+2.); float cut=step(span.z-.02,o)*step(o,span.w+.02); gl_Position=vec4(x/res.x*2.-1.,1.-y/res.y*2.,0.,cut>.5?1.:-1.); if(cut<.5) gl_Position=vec4(2.,2.,2.,1.); }`;
const FRAG = `precision highp float; varying float v, xpx; varying vec4 e; uniform vec3 ink,hi,acc; uniform vec4 clock, look, foc; uniform vec2 res; uniform vec4 span;
void main(){ float gap=(span.y-span.x)/(span.w-span.z)*${OCT}./${ROWS}., d=abs(v)*(gap*2.6+2.); float core=exp(-d*d*1.7), halo=exp(-d*d/(gap*gap*1.1));
 float ahead=smoothstep(-2.,34.,xpx-clock.y), dim=mix(1.,.45,ahead*(1.-look.z)), quiet=pow(e.r,1.45)*2.1*foc.y;
 vec3 c=ink*(.26*core+quiet*(core*1.1+halo*.36))+hi*quiet*quiet*.12*core; float g=mix(e.g*e.g*.8,e.g*1.3,foc.x); c+=mix(acc*.72,hi,foc.x*e.g)*g*(core*1.35+halo*(.3+.42*foc.x)); c+=mix(ink,hi,.55)*e.b*foc.y*(core*.85+halo*.2); c+=mix(acc,hi,foc.z)*e.a*mix(.2,1.5,foc.z)*(core+halo*.5);
 float edge=smoothstep(0.,.13,xpx/res.x)*smoothstep(0.,.1,1.-xpx/res.x); gl_FragColor=vec4(c*dim*edge*look.x,1.); }`;

export function createField(look) {
  const data = new Uint8Array(COLS * ROWS * 4), held = new Int32Array(COLS).fill(-1e9), tex = new THREE.DataTexture(data, COLS, ROWS, THREE.RGBAFormat, THREE.UnsignedByteType); tex.wrapS = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const pos = new Float32Array((SEG + 1) * 6), idx = []; for (let i = 0; i <= SEG; i++) { pos.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.setAttribute('row', new THREE.InstancedBufferAttribute(Float32Array.from({ length: ROWS }, (_, i) => i), 1)); geo.instanceCount = ROWS;
  const rgb = (c) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }, V4 = () => new THREE.Vector4();
  const U = { map: { value: tex }, res: { value: new THREE.Vector2(1, 1) }, span: { value: V4() }, clock: { value: V4() }, look: { value: V4() }, foc: { value: V4() }, ink: { value: rgb(look.ink) }, hi: { value: rgb(look.hi) }, acc: { value: rgb(look.accent) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh);

  // ---- the world the microphones are in. All times are world seconds.
  const W = { voices: [], fan: [[0, 0.75]], ticksEnd: 1e9, dripsEnd: 1e9, knockFrom: 0, knockEnd: 1e9, hand: [420, 420, 900, 420], presses: [], door: null, chair: null, breaths: [], fill: null };
  const auto = (a, t) => { let v = a[0][1]; for (let i = 1; i < a.length; i++) { const [at, to, secs = 1] = a[i]; if (t < at) break; v += (to - v) * sm((t - at) / secs); } return v; };
  let cum = [0], period = 3; W.setHand = (times) => { cum = times; period = cum[cum.length - 1] + 0.95; }; W.setHand([0, 0.42, 0.84, 1.74, 2.16]);   // when the taps come, in seconds
  // time since the last knock of the old rhythm, and which one it was
  W.knock = (t) => { if (t < W.knockFrom || t > W.knockEnd) return [9, -1]; const u = (t - W.knockFrom) % period, n = Math.floor((t - W.knockFrom) / period); let k = 0; while (k < cum.length - 1 && u >= cum[k + 1]) k++; return [u - cum[k], n * 10 + k]; };
  W.period = () => period; W.tick = (t) => (t > W.ticksEnd ? 9 : (t % 1)); W.drip = (t) => { const n = Math.floor(t / 2.35), a = n * 2.35 + hash(n, 5) * 0.8; return a > W.dripsEnd || t < a ? 9 : t - a; };
  W.fanAt = (t) => auto(W.fan, t); const KNOCK = octOf(80); W.KNOCK = KNOCK;
  const R = new Float32Array(ROWS), G = new Float32Array(ROWS), B = new Float32Array(ROWS), A = new Float32Array(ROWS);
  const paint = (a, o, s, v) => { const c = o / OCT * ROWS - 0.5, r = s / OCT * ROWS, lo = Math.max(0, Math.ceil(c - r * 2.4)), hi = Math.min(ROWS - 1, Math.floor(c + r * 2.4)); for (let i = lo; i <= hi; i++) a[i] = Math.max(a[i], v * bump(i - c, r)); };
  function column(c) {
    const t = c / CPS; R.fill(0); G.fill(0); B.fill(0); A.fill(0); const fan = W.fanAt(t), spin = fan > 0.01 ? Math.min(0, Math.log2(clamp(fan * 2.6, 0.05, 1))) * 0.7 : 0, D = W.door, du = D ? (t - D.at) / D.dur : -1;
    if (fan > 0.004) { const mid = 2.15 + 0.55 * Math.sin(t * 0.37) + spin; for (let i = 0; i < ROWS; i++) { const o = (i + 0.5) / ROWS * OCT, shape = 0.8 * bump(o - mid, 1.15) + 0.22; R[i] = fan * shape * (0.28 + 0.95 * vnoise(t * 5.5, i * 0.55)) * (0.72 + 0.5 * hash(c, i)) * (0.9 + 0.1 * Math.sin(t * 8.2)); } for (let h = 1; h <= 3; h++) paint(R, 0.95 + spin + Math.log2(h), 0.06, fan * (0.85 - h * 0.14) * (0.8 + 0.2 * Math.sin(t * 8.2 + h))); }
    for (const b of W.breaths) { const u = (t - b.at) / b.dur; if (u > 0 && u < 1) for (let i = 30; i < 76; i++) R[i] = Math.max(R[i], b.vol * Math.sin(u * Math.PI) * bump((i - 52) / 15, 1) * (0.4 + 0.6 * hash(c, i))); }
    const tk = W.tick(t); if (tk < 0.07) for (let i = 58; i < ROWS; i++) B[i] = Math.exp(-tk * 60) * 0.5 * bump((i - 82) / 14, 1);
    const dr = W.drip(t); if (dr < 0.4) paint(B, octOf(620) + 0.9 * sm(dr / 0.09), 0.07, 0.85 * Math.exp(-dr * 11));
    const kn = W.knock(t)[0]; if (kn < 0.3) { const v = Math.exp(-kn * 13); paint(A, KNOCK, 0.13, v); paint(A, KNOCK + 1, 0.07, v * 0.3); }
    for (const p of W.presses) { const u = t - p; if (u >= 0 && u < 0.3) { paint(A, KNOCK, 0.15, Math.exp(-u * 12)); paint(A, KNOCK + 1, 0.08, 0.4 * Math.exp(-u * 16)); } }
    for (const V of W.voices) { const u = t - V.start; if (u < 0 || u > V.dur) continue; const r = V.ridge, e = r.env(u) * V.loud, f = r.f0(u), a = r.F1(u), b = r.F2(u), on = sm(e * 3.5); paint(G, f, 0.085, (0.2 + 0.8 * on) * (0.45 + 0.55 * V.loud));
      for (let h = 2; h <= 14; h++) { const o = f + Math.log2(h); if (o > OCT) break; paint(G, o, 0.05, on * Math.min(1, e * 1.5) * (h === 2 ? 0.55 : 0) + on * e * (0.12 + 0.75 * bump(o - a, 0.42) + 0.8 * bump(o - b, 0.38))); } const z = r.hiss(u); if (z > 0.02) for (let i = 60; i < ROWS; i++) G[i] = Math.max(G[i], z * V.loud * 0.62 * bump((i + 0.5) / ROWS * OCT - r.hissAt(u), 0.42) * (0.35 + 0.65 * hash(c, i))); }
    if (D && du > -0.12 && du < 1.9) { // the door, and in it the shape of a word that somebody said
      const env = du < 0 ? sm((du + 0.12) / 0.06) : du < 1 ? 1 : Math.exp(-(du - 1) * 5), half = 0.7 + 0.3 * Math.sin(clamp(du) * Math.PI), voidIn = sm(du / 0.07) * sm((1 - du) / 0.07);
      for (let i = 0; i < ROWS; i++) { const o = (i + 0.5) / ROWS * OCT, centre = 4.3 + 0.1 * Math.sin(du * 5), wide = 1.6 * half + 0.12 * vnoise(du * 9, i * 0.3), hole = voidIn * (1 - sm((Math.abs(o - centre) - wide + 0.2) / 0.24)), n = env * (0.42 + 0.7 * vnoise(t * 17, i * 0.7)) * (0.55 + 0.6 * hash(c, i)); R[i] = Math.max(R[i], n) * (1 - hole); B[i] = Math.max(B[i] * (1 - hole), n * 0.5 * (1 - hole) + env * 0.28 * bump(Math.abs(o - centre) - wide, 0.09) * voidIn); if (hole > 0.02) { A[i] *= 1 - hole; const F = W.fill; if (F) { let v = 0; for (let k = 0; k < 3; k++) if (F.w[k] > 0.01) v += F.w[k] * wordAt(k, du, o, F.tune); G[i] = Math.max(G[i], hole * Math.min(1, v) * F.level * (0.8 + 0.2 * hash(c, i))); } } } }
    const C = W.chair; if (C) { const u = t - C.at; if (u > 0 && u < 0.62) { const j = 3.1 + 0.55 * u + 0.16 * (hash(Math.floor(t * 24), 3) - 0.5), v = sm(u / 0.05) * sm((0.62 - u) / 0.1) * (0.55 + 0.45 * hash(Math.floor(t * 31), 9)); for (let h = 1; h <= 5; h++) paint(B, j + Math.log2(h), 0.06, v * (1.6 - h * 0.2)); } if (u > 0.8 && u < 1.2) { const v = Math.exp(-(u - 0.8) * 14); paint(B, 1.1, 0.4, v); paint(B, 3, 0.8, v * 0.3); } }
    const x = ((c % COLS) + COLS) % COLS; for (let i = 0, q = x * 4; i < ROWS; i++, q += COLS * 4) { data[q] = clamp(R[i]) * 255; data[q + 1] = clamp(G[i]) * 255; data[q + 2] = clamp(B[i]) * 255; data[q + 3] = clamp(A[i]) * 255; } held[x] = c;
  }
  const cam = { T: 4, pps: 190, nowX: 800, top: 60, bottom: 560, lo: 0, hi: OCT, amp: 0, relief: 1, focus: 0, noise: 1, own: 0, still: 0 };
  const V = { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), W, cam,
    dirty(a, b) { for (let c = Math.floor(a * CPS); c <= Math.ceil(b * CPS); c++) { const x = ((c % COLS) + COLS) % COLS; if (held[x] === c) held[x] = -1e9; } },
    yOf: (o) => cam.bottom - (o - cam.lo) / (cam.hi - cam.lo) * (cam.bottom - cam.top), octAt: (y) => cam.lo + (cam.bottom - y) / (cam.bottom - cam.top) * (cam.hi - cam.lo), xOf: (t) => cam.nowX + (t - cam.T) * cam.pps,
    fillIn(w, h, t) { const a = Math.floor((cam.T - cam.nowX / cam.pps) * CPS) - 2, b = Math.min(a + COLS - 1, Math.ceil((cam.T + (w - cam.nowX) / cam.pps) * CPS) + 2); let n = 0; for (let c = a; c <= b; c++) if (held[((c % COLS) + COLS) % COLS] !== c) { column(c); n++; } if (n) tex.needsUpdate = true;
      const wrap = Math.floor(cam.T * CPS / COLS) * COLS / CPS; U.res.value.set(w, h); U.span.value.set(cam.top, cam.bottom, cam.lo, cam.hi); U.clock.value.set(cam.T - wrap, cam.nowX, cam.pps, t % 1000); U.look.value.set(cam.amp, cam.relief, cam.still, 0); U.foc.value.set(cam.focus, cam.noise, cam.own, 0); mesh.visible = cam.amp > 0.002; },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); } };
  return V;
}
