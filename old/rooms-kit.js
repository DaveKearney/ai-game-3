// Modelling kit for the room, shared by ROOMS-A (eras 0-3) and ROOMS-B (eras 4-7).
//   const b = room.b                      the room's static batch: everything put in it is merged, ONE draw call per material
//   const m = kit.batch(); ... const g = m.build(); room.add(g)     a separate batch for anything that moves
//   b.box(mat, [w,h,d], [x,y,z], [rx,ry,rz])     centre based        b.on(...) same, but y is the UNDERSIDE (stand it on things)
//   b.cyl(mat, [rTop,rBottom,h,seg], pos, rot)  b.can(...) same, y = underside      b.sph(mat, r, pos, [sx,sy,sz])
//   b.lathe(mat, [[r,y],...], pos, rot, seg)  b.tor(mat, [R,r,seg,arc], pos, rot)  b.tube(mat, [[x,y,z],...], r, seg)
//   b.plane(mat, [w,h], pos, rot)  b.quad(mat, a,b,c,d)  b.geo(mat, geometry, pos, rot, scale)  b.at(pos, rot, () => {...}, scale)  nested frame
// Materials are strings: a NAME from MATS, '#rrggbb' (matt), '#rrggbb/rough/metal', or 'glow:#rrggbb:strength' (unlit, for flames, valves, LEDs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const rng = (s = 1) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);
// Values are chosen for ASCII: paper and enamel nearly white, wood in three clear steps, metals only half metallic so they catch light.
export const MATS = {
  oak: ['#7a5230', 0.55, 0], pine: ['#b98d55', 0.7, 0], dark: ['#2e1d12', 0.5, 0], black: ['#0b0a0a', 0.5, 0], iron: ['#2b2b2e', 0.45, 0.5], steel: ['#8d9298', 0.35, 0.6], enamel: ['#dfe0d8', 0.3, 0.05],
  brass: ['#d79a3c', 0.28, 0.55], copper: ['#c8693a', 0.32, 0.55], paper: ['#efe6d0', 0.9, 0], card: ['#cdb48a', 0.9, 0], cloth: ['#6b6258', 0.95, 0], wool: ['#4a4038', 1, 0], leather: ['#4a2a18', 0.5, 0], bakelite: ['#1b120e', 0.25, 0.05],
  ceramic: ['#e8e4da', 0.25, 0], glass: ['#a9c4c4', 0.08, 0.1, { transparent: true, opacity: 0.22, depthWrite: false }], rubber: ['#141414', 0.8, 0], lead: ['#5d6166', 0.6, 0.4], sheet: ['#c9c4b8', 0.95, 0], red: ['#a5301f', 0.5, 0], green: ['#3f5a45', 0.6, 0], white: ['#f4f2ea', 0.6, 0], stone: ['#9b958a', 0.95, 0], plastic: ['#b9b09a', 0.45, 0],
};
const up = new THREE.Vector3(0, 1, 0);
export function createKit() {
  const mats = new Map(), trash = new Set(), halos = []; const own = (x) => (trash.add(x), x);
  const M = (name) => {
    if (name && name.isMaterial) return name; if (mats.has(name)) return mats.get(name); let m;
    if (name.startsWith('glow:')) { const [, c, k] = name.split(':'); m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(+k || 1), vertexColors: false }); }
    else { const d = MATS[name] || (() => { const [c, r, e] = name.split('/'); return [c, r === undefined ? 0.8 : +r, +(e || 0)]; })(); m = new THREE.MeshStandardMaterial({ color: d[0], roughness: d[1], metalness: d[2], vertexColors: true, ...(d[3] || {}) }); }
    m.name = name; mats.set(name, m); return own(m);
  };
  function batch({ cast = true, receive = true, vary = 0.1, seed = 7 } = {}) {
    const bins = new Map(), r = rng(seed), stack = [new THREE.Matrix4()], e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const mtx = (p, rot, s) => m4.compose(new THREE.Vector3(...(p || [0, 0, 0])), q.setFromEuler(e.set(...(rot || [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...(s || [1, 1, 1])));
    const put = (mat, g, p, rot, s) => {
      const material = M(mat); let k = 1 + (r() - 0.5) * 2 * vary; if (g.userData.tint) k *= g.userData.tint; g.applyMatrix4(mtx(p, rot, s)); g.applyMatrix4(stack[stack.length - 1]);
      if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      if (!bins.has(material)) bins.set(material, []); bins.get(material).push(g); return B;
    };
    const B = {
      geo: put, at(p, rot, fn, s) { stack.push(stack[stack.length - 1].clone().multiply(mtx(p, rot, s))); fn(B); stack.pop(); return B; },
      box: (m, [w, h, d], p, rot) => put(m, new THREE.BoxGeometry(w, h, d), p, rot), on: (m, [w, h, d], [x, y, z], rot) => put(m, new THREE.BoxGeometry(w, h, d), [x, y + h / 2, z], rot),
      cyl: (m, [a, b, h, n = 14], p, rot) => put(m, new THREE.CylinderGeometry(a, b, h, n), p, rot), can: (m, [a, b, h, n = 14], [x, y, z], rot) => put(m, new THREE.CylinderGeometry(a, b, h, n), [x, y + h / 2, z], rot),
      sph: (m, rad, p, s, rot) => put(m, new THREE.SphereGeometry(rad, 16, 12), p, rot, s), tor: (m, [R, t, n = 24, arc = Math.PI * 2], p, rot) => put(m, new THREE.TorusGeometry(R, t, 8, n, arc), p, rot),
      lathe: (m, pts, p, rot, n = 18) => put(m, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), p, rot),
      tube: (m, pts, rad = 0.01, n = 24) => put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), n, rad, 6)),
      plane: (m, [w, h], p, rot) => put(m, new THREE.PlaneGeometry(w, h), p, rot),
      quad(m, a, b, c, d, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || [0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return put(m, g); },
      build() { const G = new THREE.Group(); for (const [m, list] of bins) { const g = mergeGeometries(list); list.forEach((x) => x.dispose()); own(g); const o = new THREE.Mesh(g, m); o.castShadow = cast && !m.transparent && !m.isMeshBasicMaterial; o.receiveShadow = receive; if (m.transparent) o.renderOrder = 2; G.add(o); } bins.clear(); return G; },
    };
    return B;
  }
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw?.(x, w, h); const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { canvas: c, ctx: x, tex: t }; };
  // A flat printed thing (label, poster, page, photo). lit: takes the room's light. Otherwise it glows by itself.
  const decal = ([w, h], pos, rot, draw, { px = 256, lit = true, glow = 1, transparent = false } = {}) => { const c = canvas(px, Math.max(2, Math.round((px * h) / w)), draw); const m = own(lit ? new THREE.MeshStandardMaterial({ map: c.tex, roughness: 0.9, transparent, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ map: c.tex, transparent, color: new THREE.Color(glow, glow, glow) })); const o = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), m); o.position.set(...pos); o.rotation.set(...(rot || [0, 0, 0])); o.receiveShadow = lit; return Object.assign(o, { ctx: c.ctx, canvas: c.canvas, redraw(f) { f(c.ctx, c.canvas.width, c.canvas.height); c.tex.needsUpdate = true; } }); };
  // Soft round glow that always faces the camera: flames, lamps, valves. Cheap bloom that survives the ASCII pass.
  let gt; const glowTex = () => gt || (gt = canvas(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }).tex);
  const halo = (color, size, pos, strength = 1) => { const m = own(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(color).multiplyScalar(strength), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); const s = new THREE.Sprite(m); s.scale.setScalar(size); s.position.set(...pos); const base = m.color.clone(); let lv = 1, nr = 1; const set = () => { m.color.copy(base).multiplyScalar(lv * nr); s.visible = lv * nr > 0.003; }; s.level = (v) => { lv = v; set(); }; s.near = (d) => { const k = clamp((d / size - 0.55) / 0.9); if (Math.abs(k - nr) > 0.004) { nr = k; set(); } }; halos.push(s); return s; }; // near(): a glow the camera walks into fades, so it never fogs a close shot
  // A cathode ray tube or panel you can write on. draw(string | canvas). avg() = how bright the picture is, 0..1, for the light it throws.
  function screen({ w = 0.4, h = 0.3, bulge = 0.03, color = '#9dffb0', bg = '#04140a', cols = 22, glow = 1.6, px = 512, font = '500 {s}px "Epoch Mono", monospace' } = {}) {
    const g = own(new THREE.PlaneGeometry(w, h, 12, 10)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, bulge * (1 - x * x) * (1 - y * y)); } g.computeVertexNormals();
    const c = canvas(px, Math.round((px * h) / w)); const m = own(new THREE.MeshBasicMaterial({ map: c.tex, color: new THREE.Color(glow, glow, glow) })); const o = new THREE.Mesh(g, m); let val = '', lit = 0.2, blink = -1, cur = null;
    const paint = (cursor) => { const x = c.ctx, W = c.canvas.width, H = c.canvas.height; x.fillStyle = bg; x.fillRect(0, 0, W, H); if (val && val.getContext) { x.drawImage(val, 0, 0, W, H); lit = 0.45; } else {
        const s = (W * 0.9) / cols / 0.6, lines = []; String(val).split('\n').forEach((l) => { while (l.length > cols) { let k = l.lastIndexOf(' ', cols); if (k < cols * 0.4) k = cols; lines.push(l.slice(0, k)); l = l.slice(k).trimStart(); } lines.push(l); }); const max = Math.floor((H * 0.92) / (s * 1.25)), vis = lines.slice(-max); x.font = font.replace('{s}', s); x.textBaseline = 'top'; x.fillStyle = color; vis.forEach((l, i) => x.fillText(l, W * 0.05, H * 0.05 + i * s * 1.25));
        if (cursor && !o.noCursor) x.fillRect(W * 0.05, H * 0.05 + Math.min(vis.length, max - 1) * s * 1.25, s * 0.6, s); lit = clamp(0.18 + vis.join('').length / 160, 0, 0.6); } c.tex.needsUpdate = true; };
    paint(true);
    return Object.assign(o, { draw(v) { val = v; cur = null; blink = -1; }, cols(n) { if (n !== cols) { cols = n; blink = -1; } }, avg: () => lit, level(v) { m.color.setScalar(glow * v); }, update(dt, t) { if (val && val.getContext) { if (val.live || blink < 0) { blink = 1; paint(false); } return; } const k = Math.floor(t * 1.6) % 2; if (k !== blink) { blink = k; paint(k === 0); } } });
  }
  // Wall clock with hands. set('21:14')
  function clock({ r = 0.15, rim = 'dark', face = '#efe6d0' } = {}) {
    const b = batch({ vary: 0 }); b.cyl(rim, [r * 1.18, r * 1.18, 0.07, 28], [0, 0, 0], [Math.PI / 2, 0, 0]); b.cyl(face + '/0.7', [r, r, 0.012, 28], [0, 0, 0.034], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, l = i % 3 ? 0.12 : 0.22; b.box('black', [r * 0.07, r * l, 0.004], [Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84, 0.042], [0, 0, -a]); }
    const g = b.build(), hand = (l, w, z) => { const h = batch({ vary: 0 }); h.box('black', [w, l, 0.006], [0, l * 0.42, z]); const o = h.build(); g.add(o); return o; }, H = hand(r * 0.58, r * 0.1, 0.05), Mi = hand(r * 0.86, r * 0.065, 0.058); let tH = 0, tM = 0, first = true;
    return Object.assign(g, { set(v) { const [h, m] = v.split(':').map(Number); let a = -((h % 12) + m / 60) / 12 * Math.PI * 2, c = -(h * 60 + m) / 60 * Math.PI * 2; tH = a; tM = c; if (first) { H.rotation.z = a; Mi.rotation.z = c; first = false; } }, update(dt) { const k = 1 - Math.exp(-dt * 2.2); H.rotation.z += Math.atan2(Math.sin(tH - H.rotation.z), Math.cos(tH - H.rotation.z)) * k; Mi.rotation.z += Math.atan2(Math.sin(tM - Mi.rotation.z), Math.cos(tM - Mi.rotation.z)) * k; } });
  }
  // The one lamp on the machine with the hand-lettered GA card. level(0..1). Origin at the lamp, facing +Z.
  function gaLamp({ size = 0.045, card = true } = {}) {
    const g = new THREE.Group(), b = batch({ vary: 0, cast: false }); b.cyl('brass', [size * 1.45, size * 1.45, 0.02, 20], [0, 0, -0.004], [Math.PI / 2, 0, 0]); g.add(b.build());
    const m = own(new THREE.MeshStandardMaterial({ color: '#3a1206', emissive: '#ff9a3c', emissiveIntensity: 0, roughness: 0.2 })), d = new THREE.Mesh(own(new THREE.SphereGeometry(size, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), m); d.rotation.x = Math.PI / 2; g.add(d);
    const h = halo('#ff9a40', size * 8.5, [0, 0, size * 1.3], 1.5), l = new THREE.PointLight('#ff9a48', 0, 4, 2); l.position.z = 0.3; g.add(h, l);
    if (card) { const c = decal([size * 4.6, size * 2.7], [0, -size * 3.3, 0.004], [0, 0, 0.03], (x, W, H) => { x.fillStyle = '#efe6d0'; x.fillRect(0, 0, W, H); x.fillStyle = '#14100c'; x.font = `700 ${H * 0.92}px "Epoch Mono", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GA', W / 2, H * 0.55); }, { px: 128 }); g.add(c); g.card = c; }
    g.level = (v) => { m.emissiveIntensity = v * 5; h.level(v); l.intensity = v * 0.9; }; g.level(0); g.light = l; g.show = (on) => { for (const o of g.children) if (o !== l) o.visible = on; }; /* the light itself stays, or every material would recompile */ return g;
  }
  const props = {
    // the cable key: mahogany block, two brass levers with ivory knobs. Left lever is a dot, right lever a dash, as in src/games/light-view.js (same design in its units, times 0.4545).
    key(b, p, s = 1) { const K = '#ffc55e/0.25/0.35', W = '#5b3018/0.5', I = '#f0dfba/0.35'; b.at(p, [0, 0, 0], () => { b.on(W, [0.5, 0.008, 0.4], [0, 0, 0.01]); b.box(K, [0.5, 0.008, 0.012], [0, 0.006, 0.212]); b.on(W, [0.44, 0.027, 0.34], [0, 0.008, 0]); b.on('#1c1512/0.25', [0.4, 0.006, 0.3], [0, 0.035, 0]);
      for (const x of [-0.1, 0.1]) { b.box(K, [0.075, 0.05, 0.03], [x, 0.062, -0.05]); b.cyl(K, [0.011, 0.011, 0.1, 10], [x, 0.085, -0.05], [0, 0, Math.PI / 2]); b.box(K, [0.034, 0.018, 0.29], [x, 0.089, 0.005]); b.cyl(K, [0.016, 0.016, 0.03, 10], [x, 0.105, -0.125]); b.cyl(K, [0.01, 0.01, 0.03, 8], [x, 0.109, 0.13]); b.cyl(I, [0.05, 0.043, 0.024, 20], [x, 0.133, 0.13]); b.tor(K, [0.047, 0.0045, 20], [x, 0.145, 0.13], [Math.PI / 2, 0, 0]); }
      for (const x of [-0.17, 0.17]) b.cyl(K, [0.016, 0.02, 0.05, 10], [x, 0.064, -0.115]); }, s * 0.4545); },
    book(b, [w, h, d], p, yaw = 0, cover = 'leather') { b.at(p, [0, yaw, 0], () => { b.on(cover, [w, h, d], [0, 0, 0]); b.on('paper', [w * 0.97, h * 0.72, d * 0.96], [w * 0.025, h * 0.14, 0]); }); },
    openBook(b, p, yaw = 0, s = 1, cover = 'leather') { b.at(p, [0, yaw, 0], () => { b.on(cover, [0.5, 0.012, 0.34], [0, 0, 0]); for (const k of [-1, 1]) { b.box('paper', [0.235, 0.022, 0.32], [k * 0.12, 0.024, 0], [0, 0, k * 0.07]); } b.box('dark', [0.006, 0.02, 0.32], [0, 0.026, 0]); }, s); },
    cup(b, p, mat = 'ceramic', saucer = true, s = 1) { b.at(p, [0, 0.6, 0], () => { if (saucer) b.lathe(mat, [[0, 0.004], [0.045, 0.004], [0.075, 0.016], [0.07, 0.012]], [0, 0, 0]); b.lathe(mat, [[0, 0.008], [0.024, 0.008], [0.036, 0.03], [0.042, 0.068], [0.038, 0.068], [0.03, 0.03], [0, 0.02]], [0, 0, 0]); b.tor(mat, [0.018, 0.005, 12], [0.053, 0.042, 0]); b.can('#2a1408/0.2', [0.036, 0.036, 0.002, 14], [0, 0.056, 0]); }, s); },
    crate(b, [w, h, d], p, yaw = 0, { mat = 'pine', open = false, r = Math.random } = {}) { b.at(p, [0, yaw, 0], () => { const n = Math.max(2, Math.round(h / 0.13)), t = 0.018; b.on('black', [w - 0.05, h - 0.03, d - 0.05], [0, 0.005, 0]); for (let i = 0; i < n; i++) { const y = (h / n) * i, s = h / n - 0.014; for (const k of [-1, 1]) { b.on(mat, [w, s, t], [0, y, k * d / 2]); b.on(mat, [t, s, d], [k * w / 2, y, 0]); } } for (const i of [-1, 1]) for (const k of [-1, 1]) { b.on(mat, [0.06, h, t], [i * (w / 2 - 0.03), 0, k * (d / 2 + t)]); b.on(mat, [t, h, 0.06], [i * (w / 2 + t), 0, k * (d / 2 - 0.03)]); } if (!open) { const m = Math.max(3, Math.round(d / 0.13)); for (let i = 0; i < m; i++) b.on(mat, [w + 0.03, t, d / m - 0.012], [0, h, -d / 2 + (d / m) * (i + 0.5)]); } }); },
    stool(b, p, h = 0.5, mat = 'oak') { b.at(p, [0, 0.4, 0], () => { b.can(mat, [0.16, 0.16, 0.03, 18], [0, h - 0.03, 0]); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.cyl(mat, [0.014, 0.018, h, 8], [Math.cos(a) * 0.13, h / 2 - 0.01, Math.sin(a) * 0.13], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]); } }); },
    // Chairs. p = floor position, yaw = the way the sitter faces (Math.PI = the window). style: 'windsor' | 'bentwood' | 'kitchen' | 'office'. Seat height 0.45.
    chair(b, p, yaw = Math.PI, style = 'windsor', mat) { b.at(p, [0, yaw, 0], () => { const m = mat || (style === 'office' ? 'iron' : style === 'kitchen' ? 'pine' : 'dark'), sh = 0.45;
      if (style === 'office') { b.on('cloth', [0.44, 0.06, 0.42], [0, sh - 0.05, 0]); b.box('cloth', [0.4, 0.3, 0.05], [0, 0.82, -0.23], [-0.12, 0, 0]); b.box(m, [0.05, 0.34, 0.02], [0, 0.6, -0.225], [-0.08, 0, 0]); b.can(m, [0.025, 0.025, 0.32], [0, 0.08, 0]); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.box(m, [0.27, 0.03, 0.04], [Math.cos(a) * 0.13, 0.075, -Math.sin(a) * 0.13], [0, a, 0]); b.sph('black', 0.028, [Math.cos(a) * 0.26, 0.03, -Math.sin(a) * 0.26]); } return; }
      b.on(m, [0.44, 0.035, 0.42], [0, sh - 0.035, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(m, [0.018, 0.015, sh, 8], [x * 0.19, sh / 2 - 0.01, z * 0.17], [z * 0.08, 0, -x * 0.09]); for (const x of [-1, 1]) b.box(m, [0.018, 0.018, 0.34], [x * 0.2, 0.2, 0]);
      if (style === 'windsor') { for (let i = 0; i < 6; i++) b.cyl(m, [0.008, 0.009, 0.44, 6], [-0.17 + i * 0.068, sh + 0.21, -0.2], [-0.12, 0, 0]); b.box(m, [0.46, 0.07, 0.028], [0, sh + 0.45, -0.228], [-0.12, 0, 0]); for (const x of [-1, 1]) { b.box(m, [0.04, 0.025, 0.34], [x * 0.23, sh + 0.2, -0.05]); b.cyl(m, [0.012, 0.012, 0.2, 6], [x * 0.23, sh + 0.1, 0.1]); } }
      else if (style === 'bentwood') { b.tube(m, [[-0.2, sh, -0.19], [-0.19, sh + 0.26, -0.22], [0, sh + 0.46, -0.25], [0.19, sh + 0.26, -0.22], [0.2, sh, -0.19]], 0.015, 26); b.tube(m, [[-0.11, sh, -0.19], [-0.1, sh + 0.2, -0.215], [0, sh + 0.32, -0.23], [0.1, sh + 0.2, -0.215], [0.11, sh, -0.19]], 0.011, 22); }
      else { for (const x of [-1, 1]) b.box(m, [0.035, 0.5, 0.03], [x * 0.19, sh + 0.24, -0.22], [-0.1, 0, 0]); for (const y of [0.18, 0.32, 0.45]) b.box(m, [0.4, 0.06, 0.018], [0, sh + y, -0.2 - y * 0.08], [-0.1, 0, 0]); } }); },
    // A cable from a to b that hangs. drop = how far.
    cable(b, a, c, drop = 0.15, rad = 0.008, mat = 'rubber') { b.tube(mat, [a, [lerp(a[0], c[0], 0.25), lerp(a[1], c[1], 0.25) - drop * 0.75, lerp(a[2], c[2], 0.25)], [lerp(a[0], c[0], 0.5), lerp(a[1], c[1], 0.5) - drop, lerp(a[2], c[2], 0.5)], [lerp(a[0], c[0], 0.75), lerp(a[1], c[1], 0.75) - drop * 0.75, lerp(a[2], c[2], 0.75)], c], rad, 20); },
  };
  // Cloth: a sheet or coat as a height field. f(u, v) -> [x, y, z], u and v 0..1
  const cloth = (f, nu = 24, nv = 24) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i) + 0.5, 0.5 - p.getY(i)); p.setXYZ(i, ...v); } g.computeVertexNormals(); return g; };
  return { THREE, M, halos, batch, own, canvas, decal, halo, screen, clock, gaLamp, props, cloth, rng, clamp, lerp, smooth, dispose() { trash.forEach((x) => x.dispose?.()); trash.clear(); mats.clear(); } };
}
