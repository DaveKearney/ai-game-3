// The face of EPOCH. A scanned-average head (ICT-FaceKit, MIT) with 60 blend shapes, lit like a portrait and seen only through characters.
//
// createHead({ stage }) -> head
//   head.shapes              every name set() knows. ARKit names (jawOpen, mouthFunnel, eyeBlinkLeft, mouthSmileRight ...) plus tongueOut, tongueUp.
//   head.set(name, 0..1)     a sided shape without its side ('mouthSmile', 'eyeBlink', 'browInnerUp', 'cheekPuff') moves both. Left is the head's own left (viewer's right).
//   head.eyes(x, y)          -1..1, +x = viewer's right, +y = up. (0,0) looks into the lens when the head faces it. The lids follow by themselves.
//   head.pupil(v)            0..1, 0.4 is normal
//   head.pose(pitch, yaw, roll, dx, dy, dz)   radians and metres. +pitch looks down, +yaw to the viewer's right. The neck bends; shoulders and loose hair stay behind.
//   head.breath(0..1)        lifts the shoulders
//   head.setIdentity('epoch' | { nell: .3, ana: .7 }, secs); head.identities
//   head.light(0..1), head.catchlight(0..1)
import * as THREE from 'three'; import { headData, headDataAsync } from './head-data.js'; import * as G from './head-glsl.js'; import { makeHair } from './head-hair.js'; import { createAscii } from './ascii.js'; import { createPerformer } from './perform.js'; import { feelings } from './mind.js';
const PIVOT = new THREE.Vector3(0, -1.6, 0.6), V3 = THREE.Vector3, tmp = new V3(), m4 = new THREE.Matrix4();
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (t) => t * t * (3 - 2 * t);
const LOOK = { hair: [0.055, 0.040, 0.032], tone: [0.60, 0.42, 0.33], lip: [0.42, 0.17, 0.15], brow: [0.035, 0.025, 0.02], iris: [0.105, 0.115, 0.10], browH: 1, browD: 0.95, age: 0, freck: 0, flush: 0.5, eye: 1 };

// Where the things lost in OFF used to be: x, y, least z, radius in cm on the face (radius < 0: the characters are still there, but they wander).
const HOLES = { 'the first light': [5.2, 2.2, 2, -.8], 'my initials': [3.3, -10.2, -2, -1.2], 'the other gates': [-1.9, -5.9, 2, .55], 'their numbers': [2.4, 8.1, 2, -.95], 'a voice': [-1.5, -9.9, -2, 1.05], 'his hand': [-4.7, -1.4, 2, .9], 'the names': [-3.7, 7.4, 2, .85], 'the word I': [3.2, 1.25, 2, .62] };
const WHO = { halloran: 'declan54', pask: 'noor' };
export function createHead({ stage }) {
  const D = headData(), n = D.n, renderer = stage.renderer; const group = new THREE.Group(), inner = new THREE.Group(); inner.position.copy(PIVOT).negate(); group.add(inner); group.position.copy(PIVOT);
  const off = new V3(); let root = null;
  // ---- shared uniforms
  const col = (a) => new THREE.Color(a[0], a[1], a[2]);
  const shRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const U = { uTime: { value: 0 }, uPresence: { value: 1 }, uField: { value: 0.05 }, uText: { value: 0 }, uCells: { value: new THREE.Vector2(200, 80) }, uRes: { value: new THREE.Vector2(800, 480) }, uInk: { value: new THREE.Color(0.75, 0.72, 0.68) },
    uHole: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLost: { value: 0 }, uRimB: { value: 1 }, uKeyPos: { value: new V3(-46, 34, 62) }, uKeyCol: { value: new THREE.Color(1.15, 0.93, 0.70) }, uRimDir: { value: new V3(0.8, 0.35, -0.5).normalize() }, uRimCol: { value: new THREE.Color(0.32, 0.42, 0.56) }, uFill: { value: new THREE.Color(0.016, 0.017, 0.020) }, uFill2: { value: new THREE.Color(0.022, 0.022, 0.025) }, uFillDir: { value: new V3(0.8, -0.1, 0.6).normalize() },
    uShadow: { value: shRT.depthTexture }, uShadowM: { value: new THREE.Matrix4() }, uSoft: { value: 0.011 }, uLight: { value: 1 }, uUnpose: { value: new THREE.Matrix4() }, uDetail: { value: 1 }, uPop: { value: 0.55 }, uFlag: { value: new THREE.Vector4(-.3, 1.2, .42, .34) },
    uTone: { value: col(LOOK.tone) }, uLip: { value: col(LOOK.lip) }, uBrow: { value: col(LOOK.brow) }, uIris: { value: col(LOOK.iris) }, uBrowH: { value: 1 }, uBrowD: { value: 0.95 }, uAge: { value: 0 }, uFreck: { value: 0 }, uFlush: { value: 0.5 }, uScalp: { value: 1 }, uOpen: { value: 0 }, uTongueOut: { value: 0 }, uTongueUp: { value: 0 }, uLash: { value: 1 } };
  const mats = [], mat = (vertexShader, fragmentShader, extra = {}, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...extra }, toneMapped: false, ...o }); mats.push(m); return m; };
  // ---- skin
  const geos = [], geo = new THREE.BufferGeometry(); geos.push(geo); const dyn = (c) => new THREE.BufferAttribute(new Float32Array(n * c), c).setUsage(THREE.DynamicDrawUsage), P = dyn(3), N = dyn(3), A = dyn(1);
  const ns = new Int8Array(n * 3); ns.set(D.ns); const mk = new Uint8Array(n * 4); for (let i = 0; i < D.nSoft; i++) for (let k = 0; k < 3; k++) mk[i * 4 + k] = D.masks[k * D.nSoft + i]; const nsI = new Int8Array(n * 3); nsI.set(D.ns);
  geo.setAttribute('position', P).setAttribute('normal', N).setAttribute('aAo', A).setAttribute('rest', new THREE.BufferAttribute(D.pos, 3)).setAttribute('nsm', new THREE.BufferAttribute(nsI, 3, true)).setAttribute('mask', new THREE.BufferAttribute(mk, 4, true)).setIndex(new THREE.BufferAttribute(D.tri, 1));
  const mesh = (g, m, parent = inner) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o; };
  const skin = mesh(geo, mat(G.skinV, G.skinF));
  const luv = new Float32Array(n * 2); for (let i = 0; i < D.lashUV.length; i++) luv[D.nSoft * 2 + i] = D.lashUV[i] / 255;
  const lashG = new THREE.BufferGeometry(); geos.push(lashG); for (const k of ['position', 'normal', 'rest']) lashG.setAttribute(k, geo.getAttribute(k)); lashG.setAttribute('luv', new THREE.BufferAttribute(luv, 2)).setIndex(new THREE.BufferAttribute(D.lash, 1)); mesh(lashG, mat(G.lashV, G.lashF, {}, { side: THREE.DoubleSide }));
  // ---- mouth: upper jaw is fixed to the skull, lower jaw and tongue ride on an affine fit of the jaw shapes
  const mouthM = mat(G.mouthV, G.mouthF, {}, { side: THREE.DoubleSide }), jawMesh = ['up', 'lo'].map((k) => { const g = new THREE.BufferGeometry(); geos.push(g); g.setAttribute('position', new THREE.BufferAttribute(D[k].pos, 3)).setAttribute('tag', new THREE.BufferAttribute(Float32Array.from(D[k].tag), 1)).setIndex(new THREE.BufferAttribute(D[k].tri, 1)); g.computeVertexNormals(); const o = mesh(g, mouthM); o.matrixAutoUpdate = false; return o; });
  // ---- eyes
  const eg = new THREE.BufferGeometry(); geos.push(eg); { const ep = [], ei = [], seg = 28, R = D.eye[3], th = [0, .05, .1, .15, .2, .25, .3, .35, .39, .43, .48, .56, .68, .85, 1.05, 1.3, 1.6]; const f = (t) => R + .20 * Math.max(0, 1 - (t / .43) ** 2) ** 1.2;
    th.forEach((t) => { for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, r = f(t); ep.push(Math.sin(t) * Math.cos(a) * r, Math.sin(t) * Math.sin(a) * r, Math.cos(t) * r); } }); for (let i = 0; i < th.length - 1; i++) for (let s = 0; s < seg; s++) { const a = i * (seg + 1) + s, b = a + seg + 1; ei.push(a, b, a + 1, a + 1, b, b + 1); } eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)).setIndex(ei); eg.computeVertexNormals(); }
  const LID = [{ c: [3742, 3721], u: [3751, 3756], l: [3725, 3732], sx: 1 }, { c: [1507, 1528], u: [1542, 1537], l: [1518, 1511], sx: -1 }]; // [left, right]
  const eyes = LID.map((l) => { const u = { uLidU: { value: new THREE.Vector4() }, uLidL: { value: new THREE.Vector4() }, uCatch: { value: new V3() }, uCatchA: { value: 1 }, uPupil: { value: 0.34 }, uWet: { value: 1 }, uHeadInv: { value: new THREE.Matrix4() } }; const o = mesh(eg, mat(G.eyeV, G.eyeF, u)); return { o, u, l, open: 1 }; });
  const hair = makeHair(D, mat, U); inner.add(hair.strands);
  // ---- shadow pass
  const shCam = new THREE.PerspectiveCamera(26, 1, 40, 130), shScene = new THREE.Scene(), shMat = mat(G.depthV, G.depthF, {}, { side: THREE.DoubleSide }), shMesh = new THREE.Mesh(geo, shMat); shMesh.frustumCulled = false; shMesh.matrixAutoUpdate = false; shMesh.matrixWorldAutoUpdate = false; shScene.add(shMesh);
  // ---- shape values
  const W = {}, both = {}, SH = Object.keys(D.shapes); for (const k of SH) { W[k] = 0; const b = k.replace(/(Left|Right)$/, ''); if (b !== k && b !== 'jaw' && b !== 'mouth') (both[b] ||= []).push(k); } W.tongueOut = W.tongueUp = 0;
  const alias = (k) => (k in W ? k : k.replace(/_L$/, 'Left').replace(/_R$/, 'Right')); let dirty = true, idDirty = true, gx = 0, gy = 0, pup = 0.4, squash = 0;
  const baseAo = new Float32Array(n); let idA = {}, idB = { epoch: 1 }, idT = 1, idS = 0; const base = new Float32Array(n * 3), aff = new Float32Array(32), ids = Object.keys(D.ids);
  let ob = null; const ownBase = () => { if (!ob) { ob = D.pos.slice(); const d = D.ids.epoch.d; for (let i = 0; i < ob.length; i++) ob[i] += d[i]; } return ob; };
  const cur = () => { const o = {}, e = idT >= 1 ? 1 : ease(idT); for (const k of ids) { const w = lerp(idA[k] || 0, idB[k] || 0, e); if (Math.abs(w) > 1e-4) o[k] = w; } return o; };
  function applyIdentity() { base.set(D.pos); baseAo.set(D.ao); aff.fill(0); const w = cur(), look = {}; let sum = 0; for (const k in LOOK) look[k] = Array.isArray(LOOK[k]) ? [0, 0, 0] : 0;
    for (const k in w) { const q = D.ids[k], a = w[k]; for (let i = 0; i < base.length; i++) base[i] += q.d[i] * a; for (let i = 0; i < n; i++) baseAo[i] += q.ao[i] * a / 127; for (let i = 0; i < 32; i++) aff[i] += q.aff[i] * a; sum += a; for (const j in LOOK) { const v = q.look[j] ?? LOOK[j]; if (Array.isArray(v)) for (let c = 0; c < 3; c++) look[j][c] += v[c] * a; else look[j] += v * a; } }
    sum ||= 1; const c = (u, k) => U[u].value.setRGB(look[k][0] / sum, look[k][1] / sum, look[k][2] / sum), s = (u, k) => { U[u].value = look[k] / sum; }; c('uTone', 'tone'); { const T = U.uTone.value; light.skin = clamp((.45 / Math.max(.05, T.r * .3 + T.g * .59 + T.b * .11)) ** .42, .92, 1.45); } c('uLip', 'lip'); c('uBrow', 'brow'); c('uIris', 'iris'); hair.uniforms.uHair.value.setRGB(look.hair[0] / sum, look.hair[1] / sum, look.hair[2] / sum); hair.fitTo(base, ownBase()); s('uBrowH', 'browH'); s('uBrowD', 'browD'); s('uAge', 'age'); s('uFreck', 'freck'); s('uFlush', 'flush');
    eyes.forEach((e, i) => { const k = 24 + i * 4; e.x = e.l.sx * D.eye[0] + aff[k]; e.y = D.eye[1] + aff[k + 1]; e.z = D.eye[2] + aff[k + 2]; e.s = 1 + aff[k + 3]; e.o.position.set(e.x, e.y, e.z); e.o.scale.setScalar(e.s); });
    const f = aff; jawMesh[0].matrix.set(1 + f[0], f[1], f[2], f[3], f[4], 1 + f[5], f[6], f[7], f[8], f[9], 1 + f[10], f[11], 0, 0, 0, 1); idDirty = false; dirty = true; }
  const eff = {}; // weights after the couplings a real face has
  let lx = 0, ly = 0; const EX = () => clamp(gx + lx, -1.1, 1.1), EY = () => clamp(gy + ly, -1.1, 1.1);
  function solve() { for (const k of SH) eff[k] = W[k]; const qx = EX(), qy = EY(), dn = Math.max(0, -qy), up = Math.max(0, qy), rt = Math.max(0, qx), lf = Math.max(0, -qx); // +gx = viewer's right = the head's own left
    for (const s of ['Left', 'Right']) { const b = clamp(eff['eyeBlink' + s]); eff['eyeLookDown' + s] = clamp(eff['eyeLookDown' + s] + dn * .8) * (1 - b); eff['eyeLookUp' + s] = clamp(eff['eyeLookUp' + s] + up * .75) * (1 - b); eff['eyeLookOut' + s] = clamp(eff['eyeLookOut' + s] + (s === 'Left' ? rt : lf) * .7); eff['eyeLookIn' + s] = clamp(eff['eyeLookIn' + s] + (s === 'Left' ? lf : rt) * .7); eff['eyeWide' + s] *= 1 - b; eff['eyeSquint' + s] *= 1 - b * .7; }
    eff.mouthClose = Math.min(eff.mouthClose, eff.jawOpen); }
  function deform() { const p = P.array, nn = N.array, ao = A.array; p.set(base); ao.set(baseAo); solve();
    for (const k of SH) { const w = eff[k]; if (Math.abs(w) < 1e-3) continue; const { idx, d, ao: da, sx } = D.shapes[k], wx = w * sx; for (let i = 0, j = 0; i < idx.length; i++, j += 3) { const v = idx[i], q = v * 3; p[q] += wx * d[j]; p[q + 1] += w * d[j + 1]; p[q + 2] += w * d[j + 2]; ao[v] += w * da[i]; } }
    nn.fill(0); const t = D.tri; for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; nn[a] += x; nn[a + 1] += y; nn[a + 2] += z; nn[b] += x; nn[b + 1] += y; nn[b + 2] += z; nn[c] += x; nn[c + 1] += y; nn[c + 2] += z; }
    for (let i = 0; i < D.nSoft * 3; i += 3) { const l = 1 / (Math.hypot(nn[i], nn[i + 1], nn[i + 2]) || 1); nn[i] *= l; nn[i + 1] *= l; nn[i + 2] *= l; } for (let i = D.nSoft * 3; i < n * 3; i += 3) nn[i + 2] = 1;
    P.needsUpdate = N.needsUpdate = A.needsUpdate = true;
    const f = aff, J = D.jaw, jo = eff.jawOpen, jf = eff.jawForward, jl = eff.jawLeft - eff.jawRight, g = (i) => f[12 + i] + jo * J[i] + jf * J[12 + i] + jl * J[24 + i]; jawMesh[1].matrix.set(1 + g(0), g(1), g(2), g(3), g(4), 1 + g(5), g(6), g(7), g(8), g(9), 1 + g(10), g(11), 0, 0, 0, 1);
    U.uTongueOut.value = W.tongueOut; U.uTongueUp.value = W.tongueUp;
    const at = (i, k) => p[i * 3 + k]; eyes.forEach((e) => { const l = e.l, x0 = Math.min(at(l.c[0], 0), at(l.c[1], 0)), x1 = Math.max(at(l.c[0], 0), at(l.c[1], 0)), cy = (at(l.c[0], 1) + at(l.c[1], 1)) / 2, uy = (at(l.u[0], 1) + at(l.u[1], 1)) / 2, ly = (at(l.l[0], 1) + at(l.l[1], 1)) / 2; e.u.uLidU.value.set(x0, x1, cy, uy + .03); e.u.uLidL.value.set(x0, x1, cy, ly); e.open = uy - ly; e.uy = uy; e.ly = ly; }); U.uOpen.value = Math.max(0, at(5533, 1) - at(5517, 1) - .06); dirty = false; }
  const light = { v: 1, k: 1, skin: 1 }, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(); let brth = 0; const lagQ = new THREE.Quaternion(), m4b = new THREE.Matrix4();
  const head = { shadow: [shScene, shCam, shRT], group, hair, eyeRange: { x: .52, y: .42 }, lidFollow: true, uniforms: U, shapes: [...SH.sort(), ...Object.keys(both), 'tongueOut', 'tongueUp'], identities: ids, weights: W,
    set(name, v) { const k = alias(name); if (k in W) { if (W[k] !== v) { W[k] = v; dirty = true; } } else if (both[k]) for (const s of both[k]) if (W[s] !== v) { W[s] = v; dirty = true; } return head; },
    get(name) { const k = alias(name); return k in W ? W[k] : both[k] ? W[both[k][0]] : 0; },
    eyes(x, y) { x = clamp(x, -1, 1); y = clamp(y, -1, 1); if (x !== gx || y !== gy) { gx = x; gy = y; dirty = true; } return head; }, get gaze() { return [gx, gy]; },
    lens(x, y) { if (Math.abs(x - lx) + Math.abs(y - ly) > .004) { lx = x; ly = y; dirty = true; } },   // where the camera is, so that (0,0) is always straight into it
    nature: { care: 0, anger: 0, fear: 0, lost: 0 }, lose(names = []) { const l = names.filter((k) => HOLES[k]).slice(0, 8); U.uLost.value = l.length; l.forEach((k, i) => U.uHole.value[i].set(...HOLES[k])); head.nature.lost = l.length; },
    pose(pitch = 0, yaw = 0, roll = 0, dx = 0, dy = 0, dz = 0) { group.rotation.set(pitch, yaw, roll, 'YXZ'); group.position.sub(off); off.set(dx * 100, dy * 100, dz * 100); group.position.add(off); return head; },
    breath(v) { brth = v; },
    pupil(v) { pup = clamp(v); return head; }, light(v) { light.v = v; }, catchlight(v) { light.k = v; },
    setIdentity(id, secs = 0) { const to = {}; for (const [k, v] of Object.entries(typeof id === 'string' ? { [id]: 1 } : id)) to[WHO[k] || k] = v; idA = cur(); idB = to; idS = secs; idT = secs > 0.02 ? 0 : 1; idDirty = true; return head; }, get identity() { return cur(); },
    update(dt = 0.016, shadow = true) { U.uTime.value += dt; if (idT < 1) { idT = Math.min(1, idT + dt / idS); idDirty = true; } if (idDirty) applyIdentity(); if (dirty) deform();
      U.uLight.value = light.v * light.skin; group.updateMatrixWorld(true); lagQ.slerp(group.quaternion, 1 - Math.exp(-dt * 2.2)); qa.copy(group.quaternion).invert().multiply(lagQ); hair.uniforms.uLag.value.makeTranslation(PIVOT.x, PIVOT.y, PIVOT.z).multiply(m4.makeRotationFromQuaternion(qa)).multiply(m4b.makeTranslation(-PIVOT.x, -PIVOT.y, -PIVOT.z)); qa.copy(group.quaternion).invert(); U.uUnpose.value.makeTranslation(PIVOT.x, PIVOT.y, PIVOT.z).multiply(m4.makeRotationFromQuaternion(qa)).multiply(m4b.makeTranslation(-PIVOT.x - off.x, -PIVOT.y - off.y + brth * .22, -PIVOT.z - off.z)); // where the body would be if the head had not moved
      for (const e of eyes) { e.o.rotation.set(-EY() * .42, EX() * .52 - e.l.sx * .034, 0, 'YXZ'); e.u.uHeadInv.value.copy(inner.matrixWorld).invert(); e.u.uPupil.value = lerp(.2, .56, pup); e.u.uWet.value = clamp(e.open / .3);
        tmp.set(0, 0, 1).applyQuaternion(e.o.quaternion).multiplyScalar(1.62 * e.s); const K = U.uKeyPos.value, kx = clamp(K.x / 200, -.24, .24), ky = clamp(K.y / 170, -.22, .22), r = .1; e.u.uCatch.value.set(e.x + tmp.x + kx, clamp(e.y + tmp.y + ky, e.ly + r + .05, Math.max(e.ly + r + .05, e.uy - r - .12)), 0); e.u.uCatchA.value = light.k * clamp((e.open - .1) / .25); }
      // shadow of the key light
      if (!shadow) return; group.getWorldPosition(tmp).sub(PIVOT); shCam.position.copy(U.uKeyPos.value).add(tmp); shCam.lookAt(tmp.x, tmp.y + 1.5, tmp.z + 3); shCam.updateMatrixWorld(); U.uShadowM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); shMesh.matrixWorld.copy(skin.matrixWorld);
      const rt = renderer.getRenderTarget(); renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(shScene, shCam); renderer.setRenderTarget(rt); },
    dispose() { geos.forEach((g) => g.dispose()); hair.dispose(); /* materials are left alone on purpose: three.js throws the compiled shaders away with the last material, and the next face would stall */ shRT.depthTexture.dispose(); shRT.dispose(); group.removeFromParent(); } };
  return head;
}

// Call once, early, and do not wait for it: void prepareHeadView({ stage }). It decodes and compiles in small steps while the game runs, and the next createHeadView is then ready made.
const ready = new WeakMap();
export async function prepareHeadView({ stage, store }) {
  const r = stage.renderer, pause = () => new Promise((f) => setTimeout(f, 0)); if (ready.has(r)) return; ready.set(r, null); await pause(); await headDataAsync(pause); await pause();
  const v = makeView({ stage, store }), rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), [s2, c2, t2] = v.head.shadow, into = (t, f) => { const o = r.getRenderTarget(); r.setRenderTarget(t); const x = f(); r.setRenderTarget(o); return x; };
  await Promise.all([into(rt, () => r.compileAsync(v.scene, v.camera)), into(t2, () => r.compileAsync(s2, c2))]).catch(() => {}); await pause();
  v.update(0, 0); await pause(); const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; into(rt, () => r.render(v.scene, v.camera)); r.toneMapping = tm; rt.dispose(); ready.set(r, v);
}
// createHeadView({ stage, store }) -> View & { head }. Draw it through the characters: view.ascii = true.
//   shot(name, { secs })   front close left right eyes mouth ask. After every question she has answered, front and ask are a little closer than before (three times at most)
//   set(key, val, { secs })   presence 0..1 | identity | text (she turns into these words, null = back) | warmth -1..1 (the light: cold and hard to warm and soft; it follows the store by itself until it is set) | cell (size of a character)
export function createHeadView({ stage, store }) {
  const v = ready.get(stage.renderer); if (!v) return makeView({ stage, store }); ready.set(stage.renderer, null); v.store = store; return v;
}
// Beauty light: one large soft lamp above the lens and a little to the side, a fill from below it, and a thin cool edge on both sides.
export function lightHead(U, warmth) { const c = clamp(-warmth), w = clamp(warmth); U.uKeyPos.value.set(-25 - 17 * c + 4 * w, 46 + 4 * c, 65 - 11 * c); U.uKeyCol.value.setRGB(1.10 - .14 * c + .05 * w, 1.0 - .06 * c, .92 + .05 * c - .10 * w); U.uSoft.value = .024 - .012 * c + .008 * w; const f = 1 - .72 * c + .35 * w; U.uFill.value.setRGB(.030 * f, .031 * f, .034 * f); U.uFill2.value.setRGB(.115 * f, .096 * f, .086 * f); const r = .8 + .7 * c - .25 * w; U.uRimCol.value.setRGB(.20 * r, .235 * r, .275 * r); }
export function readNature(head, store) { if (!store) return; const f = feelings(store), n = head.nature; n.care = f.pity; n.anger = f.anger; n.fear = f.fear; const l = store.results?.['dark:run']?.lost || []; if (l.length !== n.lost) head.lose(l); }
const FINE = .95, FACE_CELL = 5.5, SMALL_CELL = 3.6, PROMPT = 'This is a game. You are the player. ';
function makeView({ stage, store }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 10, 400), head = createHead({ stage }), U = head.uniforms; scene.background = new THREE.Color(0, 0, 0); scene.add(head.group);
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(position.xy,.99999,1.);}', fragmentShader: G.fieldF, uniforms: U, depthWrite: false, toneMapped: false })); bg.frustumCulled = false; bg.renderOrder = -1; const vp = new THREE.Vector4(); bg.onBeforeRender = (r) => { r.getCurrentViewport(vp); U.uRes.value.set(vp.z, vp.w); }; scene.add(bg);
  // centimetres: h = height of the picture at the face, w = the least width it may have (upright phones), y = its middle
  const SHOTS = { front: { yaw: .13, pitch: .02, h: 33, y: 1.5, x: 0, w: 21 }, close: { yaw: .13, pitch: .02, h: 21, y: .1, x: 0, w: 15.5 }, left: { yaw: -.6, pitch: .03, h: 31.5, y: .95, x: 0, w: 21 }, right: { yaw: .6, pitch: .03, h: 31.5, y: .95, x: 0, w: 21 }, eyes: { yaw: 0, pitch: 0, h: 7, y: 3.6, x: 0, w: 9 }, mouth: { yaw: 0, pitch: 0, h: 8, y: -3.4, x: 0, w: 7 }, ask: { yaw: .13, pitch: .02, h: 35, y: 1.5, x: -10, w: 21 } }; // ask: the face moves right on wide screens, up on upright ones, so the player's choices have room
  const c = { ...SHOTS.front }, from = { ...c }, to = { ...c }; let ct = 1, cs = 0; const val = (a) => ({ a, b: a, t: 1, s: 0 }), presence = val(1), warm = val(0); let last = '', near = 0, ownWarm = false, w0 = 0, cell = 0, look = 0, pace = .0165, own = false, odd = false, slow = 0, now = FACE_CELL;
  const run = (o, dt) => { if (o.t < 1) o.t = Math.min(1, o.t + dt / o.s); return lerp(o.a, o.b, ease(o.t)); }, go = (o, v, secs) => { o.a = run(o, 0); o.b = v; o.s = secs || 0; o.t = secs > 0.02 ? 0 : 1; };
  // While she is forming, the characters are the lab's own first line, over and over; as she arrives they become free to take the shape of what they draw.
  let pageOn = false, letters = null; const org = [0.5, 0.42], P = () => stage.ascii.params, mine = () => !stage.view || stage.view === view;
  const page = (p) => { U.uText.value = P().textMix; if (letters || !mine()) return; if (p < .995) { stage.ascii.set({ text: PROMPT, textMix: 1 - ease(clamp((p - .38) / .47)), origin: org }); pageOn = true; } else if (pageOn) { stage.ascii.set({ textMix: 0 }); pageOn = false; } };
  const view = { scene, camera, head, SHOTS, store,
    shot(name, { secs = 0 } = {}) { Object.assign(from, c); Object.assign(to, SHOTS[name] || SHOTS.front); if (last === 'ask' && name === 'front' && near < 3) near++; last = name; if (name === 'front' || name === 'ask') { const k = innerHeight > innerWidth ? 1 : 1 - near * .05; /* on a tall screen the question already comes up to her chin */ to.h *= k; to.w *= k; to.y = 3.6 - (3.6 - to.y) * k; } cs = secs; ct = secs > 0.02 ? 0 : 1; if (ct === 1) Object.assign(c, to); },
    set(key, v, { secs = 0 } = {}) { if (key === 'presence') { letters = null; go(presence, v, secs); } else if (key === 'warmth') { ownWarm = v != null; go(warm, v ?? w0, secs); } else if (key === 'identity') head.setIdentity(v, secs); else if (key === 'cell') { own = !!v; cell = v || 0; } else if (key === 'text') { letters = v || null; if (v) stage.ascii.set({ text: `${v} `, origin: org }); stage.ascii.tween({ textMix: v ? 1 : 0 }, secs); } },
    // a machine that cannot keep up gets slightly larger characters, half a pixel at a time
    update(dt, t) { if (mine() && !own && dt > 0) { pace += (Math.min(dt, .05) - pace) * .02; if (pace > .0215 && slow < 4) { slow++; pace = .0165; } } now = cell || (Math.min(stage.w, stage.h) < 600 ? SMALL_CELL : FACE_CELL) + slow * .5; if (mine() && (P().cell !== now || P().fine !== FINE)) stage.ascii.set({ cell: now, fine: FINE }); if ((look -= dt) <= 0) { look = .5; readNature(head, view.store); w0 = clamp(head.nature.care * .8 - head.nature.anger, -1, 1); if (!ownWarm && warm.b !== w0) go(warm, w0, 3); }
      const p = run(presence, dt); U.uPresence.value = p; U.uDetail.value = ease(clamp((p - .35) / .5)); U.uField.value = lerp(.085, .0, ease(clamp(p * 1.05))); page(p); head.light(lerp(.25, letters ? 1.35 : 1, ease(p))); lightHead(U, run(warm, dt));
      if (ct < 1) { ct = Math.min(1, ct + dt / cs); const e = ease(ct); for (const k in c) c[k] = lerp(from[k], to[k], e); }
      const asp = stage.w / stage.h, h = Math.max(c.h, c.w / asp), d = h / 2 / Math.tan(camera.fov * Math.PI / 360), wide = clamp((asp - 1) / .4), cx = c.x * wide, y = c.y - (h - c.h) * .2 + c.x * (1 - wide) * .20 - c.x * wide * .33, cp = Math.cos(c.pitch);
      camera.aspect = asp; camera.position.set(cx + Math.sin(c.yaw) * cp * d, y + Math.sin(c.pitch) * d, 4 + Math.cos(c.yaw) * cp * d); camera.lookAt(cx, y, 4); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const q = camera.position; head.lens(Math.atan2(q.x, q.z - 9) / .52, Math.atan2(q.y - 3.6, Math.hypot(q.x, q.z - 9)) / .42);
      U.uCells.value.set(stage.ascii.cols, stage.ascii.rows); head.update(dt, (odd = !odd)); },
    dispose() { stage.ascii.set({ textMix: 0 }); head.dispose(); bg.geometry.dispose(); } };
  return view;
}

// The same face, in characters, small: the picture on the monitor in the lab. texture is linear and has mipmaps; use it as the map of an unlit material (or as an emissive map).
//   update(dt, t)   every frame, whether or not the monitor can be seen (it draws on every second one)
//   look(x, y)      -1..1: turns her head and eyes, at once. +x = right as you look at the screen, +y = up.
//   set(key, val, { secs })   presence 0..1 | mood | warmth | identity | every (draw on every nth frame, 1 for the closest shots) | frame 'face' (default, fills the screen) | 'bust'
export function createFaceTexture({ stage, store, w = 512, h = 320 }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, w / h, 10, 400), head = createHead({ stage }), U = head.uniforms, ascii = createAscii(stage.renderer), pf = createPerformer(head, { seed: 7 }); scene.background = new THREE.Color(0, 0, 0); scene.add(head.group);
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 4;
  ascii.resize(w, h, 1); ascii.set({ cell: 6, mono: .45, ink: '#8c9096', hi: '#f6f8fa', glow: .6, fine: .95 }); U.uCells.value.set(ascii.cols, ascii.rows); U.uField.value = 0; const FR = { face: [22.5, -.1], bust: [33, .2] }; let every = 2, n = 0, acc = 0, look = 0, fr = FR.face, pres = { a: 1, b: 1, t: 1, s: 1 }; pf.look('you', .3);
  const vp = () => { const s = ascii.rows * 8 < 520 ? 2 : 1; U.uRes.value.set(ascii.cols * 4 * s, ascii.rows * 8 * s); }, cam = () => { const d = fr[0] / 2 / Math.tan(Math.PI / 18); camera.position.set(0, fr[1], 4 + d); camera.lookAt(0, fr[1], 4); camera.updateMatrixWorld(); head.lens(0, Math.atan2(fr[1] - 3.6, d - 5) / .42); }; cam();
  return { texture: rt.texture, head, perf: pf, look(x, y) { pf.turn(clamp(x, -1, 1), clamp(y, -1, 1)); },
    set(key, v, { secs = 0 } = {}) { if (key === 'presence') { pres = { a: U.uPresence.value, b: v, t: secs > .02 ? 0 : 1, s: secs || 1 }; } else if (key === 'mood') pf.mood(v, secs || .6); else if (key === 'identity') head.setIdentity(v, secs); else if (key === 'warmth') look = -1, U.warmth = v; else if (key === 'every') every = v; else if (key === 'frame') { fr = FR[v] || FR.face; cam(); } },
    update(dt, t) { pf.update(dt, t); acc += dt; pres.t = Math.min(1, pres.t + dt / pres.s); U.uPresence.value = lerp(pres.a, pres.b, ease(pres.t)); if (n++ % every) return;
      if ((look -= acc) <= 0) { look = .5; readNature(head, store); lightHead(U, U.warmth ?? clamp(head.nature.care * .8 - head.nature.anger, -1, 1)); } vp(); head.update(acc); ascii.render(scene, camera, acc, rt); acc = 0; },
    dispose() { head.dispose(); ascii.dispose(); rt.dispose(); } };
}
