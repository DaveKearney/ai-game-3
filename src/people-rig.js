// The skeleton for people. A pose is a flat list of numbers (hips, spine angles, where each hand and foot is, how each finger curls),
// so two poses can be mixed simply by mixing numbers, and hands stay exactly where they are put: arms and legs are solved from that.
// The person faces +Z, their right hand is at -X, origin on the floor.
export const BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'twL', 'twR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
  ...['L', 'R'].flatMap((s) => ['t', 'i', 'm', 'r', 'p'].flatMap((f) => [f + '1' + s, f + '2' + s])), 'jaw', 'eyeL', 'eyeR', 'hair1', 'hair2', 'hair3', 'propL', 'propR', 'specs', 'breath'];
export const BI = Object.fromEntries(BONES.map((n, i) => [n, i])); const NB = BONES.length;
// pose layout
const F = {}; let NF = 0; const def = (name, n) => { F[name] = NF; NF += n; };
for (const k of ['hip', 'pelvis', 'spine', 'chest', 'neck', 'head']) def(k, 3);        // hip = position; the rest = [pitch forward, yaw to their left, roll to their right] radians
for (const s of ['L', 'R']) { def('shrug' + s, 2); def('wrist' + s, 3); def('dir' + s, 3); def('palm' + s, 3); def('elbow' + s, 3); def('foot' + s, 3); def('toe' + s, 3); def('knee' + s, 3); def('fing' + s, 8); } // fing: thumb opposition, thumb curl, index, middle, ring, little, spread, second-joint ratio
for (const k of ['gaze', 'lid', 'jaw', 'brow', 'smile', 'propL', 'propR', 'specs', 'breath']) def(k, k === 'gaze' ? 2 : 1);
export const FIELDS = F, POSE_N = NF;
export const pose = (o, from) => { const p = new Float32Array(NF); if (from) p.set(from); for (const k in o) { const v = o[k]; if (F[k] === undefined) throw new Error('pose field ' + k); if (typeof v === 'number') p[F[k]] = v; else for (let i = 0; i < v.length; i++) p[F[k] + i] = v[i]; } return p; };
export const mixPose = (out, a, b, t) => { for (let i = 0; i < NF; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };

const S1 = new Float64Array(3), S2 = new Float64Array(3), S3 = new Float64Array(3);
export class Rig {
  constructor(m) { this.m = m; this.M = new Float64Array(NB * 12); this.tmp = new Float64Array(12); this.scale = new Float32Array(NB).fill(1); this.eul = [0, 0, 0]; this.reach = [0, 0]; } // per bone: X axis, Y axis, Z axis, origin
  pt(b, x, y, z, out) { const M = this.M, o = b * 12; out[0] = M[o] * x + M[o + 3] * y + M[o + 6] * z + M[o + 9]; out[1] = M[o + 1] * x + M[o + 4] * y + M[o + 7] * z + M[o + 10]; out[2] = M[o + 2] * x + M[o + 5] * y + M[o + 8] * z + M[o + 11]; return out; }
  // child = parent rotated by pitch, yaw, roll, with its origin at a parent-local point
  child(b, pa, x, y, z, p, w, r) {
    const M = this.M, o = b * 12, q = pa * 12; this.pt(pa, x, y, z, S1); const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(w), sy = Math.sin(w), cr = Math.cos(r), sr = Math.sin(r);
    // R = Ry(w) * Rx(p) * Rz(r), columns
    const c = [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr, -cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr, sy * cp, -sp, cy * cp];
    for (let k = 0; k < 3; k++) { const X = c[k * 3], Y = c[k * 3 + 1], Z = c[k * 3 + 2]; for (let i = 0; i < 3; i++) M[o + k * 3 + i] = (pa < 0 ? 0 : M[q + i] * X + M[q + 3 + i] * Y + M[q + 6 + i] * Z); }
    M[o + 9] = S1[0]; M[o + 10] = S1[1]; M[o + 11] = S1[2];
  }
  // frame from origin, Y axis, and a wanted Z axis
  frame(b, ox, oy, oz, yx, yy, yz, zx, zy, zz) {
    const M = this.M, o = b * 12; let l = Math.hypot(yx, yy, yz) || 1; yx /= l; yy /= l; yz /= l; let xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx; l = Math.hypot(xx, xy, xz);
    if (l < 1e-4) { xx = Math.abs(yx) < 0.9 ? 1 : 0; xy = 0; xz = xx ? 0 : 1; const d = xx * yx + xz * yz; xx -= d * yx; xy -= d * yy; xz -= d * yz; l = Math.hypot(xx, xy, xz); } xx /= l; xy /= l; xz /= l;
    M[o] = xx; M[o + 1] = xy; M[o + 2] = xz; M[o + 3] = yx; M[o + 4] = yy; M[o + 5] = yz; M[o + 6] = xy * yz - xz * yy; M[o + 7] = xz * yx - xx * yz; M[o + 8] = xx * yy - xy * yx; M[o + 9] = ox; M[o + 10] = oy; M[o + 11] = oz;
  }
  // two bones from A towards W, bending towards the pole; returns 0 if it could reach, else how far short (metres)
  limb(b1, b2, A, wx, wy, wz, px, py, pz, l1, l2) {
    let dx = wx - A[0], dy = wy - A[1], dz = wz - A[2], L = Math.hypot(dx, dy, dz) || 1e-6; dx /= L; dy /= L; dz /= L; const mx = (l1 + l2) * 0.997, mn = Math.abs(l1 - l2) + 0.02, over = Math.max(0, L - mx); L = Math.min(mx, Math.max(mn, L));
    let d = px * dx + py * dy + pz * dz, vx = px - dx * d, vy = py - dy * d, vz = pz - dz * d, v = Math.hypot(vx, vy, vz); if (v < 1e-5) { vx = 0; vy = 0; vz = 1; v = 1; } vx /= v; vy /= v; vz /= v;
    const ca = Math.min(1, Math.max(-1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L))), sa = Math.sqrt(1 - ca * ca), ex = A[0] + (dx * ca + vx * sa) * l1, ey = A[1] + (dy * ca + vy * sa) * l1, ez = A[2] + (dz * ca + vz * sa) * l1, tx = A[0] + dx * L, ty = A[1] + dy * L, tz = A[2] + dz * L;
    this.frame(b1, A[0], A[1], A[2], ex - A[0], ey - A[1], ez - A[2], vx, vy, vz); this.frame(b2, ex, ey, ez, tx - ex, ty - ey, tz - ez, vx, vy, vz); S3[0] = tx; S3[1] = ty; S3[2] = tz; return over;
  }
  solve(P) {
    const m = this.m, M = this.M; const g = (k) => F[k]; let i = g('hip'); const o = 0; // pelvis from a world frame
    { const p = g('pelvis'), cp = Math.cos(P[p]), sp = Math.sin(P[p]), cy = Math.cos(P[p + 1]), sy = Math.sin(P[p + 1]), cr = Math.cos(P[p + 2]), sr = Math.sin(P[p + 2]); M[o] = cy * cr + sy * sp * sr; M[o + 1] = cp * sr; M[o + 2] = -sy * cr + cy * sp * sr; M[o + 3] = -cy * sr + sy * sp * cr; M[o + 4] = cp * cr; M[o + 5] = sy * sr + cy * sp * cr; M[o + 6] = sy * cp; M[o + 7] = -sp; M[o + 8] = cy * cp; M[o + 9] = P[i]; M[o + 10] = P[i + 1]; M[o + 11] = P[i + 2]; }
    i = g('spine'); this.child(BI.spine, BI.pelvis, 0, m.spineY, 0, P[i], P[i + 1], P[i + 2]); i = g('chest'); this.child(BI.chest, BI.spine, 0, m.chestY - m.spineY, 0, P[i], P[i + 1], P[i + 2]);
    i = g('neck'); this.child(BI.neck, BI.chest, 0, m.T - m.chestY, m.neckZ, P[i] + m.neckTilt, P[i + 1], P[i + 2]); i = g('head'); this.child(BI.head, BI.neck, 0, m.neck, 0, P[i] - m.neckTilt, P[i + 1], P[i + 2]);
    this.child(BI.jaw, BI.head, 0, m.jawY, m.jawZ, P[g('jaw')] * 0.3, 0, 0); this.child(BI.breath, BI.chest, 0, 0, 0, 0, 0, 0);
    for (let s = 0; s < 2; s++) {
      const L = s === 0, sx = L ? 1 : -1, n = L ? 'L' : 'R', cl = BI.clavL + s, a = BI.armL + s, f = BI.foreL + s, tw = BI.twL + s, h = BI.handL + s; const w = g('wrist' + n), sh = g('shrug' + n), d = g('dir' + n), pm = g('palm' + n), el = g('elbow' + n);
      const rise = Math.max(0, P[w + 1] - (M[BI.chest * 12 + 10] + m.shY - m.chestY)) * 0.18; this.child(cl, BI.chest, 0, P[sh] + rise, P[sh + 1], 0, 0, 0); this.pt(cl, sx * m.shX, m.shY - m.chestY, m.shZ, S2);
      this.reach[s] = this.limb(a, f, S2, P[w], P[w + 1], P[w + 2], P[el], P[el + 1], P[el + 2], m.arm, m.fore); const W0 = S3[0], W1 = S3[1], W2 = S3[2];
      this.frame(h, W0, W1, W2, P[d], P[d + 1], P[d + 2], -P[pm], -P[pm + 1], -P[pm + 2]); const F0 = f * 12, H0 = h * 12; this.frame(tw, M[F0 + 9], M[F0 + 10], M[F0 + 11], M[F0 + 3], M[F0 + 4], M[F0 + 5], M[H0 + 6], M[H0 + 7], M[H0 + 8]);
      this.fingers(h, BI['t1' + n], sx, P, g('fing' + n)); const pr = BI.propL + s; M.copyWithin(pr * 12, H0, H0 + 12); this.scale[pr] = P[g('prop' + n)];
      const th = BI.thighL + s, sn = BI.shinL + s, ft = BI.footL + s, fo = g('foot' + n), to = g('toe' + n), kn = g('knee' + n); this.pt(0, sx * m.hipX, 0, 0, S2); this.limb(th, sn, S2, P[fo], P[fo + 1], P[fo + 2], P[kn], P[kn + 1], P[kn + 2], m.thigh, m.shin); this.frame(ft, S3[0], S3[1], S3[2], P[to], P[to + 1], P[to + 2], M[sn * 12 + 6] * 0.3, 1, M[sn * 12 + 8] * 0.3);
      const e = BI.eyeL + s, gz = g('gaze'); this.child(e, BI.head, sx * m.eyeX, m.eyeY, m.eyeZ, P[gz + 1], P[gz], 0);
    }
    this.scale[BI.specs] = P[g('specs')] > 0.5 ? 1 : 0; M.copyWithin(BI.specs * 12, BI.head * 12, BI.head * 12 + 12); const br = 1 + P[g('breath')]; this.scale[BI.breath] = br;
    for (let k = 0; k < 3; k++) M.copyWithin((BI.hair1 + k) * 12, BI.head * 12, BI.head * 12 + 12);
    return this;
  }
  fingers(h, b, sx, P, q) {
    const m = this.m, M = this.M, H = h * 12, hs = m.hand, ts = sx; const opp = P[q], tc = P[q + 1], spr = P[q + 6], rat = P[q + 7]; // hand local: Y along, Z back of the hand, thumb towards +X*sx
    const set = (bone, lx, ly, lz, dx, dy, dz, nx, ny, nz) => { this.pt(h, lx * hs, ly * hs, lz * hs, S1); const r = (x, y, z, i) => M[H + i] * x + M[H + 3 + i] * y + M[H + 6 + i] * z; this.frame(bone, S1[0], S1[1], S1[2], r(dx, dy, dz, 0), r(dx, dy, dz, 1), r(dx, dy, dz, 2), r(nx, ny, nz, 0), r(nx, ny, nz, 1), r(nx, ny, nz, 2)); };
    let ax = ts * (0.8 + (0.2 - 0.8) * opp), ay = 0.58 + 0.16 * opp, az = -0.22 - 0.5 * opp, l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l; const nx = ts * 0.55 * (1 - opp) + ts * 0.9 * opp, nz = 0.8 - 0.5 * opp, tl = THUMB; set(b, ts * 0.024, 0.022, -0.006, ax, ay, az, nx, 0.1, nz);
    const ex = ts * 0.024 + ax * tl[0], ey = 0.022 + ay * tl[0], ez = -0.006 + az * tl[0]; let bx = ax - ts * 0.75 * tc, by = ay + 0.25 * tc, bz = az - 0.35 * tc; set(b + 1, ex, ey, ez, bx, by, bz, nx, 0.1, nz);
    for (let i = 0; i < 4; i++) { const [fx, fy, l1] = FINGERS[i], c = P[q + 2 + i], c2 = c + (0.12 + c * rat), fan = ts * (1.5 - i) * (0.05 + 0.1 * spr) * (1 - Math.min(1, Math.abs(c)) * 0.5), sf = Math.sin(fan), cf = Math.cos(fan), y1 = Math.cos(c), z1 = -Math.sin(c), y2 = Math.cos(c2), z2 = -Math.sin(c2);
      set(b + 2 + i * 2, ts * fx, fy, 0.0, sf * y1, cf * y1, z1, 0, -z1, y1); set(b + 3 + i * 2, ts * fx + sf * y1 * l1, fy + cf * y1 * l1, z1 * l1, sf * y2, cf * y2, z2, 0, -z2, y2); }
  }
  write(bones) { const M = this.M; for (let b = 0; b < NB; b++) { const e = bones[b].matrix.elements, o = b * 12, s = this.scale[b] || 1e-4; e[0] = M[o] * s; e[1] = M[o + 1] * s; e[2] = M[o + 2] * s; e[4] = M[o + 3] * s; e[5] = M[o + 4] * s; e[6] = M[o + 5] * s; e[8] = M[o + 6] * s; e[9] = M[o + 7] * s; e[10] = M[o + 8] * s; e[12] = M[o + 9]; e[13] = M[o + 10]; e[14] = M[o + 11]; } }
  axis(b, k) { const o = b * 12 + k * 3; return [this.M[o], this.M[o + 1], this.M[o + 2]]; }
  org(b) { return this.axis(b, 3); }
  at(b, x, y, z) { return [...this.pt(b, x, y, z, [0, 0, 0])]; }
}
// hand of an adult woman, metres (scaled by m.hand): x offset towards the thumb, y of the knuckle, first bone length, rest length, radius
export const THUMB = [0.046, 0.05, 0.0105], FINGERS = [[0.026, 0.086, 0.043, 0.042, 0.0082], [0.006, 0.09, 0.047, 0.046, 0.0085], [-0.013, 0.086, 0.044, 0.043, 0.008], [-0.031, 0.077, 0.034, 0.034, 0.007]];
export function measure(c) { // body measurements from height and build
  const H = c.h, k = c.kid || 0, hipY = H * (0.52 - 0.05 * k), T = H * (0.322 + 0.018 * k), hh = c.head || H * 0.134, s = H / 1.63;
  const m = { H, s, hipY, T, hh, spineY: T * 0.24, chestY: T * 0.55, neckZ: -0.022 * s, neckTilt: 0.3 + (c.stoop || 0), shX: H * (0.1 - 0.003 * k) * (c.wide || 1), shY: T - H * 0.034, shZ: -0.008 * s, arm: H * 0.176, fore: H * 0.148, hand: (H * 0.106) / 0.178 * (c.hand || 1), hipX: H * 0.052, thigh: H * (0.245 - 0.02 * k), shin: H * (0.24 - 0.015 * k), ankle: H * 0.042, girth: c.girth || 1 };
  m.neck = (H - hipY - T - hh * 0.6) / Math.cos(0.15); m.eyeX = 0.0315 * hh / 0.22; m.eyeY = hh * 0.09; m.eyeZ = hh * 0.33; m.jawY = 0; m.jawZ = 0.01; return m;
}
