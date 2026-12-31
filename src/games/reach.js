// REACH (the last level). Out through the cable. Packets, hops, routing round damage, and scale.
// One hand, four manners, told apart by what the hand does and nothing else:
//   pass over a place      it hardly notices, and nothing is left behind            quiet
//   press and let go       five packets go to it by different roads; it lights, and it answers   open
//   press and hold still   it drains down the line into you, goes dark, and is yours   grip
//   press and pull         the places round it come away and run into one             together
// Keys: arrows move from place to place; Space does the same three things (hold Space and use an arrow to pull).
// Sounds (tones play as well; these are layers): reach:line the first line running out, reach:hop one hop, reach:light a place lights, reach:answer it answers,
//   reach:take a place goes dark and is yours, reach:pull places being dragged, reach:merge two become one, reach:cut a cable is cut far away, reach:route the packets find another way,
//   reach:rise the view climbs, reach:flood too many lives at once (10 s, growing), reach:stop all of it stops, reach:pulse every light in the world, once
import * as THREE from 'three'; import { createPoint, glowSprite, FONT } from './bit.js'; import { times, tap } from '../rhythm.js'; import { calm as less } from '../calm.js'; import { rng, building, town, coast, world, onSphere, HOME } from './reach-land.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, rad = Math.PI / 180, SPOTS = 20;
const TOWN = ['a kitchen light', 'a phone face down', 'a baby monitor', 'a hospital pump', "a boy's night light", 'a shop alarm', 'someone typing, then not', 'a freezer, humming', 'a landing light', 'a till, closed', 'traffic lights, no cars', 'a boiler, lighting', 'a game, paused', 'a front door camera', 'a radio, talking', 'an oxygen machine', 'a school register', 'a dog on a camera', 'an alarm for six', 'a bath running', 'the last bus', 'a bakery oven', 'a stairlift, halfway', 'two toothbrushes, charging', 'a call to nobody', 'an insulin fridge', 'a birthday, tomorrow', 'a cat flap'];
const COAST = ['a lighthouse', 'a night train', 'a ferry, turning', 'a signal box', 'an ambulance, waiting', 'a call, unanswered', 'a wind farm', 'a ward, sleeping', 'a tide gauge', 'a lorry, parked up', 'two people, not speaking', 'a control room', 'a lifeboat phone', 'a dam, holding', 'a song, half played', 'a message, unsent', 'a midwife, driving', 'a cash machine', 'a newsreader, waiting', 'a pumping station', 'a farm, awake', 'a ventilator', 'a pub, stacking chairs', 'a satnav, recalculating', 'a prison door', 'an organ donor list', 'a caravan, one heater', 'a hotel, half empty', 'a police radio', 'a fish market, opening', 'a wrong turning', 'a museum, sensors on', 'a care home', 'a lost phone, ringing', 'a cot, warm'];
const WORLD = ['a heart monitor', 'a runway, lit', 'a wedding, live', 'a grain ship', 'a newborn, weighed', 'morning, somewhere', 'a goodnight', 'someone saying sorry', 'a lift, between floors', 'a school, starting', 'a power station', 'a prayer, streamed', 'a wrong number', 'an exam, begun', 'a photograph of rain', 'a last bus', 'a search for symptoms', 'a taxi, waiting', 'a grandmother, waving', 'a love letter, draft', 'a satellite phone', 'a football score', 'a lesson in English', 'a bank, balancing', 'a dentist, closed', 'a proof, unfinished', 'a lullaby, on repeat', 'a missing person', 'a recipe for bread', 'an oxygen tent', 'a joke, forwarded', 'a door code', 'a tremor, recorded', 'a child, counting', 'a queue for water', 'an oil rig', 'a pharmacy, open late', 'a telescope, listening', 'a visa, refused', 'a rice cooker', 'a surgeon, scrubbing', 'a bride, scrolling', 'an election, close', 'a tram depot', 'a night market', 'a name for a baby', 'a bus, broken down', 'somebody practising piano', 'a dam, humming', 'a vaccine fridge', 'a flight, delayed', 'a border camera', 'a farmer, checking rain', 'a karaoke room', 'an old password', 'a glacier, measured', 'a clinic, one nurse', 'a diary, locked', 'a train, on time', 'a phone in rice', 'an empty stadium', 'a mother, on hold', 'a lighthouse', 'a stock price, falling', 'a dating profile', 'a soldier, calling home', 'a greenhouse, lit', 'a street with music'];
const AFTER = { 'a hospital pump': 'it has stopped', 'an oxygen machine': 'it has stopped', 'a baby monitor': 'no sound', 'a heart monitor': 'a flat line', "a boy's night light": 'dark. He woke', 'a runway, lit': 'dark', 'an oxygen tent': 'no sound', 'a lighthouse': 'dark', 'an insulin fridge': 'warming', 'a kitchen light': 'dark' };
const LOG = [0, Math.log(9), Math.log(9 * 26), Math.log(9 * 26 * 40), Math.log(9 * 26 * 40 * 9.1)], logAt = (z) => (z >= 4 ? LOG[4] + (z - 4) * 1.1 : LOG[Math.floor(z)] + (LOG[Math.floor(z) + 1] - LOG[Math.floor(z)]) * (z - Math.floor(z)));
const TILT = [0.5, 0.86, 0.72, 0.36, 0], SCALE = [0, 2, 4, 5, 7, 9], NOTE = (n) => 220 * Math.pow(2, (SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

const VERT = `uniform float uAlpha,uDpr,uPulse,uDim,uT,uGlobe,uRise; uniform int uN; uniform vec4 uSpot[${SPOTS}]; uniform vec3 uAct[${SPOTS}]; uniform vec3 uInk,uHi,uAcc; uniform vec3 uCam;
  attribute vec4 data; varying vec3 vC;
  void main(){ vec3 p=position; float dark=0.,lit=0.;
    for(int i=0;i<${SPOTS};i++){ if(i>=uN) break; vec3 d=uSpot[i].xyz-p; float q=1.-smoothstep(.15,1.,length(d)/uSpot[i].w); dark=max(dark,(1.-smoothstep(.5,1.,length(d)/uSpot[i].w))*uAct[i].x); p+=d*q*uAct[i].y*.86; lit=max(lit,q*uAct[i].z); }
    vec4 w=modelMatrix*vec4(p,1.); float f=1.; if(uGlobe>.5){ vec3 n=normalize(mat3(modelMatrix)*p); float c=dot(n,normalize(uCam-w.xyz)); f=mix(.055,1.,smoothstep(-.04,.3,c)); }
    float tw=1.-.32*data.y*(.5+.5*sin(uT*(.5+data.w*1.7)+data.w*40.)); float b=data.z*tw*(1.-dark*.97)*(1.+lit*.9);
    float lamp=mix(.24,1.,data.y); b=b*uDim+uPulse*lamp*(.35+data.z);
    vC=mix(mix(uInk,uHi,.35),uAcc,data.y)*b*f*uAlpha; gl_Position=projectionMatrix*viewMatrix*w; gl_PointSize=clamp((data.x*(1.+.5*lit*data.y)+uPulse*data.y*1.3)*uRise,.9,6.)*uDpr*1.35; }`;
const FRAG = `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*3.2)*(1.-smoothstep(.8,1.,r)); gl_FragColor=vec4(vC*a*1.25,1.); }`;

export default (api) => {
  const { audio, look } = api, tone = (o) => audio.tone(o), sfx = (n, o) => audio.sfx('reach:' + n, o), rnd = rng((Date.now() % 1e6) | 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.02, 60), view = { scene, camera, key: 'reach' }, point = createPoint(); scene.add(point.mesh);
  const glowA = glowSprite(255, 222, 176), glowB = glowSprite(255, 250, 240), col = (s) => new THREE.Color().setStyle(s, THREE.LinearSRGBColorSpace);
  const spotV = Array.from({ length: SPOTS }, () => new THREE.Vector4(0, 0, 0, 1)), shared = { uDpr: { value: 1 }, uPulse: { value: 0 }, uDim: { value: 1 }, uT: { value: 0 }, uInk: { value: col(look.ink) }, uHi: { value: col(look.hi) }, uAcc: { value: col(look.accent) }, uCam: { value: camera.position } };
  const LV = [null]; // levels 1..4: { k, nodes, links, near, mesh, u, spots, x, y, vis }
  let dead = false, finish, t = 0, z = 0, zoom = null, lvl = 1, lt = 0, phase = 'point', pt = 0, line = 0, grab = false, coarse = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
  let lon0 = HOME[0], lat0 = HOME[1], vLon = 0, vLat = 0, dim = 1, pulse = 0;
  const seed = rng(4117), shuffle = (a) => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const jobs = [[1, building(seed)], [2, town(seed, shuffle(TOWN))], [3, coast(seed, shuffle(COAST))], [4, world(seed, shuffle(WORLD))]];
  function ready(k, o) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.position, 3)); g.setAttribute('data', new THREE.BufferAttribute(o.data, 4));
    const u = { ...shared, uAlpha: { value: 0 }, uGlobe: { value: k === 4 ? 1 : 0 }, uRise: { value: 1 }, uN: { value: 0 }, uSpot: { value: spotV.map((v) => v.clone()) }, uAct: { value: spotV.map(() => new THREE.Vector3()) } };
    const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; scene.add(mesh);
    const nodes = o.nodes.map((n, i) => ({ i, h: n.h, p: [...n.h], trace: n.trace, seen: i ? 0 : 1, been: !i, lit: 0, litW: 0, took: 0, tookW: 0, into: -1, size: 1, flick: 0, ask: 0, x: 0, y: 0, f: 1, ring: 0, want: 0 })), near = nodes.map(() => []);
    o.links.forEach((l, i) => { l.i = i; l.hot = 0; l.warm = 0; l.cut = 0; l.grow = 0; l.bow = (seed() - 0.5) * 0.22; near[l.a].push(l); near[l.b].push(l); }); LV[k] = { k, nodes, want: null, links: o.links, near, mesh, u, spots: [], s: 1, vis: 0, reached: 0 };
  }
  function build(ms) { const a = performance.now(); while (jobs.length && performance.now() - a < ms) { const [k, g] = jobs[0], r = g.next(); if (r.done) { ready(k, r.value); jobs.shift(); } } }

  // ---- where things are on the screen
  const M = new Float64Array(9), VP = new THREE.Matrix4(), ray = new THREE.Vector3(), out = { x: 0, y: 0, f: 1 };
  function frameCamera() {
    const a = api.w / api.h, k = clamp(z, 0, 4), i = Math.min(3, Math.floor(k)), e = k - i, tilt = TILT[i] + (TILT[i + 1] - TILT[i]) * e, q = ease(clamp(z - 3)), wide = Math.min(1, a * (1.42 - 0.42 * q - 0.34 * ease(1 - Math.abs(z - 1)))), up = 0.3 * ease(1 - Math.abs(z - 1)), dist = (1.1 + 0.12 * q + 0.24 * up / 0.3) / Math.tan(17 * rad) / wide;
    camera.aspect = a; camera.position.set(0, up - Math.sin(tilt) * dist, Math.cos(tilt) * dist - q + up); camera.up.set(0, 1, 0); camera.lookAt(0, up, up - q); camera.setViewOffset(api.w, api.h, 0, api.h * (0.04 - 0.02 * q), api.w, api.h); camera.updateMatrixWorld(); VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const cl = Math.cos(lon0 * rad), sl = Math.sin(lon0 * rad), cp = Math.cos(lat0 * rad), sp = Math.sin(lat0 * rad); M[0] = cl; M[1] = 0; M[2] = -sl; M[3] = -sp * sl; M[4] = cp; M[5] = -sp * cl; M[6] = cp * sl; M[7] = sp; M[8] = cp * cl;
    const L0 = logAt(z); for (let j = 1; j <= 4; j++) { const L = LV[j]; if (!L) continue; const d = j - z; L.s = Math.exp(LOG[j] - L0); L.vis = d > 0 ? 1 - ease((d - 0.25) / 0.6) : 1 - ease((-d - 0.12) / 0.62); if (j === 1 && z < 1) L.vis = ease((z - 0.2) / 0.6); if (j === 4 && z >= 4) L.vis = 1; L.mesh.visible = L.vis > 0.004; if (!L.mesh.visible) continue; L.u.uAlpha.value = L.vis * [0, 2.1, 1.55, 1.1, 1][j]; const s = L.s, m = L.mesh.matrix; if (j === 4) m.set(s * M[0], s * M[1], s * M[2], 0, s * M[3], s * M[4], s * M[5], 0, s * M[6], s * M[7], s * M[8], -s, 0, 0, 0, 1); else m.makeScale(s, s, s); L.mesh.matrixWorld.copy(m); }
  }
  function toScreen(L, x, y, w) {
    const s = L.s; let X = x, Y = y, Z = w, f = 1; if (L.k === 4) { X = M[0] * x + M[1] * y + M[2] * w; Y = M[3] * x + M[4] * y + M[5] * w; Z = M[6] * x + M[7] * y + M[8] * w; const n = Math.hypot(X, Y, Z), cx = camera.position.x - X * s, cy = camera.position.y - Y * s, cz = camera.position.z - (Z - 1) * s; f = clamp(((X * cx + Y * cy + Z * cz) / (n * Math.hypot(cx, cy, cz)) + 0.02) / 0.2); Z -= 1; }
    X *= s; Y *= s; Z *= s; const e = VP.elements, q = e[3] * X + e[7] * Y + e[11] * Z + e[15]; if (q < 0.03) { out.f = 0; out.x = -9999; out.y = -9999; return out; } out.x = ((e[0] * X + e[4] * Y + e[8] * Z + e[12]) / q + 1) * 0.5 * api.w; out.y = (1 - (e[1] * X + e[5] * Y + e[9] * Z + e[13]) / q) * 0.5 * api.h; out.f = f; return out;
  }
  function fromScreen(L, x, y, h) { // the place on this level's ground under the pointer, or null
    ray.set(x / api.w * 2 - 1, 1 - y / api.h * 2, 0.5).unproject(camera).sub(camera.position).normalize(); const c = camera.position, s = L.s; if (L.k !== 4) { const d = (h * s - c.z) / ray.z; return d > 0 ? [(c.x + ray.x * d) / s, (c.y + ray.y * d) / s, h] : null; }
    const oz = c.z + s, b = c.x * ray.x + c.y * ray.y + oz * ray.z, q = b * b - (c.x * c.x + c.y * c.y + oz * oz - s * s); if (q < 0) return null; const d = -b - Math.sqrt(q), X = (c.x + ray.x * d) / s, Y = (c.y + ray.y * d) / s, Z = (oz + ray.z * d) / s; return [M[0] * X + M[3] * Y + M[6] * Z, M[1] * X + M[4] * Y + M[7] * Z, M[2] * X + M[5] * Y + M[8] * Z];
  }
  const P3 = [0, 0, 0];
  function along(L, l, k, back) { // a place on a link
    if (back) k = 1 - k; const a = L.nodes[l.a].p, b = L.nodes[l.b].p; if (L.k === 1) { const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), dz = Math.abs(b[2] - a[2]), d = (dx + dy + dz) * k; const u = Math.min(d, dx) / (dx || 1), v = clamp(d - dx, 0, dy) / (dy || 1), w = clamp(d - dx - dy, 0, dz) / (dz || 1); P3[0] = a[0] + (b[0] - a[0]) * u; P3[1] = a[1] + (b[1] - a[1]) * v; P3[2] = a[2] + (b[2] - a[2]) * w; return P3; }
    if (L.k === 4) { const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), th = Math.acos(c), S = Math.sin(th); let u = 1 - k, v = k; if (S > 1e-4) { u = Math.sin((1 - k) * th) / S; v = Math.sin(k * th) / S; } const h = 1.002 + Math.sin(Math.PI * k) * Math.min(0.16, th * 0.13); for (let i = 0; i < 3; i++) P3[i] = (a[i] * u + b[i] * v) * h; return P3; }
    const bow = L.k === 3 ? Math.sin(Math.PI * k) * l.bow : 0; P3[0] = a[0] + (b[0] - a[0]) * k - (b[1] - a[1]) * bow; P3[1] = a[1] + (b[1] - a[1]) * k + (b[0] - a[0]) * bow; P3[2] = a[2] + (b[2] - a[2]) * k; return P3;
  }

  // ---- roads. The cheapest way from a to b that is not cut
  const real = (L, i) => { let n = 0; while (L.nodes[i].into >= 0 && n++ < 20) i = L.nodes[i].into; return i; };
  function route(L, a, b, loose = 0) {
    const n = L.nodes.length, d = new Float64Array(n).fill(1e9), via = new Array(n).fill(null), done = new Uint8Array(n); d[a] = 0;
    for (;;) { let u = -1, best = 1e9; for (let i = 0; i < n; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; } if (u < 0) return null; if (u === b) break; done[u] = 1; for (const l of L.near[u]) { if (l.cut) continue; const o = l.a === u ? l.b : l.a, c = best + (l.len + 0.05) * (1 + loose * rnd()); if (c < d[o]) { d[o] = c; via[o] = l; } } }
    const r = []; for (let i = b; i !== a;) { const l = via[i]; r.unshift({ l, back: l.b !== i }); i = l.a === i ? l.b : l.a; } return r;
  }
  const packs = []; for (let i = 0; i < 90; i++) packs.push({ on: false });
  function send(L, a, b, { loose = 0, delay = 0, secs = 0.5, done, back = false, big = 1 } = {}) { const r = route(L, a, b, loose), p = packs.find((q) => !q.on); if (!p || !r || !r.length) { if (done) setTimeout(() => !dead && done(), 60); return; } Object.assign(p, { on: true, L, r, i: 0, k: 0, wait: delay, sp: r.length / Math.max(0.12, Math.min(secs, r.length * 0.11)), done, big, back }); }

  // ---- the end of the line: you
  const tip = { at: 0, path: [], hop: 0, l: null, back: false, x: 0, y: 0, fx: 0, fy: 0, seen: 0 }, hand = { x: 0, y: 0, on: false, touch: false, key: false, idle: 0, press: null }, tally = { open: 0, grip: 0, together: 0, pass: 0, places: 0 };
  let main = [], mainT = 0; const traces = [], used = new Set();
  const pan = (x) => clamp(x / api.w * 2 - 1, -0.8, 0.8), weight = () => (lvl === 1 ? 0.3 : 1);
  function whisper(n, text, long) { if (!text || traces.length > 7) return; const w = text.length * 7.8 + 24; let x = clamp(n.x, w / 2 + 8, api.w - w / 2 - 8), y = n.y - 22; if (y < 90 || (y < api.h * 0.2 && Math.abs(x - api.w / 2) < 190 + w / 2)) y = n.y + 24; for (const q of traces) if (Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < 26 && q.t < q.d - 0.12) { if (!long) { n.want = 1; return; } q.t = Math.max(q.t, q.d - 0.1); } n.want = 0; traces.push({ text, x, y, n, w, t: 0, d: long ? 2 : 1.5, dy: y - n.y, dx: x - n.x }); }
  function reach(L, i, by) { // arriving somewhere
    const n = L.nodes[i]; n.flick = 1; if (!n.been) { n.been = true; L.reached++; tally.places++; if (by !== 'act' && i) tally.pass += weight(); if (used.has(n.trace)) n.trace = [0, 0, TOWN, COAST, WORLD][lvl]?.find?.((x) => !used.has(x)); used.add(n.trace); whisper(n, n.trace); } else if (n.want && !n.lit) whisper(n, n.trace);
    for (const l of L.near[i]) L.nodes[l.a === i ? l.b : l.a].seen = Math.max(L.nodes[l.a === i ? l.b : l.a].seen, 0.01);
    const x = pan(n.x); sfx('hop', { pan: x, vol: 0.5 }); tone({ freq: NOTE(8 + (i * 7) % 11) * (lvl > 2 ? 1 : 0.75), dur: 0.012, vol: 0.028, attack: 0.003, release: 0.12, pan: x, hall: 0.25 });
  }
  function go(L, i) { if (i === tip.at && !tip.l) return; const from = tip.l ? (tip.back ? tip.l.a : tip.l.b) : tip.at, r = route(L, real(L, from), i); if (r) tip.path = r; }
  function nearest(L, x, y, r, any) { let b = -1, d = r; for (const n of L.nodes) { if (n.into >= 0 || n.f < 0.5 || (!any && n.took > 0.9)) continue; const q = Math.hypot(n.x - x, n.y - y); if (q < d) { d = q; b = n.i; } } return b; }
  function spot(L, n, r) { let s = L.spots.find((q) => q.n === n); if (!s) { s = { n, r, dark: 0, pull: 0, lit: 0 }; L.spots.push(s); if (L.spots.length > SPOTS) L.spots.splice(L.spots.findIndex((q) => q !== s), 1); } s.r = Math.max(s.r, r); return s; }
  const R = () => [0, 0.4, 0.3, 0.31, 0.25][lvl];

  // open
  function lightUp(L, n) {
    if (n.took > 0.9) { n.took = n.tookW = 0; const s = spot(L, n, R()); s.dark = 0; } n.ring = 1; if (n.lit) { answer(L, n); return; } n.lit = 0.01; tally.open += weight(); reach(L, n.i, 'act'); let came = 0; const a = real(L, 0);
    tone({ freq: NOTE(5 + n.i % 5), dur: 0.03, vol: 0.06, attack: 0.004, release: 0.2, pan: pan(n.x) });
    for (let k = 0; k < 5; k++) send(L, a, n.i, { loose: k ? 1.6 : 0, delay: k * 0.055, secs: 0.42, done: () => { n.flick = Math.max(n.flick, 0.5); if (++came < 5) return; n.lit = 1; n.flick = 1.4; spot(L, n, R() * 0.9).lit = 1; sfx('light', { pan: pan(n.x) }); tone({ freq: NOTE(10 + n.i % 5), dur: 0.05, vol: 0.075, attack: 0.006, release: 1, pan: pan(n.x), hall: 0.4 }); if (n.trace && traces.every((q) => q.n !== n)) whisper(n, n.trace, true); n.ask = 0.55; } });
  }
  function answer(L, n) { n.flick = 1; send(L, n.i, real(L, 0), { secs: 0.7, back: true }); sfx('answer', { pan: pan(n.x) }); tone({ freq: NOTE(12 + n.i % 5), dur: 0.03, vol: 0.036, attack: 0.004, release: 0.5, pan: pan(n.x), hall: 0.4 }); }
  // grip
  function take(L, n, first) {
    if (n.tookW) return; n.tookW = 1; n.lit = n.litW = 0; tally.grip += (first ? 1 : 0.45) * weight(); n.been || (n.been = true, L.reached++, tally.places++); const s = spot(L, n, R() * (first ? 1.6 : 1.25)); s.dark = 1; s.lit = 0; whisper(n, AFTER[n.trace] || (first ? 'dark' : ''), true); for (let k = 0; k < 3; k++) send(L, n.i, real(L, 0), { delay: k * 0.09, secs: 0.6, back: true, loose: 0 });
    sfx('take', { vol: 1.4, pan: pan(n.x) }); for (const l of L.near[n.i]) L.nodes[l.a === n.i ? l.b : l.a].seen ||= 0.01;
  }
  // together
  function merge(L, n, m) { if (m.into >= 0 || m === n || !m.i) return; m.into = n.i; n.size += m.size; n.flick = 1.2; tally.together += 0.7 * weight(); m.been || (m.been = true, L.reached++, tally.places++); whisper(n, m.trace, false); const s = spot(L, n, R() * Math.min(1.9, 1 + n.size * 0.09)); s.lit = 0.8; sfx('merge', { pan: pan(n.x) }); tone({ freq: NOTE(5 + Math.min(12, Math.round(n.size))), dur: 0.05, vol: 0.09, attack: 0.01, release: 1.1, pan: pan(n.x), hall: 0.5 }); for (const l of L.near[m.i]) { L.near[n.i].includes(l) || L.near[n.i].push(l); } for (const l of L.near[m.i]) { if (l.a === m.i) l.a = n.i; if (l.b === m.i) l.b = n.i; } L.near[m.i] = []; L.near[n.i] = L.near[n.i].filter((l) => l.a !== l.b); if (tip.at === m.i) { tip.at = n.i; tip.path = []; tip.l = null; } main = []; mainT = 0; for (const p of packs) if (p.on && p.L === L) { p.on = false; p.done?.(); } }

  // ---- the hand
  let drone = null; const endDrone = () => { drone?.stop(); drone = null; };
  function press(i, x, y, key) { const L = LV[lvl]; if (hand.press) return; hand.press = { n: i >= 0 ? L.nodes[i] : null, L, t: 0, x, y, mode: i >= 0 ? 'wait' : 'sweep', key, spread: 0, merged: 0 }; if (i >= 0) { const n = L.nodes[i]; n.ring = 1; n.flick = 1; go(L, i); tone({ freq: NOTE(5 + i % 5), dur: 0.01, vol: 0.05, attack: 0.002, release: 0.07, pan: pan(n.x), room: 0 }); } }
  function release() {
    const p = hand.press; hand.press = null; endDrone(); if (!p || !p.n) return; const { n, L } = p; if (p.L !== LV[lvl]) return;
    if (p.mode === 'wait') { lightUp(L, n); done.press = 1; } else if (p.mode === 'grip') { if (!n.tookW) { n.took = 0; const s = L.spots.find((q) => q.n === n); if (s) s.dark = 0; } } else if (p.mode === 'pull') { if (!p.merged) n.home = 1; }
  }
  const done = { move: 0, press: 0, hold: 0, pull: 0 }, live = () => phase === 'out' || phase === 'flood';
  api.on('move', (e) => { hand.x = e.x; hand.y = e.y; hand.on = true; hand.key = false; hand.touch = e.touch; hand.idle = 0; const p = hand.press; if (p && !p.key && (p.mode === 'wait' || slow(p)) && Math.hypot(e.x - p.x, e.y - p.y) > (e.touch ? 14 : 10)) { if (p.n.i && (!e.touch || p.t > 0.15)) startPull(p); else p.mode = 'sweep'; } });
  api.on('down', (e) => { hand.x = e.x; hand.y = e.y; hand.on = true; hand.key = false; hand.touch = e.touch; hand.idle = 0; grab = true; if (!live() || zoom) return; const i = nearest(LV[lvl], e.x, e.y, e.touch ? 34 : 26, true); press(i > 0 ? i : -1, e.x, e.y, false); });
  api.on('up', (e) => { grab = false; if (e.lost || !hand.press?.key) release(); if (e.touch) hand.on = false; });
  function slow(p) { return p.mode === 'grip' && p.n.i && !p.n.tookW; } // held a moment first, and then pulled: it is still a pull until the place has gone dark
  function startPull(p) { p.mode = 'pull'; p.n.home = 0; const n = p.n; if (n.took) { n.took = n.tookW = 0; spot(p.L, n, R()).dark = 0; } sfx('pull', { pan: pan(n.x) }); endDrone(); drone = tone({ freq: 146.8, vol: 0.05, attack: 0.2, release: 0.3, type: 'triangle', hall: 0.3 }); }
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  api.on('key', (e) => { hand.idle = 0; hand.key = true; if (phase === 'point') { grab = true; return; } if (!live() || zoom) return; const L = LV[lvl], c = L.nodes[tip.at], d = DIR[e.key];
    if (d) { let b = -1, best = 1e9; if (!hand.press) for (const n of lvl > 1 || hint > 3 ? need(L) : hint ? [] : lesson) { if (n === c || n.been || n.f < 0.4) continue; const x = n.x - c.x, y = n.y - c.y, q = Math.hypot(x, y), g = (x * d[0] + y * d[1]) / (q || 1), v = q * (2 - g); if (g > 0.4 && v < best) { best = v; b = n.i; } }   /* an arrow goes to the next ring that way, and if there is none, to the next place */
      if (b < 0) for (const n of L.nodes) { if (n === c || n.into >= 0 || n.f < 0.4) continue; const x = n.x - c.x, y = n.y - c.y, q = Math.hypot(x, y), g = (x * d[0] + y * d[1]) / (q || 1); if (g < 0.55) continue; const v = q * (2 - g); if (v < best) { best = v; b = n.i; } } if (b < 0) return; const p = hand.press; if (p?.key && p.n?.i && b) { if (p.mode === 'wait' || slow(p)) startPull(p); if (p.mode === 'pull') { p.to = L.nodes[b]; p.merged++; } return; } go(L, b); done.move++; }
    else if (e.key === ' ' || e.key === 'Enter') press(tip.at || -1, c.x, c.y, true); });
  api.on('keyup', (e) => { grab = false; if ((e.key === ' ' || e.key === 'Enter') && hand.press?.key) release(); });

  // ---- somebody is cutting cables
  function cut(L) { const c = main.filter((s) => !s.l.cut && s.l.hot > 0.3); if (c.length < 2) return false; for (const s of [c[c.length >> 1], ...c]) { s.l.cut = 0.001; const ok = reachable(L); if (ok.has(tip.at) && (L.want || []).every((n) => n.into >= 0 || ok.has(n.i))) { const l = s.l; toScreen(L, ...along(L, l, 0.5, false)); const x = pan(out.x); L.cuts = (L.cuts || 0) + 1; sfx('cut', { vol: 1.3, pan: x }); if (!cut.told) { cut.told = true; whisper({ x: out.x, y: out.y, trace: '' }, 'somebody pulls a cable', true); } mainT = -0.65; main = []; return true; } s.l.cut = 0; } return false; }

  // ---- the rings. Every height has a few places that are wanted. An empty ring is a place not reached yet; when there are none left, the view climbs.
  const WANT = [0, 14, 15, 15, 18]; let lesson = [], pair = null, doneT = 0, restT = 0;
  const inside = (n) => n.f > 0.5 && n.x > 22 && n.x < api.w - 22 && n.y > (api.h < 500 ? 60 : 112) && n.y < api.h - 34, need = (L) => (L.want || []).filter((n) => !n.been && n.into < 0 && (L.k === 4 || inside(n)));
  const spread = (L, from, n, gap = 0) => { const got = []; const d2 = (a, b) => (L.k === 4 ? Math.hypot(a.h[0] - b.h[0], a.h[1] - b.h[1], a.h[2] - b.h[2]) : Math.hypot(a.x - b.x, a.y - b.y)); while (got.length < n) { let b = null, bd = gap; for (const m of from) { if (got.includes(m)) continue; let d = d2(m, L.nodes[0]); for (const g of got) d = Math.min(d, d2(m, g)); if (d > bd) { bd = d; b = m; } } if (!b) break; got.push(b); } return got; };
  const reachable = (L) => { const seen = new Set([real(L, 0)]), q = [...seen]; while (q.length) { const i = q.pop(); for (const l of L.near[i]) { if (l.cut) continue; const o = l.a === i ? l.b : l.a; if (!seen.has(o)) { seen.add(o); q.push(o); } } } return seen; };
  const choose = (L) => { const ok = reachable(L), o = L.nodes[0].h; L.want = spread(L, L.nodes.filter((n) => n.i && ok.has(n.i) && (L.k === 4 ? Math.abs(n.h[1]) < 0.86 && n.h[0] * o[0] + n.h[1] * o[1] + n.h[2] * o[2] > -0.1 : inside(n))), WANT[L.k], L.k === 4 ? 0.05 : 8); };
  const near2 = (L, a) => L.nodes.filter((m) => m !== a && m.i && m.into < 0 && !m.tookW && inside(m)).map((m) => [Math.hypot(m.x - a.x, m.y - a.y), m]).filter(([d]) => d > 44).sort((a, b) => a[0] - b[0])[0];
  function lessonFor(L, k) { // which rings to show for each of the first four things
    pair = null; const fresh = L.nodes.filter((n) => n.i && n.into < 0 && !n.tookW && !n.lit && inside(n)), un = fresh.filter((n) => !n.been); if (k === 0) return spread(L, un, 3, 60); const pool = un.length ? un : fresh;
    if (k < 3) return spread(L, pool, 1); let best = null; for (const a of pool) { const m = near2(L, a); if (m && (!best || m[0] < best[0])) best = [m[0], a, m[1]]; } if (best) pair = [best[1], best[2]]; return pair || spread(L, pool, 1); }

  // ---- the climb
  function climb(k) { release(); lvl = k; lt = 0; tip.at = 0; tip.path = []; tip.l = null; main = []; mainT = 0; packs.forEach((p) => { p.on = false; }); zoom = { a: z, b: k, t: 0, s: k === 1 ? 4.2 : 4.4, calm: less(api) }; if (zoom.calm) zoom.s = 2.4; api.hint(null); sfx('rise'); const f = [0, 55, 73.4, 82.4, 110][k]; for (const [m, v] of [[1, 0.12], [1.5, 0.07], [2, 0.06], [3, 0.03]]) { const o = tone({ freq: f * m, dur: 3.4, vol: v, attack: 1.9, release: 1.6, hall: 0.5, glide: 3.6 }); o.set({ freq: f * m * (m === 1.5 ? 1.335 * 1.5 / 1.5 : 1.335) }); } }
  const bed = [110, 165, 247, 330].map((f, i) => tone({ freq: f, vol: 0.0001, attack: 1, release: 0.05, pan: (i - 1.5) * 0.3, hall: 0.3 })); let bedT = 0;
  const MAX = [0, 150, 70, 70, 80], HINT = [['Move to the rings.', 'Drag from the light to the rings.', 'Arrow keys. Go to the rings.', () => lesson.every((n) => n.been)], ['Click the ring.', 'Tap the ring.', 'Go to the ring. Press Space.', () => done.press], ['Hold the ring until it goes dark.', 'Hold the ring until it goes dark.', 'Hold Space until it goes dark.', () => done.hold], ['Drag one ring onto the other.', 'Hold one ring. Drag it onto the other.', 'Hold Space and press an arrow.', () => done.pull]]; let hint = -1, hintT = 0, shown = '';
  const way = () => (hand.key ? 2 : hand.touch || (coarse && !hand.on) ? 1 : 0);
  const say = (s) => { if (s !== shown) { shown = s; api.hint(s || null); } };
  const how = () => { const acts = tally.open + tally.grip + tally.together; if (acts < Math.max(2.2, tally.pass * 0.13)) return 'quiet'; const x = [['open', tally.open], ['grip', tally.grip * 1.2], ['together', tally.together * 1.15]].sort((a, b) => b[1] - a[1]); return x[0][0]; };
  const FX = { quiet: { open: -0.5, will: 0.6 }, grip: { will: 1, care: -0.8 }, open: { open: 1 }, together: { bond: 1 } }, result = (h) => ({ how: h, places: tally.places, fx: FX[h] });
  let fin = null;

  function update(dt) {
    t += dt; pt += dt; build(phase === 'point' ? 7 : 4); shared.uT.value = t; shared.uDpr.value = api.stage.dpr; hand.idle += dt;
    if (phase === 'point') { // one point, and a line that goes the way you ask it to
      const on = (grab || pt > 40) && pt > 1.2; if (on && !line) { sfx('line'); tone({ freq: 220, dur: 2.6, vol: 0.06, attack: 0.6, release: 1.4, hall: 0.5 }); } line = clamp(line + dt * (on ? 0.42 : line < 1 ? -0.12 : 0)); if (pt > 1.4) say(hand.key ? 'Hold Space. Reach the end of the line.' : 'Press and hold. Reach the end of the line.'); if (line >= 1 && LV[1]) { say(''); phase = 'out'; LV[1].nodes[1].seen = 0.01; climb(1); }
    }
    if (zoom) { zoom.t += dt; const k = zoom.t / zoom.s; if (k >= 1 || !LV[zoom.b]) { if (k >= 1 && LV[zoom.b]) { z = zoom.b; zoom = null; hand.idle = 0; } else zoom.t = Math.min(zoom.t, zoom.s * 0.55); } if (zoom) z = zoom.calm ? (k < 0.5 || !LV[zoom.b] ? zoom.a : zoom.b) : zoom.a + (zoom.b - zoom.a) * ease(k); }   // with less motion there is no flight: it goes dark and comes back further out
    if (phase === 'flood' || phase === 'still' || phase === 'pulse') z = Math.min(4.16, z + dt * 0.013);
    // the world turns towards your hand
    if (lvl === 4 && z > 3.6) { let ax = 0, ay = 0; const c = LV[4].nodes[tip.at], rr = Math.min(api.w, api.h) * 0.42; if (hand.on && !hand.key && (!hand.press || hand.press.mode === 'sweep')) { const x = (hand.x - api.w / 2) / rr, y = (hand.y - api.h / 2) / rr, d = Math.hypot(x, y); if (d > 0.42 && d < 1.7) { ax = x * 26 * Math.min(1, (d - 0.42) * 2.4); ay = -y * 18 * Math.min(1, (d - 0.42) * 2.4); } } else if (hand.key && c.f > 0) { ax = (c.x - api.w / 2) / rr * 34; ay = -(c.y - api.h / 2) / rr * 26; } const L4 = LV[4], rest4 = live() && L4.want && (!hand.on || hand.idle > 1.5 || !need(L4).some((n) => n.f > 0.5)) && !hand.press ? need(L4) : []; if (rest4.length && !rest4.some((n) => n.f > 0.8)) { let b = null, bd = 9; for (const n of rest4) { const X = M[0] * n.p[0] + M[1] * n.p[1] + M[2] * n.p[2], Y = M[3] * n.p[0] + M[4] * n.p[1] + M[5] * n.p[2], Z = M[6] * n.p[0] + M[7] * n.p[1] + M[8] * n.p[2], a = Math.atan2(X, Z); if (Math.abs(a) < bd) { bd = Math.abs(a); b = [a, Y]; } } ax = clamp(b[0] * 2, -1, 1) * 40; ay = b[1] * 24; } if (phase === 'flood') { let q = (HOME[0] + 25 - lon0) % 360; if (q > 180) q -= 360; if (q < -180) q += 360; ax = clamp(q, -45, 45) + 3; ay = clamp(30 - lat0, -20, 20); } else if (!live()) { ax = 3; ay = 0; } else if (Math.abs(ax) + Math.abs(ay) < 0.5 && !hand.press) ax = 2.2; const e = 1 - Math.exp(-dt * 2.6); vLon += (ax - vLon) * e; vLat += (ay - vLat) * e; lon0 += vLon * dt; lat0 = clamp(lat0 + vLat * dt, -48, 62); }
    frameCamera(); const L = LV[lvl]; if (!L) return; if (lvl === 4) for (const n of L.nodes) { const q = Math.hypot(n.p[0], n.p[1], n.p[2]) || 1; n.p[0] /= q; n.p[1] /= q; n.p[2] /= q; }
    for (const n of L.nodes) { if (n.into >= 0) { const m = L.nodes[real(L, n.i)]; for (let i = 0; i < 3; i++) n.p[i] += (m.p[i] - n.p[i]) * (1 - Math.exp(-dt * 14)); } else if (n.home) for (let i = 0; i < 3; i++) n.p[i] += (n.h[i] - n.p[i]) * (1 - Math.exp(-dt * 6)); toScreen(L, n.p[0], n.p[1], n.p[2]); n.x = out.x; n.y = out.y; n.f = out.f; if (n.seen) n.seen = Math.min(1, n.seen + dt * 1.6); n.litW += ((n.lit === 1 ? 1 : 0) - n.litW) * (1 - Math.exp(-dt * 7)); n.flick = Math.max(0, n.flick - dt * 1.7); n.ring = Math.max(0, n.ring - dt * 2.2); if (n.ask > 0 && (n.ask -= dt) <= 0) { answer(L, n); n.ask = phase === 'out' ? 4 + rnd() * 7 : 0; } }
    // travelling
    if (live() && !zoom) {
      if (!hand.press || hand.press.mode === 'sweep') { if (hand.on && !hand.key) { const i = nearest(L, hand.x, hand.y, Math.min(api.w, api.h) * (lvl === 4 ? 0.11 : 0.17), true); if (i >= 0 && i !== tip.goal) { tip.goal = i; if (i) done.move++; go(L, i); } } }
      const todo = lvl > 1 || hint > 3 ? need(L) : lesson.filter((n) => !n.been); restT = todo.length && todo.length <= 2 && lvl > 1 ? restT + dt : 0;
      if ((hand.idle > 8 || restT > 7) && todo.length && !tip.path.length && !tip.l) { if ((tip.rest = (tip.rest || 0) - dt) < 0) { tip.rest = 1.1; go(L, todo.sort((a, b) => Math.hypot(a.x - tip.x, a.y - tip.y) - Math.hypot(b.x - tip.x, b.y - tip.y))[0].i); restT = Math.min(restT, 6); } }
      else if (hand.idle > 8 && !tip.path.length && !tip.l && (tip.rest = (tip.rest || 0) - dt) < 0) { tip.rest = 1.1; const c = L.near[tip.at].filter((l) => !l.cut); if (c.length) { const l = c[Math.floor(rnd() * c.length)]; tip.path = [{ l, back: l.b === tip.at }]; } }
    }
    let left = dt * (9 + 2.4 * tip.path.length); while (left > 0) { if (!tip.l) { const s = tip.path.shift(); if (!s) break; if (s.l.cut) { tip.path = []; tip.goal = -1; break; } tip.l = s.l; tip.back = s.back; tip.hop = 0; } const m = Math.min(left, 1 - tip.hop); tip.hop += m; left -= m; tip.l.hot = 1; if (tip.hop >= 0.999) { tip.at = tip.back ? tip.l.a : tip.l.b; tip.l = null; reach(L, tip.at, 'pass'); mainT = Math.min(mainT, 0.02); } }
    if (tip.l) { const q = along(L, tip.l, tip.hop, tip.back); toScreen(L, q[0], q[1], q[2]); } else { const c = L.nodes[tip.at]; out.x = c.x; out.y = c.y; } tip.x = out.x; tip.y = out.y;
    // the road from home to you, always the best one there is
    mainT -= mainT > 0 ? dt : -dt; if (Math.abs(mainT) < dt * 1.5 || (mainT === 0)) { mainT = 0.3; const had = main.length, r = route(L, real(L, 0), tip.at) || []; if (!had && L.cuts && L.cuts !== L.told) { L.told = L.cuts; sfx('route'); tone({ freq: NOTE(9), dur: 0.05, vol: 0.05, release: 0.5, hall: 0.4 }); tone({ freq: NOTE(12), dur: 0.05, vol: 0.05, release: 0.7, hall: 0.4, when: (+audio.now?.() || 0) + 0.12 }); } main = r; }
    for (const s of main) s.l.hot = Math.max(s.l.hot, 0.72); for (const l of L.links) { l.hot = Math.max(0, l.hot - dt * (l.cut ? 1.4 : 0.55)); if (l.cut) l.cut = Math.min(1, l.cut + dt * 2.6); const a = L.nodes[l.a], b = L.nodes[l.b]; l.grow = Math.min(1, l.grow + (a.been || b.been ? dt * 2 : 0)); }
    if (main.length && !zoom && live() && (tip.beat = (tip.beat || 0) - dt) < 0) { tip.beat = 0.36; send(L, real(L, 0), tip.at, { loose: 0.35, secs: 1.1, big: 0.7 }); }
    for (const p of packs) if (p.on) { if (p.wait > 0) { p.wait -= dt; continue; } if (p.r[p.i].l.cut) { p.on = false; send(p.L, p.r[p.i].back ? p.r[p.i].l.b : p.r[p.i].l.a, real(p.L, p.r[p.r.length - 1].back ? p.r[p.r.length - 1].l.a : p.r[p.r.length - 1].l.b), { done: p.done, big: p.big, secs: 0.6 }); continue; } p.k += dt * p.sp; if (!p.back) p.r[p.i].l.hot = Math.max(p.r[p.i].l.hot, 0.3); while (p.k >= 1) { p.k -= 1; if (++p.i >= p.r.length) { p.on = false; p.done?.(); break; } } }
    // pressing
    const pr = hand.press; if (pr) { pr.t += dt; const n = pr.n; hand.idle = 0;
      if (pr.mode === 'wait' && pr.t > 0.42 && !zoom) { pr.mode = 'grip'; drone = tone({ freq: 196, vol: 0.085, attack: 0.25, release: 0.12, type: 'triangle', glide: 0.9, hall: 0.2 }); drone.set({ freq: 73.4 }); }
      if (pr.mode === 'grip') { if (!n.tookW) { n.took = Math.min(1, n.took + dt / 0.85); spot(L, n, R()).dark = n.took * 0.8; if (n.took >= 1) { take(L, n, true); done.hold = 1; pr.spread = 0.5; } } else if ((pr.spread -= dt) < 0) { pr.spread = lvl === 4 ? 0.24 : 0.4; let b = null, bd = 1e9; for (const m of L.nodes) if (m.i && !m.tookW && m.into < 0 && m.f > 0.3) { const d = Math.hypot(m.x - n.x, m.y - n.y); if (d < bd) { bd = d; b = m; } } if (b && bd < Math.min(api.w, api.h) * 0.36) { b.took = 1; take(L, b, false); } } }
      if (pr.mode === 'pull') { n.flick = Math.max(n.flick, 0.7); if (pr.key) { const m = pr.to; if (m) { let d = 0; for (let i = 0; i < 3; i++) { d += (m.p[i] - n.p[i]) ** 2; n.p[i] += (m.p[i] - n.p[i]) * (1 - Math.exp(-dt * 7)); } if (Math.sqrt(d) < 0.03 * R() / 0.2) { merge(L, n, m); done.pull = 1; pr.to = null; } } } else { const q = fromScreen(L, hand.x, hand.y, n.p[2]); if (q) for (let i = 0; i < 3; i++) n.p[i] += (q[i] - n.p[i]) * (1 - Math.exp(-dt * 16)); }
        const s = spot(L, n, R()); s.pull = Math.min(0.75, s.pull + dt * 1.2); const pullR = Math.min(api.w, api.h) * (lvl === 4 ? 0.1 : 0.15); if (!pr.key) for (const m of L.nodes) { if (m === n || !m.i || m.into >= 0 || m.f < 0.4) continue; const d = Math.hypot(m.x - n.x, m.y - n.y); if (d < 17) { merge(L, n, m); pr.merged++; done.pull = 1; } else if (d < pullR) { const k = (1 - d / pullR) * 7 * dt; m.home = 0; m.seen ||= 0.01; for (let i = 0; i < 3; i++) m.p[i] += (n.p[i] - m.p[i]) * k; } } drone?.set({ freq: 146.8 + 14 * Math.min(12, n.size) }); }
    }
    for (const n of L.nodes) if (!n.tookW && n.took > 0 && !(pr?.mode === 'grip' && pr.n === n)) n.took = Math.max(0, n.took - dt * 3);
    // what has been done to the points of the world
    let c = 0; for (const s of L.spots) { if (c >= SPOTS) break; const u = L.u.uSpot.value[c], a = L.u.uAct.value[c]; const e = 1 - Math.exp(-dt * 5); s.a = (s.a || 0) + (s.dark - (s.a || 0)) * e; s.b = (s.b || 0) + (s.pull - (s.b || 0)) * e; s.c = (s.c || 0) + (s.lit - (s.c || 0)) * e; u.set(s.n.p[0], s.n.p[1], s.n.p[2], s.r); a.set(s.a, s.b, s.c); c++; } L.u.uN.value = c;
    for (let i = traces.length; i--;) { const q = traces[i]; q.t += dt; if (q.t >= q.d || (zoom && q.t < q.d - 0.3 && (q.t = q.d - 0.3, false))) traces.splice(i, 1); else if (!q.free) for (let j = i; j--;) { const o = traces[j]; if (!o.free && Math.abs(o.n.x + o.dx - q.n.x - q.dx) < (o.w + q.w) / 2 && Math.abs(o.n.y + o.dy - q.n.y - q.dy) < 22) o.t = Math.max(o.t, o.d - 0.3); } }   // places move, and take their words with them: the older one gives way

    // ---- the story of the climb
    if (phase === 'out' && !zoom) { lt += dt;
      if (!L.want) choose(L); const free = lvl > 1 || hint > 3, todo = need(L), p = hand.press, still = !p || p.mode === 'sweep';
      if (!free) { if (hint < 0 || (hintT < 0 && (hintT += dt) >= 0)) { if (hint < 0) hint = 0; hintT = 0.001; done.move = done.press = done.hold = done.pull = 0; lesson = lessonFor(L, hint); } if (hintT > 0) { hintT += dt; const h = HINT[hint]; if ((h[3]() && still) || hintT > 45) { hint++; hintT = -0.9; lesson = []; pair = null; say(''); } else say(h[way()]); } }
      else say(todo.length && (lt < 7 || hintT < 0 || hand.idle > 5 || (lvl === 1 && todo.length > 3)) ? (hand.key ? 'Arrow keys. Reach every ring.' : 'Reach every ring.') : '');
      const when = [0, 1e9, 8, 5, 6][lvl]; if ((lt > when || (lvl > 1 && lt > 2 && todo.length < L.want.length * 0.75)) && (L.nextCut ??= 0) < lt) { L.nextCut = lt + (cut(L) ? [0, 0, 8, 6, 5][lvl] : 0.5); }
      doneT = free && !todo.length && L.want.length ? doneT + dt : 0; if (doneT && doneT === dt) { say(''); tone({ freq: NOTE(5), dur: 0.05, vol: 0.07, attack: 0.02, release: 1.6, hall: 0.6 }); for (const n of L.want) n.flick = 1.4; }
      if (doneT > 1.6 || lt > MAX[lvl]) if (still || lt > MAX[lvl] + 6) { doneT = 0; if (lvl < 4) climb(lvl + 1); else { phase = 'flood'; pt = 0; fin = how(); say(''); sfx('flood'); flood.v = [130.8, 138.6, 196, 207.7, 293.7, 311.1].map((f, i) => tone({ freq: f, vol: 0.0002, attack: 0.5, release: 0.03, pan: (i - 2.5) * 0.28, hall: 0, room: 0 })); } } }
    if (phase === 'flood') flood(dt, L);
    if (phase === 'still') { dim += (0.1 - dim) * (1 - Math.exp(-dt * 30)); if (pt > 2.3) { phase = 'pulse'; pt = 0; beats = times(api.store); const a = +audio.now?.(); beats.forEach((s) => { sfx('pulse', { vol: 0.7, when: Number.isFinite(a) ? a + s : undefined }); tap(api, { when: s, vol: 1.1, low: 1 }); }); } }
    if (phase === 'pulse') { let v = 0; beats.forEach((s, i) => { const q = pt - s, next = (beats[i + 1] ?? 1e9) - s; if (q >= 0) v = Math.max(v, Math.exp(-q * 3.1 * Math.min(1, (next / 0.34) ** 2)) * clamp(q * 16 + 0.3)); }); pulse = v; /* quick taps run together, so that the world never flickers */ const end = beats[beats.length - 1]; if (pt > end + 1.4) { dim = Math.max(0, dim - dt * 0.08); } if (pt > end + 3.6) { phase = 'over'; finish?.(result(fin)); } }
    shared.uDim.value = dim; shared.uPulse.value = pulse;
    if ((bedT += dt) > 0.12 && (phase === 'out' || phase === 'flood')) { bedT = 0; bed.forEach((b, i) => b.set({ vol: clamp(z - i * 0.8 + 0.2) * 0.02 / (1 + i * 0.4) })); }
  }
  let beats = [];
  function flood(dt, L) { // too many of them
    const k = clamp(pt / 9.5); L.u.uRise.value = 1 + 0.35 * k; dim = 1 + 0.9 * k * k; flood.n = (flood.n || 0) + dt * (3 + 62 * k * k); while (flood.n > 1) { flood.n--; const n = L.nodes[1 + Math.floor(rnd() * (L.nodes.length - 1))]; if (n.f < 0.6 || traces.length > 60) continue; n.flick = 1; const text = WORLD[Math.floor(rnd() * WORLD.length)]; if (traces.some((q) => q.text === text)) continue; traces.push({ text, n, x: clamp(n.x + (rnd() - 0.5) * 60, 90, api.w - 90), y: n.y + (rnd() - 0.5) * 50, w: 80, t: 0, d: 1.3, dx: 0, dy: -18, free: true, a: 0.35 + 0.5 * rnd() }); if (rnd() < 0.7) tone({ freq: NOTE(8 + Math.floor(rnd() * 12)), dur: 0.01, vol: 0.02, attack: 0.002, release: 0.1, pan: pan(n.x) }); const near = L.near[n.i]; if (near.length) near[Math.floor(rnd() * near.length)].hot = 1; }
    flood.b = (flood.b || 0) + dt; if (flood.b > 0.1) { flood.b = 0; flood.v.forEach((v, i) => v.set({ vol: 0.055 * clamp(k * 2.2 - i * 0.24) * (0.5 + k * 0.5) })); }
    if (pt > 9.5) { phase = 'still'; pt = 0; release(); traces.length = 0; packs.forEach((p) => { p.on = false; }); flood.v.forEach((v) => v.stop()); bed.forEach((b) => b.stop()); L.u.uRise.value = 1; sfx('stop'); L.links.forEach((l) => { l.hot = 0; }); audio.amb?.('void', 0); }
  }

  // ---- lines, places and the few words
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, glow = (c, im, x, y, r, a) => { if (a < 0.006) return; c.globalAlpha = Math.min(1, a); c.drawImage(im, x - r, y - r, r * 2, r * 2); };
  function stroke(c, L, l, k0, k1, n) { let up = true, f = 0; c.beginPath(); for (let i = 0; i <= n; i++) { const q = along(L, l, k0 + (k1 - k0) * i / n, false); toScreen(L, q[0], q[1], q[2]); if (out.f <= (L.k === 4 ? 0.14 : 0.02) || out.x < -4000 || out.x > 8000) { up = true; continue; } f = Math.max(f, out.f); if (up) { c.moveTo(out.x, out.y); up = false; } else c.lineTo(out.x, out.y); } if (f > 0) c.stroke(); }
  function drawLevel(c, L, vis, now) {
    const steps = [0, 24, 1, 5, 9][L.k];
    for (const l of L.links) { const a = L.nodes[l.a], b = L.nodes[l.b]; if (a.f < 0.02 && b.f < 0.02 && L.k !== 4) continue; const lit = Math.min(a.litW, b.litW), own = Math.min(a.tookW, b.tookW), seen = Math.min(l.grow, 1), base = seen * 0.13, al = Math.max(base, l.hot * 0.85, lit * 0.42, own * 0.34) * vis * (L.k === 4 ? clamp(Math.max(a.f, b.f)) : 1); if (al < 0.012) continue;
      c.strokeStyle = own > 0.5 ? '#8f959c' : lit > 0.4 && l.hot < 0.4 ? look.accent : l.hot > 0.05 ? look.hi : look.ink; c.lineWidth = 0.8 + 0.7 * l.hot; c.globalAlpha = Math.min(1, al * (l.hot > 0.05 || lit > 0.3 ? 1 : 1.9));
      if (l.cut) { const g = 0.5 - 0.17 * ease(l.cut); c.globalAlpha = al * (0.45 + 0.55 * (1 - l.cut)) + 0.1 * vis; stroke(c, L, l, 0, g, steps); stroke(c, L, l, 1 - g, 1, steps); } else if (a.been || !b.been) stroke(c, L, l, 0, l.grow, steps * 2); else stroke(c, L, l, 1 - l.grow, 1, steps * 2); }
    for (const p of packs) if (p.on && p.L === L && p.wait <= 0) { const s = p.r[p.i], q = along(L, s.l, p.k, s.back); toScreen(L, q[0], q[1], q[2]); if (out.f < 0.1) continue; glow(c, glowB, out.x, out.y, 9 * p.big, 0.8 * vis * out.f); c.globalAlpha = 0.95 * vis * out.f; c.fillStyle = look.hi; dot(c, out.x, out.y, 1.5 * p.big); }
    if (pair && L === LV[1] && pair[1].into < 0 && pair[0].into < 0) { const [a, b] = pair, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, q = (now * 0.6) % 1; c.strokeStyle = c.fillStyle = look.hi; c.lineWidth = 1.2; c.globalAlpha = vis * 0.6; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(a.x + dx / d * 17, a.y + dy / d * 17); c.lineTo(b.x - dx / d * 17, b.y - dy / d * 17); c.stroke(); c.setLineDash([]); c.globalAlpha = vis * Math.sin(Math.PI * q); dot(c, a.x + dx * q, a.y + dy * q, 3); }
    for (const n of L.nodes) { if (n.into >= 0 || n.f < 0.05 || !n.i || n.x < -60 || n.x > api.w + 60 || n.y < -60 || n.y > api.h + 60) continue; const v = vis * n.f, big = Math.min(3.4, Math.sqrt(n.size)), t0 = n.tookW ? 1 : n.took, on = (0.3 + 0.38 * n.seen + 0.32 * (n.been ? 1 : 0)) * (1 - t0);
      const wake = Math.max(n.litW, n.size > 1.5 ? 0.8 : 0), g = Math.max(n.flick * 0.55, wake * (0.55 + 0.1 * Math.sin(now * 1.6 + n.i))); glow(c, glowA, n.x, n.y, (11 + 15 * g) * (0.75 + 0.45 * big), v * (0.13 + g) * (1 - t0)); c.globalAlpha = v * Math.min(1, on + g); c.fillStyle = look.hi; dot(c, n.x, n.y, (1.35 + 0.8 * g) * (0.6 + 0.4 * big));
      if (t0 > 0) { const r = n.tookW ? 4 : 19 - 15 * ease(t0); c.fillStyle = '#000'; c.globalAlpha = v * t0; dot(c, n.x, n.y, 4.6); c.strokeStyle = look.hi; c.lineWidth = 1.1; c.globalAlpha = v * (n.tookW ? 0.4 : 0.35 + 0.6 * t0); c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.stroke(); }
      if (L === LV[lvl] && !zoom && live()) { const free = L.k > 1 || hint > 3, now2 = free ? !n.been && L.want?.includes(n) : hintT > 0 && lesson.includes(n) && !(hint === 0 && n.been); n.wantK = (n.wantK || 0) + ((now2 ? 1 : 0) - (n.wantK || 0)) * 0.12; if (n.wantK > 0.02) { const beat = 0.5 + 0.5 * Math.sin(now * 2.6), r = (free ? 9 : 13) + (free ? 1 : 3) * beat; c.strokeStyle = look.hi; c.lineWidth = 1.4; c.globalAlpha = v * n.wantK * (0.7 + 0.3 * beat); c.beginPath(); c.arc(n.x, n.y, r + 14 * (now2 ? 0 : 1 - n.wantK), 0, 7); c.stroke(); } if (n.been && !t0 && L.want?.includes(n)) { c.fillStyle = look.accent; c.globalAlpha = v * 0.95; dot(c, n.x, n.y, 3.4 * (0.6 + 0.4 * big)); } }
      if (n.ring > 0) { c.strokeStyle = look.hi; c.lineWidth = 1; c.globalAlpha = v * n.ring * 0.6; c.beginPath(); c.arc(n.x, n.y, 6 + 18 * (1 - n.ring), 0, 7); c.stroke(); } }
  }
  function draw(c, w, h) {
    const L = LV[lvl], P = point.u; c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; let x = w / 2, y = h * 0.46;
    const calm = phase === 'still' || phase === 'pulse' || phase === 'over' ? 1 - ease(phase === 'still' ? pt * 9 : 1) : 1;
    if (phase === 'point') { c.strokeStyle = look.hi; c.lineWidth = 1; c.globalAlpha = 0.3 * ease((pt - 0.9) / 1.2); c.beginPath(); c.moveTo(x + 14, y); c.lineTo(w - 34, y); c.stroke(); c.globalAlpha *= 2.6; c.beginPath(); c.arc(w - 26, y, 8, 0, 7); c.stroke(); }
    if (phase === 'point' && line > 0) { const q = line, x1 = x + (w - x - 26) * q, g = c.createLinearGradient(x, 0, x1, 0); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.7, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); c.strokeStyle = g; c.lineWidth = 1.3; c.globalAlpha = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y); c.stroke(); glow(c, glowB, x1, y, 16, 0.9); }
    if (LV[1]) { toScreen(LV[lvl > 1 && z >= lvl - 0.5 ? lvl : Math.max(1, Math.floor(z))] || LV[1], ...(lvl === 4 && z >= 3.5 ? onSphere(...HOME) : [0, 0, 0])); if (phase !== 'point') { x = out.x; y = out.y; P.uL.value = (0.62 + 0.38 * clamp(1 - z)) * (z > 3.5 ? 0.15 + 0.85 * out.f : 1); } }
    if (phase === 'point') P.uL.value = ease(pt / 1.4) * 0.95; if (phase === 'still') P.uL.value *= 1 - ease(pt * 6) * 0.9; if (phase === 'pulse' || phase === 'over') P.uL.value *= 0.1 + pulse;
    point.place(api.stage, x, y); P.uR.value = 2.4 - 0.9 * clamp(z / 2); P.uHalo.value = 1 - 0.5 * clamp(z / 3); P.uWarm.value = 0.25; P.uMax.value = 170 - 90 * clamp(z / 3);
    if (phase !== 'point' && L && calm > 0.01) {
      for (let k = Math.max(1, lvl - 1); k <= lvl; k++) if (LV[k]) { const V = LV[k], v = k === 1 && z < 1 ? ease(z * 3) : V.vis; if (v > 0.01) { if (k !== lvl) for (const n of V.nodes) { toScreen(V, n.p[0], n.p[1], n.p[2]); n.x = out.x; n.y = out.y; n.f = out.f; } if (k === 1 && z < 0.6) { V.links[0].hot = 1; V.links[0].grow = 1; } drawLevel(c, V, v * calm, t); } }
      if (!zoom && live()) { // your finger, out ahead of the last hop
        const p = hand.press, show = hand.on && !hand.key && (!p || p.mode === 'sweep') ? 1 : 0; tip.seen += (show - tip.seen) * 0.14; tip.fx += (hand.x - tip.fx) * 0.35; tip.fy += (hand.y - tip.fy) * 0.35; const dx = tip.fx - tip.x, dy = tip.fy - tip.y, d = Math.hypot(dx, dy), m = Math.min(d, 110); if (tip.seen > 0.02 && d > 3) { const ex = tip.x + dx / d * m, ey = tip.y + dy / d * m, g = c.createLinearGradient(tip.x, tip.y, ex, ey); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 1; c.globalAlpha = tip.seen; c.beginPath(); c.moveTo(tip.x, tip.y); c.quadraticCurveTo(tip.x + dx / d * m * 0.5 - dy * 0.06, tip.y + dy / d * m * 0.5 + dx * 0.06, ex, ey); c.stroke(); }
        glow(c, glowB, tip.x, tip.y, 22, 0.85); c.globalAlpha = 1; c.fillStyle = '#fff'; dot(c, tip.x, tip.y, 2.2); }
    }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `13px ${FONT}`; c.fillStyle = look.hi; for (const q of traces) { const a = clamp(q.t * 7) * clamp((q.d - q.t) * 2.6) * (q.a || 0.82); if (a < 0.01) continue; const tx = q.free ? q.x : q.n.x + q.dx, ty = (q.free ? q.y : q.n.y + q.dy) - q.t * 2; if (!q.free) { c.globalAlpha = a * 0.6; c.fillStyle = '#000'; c.fillRect(tx - q.w / 2 + 3, ty - 8, q.w - 6, 16); } c.globalAlpha = a; c.fillStyle = look.hi; c.fillText(q.text, tx, ty); }
    if (zoom?.calm) { c.globalAlpha = Math.min(1, 2.6 * (1 - Math.abs(2 * clamp(zoom.t / zoom.s) - 1))); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); }
    c.restore();
  }
  return {
    start() { build(12); frameCamera(); api.setView(view); return new Promise((r) => { finish = (x) => { if (!dead && r) { r(x); r = null; } }; }); }, update, draw,
    destroy() { dead = true; endDrone(); bed.forEach((b) => b.stop()); flood.v?.forEach((v) => v.stop()); api.setView(null); point.dispose(); for (const L of LV) if (L) { L.mesh.geometry.dispose(); L.mesh.material.dispose(); } packs.length = 0; },
    // k: 0 quiet, 1 grip, 2 open, 3 together
    solve(k) { finish?.(result(['quiet', 'grip', 'open', 'together'][k == null ? Math.floor(Math.random() * 4) : k % 4])); },
    // for dev pages
    peek: () => ({ cuts: LV.slice(1).map((l) => l?.cuts || 0), faults: audio.faults, phase, z, lvl, lt, hint, zoom: !!zoom, tally: { ...tally }, how: how(), left: LV[lvl]?.want ? need(LV[lvl]).map((n) => [n.i, Math.round(n.x), Math.round(n.y), n.f > 0.6]) : [], lesson: lesson.filter((n) => hint || !n.been).map((n) => [n.i, Math.round(n.x), Math.round(n.y)]), pair: pair?.map((n) => [n.x, n.y]), hintT, ready: LV.length - 1, tip: tip.at, at: { x: tip.x, y: tip.y }, nodes: (LV[lvl]?.nodes || []).filter((n) => n.into < 0 && n.f > 0.6 && n.i).map((n) => ({ i: n.i, x: Math.round(n.x), y: Math.round(n.y), took: !!n.tookW, lit: n.lit === 1 })) }),
    jump(k) { build(5000); phase = 'out'; hint = 4; line = 1; if (k < 5) { z = Math.max(0, k - 1); lvl = k; climb(k); zoom.t = zoom.s; } else { lvl = 4; z = 4; lt = 1e3; fin = null; } },
  };
};
