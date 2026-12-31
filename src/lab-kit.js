// Small modelling kit for the lab: everything put into a batch is merged into one mesh per material.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export const rng = (s = 1) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function createBatch() {
  const bins = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), stack = [new THREE.Matrix4()], C = new THREE.Color();
  const put = (mat, g, p = [0, 0, 0], r = [0, 0, 0], col = '#fff') => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count; C.set(col); const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), one).premultiply(stack.at(-1)); g.applyMatrix4(M); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g); return B; };
  const B = { put,
    box: (mat, s, p, col, r, bev = 0) => put(mat, bev ? new RoundedBoxGeometry(s[0], s[1], s[2], 2, Math.min(bev, ...s.map((v) => v * 0.49))) : new THREE.BoxGeometry(...s), p, r, col),
    on: (mat, s, p, col, r, bev) => B.box(mat, s, [p[0], p[1] + s[1] / 2, p[2]], col, r, bev),
    cyl: (mat, [a, b, h, n = 20, open = false], p, col, r) => put(mat, new THREE.CylinderGeometry(a, b, h, n, 1, open), p, r, col),
    tor: (mat, [a, b, n = 24, arc = Math.PI * 2], p, col, r) => put(mat, new THREE.TorusGeometry(a, b, 8, n, arc), p, r, col),
    lathe: (mat, pts, p, col, r, n = 28) => put(mat, new THREE.LatheGeometry(pts.map((v) => new THREE.Vector2(...v)), n), p, r, col),
    tube: (mat, pts, rad, col, n = 24, s = 6) => put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), n, rad, s), undefined, undefined, col),
    plane: (mat, w, h, p, r, col, uv) => { const g = new THREE.PlaneGeometry(w, h); if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * uv[2], uv[1] + a.getY(i) * uv[3]); } return put(mat, g, p, r, col); },
    at: (p, r, f) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), one).premultiply(stack.at(-1)); stack.push(m); f(); stack.pop(); return B; },
    build(parent, mats, { cast = true, noCast = [] } = {}) { const out = {}; for (const [k, list] of bins) { const g = mergeGeometries(list); list.forEach((x) => x.dispose()); const o = new THREE.Mesh(g, mats[k]); if (!mats[k]) throw new Error('lab material ' + k); o.name = 'lab-' + k; o.castShadow = cast && !noCast.includes(k); o.receiveShadow = true; o.matrixAutoUpdate = false; parent.add(o); out[k] = o; } bins.clear(); return out; } };
  return B;
}
