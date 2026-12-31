// MIRROR. A machine that names what is in a picture. It is good at chairs. Then it comes to the face on the monitor, which moves when you move.
// sounds: mirror:find (a thin bright tick: four corners closing round a thing), mirror:name (soft, low: a word settles), mirror:near (barely there: the push towards the monitor begins, the room draws in),
//         mirror:doubt (the same note as name, sliding a little flat: the number falls), mirror:none (the note is missing: the hum of the room drops away for a second), mirror:turn (loop-less whisper of cloth or hair as the face turns, vol by speed)
import * as THREE from 'three'; import { LAB } from '../config.js'; import { createLabView } from '../lab.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, M = LAB.monitor, box = (x0, y0, z0, x1, y1, z1) => [x0, y0, z0, x1, y1, z1];
const THINGS = [
  { id: 'chair', word: 'chair', p: '0.99', at: box(LAB.chair.x - .25, 0, LAB.chair.z - .27, LAB.chair.x + .25, .97, LAB.chair.z + .27) },
  { id: 'mug', word: 'mug', p: '0.94', at: box(1.075, .74, -2.105, 1.185, .835, -2.015) },
  { id: 'halloran', word: 'person', p: '0.98', who: 1 }, { id: 'pask', word: 'person', p: '0.97', who: 1 }, { id: 'tove', word: 'person', p: '0.99', who: 1 },
  { id: 'screen', word: 'screen', p: '0.99', at: box(M.x - M.w / 2, M.y - M.h / 2, M.z, M.x + M.w / 2, M.y + M.h / 2, M.z + .01) },
];
const DOUBT = ['0.61', '0.34', '0.12', '0.03', ''];                              // what is left of "person" each time you make sure
export default function mirror(api) {
  const own = !api.labView, view = api.labView || createLabView({ stage: api.stage, store: api.store }), v = new THREE.Vector3(), R = [0, 0, 0, 0], list = THINGS.map((d) => ({ ...d, r: [0, 0, 0, 0], ok: false, dwell: 0, seen: 0, n: 0 }));
  const F = { r: [0, 0, 0, 0], seen: 0, step: 0, n: 0, blank: 0 }, ptr = { x: api.w * .5, y: api.h * .62, on: false, key: 0, vx: 0, vy: 0 }, H = 128, hist = new Float32Array(H * 3); let hi = 0, T = 0, finish, done = false, live = false, near = 0, lag = .95, idle = 0, nudge = null, named = 0;
  let fx = 0, fy = 0, wx = 0, wy = 0, ax = 0, ay = 0, still = 0; const ways = new Set(); let asked = 0, turns = 0, lastTurn = 0, leaving = 0, back = 0;
  const touchy = !!globalThis.matchMedia?.('(pointer: coarse)').matches, open = (o) => o.id !== 'screen' || list.every((q) => q === o || q.seen || !q.ok);   // the screen waits until the rest have names
  const sfx = (n, o) => api.audio.sfx?.('mirror:' + n, o), P = view.people || {};
  // where a thing is on the glass
  // (the lab draws its picture in a box of its own shape, and the camera's glass bends it: lab.js frameBox, lab-post.js pic)
  function project(b, out) {
    const W = api.w, H = api.h, A = cl(W / H, 1, 2), w = Math.min(W, H * A), h = w / A, bx = (W - w) / 2, by = W / H < 1 ? H * .44 - h / 2 : (H - h) / 2, k = .17 * (1 - .9 * cl((40 - view.camera.fov) / 34)), m = .25 * (A * A + 1); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, front = true;
    for (let i = 0; i < 8; i++) { v.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).project(view.camera); if (v.z > 1 || v.z < -1) front = false; const px = v.x * .5, py = v.y * .5; let ux = px, uy = py; for (let n = 0; n < 4; n++) { const g = (1 + k * m) / (1 + k * (ux * ux * A * A + uy * uy)); ux = px * g; uy = py * g; } const x = bx + (ux + .5) * w, y = by + (.5 - uy) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const ok = front && x1 > bx + 8 && y1 > by + 8 && x0 < bx + w - 8 && y0 < by + h - 8; out[0] = Math.max(x0, bx + 8); out[1] = Math.max(y0, by + 8); out[2] = Math.min(x1, bx + w - 8); out[3] = Math.min(y1, by + h - 8); return ok; }
  const bb = [0, 0, 0, 0, 0, 0]; function person(id) { const p = P[id], g = p?.group; if (!g || g.visible === false) return null; const h = p.joint?.('head'), q = g.position, top = (h ? h[1] : 1.6) + .12, X = h ? (h[0] + q.x) / 2 : q.x, Z = h ? (h[2] + q.z) / 2 : q.z, r = .19; bb[0] = X - r; bb[1] = 0; bb[2] = Z - r; bb[3] = X + r; bb[4] = top; bb[5] = Z + r; return bb; }
  const faceAt = box(M.x - .25, M.y - .19, M.z, M.x + .24, M.y + .185, M.z + .01);
  const inside = (r, m) => ptr.x > r[0] - m && ptr.x < r[2] + m && ptr.y > r[1] - m && ptr.y < r[3] + m, area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  function name(o) { o.seen = T; named++; idle = 0; sfx('find', { pan: ((o.r[0] + o.r[2]) / api.w - 1) * .6 }); api.audio.tone?.({ freq: o.word === 'person' ? 392 : 523, dur: .09, type: 'sine', vol: .035, attack: .004, release: .12 }); if (o.id === 'screen') approach(); }
  function approach() { if (near) return; near = T; api.hint(null); view.shot('monitor', { secs: 8 }); sfx('near'); view.set('look', 'monitor'); }
  function doubt() { if (F.step >= DOUBT.length - 1) return; F.step++; if (F.step === 2) api.hint(null); F.n = 0; F.at = T; if (DOUBT[F.step]) { sfx('doubt', { step: F.step }); api.audio.tone?.({ freq: 392 * (1 - .035 * F.step), dur: .16, type: 'sine', vol: .04, attack: .01, release: .25 }); } else { sfx('none'); F.blank = T; } }
  // You have looked one way and the face has gone with you: that is one test. Looking there again proves nothing; somewhere else does.
  function test() { const m = Math.hypot(fx, fy); if (m < .5) return; const way = Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? 'r' : 'l') : (fy > 0 ? 'u' : 'd'); if (way === lastTurn) return; const caught = Math.hypot(fx - wx, fy - wy) < .3; if (!caught) return; lastTurn = way; ways.add(way); turns++; const need = [2, 4, 6, 8][F.step]; if (need && turns >= need && (F.step < 3 || ways.size >= 3) && T - (F.at || 0) > 2.4) doubt(); }
  function keys(dt) { const h = api.held, s = Math.min(api.w, api.h), dx = (h.has('ArrowRight') || h.has('d') ? 1 : 0) - (h.has('ArrowLeft') || h.has('a') ? 1 : 0), dy = (h.has('ArrowDown') || h.has('s') ? 1 : 0) - (h.has('ArrowUp') || h.has('w') ? 1 : 0), k = 1 - Math.exp(-dt * 11); ptr.vx += (dx * s * .95 - ptr.vx) * k; ptr.vy += (dy * s * .95 - ptr.vy) * k; if (dx || dy) { ptr.key = 1; ptr.on = true; } if (ptr.key && (Math.abs(ptr.vx) + Math.abs(ptr.vy) > 2)) { ptr.x = cl(ptr.x + ptr.vx * dt, 6, api.w - 6); ptr.y = cl(ptr.y + ptr.vy * dt, 6, api.h - 6); } }
  const put = (e) => { if (e.lost) return; ptr.x = e.x; ptr.y = e.y; ptr.on = true; ptr.key = 0; ptr.vx = ptr.vy = 0; };
  const over = () => { if (done) return; done = true; finish({ fx: {} }); };
  function draw(ctx, w, h) {
    if (!live || back) return; const s = F.seen ? (api.small ? 13 : 15) : api.small ? 11 : 12; ctx.font = `500 ${s}px "Epoch Mono", Menlo, monospace`; ctx.textBaseline = 'alphabetic'; const out = leaving ? 1 - ss((T - leaving) / 1.6) : 1; ctx.fillStyle = ctx.strokeStyle = api.look.hi; ctx.lineWidth = 1;
    const mark = (r, age, a, word, low) => { const g = 1 - ss(age / .32), m = 5 + 16 * g, x0 = Math.round(r[0] - m) + .5, y0 = Math.round(r[1] - m) + .5, x1 = Math.round(r[2] + m) + .5, y1 = Math.round(r[3] + m) + .5, l = Math.min(9, (x1 - x0) * .24, (y1 - y0) * .24); ctx.globalAlpha = a * (1 - g * .6) * out; ctx.beginPath(); for (const [x, y, i, j] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + i * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + j * l); } ctx.stroke();
      if (word) { const t = word.slice(0, Math.ceil(cl((age - .2) / .4) * word.length)), W = word.length * s * .6; const tx = cl(x0, 6, w - W - 6), ty = low || y0 - 6 < s + 4 ? y1 + s + 4 : y0 - 6; ctx.globalAlpha = Math.min(1, a * 1.6) * .72 * out; ctx.fillStyle = '#000'; ctx.fillRect(tx - 3, ty - s, t.length * s * .6 + 6, s + 4); ctx.fillStyle = api.look.hi; ctx.globalAlpha = a * out; ctx.fillText(t, tx, ty); } };
    const push = near ? ss((T - near) / 5) : 0;
    for (const o of list) if (o.ok && o.seen) { const age = T - o.seen, a = Math.max(.34, 1 - age / 5) * (o.id === 'screen' ? 1 - ss((T - near - 2.5) / 2) : 1 - push); if (a > .01) mark(o.r, age, a, `${o.word} ${o.p}`); }
      else if (o.ok && !near && open(o)) { { const on = ss((T - 2) / 1.5), beat = nudge === o ? 0.35 * Math.sin(T * 2.4) : 0; ctx.lineWidth = 1.6; mark(o.r, 9, (0.8 + beat * 0.6) * on, ''); ctx.lineWidth = 1; }      // not named yet: empty corners, waiting
      if (nudge === o) { ctx.globalAlpha = .55 * (.5 + .5 * Math.sin(T * 2.4)) * out; ctx.beginPath(); ctx.arc((o.r[0] + o.r[2]) / 2, (o.r[1] + o.r[3]) / 2, 2, 0, 7); ctx.fill(); } }
    if (F.seen) { const p = DOUBT[F.step], a = F.blank ? .85 * (1 - ss((T - F.blank - 3.2) / 2)) : .85; mark(F.r, T - F.seen, a, p ? `person ${p}` : '', true); if (F.blank && a > .01) { ctx.globalAlpha = a * (Math.floor((T - F.blank) * 1.1) % 2 ? 0 : .9) * out; ctx.fillRect(Math.round(F.r[0] - 5), Math.round(F.r[3] + 5) + 4 + s * .25, s * .5, s * .85); } }
    if (ptr.on && ptr.key) { ctx.globalAlpha = .7 * out; ctx.beginPath(); ctx.arc(ptr.x, ptr.y, 2.5, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  return {
    async start() {
      const p = new Promise((r) => { finish = r; }); view.shot('camera', { secs: 0 }); view.set('light', 'normal'); view.set('people', 'watching'); view.set('look', 'monitor'); view.set('face', { x: 0, y: 0 }); await view.warm?.(); if (done) return p; api.setView(view); live = true;
      api.on('move', put); api.on('down', (e) => { put(e); const o = pick(); if (o && !o.seen) name(o); }); api.on('key', (e) => { if (e.key === ' ' || e.key === 'Enter') { const o = pick(26); if (o && !o.seen) name(o); } }); api.game('Tell us what you see.'); return p;
    },
    update(dt) {
      if (!live) return; T += dt; idle += dt; keys(dt); view.camera.updateMatrixWorld();
      for (const o of list) { const b = o.who ? person(o.id) : o.at; o.ok = !!b && project(b, o.r); }
      const fok = project(faceAt, F.r); if (near && !F.seen && fok && T - near > 3.4) { F.seen = T; F.at = T; sfx('name'); api.hint(touchy ? 'Move your finger. Watch the face.' : 'Move the pointer. Watch the face.'); }
      const o = pick(); for (const q of list) { if (q === o && !q.seen) { if ((q.dwell += dt) > .16) name(q); } else q.dwell = 0; }
      if (!near) { const left = list.filter((q) => q.ok && !q.seen); if (!asked && T > 2.5) { asked = 1; api.hint(touchy ? 'Touch each thing.' : 'Point at each thing.'); } if (idle > 7 && T > 9 && !nudge) nudge = left[0] || null; if (nudge?.seen) nudge = null; if (T > 48 || (left.length === 0 && T > 3)) approach(); }
      // The face looks where you look. At first it takes a second to get there. Then it does not.
      const cx = (F.r[0] + F.r[2]) / 2, cy = (F.r[1] + F.r[3]) / 2, reach = Math.min(api.w, api.h) * (near ? .42 : .5); const a = ptr.on ? 1 : 0; fx = a * cl((ptr.x - cx) / reach, -1, 1); fy = a * cl((cy - ptr.y) / reach, -1, 1);
      if (F.seen) lag += ((F.step ? 0 : .28) - lag) * Math.min(1, dt * (F.step ? 1.1 : .22)); if (lag < .02) { if (lag) view.set('every', 1); lag = 0; }
      hi = (hi + 1) % H; hist[hi * 3] = T; hist[hi * 3 + 1] = fx; hist[hi * 3 + 2] = fy; let i = hi; for (let k = 0; k < H - 1 && T - hist[i * 3] < lag; k++) { const j = (i + H - 1) % H; if (hist[j * 3] > hist[i * 3] || !hist[j * 3]) break; i = j; } const kq = 1 - Math.exp(-dt * (lag ? 9 : 26)); const px = wx, py = wy; wx += (hist[i * 3 + 1] - wx) * kq; wy += (hist[i * 3 + 2] - wy) * kq; R[0] = wx; R[1] = wy; at.x = wx; at.y = wy; if (!back) view.set('face', at);
      const sp = Math.hypot(wx - px, wy - py) / Math.max(dt, .001); if (near && sp > 2.2 && T - still > .5) { still = T; sfx('turn', { vol: cl(sp / 8) * .5 }); }
      if (F.seen && !F.blank && T - F.seen > .8) { test(); if (T - F.at > 11) doubt(); }          // enough time has passed: it lets go of the word by itself
      if (F.blank && !leaving && T - F.blank > 5.5) leaving = T; if (leaving && T - leaving > 1.7) { if (!back) { back = T; view.shot('camera', { secs: 0 }); view.set('face', { x: 0, y: 0 }); } else if (T - back > 1.8) over(); }          // the whole room again, and a moment before anybody speaks
    },
    draw, resize() {}, peek() { const o = !near && list.find((q) => q.ok && !q.seen && open(q)); return { T: +T.toFixed(1), named, near: !!near, step: F.step, next: o ? { x: (o.r[0] + o.r[2]) / 2, y: (o.r[1] + o.r[3]) / 2, id: o.id } : null }; }, solve() { over(); }, destroy() { done = true; live = false; at.x = at.y = 0; view.set('face', at); view.set('every', 2); view.set('look', null); view.shot('camera', { secs: 0 }); if (own) { api.setView(null); view.dispose?.(); } },
  };
  function pick(m = touchy ? 18 : 10) { let b = null; if (!ptr.on || (near && T - near > 1)) return null; for (const o of list) if (o.ok && !o.seen && open(o) && inside(o.r, m) && (!b || area(o.r) < area(b.r))) b = o; return b; }
}
const at = { x: 0, y: 0 };
