// Clay for people: distance-field shapes joined smoothly, then turned into one even mesh with exact normals, bone weights and soft
// contact shadow baked into the colour. No gaps by construction. Used by people-body.js.
//   prim = { f(x,y,z) -> metres (negative inside), op: 0 join | 1 cut away | 2 keep only inside, k: blend radius, bone: n | (x,y,z,put)=>void, col: [r,g,b]|fn, mat: [rough, fuzz] }
//   layer = { h: grid size, prims, box?: [x0,y0,z0,x1,y1,z1] }
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (x, c, s) => Math.exp(-((x - c) * (x - c)) / (2 * s * s));
const hsh = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 19); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// one soft cloth fold per turn of u: a rounded ridge, a wider valley. Keep the wavelength over three grid steps.
export const fold = (u) => { const v = 0.5 + 0.5 * Math.sin(u); return v * v * (1.35 - 0.35 * v) - 0.4; };
export function noise(x, y, z) { // smooth value noise, -1..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const l = (u, v, t) => u + (v - u) * t;
  return 2 * l(l(l(hsh(i, j, k), hsh(i + 1, j, k), a), l(hsh(i, j + 1, k), hsh(i + 1, j + 1, k), a), b), l(l(hsh(i, j, k + 1), hsh(i + 1, j, k + 1), a), l(hsh(i, j + 1, k + 1), hsh(i + 1, j + 1, k + 1), a), b), c) - 1;
}
// ---- shapes
// Tapered capsule a->b. flat = [nx,ny,nz,s]: thinner by s along n. rip(t, x, y, z) adds to the radius (folds).
export function cone(a, b, ra, rb, o = {}) {
  const ax = a[0], ay = a[1], az = a[2], bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, bb = bx * bx + by * by + bz * bz || 1e-9, { flat, rip } = o;
  const f = flat ? (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az; const t = clamp((px * bx + py * by + pz * bz) / bb); let dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; const n = (dx * flat[0] + dy * flat[1] + dz * flat[2]) * (1 / flat[3] - 1); dx += flat[0] * n; dy += flat[1] * n; dz += flat[2] * n; const l = Math.sqrt(dx * dx + dy * dy + dz * dz), r0 = ra + (rb - ra) * t, r = r0 + (rip && l < r0 + 0.05 && l > r0 - 0.05 ? rip(t, x, y, z) : 0); return (l - r) * (l > 1e-6 ? lerp(1, flat[3], Math.min(1, Math.abs(n) * flat[3] / (l * (1 - flat[3]) + 1e-9))) : 1); }
    : (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, t = clamp((px * bx + py * by + pz * bz) / bb), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); return rip && d < 0.05 && d > -0.05 ? d - rip(t, x, y, z) : d; };
  return { f, c: [ax + bx / 2, ay + by / 2, az + bz / 2], r: Math.sqrt(bb) / 2 + Math.max(ra, rb) + 0.03 };
}
export const chain = (pts, rs) => { const cs = pts.slice(1).map((p, i) => cone(pts[i], p, rs[i], rs[i + 1])); return { f: (x, y, z) => { let d = 9; for (const c of cs) { const e = c.f(x, y, z); if (e < d) d = e; } return d; } }; };
// Ellipsoid; m = optional 3 axes [[x],[y],[z]] (unit vectors)
export function egg(c, r, m) {
  const [cx, cy, cz] = c, [rx, ry, rz] = r, x2 = 1 / (rx * rx), y2 = 1 / (ry * ry), z2 = 1 / (rz * rz);
  const g = (x, y, z) => { const a = Math.sqrt(x * x * x2 + y * y * y2 + z * z * z2), b = Math.sqrt(x * x * x2 * x2 + y * y * y2 * y2 + z * z * z2 * z2); return b < 1e-6 ? -Math.min(rx, ry, rz) : (a * (a - 1)) / b; };
  if (!m) return { f: (x, y, z) => g(x - cx, y - cy, z - cz) };
  const [u, v, w] = m; return { f: (x, y, z) => { x -= cx; y -= cy; z -= cz; return g(x * u[0] + y * u[1] + z * u[2], x * v[0] + y * v[1] + z * v[2], x * w[0] + y * w[1] + z * w[2]); } };
}
export function box(c, h, rad, m) { // rounded box, half sizes h
  const [cx, cy, cz] = c, u = m ? m[0] : [1, 0, 0], v = m ? m[1] : [0, 1, 0], w = m ? m[2] : [0, 0, 1];
  return { f: (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = Math.abs(x * u[0] + y * u[1] + z * u[2]) - h[0] + rad, b = Math.abs(x * v[0] + y * v[1] + z * v[2]) - h[1] + rad, c2 = Math.abs(x * w[0] + y * w[1] + z * w[2]) - h[2] + rad, p = Math.max(a, 0), q = Math.max(b, 0), s = Math.max(c2, 0); return Math.sqrt(p * p + q * q + s * s) + Math.min(Math.max(a, b, c2), 0) - rad; } };
}
export const ring = (c, R, r, n) => ({ f: (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const h = x * n[0] + y * n[1] + z * n[2], q = Math.sqrt(Math.max(0, x * x + y * y + z * z - h * h)) - R; return Math.sqrt(q * q + h * h) - r; } });
export const plane = (p, n) => ({ f: (x, y, z) => (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2] });
// Upright stack of rounded cross sections. rows: [y, halfWidth, front, back, squareness 0..1, xOffset], y rising. rip(x,y,z) -> extra radius.
export function loft(rows, { rip, cx = 0, cz = 0, round = 0.012 } = {}) {
  const n = rows.length, y0 = rows[0][0], y1 = rows[n - 1][0]; let last = 0;
  const f = (x, y, z) => {
    const yy = y < y0 ? y0 : y > y1 ? y1 : y; let i = last; if (!(yy >= rows[i][0] && yy <= rows[Math.min(n - 1, i + 1)][0])) { i = 0; while (i < n - 2 && yy > rows[i + 1][0]) i++; last = i; }
    const a = rows[i], b = rows[i + 1], h = b[0] - a[0], t = (yy - a[0]) / h, p = rows[i ? i - 1 : 0], q = rows[i < n - 2 ? i + 2 : n - 1], t2 = t * t, t3 = t2 * t, c0 = 2 * t3 - 3 * t2 + 1, c1 = t3 - 2 * t2 + t, c2 = 3 * t2 - 2 * t3, c3 = t3 - t2, hp = h / (b[0] - p[0]), hq = h / (q[0] - a[0]);
    const s = (k) => c0 * a[k] + c1 * (b[k] - p[k]) * hp + c2 * b[k] + c3 * (q[k] - a[k]) * hq; const w = s(1), X = x - cx - (a.length > 5 ? s(5) : 0), Z = z - cz, d = Z > 0 ? s(2) : s(3), sq = a[4] || 0; const u = X / w, v = Z / d, uu = u * u, vv = v * v, r2 = Math.sqrt(uu + vv), r = sq ? r2 + (Math.sqrt(Math.sqrt(uu * uu + vv * vv)) - r2) * sq : r2, l = Math.sqrt(X * X + Z * Z);
    let e = r > 1e-5 ? (l * (r - 1)) / r : -Math.min(w, d); if (rip && e < 0.05 && e > -0.05) e -= rip(x, y, z); const g = Math.max(y0 - y, y - y1); if (g < -0.05) return e * 0.92;
    const A = Math.max(e + round, 0), G = Math.max(g + round, 0); return Math.min(Math.max(e, g) + round, 0) + Math.sqrt(A * A + G * G) - round;
  };
  return { f };
}
// ---- evaluate a list
const K1 = 1 / 4;
export function evalPrims(ps, x, y, z) {
  let d = 9; for (let i = 0; i < ps.length; i++) { const p = ps[i], e = p.f(x, y, z), k = p.k; if (p.op === 0) { if (k > 0) { const h = k - Math.abs(d - e); d = (d < e ? d : e) - (h > 0 ? h * h * K1 / k : 0); } else if (e < d) d = e; } else { const q = p.op === 1 ? -e : e; if (k > 0) { const h = k - Math.abs(d - q); d = (d > q ? d : q) + (h > 0 ? h * h * K1 / k : 0); } else if (q > d) d = q; } }
  return d;
}
const B = 4;
export function polygonise(layer) {
  const h = layer.h, ps = layer.prims; let [x0, y0, z0, x1, y1, z1] = layer.box; const nx = Math.ceil((x1 - x0) / h) + 2, ny = Math.ceil((y1 - y0) / h) + 2, nz = Math.ceil((z1 - z0) / h) + 2; x0 -= h * 0.5; y0 -= h * 0.5; z0 -= h * 0.5;
  const F = new Float32Array(nx * ny * nz).fill(1), sx = 1, sy = nx, sz = nx * ny, D = Math.sqrt(3) * h * B / 2, near = [], lists = new Map(); const bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B);
  for (let c = 0; c < bz; c++) for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++) {
    const X = x0 + (a * B + B / 2 - 0.5) * h, Y = y0 + (b * B + B / 2 - 0.5) * h, Z = z0 + (c * B + B / 2 - 0.5) * h; let m = 9; near.length = 0; const e = []; for (const p of ps) { const v = p.f(X, Y, Z); e.push(v); if (p.op === 0 && v < m) m = v; }
    if (m > D * 1.4 + 0.03) continue; const full = evalPrims(ps, X, Y, Z), skip = Math.abs(full) > D * 1.3 + 0.012; if (skip) { if (full < 0) lists.set(a + bx * (b + by * c), null); }
    const list = skip ? null : ps.filter((p, i) => (p.op === 0 ? e[i] < m + 2.6 * D + p.k + 0.02 : p.op === 1 ? e[i] < D * 1.4 + p.k + 0.02 : true)); if (list) lists.set(a + bx * (b + by * c), list);
    for (let k = c * B; k < Math.min(nz, c * B + B); k++) for (let j = b * B; j < Math.min(ny, b * B + B); j++) for (let i = a * B, o = i + nx * (j + ny * k), E = Math.min(nx, a * B + B); i < E; i++, o++) F[o] = skip ? (full > 0 ? 1 : -1) : evalPrims(list, x0 + i * h, y0 + j * h, z0 + k * h);
  }
  const at = (i, j, k) => lists.get(((i / B) | 0) + bx * (((j / B) | 0) + by * ((k / B) | 0))) || ps;
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], own = []; const cor = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], ed = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = nx * (j + ny * k); i < nx - 1; i++, o++) {
    let m = 0; for (let c = 0; c < 8; c++) if (F[o + cor[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue; let X = 0, Y = 0, Z = 0, n = 0;
    for (let e = 0; e < 24; e += 2) { const p = ed[e], q = ed[e + 1]; if (((m >> p) & 1) === ((m >> q) & 1)) continue; const a = F[o + cor[p]], b = F[o + cor[q]], t = a / (a - b); X += (p & 1) + ((q & 1) - (p & 1)) * t; Y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; Z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++; }
    vid[o] = pos.length / 3; pos.push(x0 + (i + X / n) * h, y0 + (j + Y / n) * h, z0 + (k + Z / n) * h); own.push(at(i, j, k));
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), eps = Math.min(0.004, h * 0.3);
  for (let v = 0; v < N; v++) { const l = own[v] || ps, o = v * 3; let X = pos[o], Y = pos[o + 1], Z = pos[o + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) { const d = evalPrims(l, X, Y, Z); gx = evalPrims(l, X + eps, Y, Z) - evalPrims(l, X - eps, Y, Z); gy = evalPrims(l, X, Y + eps, Z) - evalPrims(l, X, Y - eps, Z); gz = evalPrims(l, X, Y, Z + eps) - evalPrims(l, X, Y, Z - eps); const g = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1, sl = clamp(g / (2 * eps), 0.4, 3); gx /= g; gy /= g; gz /= g; if (it) break; const s = clamp(d / sl, -0.6 * h, 0.6 * h); X -= gx * s; Y -= gy * s; Z -= gz * s; }
    pos[o] = X; pos[o + 1] = Y; pos[o + 2] = Z; nor[o] = gx; nor[o + 1] = gy; nor[o + 2] = gz; }
  const idx = [], dd = (a, b) => { a *= 3; b *= 3; const u = pos[a] - pos[b], v = pos[a + 1] - pos[b + 1], w = pos[a + 2] - pos[b + 2]; return u * u + v * v + w * w; };
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) { const t = b; b = d; d = t; } if (dd(a, c) < dd(b, d)) idx.push(a, b, c, a, c, d); else idx.push(b, c, d, b, d, a); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, o = i + nx * (j + ny * k); i < nx - 1; i++, o++) { const s = F[o] < 0;
    if (s !== F[o + sx] < 0) quad(vid[o - sy - sz], vid[o - sz], vid[o], vid[o - sy], !s); if (s !== F[o + sy] < 0) quad(vid[o - sx - sz], vid[o - sx], vid[o], vid[o - sz], !s); if (s !== F[o + sz] < 0) quad(vid[o - sx - sy], vid[o - sy], vid[o], vid[o - sx], !s); }
  layer.dist = (x, y, z) => { const i = Math.floor((x - x0) / h + 0.5), j = Math.floor((y - y0) / h + 0.5), k = Math.floor((z - z0) / h + 0.5); if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return 1; const l = lists.get(((i / B) | 0) + bx * (((j / B) | 0) + by * ((k / B) | 0))); return l === undefined ? 1 : l === null ? -1 : evalPrims(l, x, y, z); };
  return { pos, nor, idx, own };
}
// Merge layers into one skinned geometry's arrays. hide: layers that cover others drop the triangles buried deeper than `bury`.
export function assemble(layers, { bury = 0.012 } = {}) {
  const P = [], N = [], C = [], M = [], SI = [], SW = [], I = []; let base = 0; const bw = new Map(), put = (b, w) => { if (w > 0) bw.set(b, (bw.get(b) || 0) + w); };
  const ms = layers.map(polygonise);
  for (const L of layers) {
    const m = ms[layers.indexOf(L)], n = m.pos.length / 3, buried = new Uint8Array(n);
    for (let v = 0; v < n; v++) {
      const o = v * 3, x = m.pos[o], y = m.pos[o + 1], z = m.pos[o + 2], gx = m.nor[o], gy = m.nor[o + 1], gz = m.nor[o + 2], l = m.own[v] || L.prims;
      let ao = 0; for (const s of [0.012, 0.03, 0.06]) { const X = x + gx * s, Y = y + gy * s, Z = z + gz * s; let d = evalPrims(l, X, Y, Z); if (s > 0.02) for (const Q of layers) if (Q !== L && !Q.noAO) d = Math.min(d, Math.max(-s, Q.dist(X, Y, Z))); ao += Math.max(0, s - d) / s; }
      ao = clamp(1 - ao * 0.26, 0.25, 1);
      for (const Q of layers) if (Q.covers && Q !== L && Q.dist(x, y, z) < -bury) { buried[v] = 1; break; }
      // weights and colour from the shapes that make this bit of surface
      bw.clear(); let best = null, bd = 9; const ds = []; for (const p of l) if (p.op === 0) { const d = p.f(x, y, z); ds.push(d); if (d < bd) { bd = d; best = p; } } else ds.push(9);
      const R = L.soft || 0.02; for (let i = 0; i < l.length; i++) { const p = l[i]; if (p.op !== 0 || p.bone === undefined) continue; const w = Math.exp((bd - ds[i]) / R); if (w < 0.02) continue; if (typeof p.bone === 'number') put(p.bone, w); else p.bone(x, y, z, (b, q) => put(b, q * w)); }
      const top = [...bw].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, e) => a + e[1], 0) || 1; for (let i = 0; i < 4; i++) { SI.push(top[i] ? top[i][0] : 0); SW.push(top[i] ? top[i][1] / sum : 0); }
      let col = best?.col || L.col, mat = best?.mat || L.mat; if (typeof col === 'function') { const r = col(x, y, z, gx, gy, gz); if (r.length > 3) mat = [r[3], r[4]]; col = r; }
      P.push(x, y, z); N.push(gx, gy, gz); C.push(col[0] * ao, col[1] * ao, col[2] * ao); M.push(mat[0], mat[1]);
    }
    for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t], b = m.idx[t + 1], c = m.idx[t + 2]; if (buried[a] && buried[b] && buried[c]) continue; I.push(a + base, b + base, c + base); }
    base += n; L.count = m.idx.length / 3;
  }
  return { P, N, C, M, SI, SW, I };
}
