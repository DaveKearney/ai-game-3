// Everything GATE draws. Light is a soft sprite, added. The gate is a skin of fine strands that parts where it is held.
import { calm } from '../calm.js'; import { CW } from '../crowd-die.js';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
export const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

export function createDraw(api) {
  const hi = api.look.hi, FONT = '"Epoch Mono", monospace';
  const sprite = document.createElement('canvas'); sprite.width = sprite.height = 128; { const c = sprite.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,240,1)'); g.addColorStop(0.08, 'rgba(255,248,236,.62)'); g.addColorStop(0.25, 'rgba(255,240,220,.17)'); g.addColorStop(0.55, 'rgba(255,232,205,.04)'); g.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  let ink = hi, cx = 0, cy = 0, gradIn, gradOut; const scr = { x: 0, y: 0 };
  const toScreen = (x, y) => { scr.x = cx + x; scr.y = cy + y; return scr; };
  function resize(G) {
    cx = api.w * 0.5; cy = api.h * 0.5; const c = api.ctx, k = G.k;
    gradIn = c.createLinearGradient(cx - G.reach, 0, cx, 0); gradIn.addColorStop(0, 'rgba(255,250,240,0)'); gradIn.addColorStop(0.5, 'rgba(255,250,240,.10)'); gradIn.addColorStop(1, 'rgba(255,250,240,.26)');
    gradOut = c.createLinearGradient(cx, 0, cx + G.reach * 0.9, 0); gradOut.addColorStop(0, 'rgba(255,250,240,.2)'); gradOut.addColorStop(1, 'rgba(255,250,240,0)'); void k;
  }
  const glow = (c, x, y, r, a) => { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(sprite, x - r, y - r, r * 2, r * 2); };
  const dot = (c, x, y, r, a) => { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.fillStyle = ink; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const light = (c, x, y, r, a) => { glow(c, x, y, r * 6.9, a * 0.95); dot(c, x, y, r, a); };
  const hollow = (c, x, y, r, a) => { if (a <= 0.004) return; const w = r > 4 ? 2 : 1.4; c.globalAlpha = Math.min(1, a); c.strokeStyle = '#e4e0d6'; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0.3, r - w / 2), 0, TAU); c.stroke(); };   // nought: r is its outside edge, so a light and a nought of the same r are the same size
  const size1 = (k) => Math.max(5, 6 * k);   // the size of a light and of a nought

  // The skin. m: { open, wide, bulge, by, ring, warm, lit }
  function skin(c, x, y, len, m, a, k, t, only) { // only: 1 the strands, 2 the wall and its posts
    a *= m.lit; if (a <= 0.004) return; const gap = (m.open * 22 + m.wide * 13) * k, N = 28, post = Math.min(58 * k, len * 0.5), still = calm(api) ? 1.2 : 5;
    if (m.warm > 0.02) glow(c, x, y, 120 * k, m.warm * 0.3 * a);
    c.strokeStyle = ink; c.lineCap = 'butt';
    if (only !== 2) for (let s = 0; s < 4; s++) { const off = (s - 1.5) * 2.1 * k, thin = s === 1 || s === 2;
      for (let side = -1; side <= 1; side += 2) for (let part = 0; part < 7; part++) { // short lengths, fainter as they go out into the dark
        const i0 = part * 4, i1 = i0 + 4; c.globalAlpha = a * (1 - part / 7) ** 1.6 * (thin ? 0.8 : 0.32) * (1 - m.open * 0.15); c.lineWidth = thin ? 1.15 : 0.8; c.beginPath();
        for (let i = i0; i <= i1; i++) { const f = i / N, d = gap + f * (len - gap) , yy = side * d, near = Math.exp(-(((d - gap) / (26 * k)) ** 2));
          const bul = m.bulge * 12 * k * Math.exp(-(((yy - m.by) / (20 * k)) ** 2)), curl = near * (m.open * 7 + m.wide * 10) * k, shake = m.ring * still * k * Math.sin(t * 38 - f * 7 + s * 0.4) * (1 - f) * (1 - f), breath = Math.sin(t * 0.9 + f * 5 + s * 1.7) * 1.3 * k * f;
          const px = x + off * (1 - near * 0.6) + bul + curl + shake + breath, py = y + yy; if (i === i0) c.moveTo(px, py); else c.lineTo(px, py); }
        c.stroke(); } }
    if (only === 1) return;
    // the wall it stands in, and the two posts it hangs from
    const bend = (yy) => m.bulge * 12 * k * Math.exp(-(((yy - m.by) / (20 * k)) ** 2));
    for (let side = -1; side <= 1; side += 2) { c.lineWidth = 2.4 * Math.max(0.6, k); for (let p = 0; p < 10; p++) { c.globalAlpha = a * 0.62 * (1 - p / 10) ** 1.3; c.beginPath(); for (let i = 0; i <= 3; i++) { const yy = side * (post + (p + i / 3) / 10 * (len - post)), px = x + bend(yy); if (i) c.lineTo(px, y + yy); else c.moveTo(px, y + yy); } c.stroke(); } dot(c, x + bend(side * post), y + side * post, 3.6 * k, a * 0.9); }
    if (m.open > 0.05) { const lx = x + (m.open * 7 + m.wide * 10) * k; glow(c, lx, y - gap, 22 * k, m.open * 0.35 * a); glow(c, lx, y + gap, 22 * k, m.open * 0.35 * a); }
  }
  const laneY = (G, side, f) => G.line.split * side * (11 + 71 * smooth((f - 0.05) / 0.5)) * G.k;

  // The register: five places in a row on the wire out. An answer goes as far along as it can. Full, they rise and become their letter, and the letter goes to its place in the word.
  const regX = (G, i) => cx + 46 * G.k + (i + 0.5) * Math.min(44 * G.k, (api.w * 0.5 - 46 * G.k - 14) / 5), wordX = (r, i, d) => cx + (i - (r.full.length - 1) / 2) * d;
  function drawRack(c, G, A) {
    const r = G.rack, k = G.k, s = size1(k), px = api.small ? 24 : 30, wy = cy + Math.min(215 * k, api.h * 0.29), d = px * 1.05, lx = regX(G, 2), ly = cy - 62 * k;
    if (r.wordA > 0.01) for (let i = 0; i < r.full.length; i++) { if (r.full[i] === ' ') continue; if (i < r.word.length) text(c, r.word[i], wordX(r, i, d), wy, A * r.wordA * 0.95, px); else { c.globalAlpha = A * r.wordA * (i === r.word.length ? 0.75 : 0.3); c.fillStyle = hi; c.fillRect(wordX(r, i, d) - px * 0.3, wy + px * 0.5, px * 0.6, 1.5); } }
    if (r.a < 0.01) return; const gone = r.up > 1 ? r.up - 1 : 0, up = Math.min(1, r.up), w = regX(G, 1) - regX(G, 0);
    for (let i = 0; i < 5; i++) { const x = regX(G, i); c.globalAlpha = A * r.a * 0.5; c.strokeStyle = hi; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - w * 0.36, cy + 9 * k); c.lineTo(x - w * 0.36, cy + 15 * k); c.lineTo(x + w * 0.36, cy + 15 * k); c.lineTo(x + w * 0.36, cy + 9 * k); c.stroke(); }
    r.bits.forEach((b, i) => { const f = smooth(b.q / 0.8), x = mix(cx + 4 * k, regX(G, 4 - i), f), a = A * r.a * (1 - gone) * (r.bad ? 1 : 1 - up * 0.72), y = cy + gone * 40 * k; (b.v ? light : hollow)(c, x, y, s * (1 + 0.35 * Math.exp(-Math.abs(b.q - 0.8) * 9)), a); if (r.bad && up > 0 && !b.ok) { c.globalAlpha = a * up; c.strokeStyle = '#e08a62'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, s * 2, 0, TAU); c.stroke(); } });
    if (r.ch && up > 0) { const i = r.word.length, f = r.fly, x = mix(lx, wordX(r, i, d), f), y = mix(ly + (1 - up) * 24 * k, wy, f), p2 = mix(px * 1.5, px, f), a = A * up * (1 - gone); if (!r.bad) glow(c, x, y, p2 * 2.2, a * 0.4 * (1 - f * 0.6)); c.save(); text(c, r.ch, x + (r.bad ? Math.sin(G.clock * 34) * 3 * Math.max(0, 1 - up) : 0), y, a, p2, r.bad ? '#e08a62' : hi); c.restore(); }
  }
  function drawLine(c, G, t) {
    const { line, k } = { line: G.line, k: G.k }, A = G.alpha; if (A < 0.01) return; const R = G.reach;
    c.globalAlpha = A; c.lineWidth = 1; c.strokeStyle = gradIn;
    for (let s = -1; s <= 1; s += 2) { if (s === 1 && line.split < 0.02) break; c.beginPath(); for (let i = 0; i <= 40; i++) { const f = i / 40, x = cx - f * R, y = cy + laneY(G, s, f); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
    c.strokeStyle = gradOut; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * 0.9, cy); c.stroke();
    skin(c, cx, cy, 170 * k, G.mem, A, k, t); if (line.sign) { if (line.flash > 0.02) glow(c, cx, cy - 128 * k, 90 * k, A * line.flash * 0.6); sign(c, G, line.sign, cx, cy, A * line.signA); }
    drawRack(c, G, A); const r = size1(k);
    for (const b of line.beats) {
      const n = b.kind === 'and' || b.kind === 'or' ? 2 : 1;
      if (b.state !== 'done') {
        const f = clamp((b.T - line.conv) / line.travel, 0, 1.2); if (f > 1.05) continue; const a = A * smooth((1.05 - f) / 0.3) * b.fade, press = b.state === 'press' ? smooth(b.pt / 0.3) : 0;
        for (let i = 0; i < n; i++) { const s = n === 1 ? 0 : i ? 1 : -1, y = cy + laneY(G, s, f), x = cx - f * R - (6 - press * 5) * k, breathe = 1 + 0.04 * Math.sin(t * 5 + b.T * 9 + i);
          if (b.v[i]) { for (let q = 1; q < 7 && b.state === 'in'; q++) { const ff = f + q * 0.006; glow(c, cx - ff * R - 6 * k, cy + laneY(G, s, ff), r * (2.6 - q * 0.23), a * 0.3 * (1 - q / 7)); } light(c, x, y, r * breathe * (1 + press * 0.12), a); } else hollow(c, x, y, r * breathe * (1 + press * 0.12), a); }
      } else {
        const q = b.dt;
        if (b.out) {
          if (q < 0.7) { c.globalAlpha = A * 0.35 * (1 - q / 0.7) * (b.ok ? 1 : 0.4); c.strokeStyle = hi; c.lineWidth = 1; c.beginPath(); c.ellipse(cx + q * 50 * k, cy, (4 + q * 12) * k, (8 + q * 46) * k, 0, -1.2, 1.2); c.stroke(); } }
        else if (b.broke) { if (q < 0.9) for (let i = 0; i < n * 9; i++) { const h = Math.sin(i * 91.7 + b.T * 13) * 0.5 + 0.5, an = Math.PI * (0.55 + h * 0.9), v = (60 + 130 * ((i * 0.618) % 1)) * k, e = 1 - Math.exp(-q * 4); dot(c, cx - 8 * k + Math.cos(an) * v * e, cy + Math.sin(an) * v * e + q * q * 120 * k, r * 0.34 * (1 - q / 0.9), A * (1 - q / 0.9)); } }   // too late: it breaks on the gate
        else if (q < 0.6) { const a = A * (1 - q / 0.6) ** 2 * b.fade; for (let i = 0; i < n; i++) { const y = cy + (n === 1 ? 0 : i ? 11 : -11) * k; if (b.v[i]) { light(c, cx - (3 + q * 9) * k, y, r * (1 - q * 0.9), a); } else hollow(c, cx - 4 * k, y, r * (1 + q), a); } }
      }
    }
  }
  function text(c, s, x, y, a, px, col) { c.globalAlpha = a; c.fillStyle = col || api.look.ui; c.font = `${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }

  // The name of a gate, on the wall right above where it opens, with the rule under it.
  function sign(c, G, [name, rule], x, y, a, foc = 1, rules = 1) {
    if (a < 0.02) return; const s = G.k, big = mix(api.small ? 11 : 13, api.small ? 22 : 26, foc), small = api.small ? 12 : 15, up = mix(16 * s, 128 * s, foc); c.save(); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.globalAlpha = a; c.fillRect(x - big * 1.3, y - up - big * 0.7, big * 2.6, big * 1.4); if (rules * foc > 0.3) c.fillRect(x - 6, y - up + 30 * s - small * 0.8, 12, small * 1.6); c.restore();
    text(c, name, x, y - up, a, big); if (rules) text(c, rule, x, y - up + 30 * s, a * 0.9 * rules * smooth(foc * 2 - 1), small);
  }
  // The network of four gates. World: x 0..1 across, y -1..1. foc 1 brings one gate up to the size of the single gate earlier in the level.
  const world = (G) => { const W = Math.min(api.w * 0.8, 900 * G.k), H = Math.min(api.h * 0.27, W * 0.34), k = clamp(W / 820, 0.5, 1.1); return { W, H, k, near: 170 * G.k / (58 * k) }; };
  const zoom = (G, foc) => world(G).near ** Math.max(0, foc);
  // Pulled back (foc 0 to -1) the camera over the chip takes over (crowd.js). It starts exactly where this picture is.
  function crowd(G, foc) { G.crowd.rise(Math.max(0, -foc)); }
  // How many gates there are on the screen: the real number, counted on the plan of the chip.
  function drawCount(c, G, a) {
    const n = G.crowd.gates(), p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1), r = Math.round(n / p) * p, s = `${n < 6 ? 4 : r >= 1e6 ? (r / 1e6).toLocaleString('en-GB', { minimumFractionDigits: 1 }) + ' million' : r.toLocaleString('en-GB')} gates`, px = api.small ? 20 : 26, y = h0() * 0.9;
    c.save(); c.globalCompositeOperation = 'source-over'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 14; text(c, s, api.w / 2, y, a, px); text(c, s, api.w / 2, y, a, px); c.restore();
  }
  // The circuit as it stands, for the chip to be made of: the same lines from the same code. Red: wires and walls. Green: the strands. Blue and alpha: the wiring that runs between blocks, across and down.
  const ORDER = ['a0', 'b0', 'a1', 'b1', 'g03', 'g12', 'two', 'g23', 'one'];
  function tile(G, w = api.small ? 1536 : 2048) {
    const { W, H, k } = world(G), n = G.net, hw = H / W, len = 58 * k, ch = Math.max(0.62, Math.round((2 * (0.55 * hw + len / W) + 0.075) * 200) / 200), s = w / (CW * W), h = Math.round(ch * W * s), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(w * h * 4), X = (x) => (x + (CW - 1) / 2) * W, Y = (y) => h / s / 2 + y * H, m = { open: 0, wide: 0, bulge: 0, by: 0, ring: 0, warm: 0, lit: 0.5 }, kg = Math.min(k * 0.92, G.k);
    const take = (ch, f) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.setTransform(s, 0, 0, s, 0, 0); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#fff'; f(); const d = c.getImageData(0, 0, w, h).data; for (let i = 0; i < d.length; i += 4) out[i + ch] = ch === 3 ? Math.round(255 * (d[i] / 255) ** 2.2) : d[i]; };   // alpha is the one channel that is not turned into linear light for us
    ink = '#fff';
    take(0, () => { c.lineWidth = 1; c.globalAlpha = 0.17; for (const q of ORDER) { c.beginPath(); for (let i = 0; i <= 24; i++) { const p = along(G, q, i / 24); if (i) c.lineTo(X(p[0]), Y(p[1])); else c.moveTo(X(p[0]), Y(p[1])); } c.stroke(); }
      const e = (CW - 1) / 2; for (const [o, i] of [[n.outs.one, -0.4], [n.outs.two, 0.4]]) for (const x0 of [1, 1 - CW]) { c.beginPath(); c.moveTo(X(x0), Y(o[1])); c.bezierCurveTo(X(x0 + e), Y(o[1]), X(x0 + e), Y(i), X(x0 + 2 * e), Y(i)); c.stroke(); }   // what comes out goes on to the next one
      for (const g of n.nodes) skin(c, X(g.x), Y(g.y), len, m, 1, kg, 0, 2); });
    take(1, () => { for (const g of n.nodes) skin(c, X(g.x), Y(g.y), len, m, 1, kg, 0, 1); });
    const L = Math.max(3, Math.round(ch / 0.05)), V = Math.round(CW / 0.05); take(2, () => { c.globalAlpha = 0.5; c.lineWidth = 1.3; for (let i = 0; i < L; i++) { const y = (i + 0.5) / L * h / s; c.beginPath(); c.moveTo(0, y); c.lineTo(w / s, y); c.stroke(); } });
    take(3, () => { c.globalAlpha = 0.5; c.lineWidth = 1.3; for (let i = 0; i < V; i++) { const x = (i + 0.5) / V * w / s; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h / s); c.stroke(); } });
    ink = hi; cv.width = cv.height = 1;
    return { key: [W, H, k, kg, w].join(), data: out, w, h, ch, px: W, r: size1(k) / W, len: len / W, k: kg / W, gates: n.nodes.map((g) => [g.x, g.y * hw]), routes: ORDER.map((q) => { const a = along(G, q, 0), b = along(G, q, 1); return [a[0], a[1] * hw, b[0], b[1] * hw]; }) };
  }
  const isEnd = (q) => q === 'one' || q === 'two';
  function along(G, q, f) { const { W, H, k } = world(G), [p, d] = G.net.routes[q], x0 = p[0], x1 = d[0] - (isEnd(q) ? 0 : 6 * k / W), y0 = p[1] + (p[2] || 0) * 8 * k / H, y1 = d[1] + (d[2] || 0) * 8 * k / H, m = (x0 + x1) / 2, g = 1 - f; return [g * g * g * x0 + 3 * g * g * f * m + 3 * g * f * f * m + f * f * f * x1, g * g * g * y0 + 3 * g * g * f * y0 + 3 * g * f * f * y1 + f * f * f * y1]; }
  const rest = (G, q) => { const { W, near } = world(G), [p, d] = G.net.routes[q]; return clamp(95 * G.k / (1.5 * (d[0] - p[0]) * W * near), 0, 0.4); };   // where what came out waits to be looked at: just past the gate
  function drawNet(c, G, t) {
    const n = G.net; if (!n.on || n.alpha < 0.01) return; const { W, H, k: k0, near } = world(G), z = zoom(G, n.foc), F = clamp(n.foc), A = n.alpha * n.dip * (1 - n.given), words = 1 - n.tidy, k = k0 * z, kl = Math.min(k, G.k * 1.1);
    const X = (x) => api.w / 2 + (x - n.camX) * W * z, Y = (y) => api.h * 0.5 + (y - n.camY) * H * z, mine = (q) => { const g = n.nodes[n.near]; return g && (g.from.includes(q) || g.to.includes(q)); };
    if (n.count > 0.01) drawCount(c, G, n.count * n.dip * n.tidy); if (A < 0.004) return;
    c.strokeStyle = hi; for (const q in n.routes) { const e = n.edges[q], on = e?.v && e.used ? n.vals : 0; c.lineWidth = Math.max(0.5, Math.min(1, z)) * (1 + on * 0.6); c.globalAlpha = A * (mix(0.17, mine(q) ? 0.3 : 0.035, F) + on * 0.4); c.beginPath(); for (let i = 0; i <= 24; i++) { const p = along(G, q, i / 24); if (i) c.lineTo(X(p[0]), Y(p[1])); else c.moveTo(X(p[0]), Y(p[1])); } c.stroke(); }
    n.nodes.forEach((g, i) => { skin(c, X(g.x), Y(g.y), 58 * k, n.mems[i], A, Math.min(k * 0.92, G.k), t); const f = F * F; sign(c, G, n.signs[i], X(g.x), Y(g.y) - (1 - f) * 58 * k, A * words * smooth((z - 0.6) / 0.3) * (i === n.near ? 1 : 0.8 * (1 - F)), f, i === n.near ? n.rules : 0); });
    for (const q in n.edges) { const e = n.edges[q], end = isEnd(q), dim = mine(q) ? 1 : 1 - F * 0.85;
      if (e.gone < 1) { const p = along(G, q, e.f), a = A * words * (1 - e.gone) * dim, big = end && n.out ? 1 + 0.5 * Math.exp(-n.out.t * 2) : 1; const r = Math.max(5 * Math.min(1, z), 6 * kl) * big; (e.v ? light : hollow)(c, X(p[0]), Y(p[1]), r, a); }
      if (e.used && n.vals > 0.02) { const p = along(G, q, 0.5), a = A * words * n.vals * (1 - F); (e.v ? light : hollow)(c, X(p[0]), Y(p[1]), Math.max(4.2, 4.8 * kl), a * 0.88); } }   // seen from further back, what each wire carried stays on it
    if (n.sumA > 0.01 && z > 0.6) { const la = A * words * n.sumA * (1 - F); for (const [i, q] of [[0, 'a0'], [1, 'b0']]) { const p = along(G, q, 0); text(c, String(n.sum[i]), Math.max(12, X(p[0]) - Math.max(20, 24 * k)), Y(p[1]), la, api.small ? 18 : 22); } }   // the two numbers, beside the wires they go in on
    if (n.sumA > 0.01) { // the sum these four gates are doing: an empty place until it is done
      const px = (api.small ? 30 : 38) * mix(1, 0.62, F), y = h0() * 0.86, d = px * 1.25, a = A * words * n.sumA, x = api.w / 2 - d * 2; [n.sum[0], '+', n.sum[1], '='].forEach((q, i) => text(c, String(q), x + i * d, y, a * (i % 2 ? 0.5 : 0.9), px));
      if (n.out) { glow(c, x + 4 * d, y, px * 2.6, a * (0.2 + 0.5 * Math.exp(-n.out.t * 1.5))); text(c, String(n.out.sum ?? n.sum[0] + n.sum[1]), x + 4 * d, y, a, px, n.out.sum !== undefined && n.out.sum !== n.sum[0] + n.sum[1] ? '#e08a62' : 0); } else { c.globalAlpha = a * 0.6; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 3.65 * d, y + px * 0.5); c.lineTo(x + 4.35 * d, y + px * 0.5); c.stroke(); } }
    if (z > 0.6) { for (const q of ['one', 'two']) { c.globalAlpha = A * words * 0.6 * (1 - F * 0.9); c.lineWidth = 1.5; c.beginPath(); c.arc(X(n.outs[q][0]), Y(n.outs[q][1]), Math.max(9, 11 * kl), -Math.PI * 0.6, Math.PI * 0.6); c.stroke(); } const la = A * words * smooth((z - 0.6) / 0.3) * (1 - F); for (const q of ['one', 'two']) { const p = n.outs[q], on = n.out?.[q]; text(c, q === 'one' ? '1' : '2', Math.min(api.w - 12, X(p[0]) + Math.max(18, 20 * k)), Y(p[1]), la * (on ? 1 : 0.32), on ? 18 : 14); } }
  }
  const h0 = () => api.h;
  return { crowd, tile, toScreen, resize, along, rest, dispose() { sprite.width = sprite.height = 1; },
    draw(c, w, h, G, t) { c.save(); c.globalCompositeOperation = 'lighter'; drawLine(c, G, t); drawNet(c, G, t); c.restore(); } };
}
