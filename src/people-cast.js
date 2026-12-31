// The three people in the lab: how old, how tall, how built, what they wear, how their hair falls. (How they move is in people-acts.js.) All invented.
import * as THREE from 'three';
import { cone, egg, box, ring, plane, loft, clamp, lerp, smooth, bump, noise, fold, evalPrims } from './people-sdf.js';
import { BI } from './people-rig.js';
const L = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const WOOL = [0.95, 0.9], COTTON = [0.85, 0.45], SKIN = [0.52, 0.12], LEATHER = [0.45, 0.05], SUIT = [0.88, 0.6];
const A = 0, CUT = 1, KEEP = 2;
function hoodDown(O, col, mat) { // a hood lying on the back: a soft roll round the neck, an empty bag between the shoulder blades with its mouth slumped open
  const { s, hip, Y } = O, y = Y(1), z = hip[2], b = (x, yy, zz, put) => { put(BI.breath, 0.8); put(BI.neck, 0.2); }, pts = [], N = 10; for (let i = 0; i <= N; i++) { const a = lerp(-2.7, 2.7, i / N), f = smooth(1.0, 2.7, Math.abs(a)); pts.push([hip[0] + Math.sin(a) * (0.094 - 0.02 * f) * s, y + (0.022 + 0.018 * Math.cos(a) - 0.045 * f) * s, z - 0.004 - Math.cos(a) * (0.085 - 0.002 * f) * s]); }
  const r = (i) => lerp(0.026, 0.012, Math.pow(Math.abs(i - N / 2) / (N / 2), 1.5)) * s, ps = []; for (let i = 0; i < N; i++) ps.push({ ...cone(pts[i], pts[i + 1], r(i), r(i + 1)), op: A, k: 0.015, bone: b });
  const sag = (e) => ({ f: (x, yy, zz) => e.f(x, yy, zz) - 0.006 * fold(Math.abs(x - hip[0]) * 85 - (yy - y) * 40 + 1) }); ps.push({ ...sag(egg([hip[0], y - 0.04 * s, z - 0.118 * s], [0.122 * s, 0.092 * s, 0.036 * s])), op: A, k: 0.03, bone: b }, { ...egg([hip[0], y - 0.115 * s, z - 0.128 * s], [0.07 * s, 0.055 * s, 0.03 * s]), op: A, k: 0.05, bone: b }, { ...egg([hip[0], y + 0.03 * s, z - 0.112 * s], [0.07 * s, 0.03 * s, 0.022 * s]), op: CUT, k: 0.02 });
  O.push('hood', 0.018, ps, col, mat, { box: [hip[0] - 0.2, y - 0.24, z - 0.24, hip[0] + 0.2, y + 0.12, z + 0.16] });
}
function cardigan(O, { ease = 0.02, hem = -0.12, col, band, under, sleeve, open = 0.012, collarCol, top = 1.03, fold = 0.007 }) {
  const { s, hip, Y } = O, gap = (y) => open * s + 0.10 * s * smooth(0.6, 1.05, (y - hip[1]) / O.T) * 1;
  const c = (x, y, z) => { if (!O.front(z)) return col; const g = gap(y), X = Math.abs(x - hip[0]); return X < g + 0.024 * s ? band : col; };
  O.shirtFront(under, COTTON, ease - 0.007, hem);
  O.push('cardigan', 0.0245, [O.torso(ease, hem, top, { rip: O.bodyFold(fold), round: 0.012, p: { col: c } }), ...O.shoulders(ease * 0.5, col, WOOL), ...O.side.flatMap((q) => O.sleeve(q, sleeve, { col, cuff: 0.045, fold })), { f: (x, y, z) => (z < hip[2] + 0.02 ? 0.2 : Math.abs(x - hip[0]) - gap(y)), op: CUT, k: 0.02 }, ...O.seatCut()], col, WOOL, { covers: true });
  // the knitted band down both edges, laid over the cut
  const body = O.torso(ease, hem, top, { round: 0.012 }).f, lo = O.sit ? O.seatY + 0.03 : Y(hem) + 0.012; O.push('band', 0.0125, [strip(body, (x, y) => Math.abs(Math.abs(x - hip[0]) - gap(y) - 0.008 * s), 0.017 * s, lo, Y(0.985), 0.0125, band, WOOL, O.spineBone), { f: (x, y, z) => hip[2] + 0.02 - z, op: KEEP, k: 0.003 }], band, WOOL, { box: [hip[0] - 0.17 * s, lo - 0.02, hip[2], hip[0] + 0.17 * s, Y(1.0), hip[2] + 0.34], noAO: true });
}

// a strip lying on whatever cloth is under it (lanyards, name badges): inside |across| < half and within `up` of the surface
const strip = (under, across, half, y0, y1, up, col, mat, bone) => ({ f: (x, y, z) => { const e = Math.max(across(x, y) - half, y0 - y, y - y1); return e > 0.05 ? e * 0.7 : Math.max(under(x, y, z) - up, e * 0.7); }, op: A, k: 0, col, mat, bone });

export const CAST = {
  // 58, runs the lab. A big man folding slowly forward; a cardigan somebody knitted him a long time ago.
  halloran: { like: 'declan54', face: { jaw: 0.35, nose: 0.3, long: 0.35, wide: 0.12 }, h: 1.87, shape: 'm', girth: 1.1, wide: 0.92, belly: 0.05, hunch: 0.022, stoop: 0.1, head: 0.255, muscle: 1.0, hand: 1.05, skin: L('#d0a288'), eyes: '#7f8d93', lips: 0.35, age: 0.95, glasses: 1,
    dress(O) { const c = L('#6d675a'), b = L('#565145'), sh = L('#c9ced2'), t = L('#3d3b3a'); O.trousers(t, SUIT, { r: [0.09, 0.07, 0.062], ease: 0.012, fold: 0.008 }); cardigan(O, { col: c, band: b, under: sh, ease: 0.02, hem: -0.2, sleeve: [0.058, 0.051, 0.045], open: 0.016, fold: 0.008 }); shirtCollar(O, sh, 1.15); O.shoes(L('#2b1d15'), LEATHER, { fat: 1.1, len: 1.04 }); O.hands(this.skin, SKIN); },
    hair: { col: '#a5a29b', grey: 0.9, kind: 'short', thick: 0.011 } },
  // 41, safety. Small and upright; the coat stays on because she never means to stay.
  pask: { like: 'noor', fem: 0.95, face: { nose: 0.05, wide: -0.02, jaw: 0.12, long: 0.1 }, h: 1.57, shape: 'w', girth: 0.94, head: 0.216, bust: 0.006, skin: L('#c79a7c'), eyes: '#3d2a1c', lips: 0.7, age: 0.35,
    dress(O) { const coat = L('#38404c'), j = L('#b9bcc0'), t = L('#25262b'); O.trousers(t, SUIT, { r: [0.084, 0.062, 0.054] }); O.push('rollneck', 0.0135, [{ ...O.collar(0.055, 0.015, 0.008, j, WOOL, 0.38) }], j, WOOL, { box: [-0.15, O.Y(0.88), O.hip[2] - 0.15, 0.15, O.Y(1.28), O.hip[2] + 0.17] });
      bigCoat(O, coat, L('#4a5360'), j); O.shoes(L('#17161a'), LEATHER, { fat: 1.0, shaft: 0.09 }); lanyard(O); O.hands(this.skin, SKIN); },
    hair: { col: '#241a16', grey: 0.12, kind: 'bun', thick: 0.012 } },
  // 29, nights. Thin, hood down, talks to the machine. The right foot drags a little.
  tove: { like: 'declan54', face: { nose: -0.1, jaw: -0.35, long: 0.5, wide: -0.1, lip: 0.1, eye: 0.05 }, h: 1.79, shape: 'm', girth: 0.8, wide: 0.88, head: 0.24, hunch: 0.016, stoop: 0.12, muscle: 0.92, hand: 1.0, skin: L('#dbb39b'), eyes: '#6d7c84', lips: 0.45, beard: 0.22,
    dress(O) { const h = L('#8b8f94'), t = L('#2f3744'); O.trousers(t, COTTON, { r: [0.086, 0.066, 0.062], ease: 0.01, fold: 0.008 }); O.push('hoodie', 0.0245, [O.torso((t2) => 0.026 + 0.014 * bump(t2, 0.02, 0.13), -0.16, 1.03, { rip: O.bodyFold(0.011) }), ...O.shoulders(0.012, h, COTTON), ...O.side.flatMap((q) => O.sleeve(q, [0.06, 0.055, 0.05], { col: h, mat: WOOL, end: 0.98, cuff: 0.05, cuffR: -0.007, fold: 0.011, slack: 1 })), ...O.seatCut()], h, WOOL, { covers: true });
      hoodDown(O, h, WOOL); O.shoes(L('#5b5d60'), [0.6, 0.2], { fat: 1.06, len: 1.02, sole: L('#c9c9c4') }); O.hands(this.skin, SKIN); },
    hair: { col: '#6b523a', kind: 'scruff', line: 'open', thick: 0.022 } },
};
function lanyard(O) { const { s, hip, Y } = O, under = O.torso(0.036, -0.1, 1.04).f, tip = Y(0.52), top = Y(1.0), cloth = [0.7, 0.2], blue = L('#9fb4c8'), card = L('#eceae2'), front = { f: (x, y, z) => hip[2] + 0.02 - z, op: KEEP, k: 0.003 };
  const V = (x, y) => Math.abs(Math.abs(x - hip[0]) - 0.066 * s * clamp((y - tip) / (top - tip)));
  O.push('lanyard', 0.0088, [strip(under, V, 0.0068, tip, top, 0.017, blue, cloth, O.spineBone), strip(under, (x) => Math.abs(x - hip[0]), 0.031 * s, tip - 0.095 * s, tip, 0.019, card, [0.3, 0], O.spineBone), front], blue, cloth, { box: [hip[0] - 0.1, tip - 0.11 * s, hip[2], hip[0] + 0.1, top + 0.01, hip[2] + 0.26], noAO: true }); }
function shirtCollar(O, col, k = 1) { const { s, hip } = O, y = O.Y(1), z = hip[2], b = (x, yy, zz, put) => { put(BI.breath, 0.7); put(BI.neck, 0.3); }, ps = [{ ...O.collar(0.058, 0.0135, 0.004, col, COTTON, 0.45) }];
  for (const q of [-1, 1]) { const a = [hip[0] + q * 0.03 * s, y - 0.006 * s, z + 0.054 * s], e = [hip[0] + q * 0.052 * s * k, y - 0.05 * s * k, z + 0.071 * s]; ps.push({ ...cone(a, e, 0.02 * s, 0.011 * s, { flat: [q * 0.35, 0.35, 0.87, 0.6] }), op: A, k: 0.008, bone: b }); }
  O.push('collar', 0.0098, ps, col, COTTON, { box: [hip[0] - 0.14, y - 0.11, z - 0.13, hip[0] + 0.14, y + 0.12, z + 0.15] }); }
function bigCoat(O, col, lining, jumper) { const { s, hip, Y, T } = O, open = (y) => (0.042 + 0.05 * smooth(0.35, 0.05, (y - hip[1]) / T) + 0.03 * smooth(0.65, 1.0, (y - hip[1]) / T)) * s, ease = (t) => 0.034 + 0.02 * smooth(0.5, -0.1, t);
  const hem = O.sit ? -0.06 : -0.85, fr = { f: (x, y, z) => (z < hip[2] + 0.02 ? 0.2 : Math.abs(x - hip[0]) - open(y)), op: CUT, k: 0.022 }; O.shirtFront(jumper, WOOL, 0.02, O.sit ? 0.0 : -0.1);
  const tail = O.sit ? undefined : (x, y, z, put) => { const k = smooth(Y(-0.02), Y(-0.75), y), l = smooth(-0.09, 0.09, x - hip[0]); O.spineBone(x, y, z, (b, w) => put(b, w * (1 - 0.72 * k))); put(BI.thighL, 0.72 * k * l); put(BI.thighR, 0.72 * k * (1 - l)); };
  O.push('coat', 0.0285, [O.torso(ease, hem, 1.04, { rip: O.bodyFold(0.012), round: 0.016, tweak: (r) => { const f = smooth(-0.1, -0.85, r[0]); r[1] += 0.05 * s * f; r[2] += 0.05 * s * f; r[3] += 0.045 * s * f; return r; }, p: tail && { bone: tail } }), ...O.shoulders(0.024, col, WOOL), ...O.side.flatMap((q) => O.sleeve(q, [0.072, 0.067, 0.062], { col, mat: WOOL, end: 0.96, cuff: 0.05, cuffR: 0.004, fold: 0.012, slack: 1 })), fr, ...(O.sit ? O.seatCut() : [])].map((p, i) => (i === 0 ? { ...p, col: (x, y, z) => { const X = Math.abs(x - hip[0]); return !O.front(z) || X > open(y) + 0.022 * s ? col : lining; } } : p)), col, WOOL, { covers: true });
  // skirts of the coat spread over the seat and hang at the sides
  if (O.sit) { const b = (x, y, z, put) => { const k = smooth(-0.02, 0.2, z - hip[2]); put(BI.pelvis, 1 - k); put(x > hip[0] ? BI.thighL : BI.thighR, k); }, ps = []; for (const q of O.side) ps.push({ ...box([q.H[0] + q.sx * 0.10 * s, O.seatY - 0.03, hip[2] + 0.07], [0.022, 0.13 * s, 0.17 * s], 0.02, [[Math.cos(0.22 * q.sx), 0, -Math.sin(0.22 * q.sx)], [q.sx * 0.12, 0.99, 0], [Math.sin(0.22 * q.sx), 0, Math.cos(0.22 * q.sx)]]), op: A, k: 0.03, bone: b }); const f0 = ps.map((p) => p.f); ps.forEach((p, i) => { p.f = (x, y, z) => f0[i](x, y, z) - 0.008 * Math.sin(z * 46 + noise(x * 5, y * 5, z * 5) * 2) * smooth(O.seatY + 0.1, O.seatY - 0.12, y); }); O.push('skirts', 0.031, ps, col, WOOL); }
  const y = Y(1), z = hip[2], bb = (x, yy, zz, put) => { put(BI.breath, 0.8); put(BI.neck, 0.2); }, pts = []; for (let i = 0; i <= 8; i++) { const a = lerp(-2.5, 2.5, i / 8), f = smooth(1.2, 2.5, Math.abs(a)); pts.push([hip[0] + Math.sin(a) * (0.092 - 0.012 * f) * s, y + (0.032 * Math.cos(a) - 0.0 - 0.055 * f) * s, z - Math.cos(a) * (0.084 + 0.01 * f) * s]); }
  const cs = []; for (let i = 0; i < 8; i++) cs.push({ ...cone(pts[i], pts[i + 1], 0.0225 * s, 0.0225 * s), op: A, k: 0.022, bone: bb }); O.push('coatcollar', 0.0165, cs, col, WOOL, { box: [hip[0] - 0.2, y - 0.16, z - 0.18, hip[0] + 0.2, y + 0.12, z + 0.2] }); }
