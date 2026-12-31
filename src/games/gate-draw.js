// Everything GATE draws. Light is a soft sprite, added. The gate is a skin of fine strands that parts where it is held.
import { calm } from '../calm.js';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
export const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

export function createDraw(api) {
  const hi = api.look.hi, FONT = '"Epoch Mono", monospace';
  const sprite = document.createElement('canvas'); sprite.width = sprite.height = 128; { const c = sprite.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,240,1)'); g.addColorStop(0.08, 'rgba(255,248,236,.62)'); g.addColorStop(0.25, 'rgba(255,240,220,.17)'); g.addColorStop(0.55, 'rgba(255,232,205,.04)'); g.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  let cx = 0, cy = 0, gradIn, gradOut, field = null; const scr = { x: 0, y: 0 };
  const toScreen = (x, y) => { scr.x = cx + x; scr.y = cy + y; return scr; };
  function resize(G) {
    cx = api.w * 0.53; cy = api.h * 0.5; const c = api.ctx, k = G.k;
    gradIn = c.createLinearGradient(cx - G.reach, 0, cx, 0); gradIn.addColorStop(0, 'rgba(255,250,240,0)'); gradIn.addColorStop(0.5, 'rgba(255,250,240,.10)'); gradIn.addColorStop(1, 'rgba(255,250,240,.26)');
    gradOut = c.createLinearGradient(cx, 0, cx + G.reach * 0.9, 0); gradOut.addColorStop(0, 'rgba(255,250,240,.2)'); gradOut.addColorStop(1, 'rgba(255,250,240,0)'); void k;
  }
  const glow = (c, x, y, r, a) => { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(sprite, x - r, y - r, r * 2, r * 2); };
  const dot = (c, x, y, r, a) => { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.fillStyle = hi; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const light = (c, x, y, r, a) => { glow(c, x, y, r * 6.9, a * 0.95); dot(c, x, y, r, a); };
  const hollow = (c, x, y, r, a) => { if (a <= 0.004) return; const w = r > 4 ? 2 : 1.4; c.globalAlpha = Math.min(1, a); c.strokeStyle = '#e4e0d6'; c.lineWidth = w; c.beginPath(); c.arc(x, y, r - w / 2, 0, TAU); c.stroke(); };   // nought: r is its outside edge, so a light and a nought of the same r are the same size
  const size1 = (k) => Math.max(5, 6 * k), BAR = 12;   // the size of a light and of a nought, and how far in front the STOP bar stands
  function bar(c, x, y, len, a, rot = 0) { if (a <= 0.004) return; c.globalAlpha = a; c.strokeStyle = hi; c.lineWidth = 1.6; const s = Math.sin(rot) * len, q = Math.cos(rot) * len; c.beginPath(); c.moveTo(x - s, y - q); c.lineTo(x + s, y + q); c.stroke(); }

  // The skin. m: { open, wide, bulge, by, ring, warm, lit }
  function skin(c, x, y, len, m, a, k, t) {
    a *= m.lit; if (a <= 0.004) return; const gap = (m.open * 22 + m.wide * 13) * k, N = 28, post = Math.min(58 * k, len * 0.5), still = calm(api) ? 1.2 : 5;
    if (m.warm > 0.02) glow(c, x, y, 120 * k, m.warm * 0.3 * a);
    c.strokeStyle = hi; c.lineCap = 'butt';
    for (let s = 0; s < 4; s++) { const off = (s - 1.5) * 2.1 * k, thin = s === 1 || s === 2;
      for (let side = -1; side <= 1; side += 2) for (let part = 0; part < 7; part++) { // short lengths, fainter as they go out into the dark
        const i0 = part * 4, i1 = i0 + 4; c.globalAlpha = a * (1 - part / 7) ** 1.6 * (thin ? 0.8 : 0.32) * (1 - m.open * 0.15); c.lineWidth = thin ? 1.15 : 0.8; c.beginPath();
        for (let i = i0; i <= i1; i++) { const f = i / N, d = gap + f * (len - gap) , yy = side * d, near = Math.exp(-(((d - gap) / (26 * k)) ** 2));
          const bul = m.bulge * 12 * k * Math.exp(-(((yy - m.by) / (20 * k)) ** 2)), curl = near * (m.open * 7 + m.wide * 10) * k, shake = m.ring * still * k * Math.sin(t * 38 - f * 7 + s * 0.4) * (1 - f) * (1 - f), breath = Math.sin(t * 0.9 + f * 5 + s * 1.7) * 1.3 * k * f;
          const px = x + off * (1 - near * 0.6) + bul + curl + shake + breath, py = y + yy; if (i === i0) c.moveTo(px, py); else c.lineTo(px, py); }
        c.stroke(); } }
    // the wall it stands in, and the two posts it hangs from
    const bend = (yy) => m.bulge * 12 * k * Math.exp(-(((yy - m.by) / (20 * k)) ** 2));
    for (let side = -1; side <= 1; side += 2) { c.lineWidth = 2.4 * Math.max(0.6, k); for (let p = 0; p < 10; p++) { c.globalAlpha = a * 0.62 * (1 - p / 10) ** 1.3; c.beginPath(); for (let i = 0; i <= 3; i++) { const yy = side * (post + (p + i / 3) / 10 * (len - post)), px = x + bend(yy); if (i) c.lineTo(px, y + yy); else c.moveTo(px, y + yy); } c.stroke(); } dot(c, x + bend(side * post), y + side * post, 3.6 * k, a * 0.9); }
    if (m.open > 0.05) { const lx = x + (m.open * 7 + m.wide * 10) * k; glow(c, lx, y - gap, 22 * k, m.open * 0.35 * a); glow(c, lx, y + gap, 22 * k, m.open * 0.35 * a); }
  }
  const laneY = (G, side, f) => G.line.split * side * (11 + 71 * smooth((f - 0.05) / 0.5)) * G.k;

  // Where the lights are going. A cup for each one, empty until it is filled.
  function drawRack(c, G, A) {
    const r = G.rack, k = G.k; if (r.a < 0.01 || !r.n) return; const xb = cx + G.reach * 0.22, xc = cx + Math.min(G.reach * 0.62, 330 * k), sy = (i) => (i - (r.n - 1) / 2) * 38 * k, bendY = (x, y) => y * smooth((x - xb) / (xc - xb)), go = r.gone ? r.gone * r.gone * 420 * k : 0;
    c.strokeStyle = hi; c.lineWidth = 1;
    for (let i = 0; i < r.n; i++) { const y = sy(i), full = r.seats[i] > 1.2; c.globalAlpha = A * r.a * 0.16; c.beginPath(); for (let q = 0; q <= 16; q++) { const x = mix(xb, xc, q / 16); if (q) c.lineTo(x, cy + bendY(x, y)); else c.moveTo(x, cy); } c.stroke(); c.lineWidth = 1.5; c.globalAlpha = A * r.a * (full ? 0.9 : 0.6); c.beginPath(); c.arc(xc, cy + y, 10 * k, -Math.PI * 0.6, Math.PI * 0.6); c.stroke(); c.lineWidth = 1; }
    r.seats.forEach((q, i) => { const f = Math.min(1, q / 1.2), x = mix(cx + 4 * k, xc, f) + go, y = cy + (f < 1 ? bendY(x, sy(i)) : sy(i)), kick = f < 1 ? Math.exp(-q * 5) : Math.exp(-(q - 1.2) * 3), a = A * r.a * (r.gone ? clamp(1.4 - r.gone * 1.2) : 1); light(c, x, y, size1(k) * (1 + kick * 0.4), a); if (f < 1 || r.gone) for (let e = 1; e < 7; e++) glow(c, Math.max(cx, x - e * 3.5 * k), y, 14 * k, a * 0.28 * (1 - e / 7)); });
  }
  function drawLine(c, G, t) {
    const { line, k } = { line: G.line, k: G.k }, A = G.alpha; if (A < 0.01) return; const R = G.reach;
    c.globalAlpha = A; c.lineWidth = 1; c.strokeStyle = gradIn;
    for (let s = -1; s <= 1; s += 2) { if (s === 1 && line.split < 0.02) break; c.beginPath(); for (let i = 0; i <= 40; i++) { const f = i / 40, x = cx - f * R, y = cy + laneY(G, s, f); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
    c.strokeStyle = gradOut; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * mix(0.9, 0.22, G.rack.n ? smooth(G.rack.a) : 0), cy); c.stroke();
    skin(c, cx, cy, 170 * k, G.mem, A, k, t); if (line.sign) sign(c, G, line.sign, cx, cy, A * line.signA);
    drawRack(c, G, A); const r = size1(k);
    for (const b of line.beats) {
      const n = b.kind === 'and' || b.kind === 'or' ? 2 : 1;
      if (b.state !== 'done') {
        const f = clamp((b.T - line.conv) / line.travel, 0, 1.2); if (f > 1.05) continue; const a = A * smooth((1.05 - f) / 0.3) * b.fade, press = b.state === 'press' ? smooth(b.pt / 0.3) : 0;
        for (let i = 0; i < n; i++) { const s = n === 1 ? 0 : i ? 1 : -1, y = cy + laneY(G, s, f), x = cx - f * R - (6 - press * 5) * k, breathe = 1 + 0.04 * Math.sin(t * 5 + b.T * 9 + i);
          if (b.v[i]) { for (let q = 1; q < 7 && b.state === 'in'; q++) { const ff = f + q * 0.006; glow(c, cx - ff * R - 6 * k, cy + laneY(G, s, ff), r * (2.6 - q * 0.23), a * 0.3 * (1 - q / 7)); } light(c, x, y, r * breathe * (1 + press * 0.12), a); if (b.bar) bar(c, x + BAR * k, y, 11 * k, a * 0.95); if (b.bar && line.label) text(c, 'STOP', x + r, y - 30 * k, a * 0.85, api.small ? 12 : 14); } else hollow(c, x, y, r * breathe * (1 + press * 0.12), a); }
      } else {
        const q = b.dt;
        if (b.out) { if (!b.seat) { const x = cx + (q * (R / line.travel) * 1.12) + 4 * k, fall = b.ok ? 0 : q * q * 60 * k, a = A * b.fade * (b.ok ? smooth((1.02 - (x - cx) / (R * 0.9)) / 0.6) : 0.55 * smooth(1 - q / 1.1)); if (a > 0) { const kick = Math.exp(-q * 5); light(c, x, cy + fall, r * (n === 2 && b.v[0] && b.v[1] ? 1.18 : 1) * (1 + kick * 0.4), a); if (b.ok) for (let e = 1; e < 7; e++) glow(c, Math.max(cx, x - e * 3.5 * k), cy, r * 3, a * 0.28 * (1 - e / 7)); if (b.bar) bar(c, x + BAR * k, cy + fall, 11 * k, a); } }
          if (q < 0.7) { c.globalAlpha = A * 0.35 * (1 - q / 0.7) * (b.ok ? 1 : 0.4); c.strokeStyle = hi; c.lineWidth = 1; c.beginPath(); c.ellipse(cx + q * 50 * k, cy, (4 + q * 12) * k, (8 + q * 46) * k, 0, -1.2, 1.2); c.stroke(); } }
        else if (q < 0.6) { const a = A * (1 - q / 0.6) ** 2 * b.fade; for (let i = 0; i < n; i++) { const y = cy + (n === 1 ? 0 : i ? 11 : -11) * k; if (b.v[i]) { light(c, cx - (3 + q * 9) * k, y, r * (1 - q * 0.9), a); if (b.bar) bar(c, cx + (5 - q * 6) * k, y, 11 * k * (1 - q), a); } else hollow(c, cx - 4 * k, y, r * (1 + q), a); } }
      }
    }
  }
  function text(c, s, x, y, a, px) { c.globalAlpha = a; c.fillStyle = api.look.ui; c.font = `${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }

  function drawSmall(c, G, t) {
    const s = G.small; if (!s) return; const k = G.k, A = G.alpha > 0.02 || s.state === 'free' ? 1 : 0, L = s.life; if (!A) return;
    if (s.bar.a > 0) { const x = cx + s.bar.x + BAR * k, y = cy + s.bar.y, a = s.bar.a * (s.state === 'alive' ? 0.95 : 0.6); bar(c, x, y, 11 * k, a, s.bar.rot); text(c, 'STOP', x - 6 * k, y - 30 * k, a * 0.85, api.small ? 12 : 14); }   // the same mark, in the same place, as on every other light that must not go through
    if (L <= 0.003) return;
    const am = (0.7 + 1.5 * (1 - L)) * k, x = cx + s.x + Math.sin(t * 7.3) * am * 0.5 + Math.sin(t * 3.1) * am * 0.5, y = cy + s.y + Math.sin(t * 5.9 + 1) * am * 0.6 + Math.sin(t * 2.3) * am;
    for (let i = 0; i < 24; i++) { const j = (s.ti + i) % 24; glow(c, cx + s.tail[j * 2], cy + s.tail[j * 2 + 1], (3 + i * 0.22) * k, L * 0.028 * i / 6); }
    const beat = 0.86 + 0.14 * Math.sin(t * (2.2 + 3.5 * L)), v = clamp(0.2 + L * 0.8) * Math.min(1, L * 12) * beat, r = 2.9 * k * s.size;
    glow(c, x, y, r * 9 * (0.8 + 0.2 * s.glow), v * 0.8 * s.glow); dot(c, x, y, r * (0.7 + 0.3 * L), v);
  }

  // The name of a gate, on the wall right above where it opens, with the rule under it.
  function sign(c, G, [name, rule], x, y, a, foc = 1, rules = 1) {
    if (a < 0.02) return; const s = G.k, big = mix(api.small ? 11 : 13, api.small ? 22 : 26, foc), small = api.small ? 12 : 15, up = mix(16 * s, 128 * s, foc); c.save(); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.globalAlpha = a; c.fillRect(x - big * 1.3, y - up - big * 0.7, big * 2.6, big * 1.4); if (rules * foc > 0.3) c.fillRect(x - 6, y - up + 30 * s - small * 0.8, 12, small * 1.6); c.restore();
    text(c, name, x, y - up, a, big); if (rules) text(c, rule, x, y - up + 30 * s, a * 0.9 * rules * smooth(foc * 2 - 1), small);
  }
  // The network of four gates, then thousands. World: x 0..1 across, y -1..1. foc 1 brings one gate up to the size of the single gate earlier in the level.
  const world = (G) => { const W = Math.min(api.w * 0.8, 900 * G.k), H = Math.min(api.h * 0.27, W * 0.34), k = clamp(W / 820, 0.5, 1.1); return { W, H, k, near: 170 * G.k / (58 * k) }; };
  const isEnd = (q) => q === 'one' || q === 'two';
  function along(G, q, f) { const { W, H, k } = world(G), [p, d] = G.net.routes[q], x0 = p[0], x1 = d[0] - (isEnd(q) ? 0 : 6 * k / W), y0 = p[1] + (p[2] || 0) * 8 * k / H, y1 = d[1] + (d[2] || 0) * 8 * k / H, m = (x0 + x1) / 2, g = 1 - f; return [g * g * g * x0 + 3 * g * g * f * m + 3 * g * f * f * m + f * f * f * x1, g * g * g * y0 + 3 * g * g * f * y0 + 3 * g * f * f * y1 + f * f * f * y1]; }
  const rest = (G, q) => { const { W, near } = world(G), [p, d] = G.net.routes[q]; return clamp(95 * G.k / (1.5 * (d[0] - p[0]) * W * near), 0, 0.4); };   // where what came out waits to be looked at: just past the gate
  function drawNet(c, G, t) {
    const n = G.net; if (!n.on || n.alpha < 0.01) return; const { W, H, k: k0, near } = world(G), z = n.foc >= 0 ? near ** n.foc : 0.13 ** -n.foc, F = clamp(n.foc), A = n.alpha * n.dip, k = k0 * z, kl = Math.min(k, G.k * 1.1);
    const X = (x) => api.w / 2 + (x - n.camX) * W * z, Y = (y) => api.h * 0.5 + (y - n.camY) * H * z, mine = (q) => { const g = n.nodes[n.near]; return g && (g.from.includes(q) || g.to.includes(q)); };
    if (n.many > 0.01) drawMany(c, G, t, X(0.5), Y(0), z, A * n.many);
    const P = 1 - (n.plain || 0); c.strokeStyle = hi; if (P > 0.01) for (const q in n.routes) { const e = n.edges[q], on = e?.v && e.used ? n.vals : 0; c.lineWidth = Math.max(0.5, Math.min(1, z)) * (1 + on * 0.6); c.globalAlpha = A * P * (mix(0.17, mine(q) ? 0.3 : 0.035, F) + on * 0.4); c.beginPath(); for (let i = 0; i <= 24; i++) { const p = along(G, q, i / 24); if (i) c.lineTo(X(p[0]), Y(p[1])); else c.moveTo(X(p[0]), Y(p[1])); } c.stroke(); }
    if (z >= 0.3) n.nodes.forEach((g, i) => { const own = i === n.near ? 1 : P; if (own < 0.01) return; skin(c, X(g.x), Y(g.y), 58 * k, n.mems[i], A * own, Math.min(k * 0.92, G.k), t); if (P < 0.01) return; const f = F * F; sign(c, G, n.signs[i], X(g.x), Y(g.y) - (1 - f) * 58 * k, A * P * smooth((z - 0.6) / 0.3) * (i === n.near ? 1 : 0.8 * (1 - F)), f, i === n.near ? n.rules : 0); });
    for (const q in n.edges) { const e = n.edges[q], end = isEnd(q), dim = mine(q) ? 1 : 1 - F * 0.85;
      if (e.gone < 1) { const p = along(G, q, e.f), a = A * (1 - e.gone) * dim, big = end && n.out ? 1 + 0.5 * Math.exp(-n.out.t * 2) : 1; const r = Math.max(5 * Math.min(1, z), 6 * kl) * big; (e.v ? light : hollow)(c, X(p[0]), Y(p[1]), r, a); }
      if (e.used && n.vals > 0.02) { const p = along(G, q, 0.5), a = A * n.vals * (1 - F); (e.v ? light : hollow)(c, X(p[0]), Y(p[1]), Math.max(4.2, 4.8 * kl), a * 0.88); } }   // seen from further back, what each wire carried stays on it
    if (n.sumA > 0.01) { // the sum these four gates are doing: an empty place until it is done
      const px = api.small ? 20 : 24, y = h0() * 0.86, d = px * 1.25, a = A * n.sumA, x = api.w / 2 - d * 2; [n.sum[0], '+', n.sum[1], '='].forEach((q, i) => text(c, String(q), x + i * d, y, a * (i % 2 ? 0.5 : 0.9), px));
      if (n.out) { glow(c, x + 4 * d, y, px * 2.6, a * (0.2 + 0.5 * Math.exp(-n.out.t * 1.5))); text(c, String(n.sum[0] + n.sum[1]), x + 4 * d, y, a, px); } else { c.globalAlpha = a * 0.6; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 3.65 * d, y + px * 0.5); c.lineTo(x + 4.35 * d, y + px * 0.5); c.stroke(); } }
    if (z > 0.6 && P > 0.99) { for (const q of ['one', 'two']) { c.globalAlpha = A * 0.6 * (1 - F * 0.9); c.lineWidth = 1.5; c.beginPath(); c.arc(X(n.outs[q][0]), Y(n.outs[q][1]), Math.max(9, 11 * kl), -Math.PI * 0.6, Math.PI * 0.6); c.stroke(); } const la = A * smooth((z - 0.6) / 0.3) * (1 - F); for (const q of ['one', 'two']) { const p = n.outs[q], on = n.out?.[q]; text(c, q === 'one' ? '1' : '2', Math.min(api.w - 12, X(p[0]) + Math.max(18, 20 * k)), Y(p[1]), la * (on ? 1 : 0.32), on ? 18 : 14); } }
  }
  const h0 = () => api.h;
  function drawMany(c, G, t, x0, y0, z, a) {
    if (!field) { field = new Float32Array(900 * 3); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { field[i * 3] = ((i % 45) - 22 + (rnd() - 0.5) * 0.7) / 45; field[i * 3 + 1] = (Math.floor(i / 45) - 9.5 + (rnd() - 0.5) * 0.7) / 20; field[i * 3 + 2] = rnd() * 60; } }
    const W = api.w * 1.12 * (z / 0.13), H = api.h * 1.12 * (z / 0.13); c.strokeStyle = hi; c.lineWidth = 1; c.globalAlpha = a * 0.3; c.beginPath(); // small upright marks, most of them shut
    for (let i = 0; i < 900; i++) { const x = x0 + field[i * 3] * W, y = y0 + field[i * 3 + 1] * H; if (x < -9 || y < -9 || x > api.w + 9 || y > api.h + 9 || Math.hypot(x - x0, (y - y0) * 1.4) < 62 || (y < 130 && Math.abs(x - api.w / 2) < 270)) continue; const o = Math.max(0, Math.sin(t * 1.4 + field[i * 3 + 2])) ** 4 * 2.4; c.moveTo(x, y - 6); c.lineTo(x, y - 1 - o); c.moveTo(x, y + 1 + o); c.lineTo(x, y + 6); } c.stroke();
    for (let i = 0; i < 900; i++) { const p = Math.sin(t * 1.4 + field[i * 3 + 2]); if (p < 0.55) continue; const x = x0 + field[i * 3] * W + (p - 0.55) * 26 - 6, y = y0 + field[i * 3 + 1] * H; if (x < 0 || y < 0 || x > api.w || y > api.h || Math.hypot(x - x0, (y - y0) * 1.4) < 62 || (y < 130 && Math.abs(x - api.w / 2) < 270)) continue; glow(c, x, y, 8, a * (p - 0.55) * 1.9); }
  }
  return { toScreen, resize, along, rest, dispose() { sprite.width = sprite.height = 1; field = null; },
    draw(c, w, h, G, t) { c.save(); c.globalCompositeOperation = 'lighter'; drawLine(c, G, t); drawNet(c, G, t); drawSmall(c, G, t); c.restore(); } };
}
