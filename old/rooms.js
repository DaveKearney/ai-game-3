// The room. One shell (walls, window, floor, beams, door, desk, brass key), eight eras hung on it. ROOMS-A owns this file.
//   createRoomView({ stage, era, night }) -> { scene, camera, update(dt,t), shot(name,{secs}), set(key,val,{secs}), place(id, person, act), dispose() , room }
// An era file exports dress(era, room). room = {
//   scene, stage, era, night, kit, b (static batch, merged after dress), add(obj) -> obj,
//   light: { key (THE shadow light, a SpotLight), amb (hemisphere), sky (steady light through the panes), beam (lighthouse sweeping through the panes), point({color,intensity,pos,dist}) -> PointLight,
//            practical(light, k=1, flicker=0) -> follows the `lamp` state,
//            skyGain(k) brightens the view through the panes },
//   shots: { name: { pos, look, fov, tall?: {pos,look,fov}, keep?, track?: [dx,dy,dz] /* follow the subject's head plus this */, light?: 0.6 /* stop the practicals down for this shot */ } or (room) => that },   spots: { act or 'id:act': { p:[x,y,z], yaw, look } },
//   onSet(key, fn(value, {secs})), numeric keys are eased and fn runs every frame while they move,   looks: people.js's table of points people look at (screen, machine, log...), reset for every room, adjust in dress,
//   blocking: { personId: spotName } moves somebody without an act,   dim: 0..1 multiplies every practical light,   onUpdate(fn(dt, t)),   onShot(fn(name, secs)),   get(key),   who(act?) -> placed person ids,
//   sea (backdrop), shell: { tint({ wall, floor, ceiling, trim }), leaves } }
import * as THREE from 'three'; import { ROOM, MORSE } from './config.js'; import { createKit, rng, clamp, lerp, smooth } from './rooms-kit.js'; import * as early from './rooms-early.js'; import * as late from './rooms-late.js'; import { createSeaBackdrop } from './sea-backdrop.js'; import * as People from './people.js'; import { BI } from './people-rig.js';
const V = (a) => new THREE.Vector3(...a), W = ROOM.window, D = ROOM.desk, S = ROOM.scale, HALF = Math.PI / 2;
export const REVEAL = 0.42;                           // the walls are this thick; the window frame sits this far behind the wall face
// People belong to an era, not to one view: the night room must find whoever sat down in the day room.
const casts = new Map();
// ---------- shared textures, made once ----------
let tex = null;
function textures() {
  if (tex) return tex; const N = 512, r = rng(11);
  // Limewashed rubble: uneven courses of stones, soft edges, deep joints. Height first, then a normal map and a tint from it.
  const rows = 10, pts = []; for (let j = 0; j < rows; j++) { const n = 6 + ((r() * 3) | 0), o = r(); for (let i = 0; i < n; i++) pts.push([((i + o + (r() - 0.5) * 0.45) / n) % 1, (j + 0.5 + (r() - 0.5) * 0.4) / rows, 0.7 + r() * 0.6, r()]); }
  const H = new Float32Array(N * N), T = new Float32Array(N * N), wob = (x, y) => Math.sin(x * 37 + Math.sin(y * 23) * 2) * 0.006 + Math.sin(y * 61 + x * 17) * 0.004;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N + wob(x / N, y / N), v = y / N + wob(y / N, x / N); let a = 9, b = 9, id = 0; for (let k = 0; k < pts.length; k++) { const p = pts[k]; let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; if (dy > 0.25 || dx > 0.32) continue; const d = Math.hypot(dx * 0.62, dy) * (1 / p[2] * 0.4 + 0.6); if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; } const e = clamp((b - a) * 26); H[y * N + x] = smooth(e) * (0.75 + pts[id][3] * 0.5) + Math.sin(u * 90 + pts[id][3] * 9) * Math.sin(v * 80) * 0.05; T[y * N + x] = 0.74 + 0.26 * smooth(e) - pts[id][3] * 0.14; }
  const img = (f) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); f(d.data); x.putImageData(d, 0, 0); return c; }, wrap = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  const nor = img((d) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * 3.2, dy = (at(x, y + 1) - at(x, y - 1)) * 3.2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4; d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; } });
  const col = img((d) => { for (let i = 0; i < N * N; i++) { const v = clamp(T[i]) * 255; d[i * 4] = v; d[i * 4 + 1] = v * 0.985; d[i * 4 + 2] = v * 0.95; d[i * 4 + 3] = 255; } });
  // Floor: 10 boards across the tile, black gaps, each its own tone, worn pale along the middle of the room by the light on it.
  const fl = document.createElement('canvas'); fl.width = fl.height = N; const x = fl.getContext('2d'); for (let i = 0; i < 10; i++) { const w = N / 10, t = 0.62 + r() * 0.38; x.fillStyle = `rgb(${255 * t},${240 * t},${220 * t})`; x.fillRect(i * w, 0, w, N); for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(40,20,8,${0.05 + r() * 0.12})`; x.fillRect(i * w + r() * w, 0, 1 + r() * 3, N); } const cut = r() * N; x.fillStyle = '#0a0604'; x.fillRect(i * w, cut, w, 4); x.fillRect(i * w - 2.5, 0, 5, N); }
  // The cookie the outside light shines through: the window in the middle third, black around it.
  const pane = document.createElement('canvas'); pane.width = pane.height = 384; const p = pane.getContext('2d'); p.fillStyle = '#000'; p.fillRect(0, 0, 384, 384); p.filter = 'blur(1.5px)'; p.fillStyle = '#fff'; p.fillRect(128, 128, 128, 128); p.fillStyle = '#000'; p.fillRect(187, 120, 10, 144); for (const q of [160, 224]) p.fillRect(q - 2, 120, 4, 144); p.fillRect(120, 189, 144, 6);
  const paneTex = new THREE.CanvasTexture(pane); paneTex.colorSpace = THREE.NoColorSpace; return (tex = { nor: wrap(nor), col: wrap(col, true), floor: wrap(fl, true), pane: paneTex });
}
// A light outside that really shines through the window: the pattern of the panes lands exactly where it should, with no shadow map.
function paneLight(color, intensity) {
  const l = new THREE.SpotLight(color, intensity, 0, 1.2, 0.2, 0); l.map = textures().pane; l.castShadow = false; const proj = new THREE.Matrix4(), view = new THREE.Matrix4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  l.target.position.set(W.x, W.y, W.z - REVEAL); l.position.set(0, 3, -9);
  l.shadow.updateMatrices = function () { const P = l.position, z = W.z - REVEAL + 0.04, d = Math.max(0.2, z - P.z), n = d * 0.4, k = n / d, w = 1.5 * 1.5, h = 1.14 * 1.5; const L = -(W.x + w - P.x) * k, R = -(W.x - w - P.x) * k, T = (W.y + h - P.y) * k, B = (W.y - h - P.y) * k; proj.makePerspective(L, R, T, B, n, 60); view.makeRotationY(Math.PI).setPosition(P.x, P.y, P.z).invert(); this.matrix.copy(bias).multiply(proj).multiply(view); };
  l.aim = () => { l.angle = Math.atan(1.45 / Math.max(0.3, l.position.distanceTo(l.target.position))); }; l.aim(); return l;
}
// ---------- the standing shots. Eras may replace any of them ----------
export const SHOTS = {
  wide: { pos: [1.4, 1.0, 2.5], look: [-0.46, 1.06, -2.5], fov: 39, tall: { pos: [0.62, 1.02, 2.75], look: [0.04, 0.98, -2.5], fov: 52 } },
  desk: { pos: [0.98, 1.42, -0.98], look: [0.06, 0.8, -2.02], fov: 40, tall: { pos: [0.72, 1.62, -0.92], look: [0.12, 0.76, -2.0], fov: 56 } },
  over: { pos: [0.6, 1.36, 0.12], look: [0.1, 1.12, -2.4], fov: 42, tall: { pos: [0.4, 1.42, 0.3], look: [0.12, 1.08, -2.4], fov: 56 } },
  window: { pos: [0.42, 1.52, -0.98], look: [0.02, 1.52, -4.2], fov: 46, tall: { pos: [0.2, 1.52, -0.9], look: [0.02, 1.5, -4.2], fov: 62 } },
  machine: { pos: [0.35, 1.28, 0.75], look: [-2.5, 1.08, -0.95], fov: 40, tall: { pos: [-0.3, 1.3, 0.5], look: [-2.5, 1.08, -0.75], fov: 60 } },
  face: { pos: [-0.86, 1.22, -2.14], look: [0.06, 1.16, -1.24], track: [0.02, -0.06, 0], fov: 34, tall: { pos: [-0.8, 1.22, -2.1], look: [0, 1.12, -1.24], fov: 46 } },
  screen: { pos: [0.02, 1.2, -1.18], look: [-0.2, 0.98, -2.0], fov: 38, tall: { pos: [-0.12, 1.2, -1.05], look: [-0.24, 0.97, -2.0], fov: 52 } },
  spot: { pos: [0.72, 1.4, -1.22], look: [1.22, 1.5, -2.46], fov: 42, tall: { pos: [1.0, 1.42, -1.15], look: [1.25, 1.47, -2.46], fov: 54 } },
};
const SPOTS = { sit: { p: [0, 0, -1.25], yaw: Math.PI }, stand: { p: [-1.05, 0, -0.75], yaw: Math.PI * 0.86 }, stand2: { p: [0.95, 0, -0.55], yaw: Math.PI * 1.16 }, work: { p: [-1.75, 0, -0.9], yaw: -HALF }, point: { p: [0.75, 0, -1.35], yaw: Math.PI * 0.9 }, wake: { p: [0.75, 0, -1.35], yaw: Math.PI }, sleep: { p: [1.5, 0, -0.6], yaw: HALF } };

export function createRoomView({ stage, era = 0, night = false }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, stage.w / stage.h, 0.04, 400), kit = createKit(), t0 = textures(), b = kit.batch(), ups = [], shotFns = [], sets = new Map(), vals = new Map(), tweens = new Map(), pract = [], own = kit.own; scene.background = new THREE.Color('#000000');
  // ----- shell -----
  const wall = own(new THREE.MeshStandardMaterial({ color: '#b9b2a4', map: t0.col, normalMap: t0.nor, normalScale: new THREE.Vector2(1, 1), roughness: 0.95 })), floor = own(new THREE.MeshStandardMaterial({ color: '#6b4a30', map: t0.floor, roughness: 0.42 })), ceil = own(new THREE.MeshStandardMaterial({ color: '#4a3524', map: t0.floor, roughness: 0.8 })), trim = own(new THREE.MeshStandardMaterial({ color: '#d8d2c2', roughness: 0.5 })), wood = own(new THREE.MeshStandardMaterial({ color: '#5b3a22', roughness: 0.45 }));
  const [x0, x1] = ROOM.x, [y0, y1] = ROOM.y, [z0, z1] = ROOM.z, a = W.w / 2, c = W.h / 2, oa = a - 0.1, oc = c - 0.06, zo = z0 - REVEAL, wl = W.x - a, wr = W.x + a, wb = W.y - c, wt = W.y + c, ts = 1 / 2.1;
  const face = (m, p, q, r, s, f) => b.quad(m, p, q, r, s, [p, q, r, s].flatMap(f)), xy = (v) => [v[0] * ts, v[1] * ts], zy = (v) => [v[2] * ts, v[1] * ts], xz = (v) => [v[0] / 1.55, v[2] / 3.4], zx = (v) => [v[2] / 1.55, v[0] / 3.4];
  for (const [l, r, d, u] of [[x0, wl, y0, y1], [wr, x1, y0, y1], [wl, wr, y0, wb], [wl, wr, wt, y1]]) face(wall, [l, d, z0], [r, d, z0], [r, u, z0], [l, u, z0], xy);
  const il = W.x - oa, ir = W.x + oa, ib = W.y - oc, it = W.y + oc; // splayed reveal
  face(wall, [wl, wb, z0], [il, ib, zo], [il, it, zo], [wl, wt, z0], zy); face(wall, [wr, wt, z0], [ir, it, zo], [ir, ib, zo], [wr, wb, z0], zy); face(wall, [wl, wt, z0], [il, it, zo], [ir, it, zo], [wr, wt, z0], xz); face(trim, [wr, wb, z0], [ir, ib, zo], [il, ib, zo], [wl, wb, z0], xz);
  b.box(trim, [W.w + 0.1, 0.045, 0.1], [W.x, wb - 0.005, z0 + 0.03]);
  face(wall, [x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], zy); face(wall, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], zy); face(wall, [x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], xy);
  face(floor, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], xz); face(ceil, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], zx);
  for (const z of [-1.55, 0.05, 1.65]) b.box('dark', [6, 0.24, 0.2], [0, y1 - 0.11, z]);
  for (const [w, x, z, r] of [[2.05, -1.95, z0 + 0.012, 0], [2.05, 1.95, z0 + 0.012, 0], [5, x0 + 0.012, 0, HALF], [3.1, x1 - 0.012, -0.95, HALF]]) b.box(wood, [w, 0.14, 0.024], [x, 0.07, z], [0, r, 0]);
  { const dz = ROOM.door.z, X = x1 - 0.02; for (let i = 0; i < 6; i++) b.on(wood, [0.045, 2.0, 0.142], [X, 0, dz - 0.375 + i * 0.15]); for (const y of [0.35, 1.05, 1.75]) b.box(wood, [0.03, 0.11, 0.86], [X - 0.035, y, dz]); for (const s of [-1, 1]) b.on(wood, [0.12, 2.12, 0.1], [X - 0.02, 0, dz + s * 0.5]); b.on(wood, [0.12, 0.12, 1.1], [X - 0.02, 2.02, dz]); b.sph('iron', 0.03, [X - 0.08, 1.02, dz - 0.36]); b.box('iron', [0.02, 0.16, 0.05], [X - 0.05, 1.02, dz - 0.36]); }
  // window frame and two casements that open outwards
  b.box(trim, [oa * 2 + 0.06, 0.09, 0.07], [W.x, ib + 0.015, zo]); b.box(trim, [oa * 2 + 0.06, 0.09, 0.07], [W.x, it - 0.015, zo]); for (const s of [-1, 1]) b.box(trim, [0.09, oc * 2 + 0.06, 0.07], [W.x + s * (oa - 0.015), W.y, zo]);
  const lw = oa - 0.06, lh = oc * 2 - 0.12, leaves = [-1, 1].map((s) => { const l = kit.batch({ vary: 0, cast: false }), g = new THREE.Group(), m = -s * lw / 2; for (const k of [-1, 1]) { l.box(trim, [0.045, lh, 0.045], [m + k * (lw / 2 - 0.022), 0, 0]); l.box(trim, [lw, 0.05, 0.045], [m, k * (lh / 2 - 0.025), 0]); } l.box(trim, [0.024, lh, 0.03], [m, 0, 0]); l.box(trim, [lw, 0.028, 0.03], [m, 0.0, 0]); g.add(l.build()); g.position.set(W.x + s * (oa - 0.06), W.y, zo); scene.add(g); return g; });
  // desk: always the same desk
  { const { x, z, w, d, h } = D, m = 'oak'; b.box(m, [w, 0.045, d], [x, h - 0.0225, z]); b.box(m, [w - 0.08, 0.12, 0.03], [x, h - 0.1, z + d / 2 - 0.04]); b.box(m, [w - 0.08, 0.12, 0.03], [x, h - 0.1, z - d / 2 + 0.04]); for (const s of [-1, 1]) { b.on(m, [0.42, 0.52, d - 0.08], [x + s * (w / 2 - 0.25), 0.1, z]); for (const y of [0.2, 0.37, 0.54]) { b.box('dark', [0.36, 0.006, 0.01], [x + s * (w / 2 - 0.25), y + 0.075, z + d / 2 - 0.036]); b.box('brass', [0.08, 0.014, 0.014], [x + s * (w / 2 - 0.25), y, z + d / 2 - 0.03]); } for (const k of [-1, 1]) for (const e of [-1, 1]) b.on(m, [0.05, 0.1, 0.05], [x + s * (w / 2 - 0.25) + e * 0.17, 0, z + k * (d / 2 - 0.08)]); } }
  kit.props.key(b, [ROOM.key.x, D.h, ROOM.key.z], 1.25);
  // ----- light -----
  const key = new THREE.SpotLight('#ffbf73', 10, 0, 1.2, 0.55, 2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.002; key.shadow.normalBias = 0.03; key.shadow.camera.near = 0.06; key.shadow.camera.far = 9; key.position.set(-0.55, 1.16, -2.0); key.target.position.set(0.3, 0.75, 1); scene.add(key, key.target);
  const amb = new THREE.HemisphereLight('#2c3a52', '#0c0805', 0.35), sky = paneLight('#9fb8d8', night ? 0.25 : 1.2), beam = paneLight('#fff0cc', 0); scene.add(amb, sky, sky.target, beam, beam.target); sky.position.set(1.4, 5, -9);
  const light = { key, amb, sky, beam, beamPower: era === 0 || era === 3 || night ? 2.2 : 0, point: ({ color = '#ffbf73', intensity = 1, pos, dist = 0 }) => { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(...pos); scene.add(l); return l; }, practical: (l, k = 1, flicker = 0) => { pract.push({ l, base: l.isLight ? l.intensity : 1, k, flicker, s: pract.length * 1.7 }); return l; } };
  light.glint = light.point({ color: '#ffd9a0', intensity: 0.42, pos: [ROOM.key.x + 0.16, 1.14, ROOM.key.z + 0.26], dist: 0.62 }); // whatever year it is, the brass key catches the light
  if (People.place) Object.assign(People.place, { machine: [-2.3, 1.3, -1.0], screen: [-0.28, 1.0, -1.84], log: [-0.1, 0.78, -1.78] });
  const sea = createSeaBackdrop({ era, night }); scene.add(sea.object);
  // How bright the view is through the panes (1 = as SEA made it). Silhouettes need a sky that is lighter than the wall around it.
  const gainMat = own(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, toneMapped: false })), gain = new THREE.Mesh(own(new THREE.PlaneGeometry(5, 4)), gainMat); gain.position.set(0, 1.55, -3.24); gain.renderOrder = -1; scene.add(gain); let gainTo = 1, gainNow = 0; light.skyGain = (k) => { gainTo = k; }; light.skyGain(era === 6 && !night ? 1 : 1.6); ups.push((dt) => { gainNow = gainNow ? gainNow + (gainTo - gainNow) * Math.min(1, dt * 1.2) : gainTo; gainMat.color.setScalar(Math.max(0, gainNow - 1)); gain.visible = gainNow > 1.001; });
  // ----- state -----
  const onSet = (k, f) => { if (!sets.has(k)) sets.set(k, []); sets.get(k).push(f); }, apply = (k, v, o) => { vals.set(k, v); const l = sets.get(k); if (l) for (const f of l) f(v, o); };
  const set = (k, v, o = {}) => { const from = vals.get(k); if (typeof v === 'number' && typeof from === 'number' && o.secs > 0) tweens.set(k, { a: from, b: v, t: 0, d: o.secs }); else { tweens.delete(k); apply(k, v, o); } };
  const room = { scene, stage, camera, era, night, kit, b, add: (o) => (scene.add(o), o), light, shots: { ...SHOTS }, spots: { ...SPOTS }, onSet, onUpdate: (f) => ups.push(f), onShot: (f) => shotFns.push(f), get: (k) => vals.get(k), set, sea, lift: 0, blocking: {}, dim: 1, stop: 1, looks: People.place || {}, who: (act) => { const o = []; for (const [id, m] of cast) if (!act || m.act === act) o.push(id); return o; }, person: (id) => cast.get(id)?.person,
    shell: { leaves, mats: { wall, floor, ceil, trim, wood }, tint: (o) => { for (const [k, v] of Object.entries(o)) { const m = { wall, floor, ceiling: ceil, trim, wood }[k]; if (m) m.color.set(v); } } } };
  if (!casts.has(era)) casts.set(era, new Map()); const cast = casts.get(era), here = new Map();
  onSet('window', (v) => { leaves.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * -1.75 * smooth(clamp(v)); }); }); onSet('storm', (v) => sea.set?.('storm', v)); onSet('night', (v) => sea.set?.('night', v ? 1 : 0));
  let lamp = 1; onSet('lamp', (v) => { lamp = v; });
  // the spot of light on the scale: a real, slightly lazy galvanometer
  const spot = createSpot(room); room.spot = spot;
  (era < 4 ? early : late).dress(era, room);
  scene.add(b.build());
  for (const [k, v] of Object.entries({ lamp: 1, gaLamp: 0, spot: 'rest', power: 'on', window: 0, clock: ['02:10', '19:20', '21:15', '01:35', '03:10', '21:40', '11:00', '04:00'][era], ...(room.defaults || {}) })) apply(k, v, { secs: 0 });
  // ----- camera -----
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 }, to = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 }, now = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 }, tmp = new THREE.Vector3(), lookAt = new THREE.Vector3(); let k = 1, dur = 1, held = 0, name = 'wide', aspect = 0, track = null, first = true, dimTo = 1, dimNow = 1;
  const resolve = (n, out) => { let s = room.shots[n] || room.shots.wide; if (typeof s === 'function') s = s(room); const A = stage.w / stage.h; aspect = A; const tall = clamp((1.25 - A) / 0.7); let { pos, look, fov, keep = 0.62 } = s; const kf = Math.tan((fov * Math.PI) / 360) * 1.6;
    track = s.track || null; first = true; dimTo = s.light ?? 1; out.pos.set(...pos); out.look.set(...look); out.fov = A >= 1.5 ? fov : Math.min(72, Math.max(fov, (Math.atan((kf * lerp(1, keep, clamp((1.5 - A) / 1.0))) / A) * 360) / Math.PI)); if (s.tall && tall > 0) { const q = s.tall; out.pos.lerp(tmp.set(...(q.pos || pos)), tall); out.look.lerp(tmp.set(...(q.look || look)), tall); out.fov = lerp(out.fov, q.fov || out.fov, tall); } return out; };
  // a camera has weight and good manners: if somebody's head is in the way it goes round them
  const bow = new THREE.Vector3(), seg = new THREE.Vector3(), away = new THREE.Vector3(); let bowAt = 0.5;
  const swerve = () => { bow.set(0, 0, 0); seg.subVectors(to.pos, from.pos); const L2 = seg.lengthSq(); if (L2 < 0.16) return; let most = 0; for (const [, m] of cast) { headOf(m, tmp); const u = away.subVectors(tmp, from.pos).dot(seg) / L2; if (u < 0.06 || u > 1.15) continue; away.copy(from.pos).addScaledVector(seg, Math.min(u, 1)).sub(tmp); const push = 0.62 - away.length(); if (push <= most) continue; most = push; const l = Math.hypot(seg.x, seg.z) || 1, side = seg.z * away.x - seg.x * away.z < 0 ? -1 : 1; bow.set((seg.z / l) * side * push, 0.12, (-seg.x / l) * side * push); bowAt = clamp(u, 0.14, 0.86); } };
  const shot = (n, { secs = 0 } = {}) => { name = n; resolve(n, to); if (secs > 0.05) { from.pos.copy(now.pos); from.look.copy(now.look); from.fov = now.fov; k = 0; dur = secs; swerve(); } else { k = 1; now.pos.copy(to.pos); now.look.copy(to.look); now.fov = to.fov; } held = 0; room.shotName = n; for (const f of shotFns) f(n, secs); };
  shot('wide');
  // ----- people: they dissolve from one place to another, because the log only ever says where someone was -----
  const spotFor = (id, act) => room.spots[room.blocking[id]] || room.spots[`${id}:${act}`] || room.spots[act] || room.spots.sit, want = (id, m) => (room.blocking[id] || '') + '>' + m.act;
  const fadeMats = (m, v) => { for (const x of m.mats) x.opacity = v; };
  const place = (id, person, act = 'sit') => { let m = cast.get(id); if (!m || m.person !== person) { const raw = person.act?.bind(person); m = { person, act, raw, mats: [] }; person.act = (n) => { if (n !== m.act) delete room.blocking[id]; /* a new act ends any special place */ m.act = n; if (![...here.values()].some((h) => h.m === m)) raw?.(n); }; cast.set(id, m); const seen = new Set(); person.group.traverse((o) => { if (o.isMesh) for (const x of [].concat(o.material)) if (!seen.has(x) && !x.transparent && x.isMeshStandardMaterial) { seen.add(x); x.alphaHash = true; m.mats.push(x); } }); warm(person.group); } m.act = act; };
  const settle = (id, h) => { const s = spotFor(id, h.m.act), g = h.m.person.group; h.act = want(id, h.m); h.m.raw?.(s.act || h.m.act); g.position.set(...s.p); g.rotation.y = s.yaw; h.m.person.look?.(s.look || (h.m.act === 'work' ? 'machine' : h.m.act === 'sit' ? 'desk' : 'window')); };
  const people = (dt, t) => { for (const [id, m] of cast) { let h = here.get(id); if (!h || h.m !== m) { h = { m, act: null, f: 1 }; here.set(id, h); } if (m.person.group.parent !== scene) { scene.add(m.person.group); settle(id, h); h.f = 1; h.shown = 1; fadeMats(m, 1); m.person.group.visible = true; } if (h.act !== want(id, m)) { const s = spotFor(id, m.act), g = m.person.group; if (Math.hypot(g.position.x - s.p[0], g.position.z - s.p[2]) < 0.3) settle(id, h); else { h.f -= dt * 2.6; if (h.f <= 0) { h.f = 0; settle(id, h); } } } else if (h.f < 1) h.f = Math.min(1, h.f + dt * 1.9); m.person.update?.(dt, t); } };
  // where somebody's head is, in the room
  const headOf = (m, out) => { const g = m.person.group, r = m.person.rig; if (!r?.org) return out.set(g.position.x, 1.25, g.position.z); const o = r.org(BI.head), s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y); return out.set(g.position.x + o[0] * c + o[2] * s, g.position.y + o[1] + 0.07, g.position.z - o[0] * s + o[2] * c); };
  room.head = (id, out = new THREE.Vector3()) => { const m = cast.get(id); return m ? headOf(m, out) : null; };
  const subject = () => { let best = null; for (const [, m] of cast) if (m.act === 'work') return m; else if (m.act === 'sit') best = m; else best = best || m; return best; };
  const nearFade = () => { for (const [, h] of here) { const d = headOf(h.m, tmp).distanceTo(camera.position), k = clamp((d - 0.3) / 0.22) * clamp(h.f); if (Math.abs(k - (h.shown ?? 1)) > 0.004) { h.shown = k; fadeMats(h.m, k); h.m.person.group.visible = k > 0.02; } } };
  // ----- every frame -----
  const update = (dt, t) => {
    for (const [key2, w] of tweens) { w.t += dt; const e = clamp(w.t / w.d); if (e >= 1) tweens.delete(key2); apply(key2, lerp(w.a, w.b, smooth(e)), { secs: 0 }); }
    dimNow = k >= 1 && held < 0.2 ? dimTo : dimNow + (dimTo - dimNow) * (1 - Math.exp(-dt * 1.6)); room.stop = dimNow;
    for (const p of pract) { const f = p.flicker ? 1 - p.flicker * (0.5 + 0.5 * Math.sin(t * 9.1 + p.s) * Math.sin(t * 5.3 + p.s * 2) + 0.35 * Math.sin(t * 23 + p.s)) : 1, v = lamp * f * p.k * room.dim * dimNow; if (p.l.isLight) p.l.intensity = p.base * v; else p.l.level?.(v); }
    if (light.beamPower > 0) { const TAU = Math.PI * 2, d = ((((t * 0.39) % TAU) - 4.58 + Math.PI) % TAU + TAU) % TAU - Math.PI; beam.intensity = light.beamPower * Math.exp(-d * d * 16); beam.position.set(clamp(-d * 15, -9, 9), 4.6, -10.5); beam.aim(); } sky.aim();
    people(dt, t); for (const f of ups) f(dt, t); spot.update(dt, t); sea.update?.(dt, t);
    if (Math.abs(stage.w / stage.h - aspect) > 0.01) { resolve(name, to); if (k >= 1) { now.pos.copy(to.pos); now.look.copy(to.look); now.fov = to.fov; } }
    if (k < 1) { k = Math.min(1, k + dt / dur); const e = k * k * k * (k * (k * 6 - 15) + 10); now.pos.lerpVectors(from.pos, to.pos, e); now.look.lerpVectors(from.look, to.look, e); now.fov = lerp(from.fov, to.fov, e); const c = Math.cos((Math.PI / 2) * (e < bowAt ? 1 - e / bowAt : (e - bowAt) / (1 - bowAt))); now.pos.addScaledVector(bow, k < 1 ? c * c : 0); } else held += dt;
    if (track) { const m = subject(); if (m) { headOf(m, tmp); tmp.x += track[0]; tmp.y += track[1]; tmp.z += track[2]; to.look.lerp(tmp, first ? 1 : 1 - Math.exp(-dt * 2.2)); first = false; if (k >= 1) now.look.copy(to.look); } }
    const creep = (1 - Math.exp(-held / 24)) * 0.05; camera.position.lerpVectors(now.pos, now.look, creep); lookAt.copy(now.look); camera.position.x += Math.sin(t * 0.31) * 0.006 + Math.sin(t * 0.83) * 0.0025; camera.position.y += Math.sin(t * 0.43 + 1) * 0.005; lookAt.x += Math.sin(t * 0.27 + 2) * 0.006; lookAt.y += Math.sin(t * 0.37) * 0.005; camera.lookAt(lookAt); nearFade(); for (const h of kit.halos) h.near(h.getWorldPosition(tmp).distanceTo(camera.position)); if (Math.abs(camera.fov - now.fov) > 1e-3) { camera.fov = now.fov; camera.updateProjectionMatrix(); }
  };
  // Rooms are made behind a black screen, so compile everything now, hidden things too: a lamp that comes on must not cost a frame.
  const warm = (what) => { const r = stage.renderer, old = r.getRenderTarget(), rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); r.setRenderTarget(rt); r.compile(what, camera, scene); r.setRenderTarget(old); rt.dispose(); };
  const dispose = () => { for (const [, m] of cast) if (m.person.group.parent === scene) scene.remove(m.person.group); cast.clear(); sea.dispose?.(); key.shadow.dispose?.(); sky.shadow.dispose?.(); kit.dispose(); scene.clear(); };
  warm(scene); return { scene, camera, update, shot, set, place, dispose, room };
}
// The spot of light. Values: 'idle' (reads out old traffic), 'faint', 'slam', 'rest', or a number -1..1.
function createSpot(room) {
  const { kit, scene, add } = room, half = S.w / 2 - 0.09, g = new THREE.Group(); g.position.set(S.x, S.y, S.z);
  const core = kit.halo('#fff2cf', 0.15, [0, 0, 0.03], 4.5), wide = kit.halo('#ffc879', 0.55, [0, 0, 0.034], 0.22), l = new THREE.PointLight('#ffd9a0', 0.1, 2.2, 2); l.position.z = 0.17; g.add(core, wide, l); add(g);
  let want = room.era < 3 ? 1 : 0, on = want; let mode = 'rest', x = 0, v = 0, aim = 0, clock = 0, i = 0, seq = [], power = 1, wander = 0; const text = 'HC HC WHO IS ON GA '; for (const ch of text) { if (ch === ' ') { seq.push([0, 0.7]); continue; } for (const d of MORSE[ch]) { seq.push([d === '.' ? -1 : 1, 0.2], [0, 0.13]); } seq.push([0, 0.34]); }
  room.onSet('spot', (m) => { if (m !== 'rest') want = 1; /* faded, never hidden: a light that appears recompiles every material */ if (m === 'slam') { v = 9; clock = 0; } mode = m; });
  return { group: g, get x() { return x; }, show(p) { power = p; }, update(dt, t) {
    clock += dt; if (typeof mode === 'number') aim = mode; else if (mode === 'idle') { let s = seq[i]; if (clock > s[1]) { clock = 0; i = (i + 1) % seq.length; s = seq[i]; } aim = s[0] * 0.78; } else if (mode === 'faint') { wander += (Math.random() - 0.5) * dt * 2.2; wander *= 1 - dt * 1.4; aim = wander * 0.35 + Math.sin(t * 2.3) * 0.02; } else if (mode === 'slam') aim = clock < 1.9 ? 1.6 : 0; else aim = Math.sin(t * 0.7) * 0.008;
    const kf = 85, cf = 11; v += (aim - x) * kf * dt - v * cf * dt; x += v * dt; if (x > 1) { x = 1; v *= -0.42; } if (x < -1) { x = -1; v *= -0.42; } g.position.x = S.x + x * half; const shake = mode === 'slam' ? 1.25 : mode === 'faint' ? 0.62 : 1; on += (want - on) * Math.min(1, dt * 1.8); const lv = power * shake * on; core.level(lv); wide.level(lv); l.intensity = 0.09 * lv; } };
}
