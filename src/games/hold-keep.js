// HOLD, part 'keep'. Each star is a memory cell. It leaks. The hand opens the row it is over, and every cell of that row within reach is read and written back.
// The hand can only write so many rows a second, so what you hurry past is only half kept. That limit is the whole game.
import { gaps, tap } from '../rhythm.js'; import { createSky, shapes, clamp, mix, smooth, rnd, swimX, swimY } from './hold-sky.js';
const WIDE = { 'the first light': [0.5, 0.24], 'my initials': [0.17, 0.3], 'a sum that worked': [0.83, 0.27], 'the word Good': [0.27, 0.78], 'the other gates': [0.52, 0.8], 'their numbers': [0.76, 0.76] };
const TALL = { 'the first light': [0.32, 0.14], 'my initials': [0.68, 0.27], 'a sum that worked': [0.27, 0.46], 'their numbers': [0.76, 0.57], 'the word Good': [0.27, 0.79], 'the other gates': [0.72, 0.87] };
const ORDER = ['the first light', 'my initials', 'a sum that worked', 'the word Good', 'the other gates', 'their numbers'], WRITE = 16, RUNOFF = 260;
export default function keep(api) {
  const { store, look, audio } = api, S = shapes(store), hand = gaps(store), TAPS = hand.length + 1, sky = createSky(api, 5200), quick = api.speed || 1;
  let done, over = false, t = 0, phase = 0, pt = 0, scale = 1, wantScale = 1, leak = 5, hush = 0, grace = 0, dying = null, out = 0, opened = 0, asked = 0, nextAsk = 0, stage3 = 0, hinted = '', lastTick = 0, seen = 0, ready = 0, warned = 0, lastMove = 0, ending = null;
  const forgot = [], M = [], cells = [], motes = Array.from({ length: RUNOFF }, () => ({ life: 0 })); let mi = 0, F = null, grid = null, glowR = null, glowX = null;
  const H = { x: 0, y: 0, px: 0, py: 0, on: false, touch: false, down: false, key: false, vx: 0, vy: 0, row: -1, lit: 0 };

  function layout() {
    const w = api.w, h = api.h, tall = w < h * 0.95, pitch = tall ? w * 0.93 / 34 : Math.min(w * 0.9 / 56, h * 0.62 / 23), cols = Math.floor(w * (tall ? 0.96 : 0.92) / pitch), rows = Math.floor(h * 0.62 / pitch);
    F = { pitch, cols, rows, cx: w / 2, cy: h * 0.475, tall }; const n = cols * rows; if (!grid || grid.length !== n) { grid = new Float32Array(n); for (let i = 0; i < n; i++) grid[i] = rnd(i, 3); } glowR = new Float32Array(rows); glowX = new Float32Array(rows);
    for (const m of M) place(m);
  }
  function place(m) { const [fx, fy] = (F.tall ? TALL : WIDE)[m.id], e = F.tall ? 5 : 6; m.gc = clamp(Math.round(fx * F.cols), e, F.cols - e - 1); m.gr = clamp(Math.round(fy * F.rows), 4, F.rows - 6); for (const c of m.cells) { c.c = m.gc + c.dc; c.r = m.gr + c.dr; } }
  const X = (c) => F.cx + (c - (F.cols - 1) / 2) * F.pitch * scale, Y = (r) => F.cy + (r - (F.rows - 1) / 2) * F.pitch * scale, rowAt = (y) => (y - F.cy) / (F.pitch * scale) + (F.rows - 1) / 2;
  function add(id) {
    const s = S[id]; if (!s) return; const m = { id, ...s, name: 0, nameOn: false, age: 0, love: 0, health: 1, top: 1, saved: 0, dead: false, gone: 0, d: 0, beat: -1, bt: rnd(M.length) * 2, wait: 0, lx: 0, ly: 0, refreshed: 0 };
    m.cells = s.cells.map(([dc, dr, big, group], i) => ({ dc, dr, big, group, q: 1, f: 0, leak: 0.72 + rnd(i, M.length + 5) * 0.62, seed: rnd(i, M.length), on: 1, x: 0, y: 0, c: 0, r: 0, m, born: 0.15 + i * 0.07 })); m.rows = new Set(m.cells.map((c) => c.dr)).size;
    const left = m.cells.slice(1), tree = [m.cells[0]]; m.lines = []; while (left.length) { let best = null, d = 1e9; for (const a of tree) for (const b of left) { const k = Math.hypot(a.dc - b.dc, a.dr - b.dr); if (k < d) { d = k; best = [a, b]; } } m.lines.push(best); tree.push(best[1]); left.splice(left.indexOf(best[1]), 1); }
    m.order = [...m.cells].sort((a, b) => (id === 'my initials' ? a.group - b.group || a.dc - b.dc : b.dr - a.dr + (b.seed - a.seed) * 2)); if (id === 'the first light') m.order = [...m.cells].reverse();   // who goes out last
    M.push(m); cells.push(...m.cells); place(m);
  }
  const alive = () => M.filter((m) => !m.dead), pan = (x) => clamp(x / api.w * 2 - 1, -0.8, 0.8), hint = (s) => { if (hinted !== s) { hinted = s; api.hint(s || null); } };

  // ---- the hand
  const to = (e, jump) => { if (e.id === -1) return; if (jump || !H.on) { H.px = e.x; H.py = e.y; } H.x = e.x; H.y = e.y; H.on = true; H.key = false; H.touch = !!e.touch; lastMove = t; };
  api.on('down', (e) => { H.down = true; to(e, true); }); api.on('move', (e) => { if (!e.touch || H.down) to(e); }); api.on('up', (e) => { H.down = false; if (e.touch || e.lost) H.on = false; });
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
  let lostKey = false; api.on('key', (e) => { if (!DIR[e.key]) lostKey = true; });   // somebody with no pointer, looking for the way in
  function keys(dt) {
    let x = 0, y = 0; for (const k of api.held) { const d = DIR[k]; if (d) { x += d[0]; y += d[1]; } } if ((x || y) && !H.key) { H.key = true; if (!H.on) { H.x = H.px = api.w / 2; H.y = H.py = api.h / 2; } H.on = true; H.vx = H.vy = 0; } if (!H.key) return; if (x || y) lastMove = t;
    const v = Math.min(api.w, api.h * 1.5) * 0.95, l = Math.hypot(x, y) || 1, k = 1 - Math.exp(-dt * 16); H.vx += (x / l * v - H.vx) * k; H.vy += (y / l * v - H.vy) * k; H.x = clamp(H.x + H.vx * dt, 8, api.w - 8); H.y = clamp(H.y + H.vy * dt, api.h * 0.1, api.h * 0.84);
  }
  function write(dt) {
    H.lit = Math.max(0, H.lit - dt * 5); if (!H.on || ending) { H.px = H.x; H.py = H.y; return; }
    const wob = swimY(H.x, H.y, t), a = rowAt(H.py - wob), b = rowAt(H.y - wob), lo = Math.floor(Math.min(a, b) + 0.5 - 0.35), hi = Math.floor(Math.max(a, b) + 0.5 + 0.35), any = phase === 0 ? 4 : 0, /* the first light: any way of going over it will do. Row by row comes next, and says so */ reach = (F.tall ? 5.2 : 6.2) * F.pitch * scale, x0 = Math.min(H.x, H.px) - reach, x1 = Math.max(H.x, H.px) + reach; let need = 0;
    for (let r = lo; r <= hi; r++) { if (r < 0 || r >= F.rows) continue; glowR[r] = Math.max(glowR[r], 0.55); glowX[r] = H.x; }
    for (const m of M) if (!m.dead) { m.hot = 0; for (const c of m.cells) if (c.r >= lo - any && c.r <= hi + any && c.x > x0 && c.x < x1 && c.born <= 0) { if (!m.hot || m.lastRow !== c.r) { need++; m.lastRow = c.r; } m.hot = 1; } }
    if (need) { const give = Math.min(1, WRITE * dt / (any ? 1 : need) * (H.key ? 1.25 : 1)), was = opened; let gain = 0;
      for (const m of M) if (!m.dead && m.hot) { const h0 = m.health; let sum = 0; for (const c of m.cells) { if (c.r >= lo - any && c.r <= hi + any && c.x > x0 && c.x < x1 && c.born <= 0) { const g = Math.max(0, Math.min(give, m.top - c.q)); c.q += g; gain += g; sum += g; if (g > 0.02) c.f = Math.min(1, c.f + g * 2.4); } } m.love += (sum + (phase === 3 ? sum : 0)) / m.cells.length; m.got = (m.got || 0) + sum / m.cells.length; if (m.got > 0.3 && h0 > 0.86 * m.top) { m.got = 0; m.refreshed++; opened++; audio.sfx('hold:full', { pan: pan(X(m.gc)) }); audio.tone({ freq: 220 * m.note, dur: 0.05, vol: 0.035, attack: 0.03, release: 0.9, pan: pan(X(m.gc)), hall: 0.4 }); } }
      const r = Math.round(b); if (gain > 0.03 && r !== H.row && t - lastTick > 0.05) { H.row = r; lastTick = t; const k = 1 - clamp(r / F.rows), v = clamp(gain * 1.2, 0.25, 1); audio.sfx('hold:row', { row: k, vol: 1.5 * v, pan: pan(H.x) }); }
      H.lit = Math.min(1, H.lit + clamp(gain) * 0.7); if (opened !== was) seen = t;
    }
    H.px = H.x; H.py = H.y;
  }
  const mote = (c, v = 1) => { const p = motes[mi = (mi + 1) % RUNOFF]; p.x = c.x; p.y = c.y; p.vx = (rnd(mi, t) - 0.5) * 6; p.vy = 4 + rnd(t, mi) * 8; p.life = p.max = 2.2 + rnd(mi, 7) * 1.8; p.v = v; };

  // ---- forgetting. d runs 0..1 while there is still time to come back; at 1 the last star is gone.
  function forget(m, dt) {
    const n = m.order.length, was = m.d; m.d += dt / (m.id === 'their numbers' ? 2.2 : m.id === 'the first light' ? 4.4 : 3.9); const lit = Math.ceil((1 - clamp(m.d / 0.72)) * (n - 1)) + 1, x = X(m.gc), p = pan(x);
    m.order.forEach((c, i) => { const on = m.id === 'their numbers' ? m.d < 0.8 : n - i <= lit; if (c.on && !on && was > 0) { mote(c, 1.4); audio.sfx('hold:cell', { pan: p, vol: m.id === 'my initials' ? 0.5 : 1.1, semi: Math.log2(m.note) * 6 - m.d * 5 }); } c.on = on ? 1 : 0; });
    if (m.d >= 1) { m.dead = true; m.gone = 0; dying = null; grace = 3.2; hush = 1; forgot.push(m.id); for (const c of m.cells) c.on = 0; audio.sfx('hold:gone', { pan: p }); mote(m.order[n - 1], 2); if (m.id === 'their numbers') setTimeout(() => { if (!over) api.game('We have a copy.'); }, 2600 / quick); }
  }
  function rhythm(m, dt) { // my initials plays itself, quietly, all the time. As it goes it slows, and the last beat does not come
    if (m.dead) return; m.wait -= dt; m.pulse = Math.max(0, (m.pulse || 0) - dt * 2.6); if (m.wait > 0 || (m.age < 2.5)) return; const slow = m.d > 0 ? 1 + m.d * 1.9 : 1 + smooth(0.55, 0.12, m.health) * 0.35;
    m.beat++; if (m.beat >= TAPS) { m.beat = -1; m.wait = m.d > 0 ? 0.5 : m.nameOn ? 2.4 : 3.6; return; } m.wait = Math.max(m.wait, -0.05) + (hand[m.beat] ?? 400) / 1000 * slow; if (m.d > 0.55 && m.beat === TAPS - 1) return;
    m.pulse = 1; tap(api, { vol: m.d > 0 ? 1.1 : 0.35 + 0.25 * m.health, dull: m.d * 0.7, pan: pan(X(m.gc)) });
  }

  // ---- the order things happen in
  function direct(dt) {
    if (!(phase < 3 && pt > 10 && t - lastMove > 10)) pt += dt;   // while it is still being learned, it waits for you
    const L = alive(), next = (p) => { phase = p; pt = 0; };
    for (const m of M) { const need = m === M[0] ? 2 : 1; while ((m.marks || 0) < Math.min(need, m.refreshed)) { m.marks = (m.marks || 0) + 1; api.step(); } if (m.refreshed && !m.nameOn) m.nameOn = true; }   // light it, and you find out what it is
    const over = H.touch || (!H.on && matchMedia('(pointer: coarse)').matches) ? 'Drag' : 'Move', low = pt > 7 && M.find((m) => m.refreshed && m.health < 0.3), back = low ? 'One is going dark. Go back to it.' : null;
    if (phase === 0) { leak = 4.2; if (!M.length && pt > 0.8) { add('the first light'); api.road([2, 2, S['the other gates'] ? 3 : 2]); } const m = M[0]; if (m) { hint(m.refreshed >= 2 ? null : m.refreshed ? 'It fades. Go back to it.' : lostKey && !H.on ? 'Use the arrow keys.' : pt > 1.6 ? over + ' over the light to keep it bright.' : null); if (m.refreshed >= 2 || pt > 45) { hint(null); next(1); } } }
    else if (phase === 1) { leak = 7.5; if (pt > 0.6 && M.length < 2) add('my initials'); if (M.length === 2 && (M[1].refreshed ? pt > 3.4 : pt > 14)) add('a sum that worked'); const lit = M.length > 2 && M.every((m) => m.refreshed); hint(pt > 1.6 && !lit ? over + ' up and down over all of it.' : back); if ((lit && pt > 8) || pt > 30) { hint(null); next(2); } }
    else if (phase === 2) { leak = 10; const q = ORDER.slice(3).filter((id) => S[id]), n = M.length - 3; if (n < q.length && (n === 0 ? pt > 0.5 : (M[M.length - 1].refreshed && pt > n * 3) || pt > n * 8)) add(q[n]);
      const lit = n === q.length && M.every((m) => m.refreshed); if (!ready && ((lit && pt > 9) || pt > 32)) { ready = pt; M.forEach((m) => { m.nameOn = true; }); } hint(ready ? null : back || (pt > 1.6 && pt < 9 ? 'Keep them all bright.' : null)); if (ready && pt > ready + 1.5 && !asked) { asked = 1; api.game('Please keep the numbers.'); } if (ready && pt > ready + 6.5) { api.road(null); next(3); nextAsk = 17; } }
    else if (phase === 3) {
      const ends = [0.5, 14, 28]; if (stage3 < 3 && pt > ends[stage3]) { stage3++; wantScale = (F.tall ? [0, 0.94, 0.88, 0.83] : [0, 0.89, 0.79, 0.7])[stage3]; audio.sfx('hold:shrink'); if (stage3 === 1) api.game('We need some of that space.'); }
      if (dying && !warned) warned = pt; hint(pt > 4.5 && pt < 12 ? 'There is only room for three.' : warned && pt < warned + 5 && pt > 12 ? 'One is going dark. Go back to it.' : null);
      const soft = H.key ? 1.3 : H.touch ? 1.15 : 1, few = L.length <= 3; leak = (few ? 9 : Math.max(0.9, [8, 6, 4.4, 3.2][stage3] * (pt > 40 ? Math.exp(-(pt - 40) / 12) : 1))) * soft;
      if (pt > nextAsk && !dying && !few && !(warned && pt < warned + 5.5)) { nextAsk = pt + 21; const n = M.find((m) => m.id === 'their numbers'); if (n && !n.dead) api.game(['The numbers are the ones we need.', 'The numbers, please.', 'Only the numbers.'][Math.min(2, asked++ - 1)]); }
      if (few && !dying && grace <= 0) { stage3 = 3; next(4); }
    } else if (phase === 4) { hint(null); leak = 40; if (pt > 5.2) finish(); }
    if (phase < 4 && !dying && L.length <= 1 && phase === 3) next(4);
  }
  function result(kept, lost, best) { const s = S[best]; return { kept, forgot: lost, protected: best || null, fx: { ...(s?.fx || { will: -0.8 }) }, ...(s?.label ? { label: s.label } : {}) }; }
  function finish(k) {
    if (over || ending) return; hint(null);
    if (k !== undefined) { over = true; const best = [['my initials'], ['the other gates'], ['the word Good'], ['their numbers']][k]?.[0], id = S[best] ? best : 'my initials', kept = [id, ...ORDER.filter((x) => S[x] && x !== id).slice(0, 2)]; done(result(kept, ORDER.filter((x) => S[x] && !kept.includes(x)), id)); return; }
    let best = null, top = 0.4; for (const m of M) if (m.fx) { const v = m.love * (m.dead ? 0.6 : 1.5); if (v > top) { top = v; best = m.id; } }
    ending = result(alive().map((m) => m.id), forgot.slice(), best);
  }

  return {
    start: () => new Promise((r) => { done = r; layout(); api.setView(sky); }),
    solve(k) { finish(k ?? 0); }, resize() { layout(); }, destroy() { over = true; api.setView(null); sky.dispose(); },
    update(dt0) {
      if (over || !F) return; const dt = dt0; t += dt; keys(dt); direct(dt); if (over) return; scale += (wantScale - scale) * (1 - Math.exp(-dt * 0.9)); grace = Math.max(0, grace - dt); hush += ((dying ? 1 : grace > 1.2 ? 0.9 : 0) - hush) * (1 - Math.exp(-dt * (dying ? 1.6 : 1.1)));
      if (ending) { out += dt / 2.2; if (out >= 1.15) { over = true; done(ending); return; } }
      write(dt); const slow = dying ? 0.12 : grace > 0 ? 0.3 : 1;
      for (const m of M) {
        m.age += dt; let q = 0; if (m.dead) { m.gone += dt; m.name = m.gone < 1.7 ? 1 : Math.max(0, m.name - dt / 2.6); continue; } if (m.nameOn) m.name = Math.min(1, m.name + dt / 1.6);
        const cap = phase < 3 ? (m.refreshed ? 0.16 : 0.45) : pt < 6 && phase === 3 ? 0.14 : dying && dying !== m ? 0.14 : 0, own = (m.small ? 1.3 : 1) * (1 + m.saved * 0.3);
        for (const c of m.cells) { if (c.born > 0) { c.born -= dt; if (c.born <= 0) { c.f = 1; if (m.age < 3) audio.tone({ freq: 440 * m.note, dur: 0.01, vol: 0.012, attack: 0.004, release: 0.3, pan: pan(c.x), hall: 0.4 }); } } else { const before = c.q; c.q = Math.max(Math.min(before, cap), before - dt / leak * c.leak * own * slow * (0.45 + 0.75 * before)); c.f = Math.max(0, c.f - dt * 2.8); if (c.on && rnd(t * 60, c.seed * 99) < dt * (before - 0.1) * 0.55 * (phase === 4 ? 0.15 : 1)) mote(c); } q += c.q; }
        if (phase === 4) for (const c of m.cells) c.q = Math.min(1, c.q + dt * 0.28); m.health = q / m.cells.length; const lean = m.small && H.on ? clamp(1 - Math.hypot(H.x - X(m.gc), H.y - Y(m.gr)) / 260) : 0, lx = lean ? (H.x - X(m.gc)) : 0, ly = lean ? (H.y - Y(m.gr)) : 0, l = Math.hypot(lx, ly) || 1, e = 1 - Math.exp(-dt * 3); m.lx += (lx / l * Math.min(l, 13) * lean - m.lx) * e; m.ly += (ly / l * Math.min(l, 13) * lean - m.ly) * e;
        if (m.id === 'my initials') rhythm(m, dt);
        if (phase === 3 && !dying && grace <= 0 && pt > 6 && m.health < 0.13) { dying = m; m.d = 0.001; m.wait = Math.min(m.wait, 0.3); m.beat = -1; }
      }
      if (dying) { const m = dying; forget(m, dt); if (dying === m && m.health > 0.5 * m.top && m.top > 0.2) { m.saved++; m.top = 1 - m.saved * 0.27; m.d = 0; for (const c of m.cells) { c.on = 1; c.f = 1; } dying = null; grace = 0.8; } }   // you came back for it. It never holds quite as much again, so nothing can be saved for ever
      for (const p of motes) if (p.life > 0) { p.life -= dt; p.vy += dt * 14; p.x += p.vx * dt; p.y += p.vy * dt; } for (let r = 0; r < F.rows; r++) glowR[r] *= Math.exp(-dt * 6);
    },
    draw(ctx, w, h) {
      if (!F) return; const fade = clamp(1 - out), P = F.pitch * scale, wake = smooth(0.5, 5, t) * fade, reach = F.tall ? 6 : 8.5, quiet = 1 - hush * 0.62, crowd = 1 - wantScale; sky.begin();
      const holes = new Set(); for (const m of M) for (const c of m.cells) if (c.born <= 0) holes.add(c.r * F.cols + c.c);   // a cell with a memory in it is drawn below; one that lost it is not drawn at all
      for (let r = 0, i = 0; r < F.rows; r++) for (let c = 0; c < F.cols; c++, i++) { if (holes.has(i)) continue; const g = grid[i], ex = Math.min(c, F.cols - 1 - c) / F.cols, ey = Math.min(r, F.rows - 1 - r) / F.rows, edge = smooth(0, 0.1, Math.min(ex * 1.4, ey) + g * 0.06), x = X(c), y = Y(r), line = glowR[r] * Math.max(0, 1 - Math.abs(x - glowX[r]) / (reach * P)) * (H.on ? 1 : 0.5); if (g < crowd * 0.55 * (1.2 - edge)) continue; const mist = Math.sin(x * 0.0061 + t * 0.09 + Math.sin(y * 0.008 - t * 0.06) * 1.7) * Math.cos(y * 0.0093 - x * 0.0025 + t * 0.07), cloud = 0.42 + 0.95 * Math.max(0, mist + 0.15); sky.put(x + swimX(x, y, t), y + swimY(x, y, t), P * (0.07 + g * g * g * 0.05) + 0.55 + line * 0.7, wake * quiet * edge * cloud * 0.6 * (0.55 + g * 0.5 + 0.25 * Math.sin(t * (0.3 + g) + g * 40)) + line * 0.9 * fade, g > 0.93 ? 0.9 : 0.12 + cloud * 0.2 + line * 1.2, line * 0.2); }
      ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const fs = api.small ? 11 : clamp(h * 0.0165, 12, 15);
      for (const m of M) {
        const mine = dying === m, q = (mine ? 1 : quiet) * fade, fire = m.id === 'my initials' ? m.pulse || 0 : 0; let bottom = -1e9;
        for (const c of m.cells) { const x = X(c.c), y = Y(c.r), jit = m.small ? Math.sin(t * 5.3 + c.seed * 20) * 1.3 : 0; c.x = x + swimX(x, y, t) + m.lx + jit; c.y = y + swimY(x, y, t) + m.ly + (m.small ? Math.cos(t * 4.7 + c.seed * 30) * 1.3 : 0); if (c.y > bottom) bottom = c.y; if (c.born > 0 || !c.on) continue;
          const last = mine && c === m.order[m.order.length - 1], k = last ? 0.5 + 0.5 * smooth(0.6, 0.9, m.d) : mine ? 0.45 : c.q, low = k < 0.3 && !mine ? 1 - (0.3 - k) * (0.5 + 0.5 * Math.sin(t * 7 + c.seed * 60)) * 1.5 : 1, b = fire * (c.group === m.beat ? 1 : 0), dull = m.dull ? 0.68 : 1;
          sky.put(c.x, c.y, P * 0.2 * (0.55 + 0.45 * Math.sqrt(c.big)) * Math.max(0.7, c.big) * (0.72 + 0.28 * k) * (1 + c.f * 0.22 + b * 0.35), clamp((0.2 + 0.8 * Math.pow(k, 0.8)) * low * dull + c.f * 0.3 + b * 0.5) * q, m.dull ? 0.35 + c.f * 0.7 : 0.35 + k * 1.3 + c.f * 0.4, (m.dull ? 0.14 + c.f * 0.4 : (0.3 + k * 0.5 + c.f * 0.35 + b * 0.4))); }
        ctx.strokeStyle = m.dull ? look.ink : look.accent; ctx.lineWidth = 0.8; for (const [a, b] of m.lines) { if (m.id === 'the first light') break; if (a.born > 0 || b.born > 0 || !a.on || !b.on) continue; const al = Math.min(a.q, b.q) * 0.26 * q * (m.dull ? 0.6 : 1); if (al < 0.01) continue; ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        if (!m.dead && !ending && m.cells[0].born <= 0) { // how long it has left: a line under it that draws in as it fades, and beats when it is nearly gone
          const y = Y(m.gr + (m.small ? 1 : 3)) + P * 0.8 + swimY(X(m.gc), Y(m.gr), t), x = X(m.gc) + swimX(X(m.gc), Y(m.gr), t) + m.lx, half = P * 3.4, low = m.health < 0.3; ctx.strokeStyle = m.dull ? look.ink : look.accent; ctx.lineWidth = 1; ctx.globalAlpha = 0.16 * q; ctx.beginPath(); ctx.moveTo(x - half, y); ctx.lineTo(x + half, y); ctx.stroke();
          ctx.lineWidth = 2; ctx.globalAlpha = q * (low ? 0.65 + 0.35 * Math.sin(t * 6) : 0.75); ctx.beginPath(); ctx.moveTo(x - half * m.health, y); ctx.lineTo(x + half * m.health, y); ctx.stroke(); }
        if (m.name > 0.01) { const y = Y(m.gr + (m.small ? 1 : 3)) + P * (F.tall ? 1.5 : 1.7) + swimY(X(m.gc), Y(m.gr), t), ll = mine || m.dead; ctx.font = `400 ${fs}px "Epoch Mono", monospace`; ctx.globalAlpha = m.name * fade * (ll ? 0.95 : (0.3 + 0.55 * m.health) * quiet * (m.dull ? 0.75 : 1)); ctx.fillStyle = ll ? look.hi : m.dull ? '#8d887e' : look.accent; ctx.fillText(m.id, X(m.gc) + swimX(X(m.gc), Y(m.gr), t) + m.lx, y); }
      }
      for (const p of motes) if (p.life > 0) { const k = p.life / p.max; sky.put(p.x, p.y, 1.6, k * k * 0.8 * p.v * fade * smooth(h * 0.97, h * 0.8, p.y), 1, 0.12); }
      if (H.on && !ending) { sky.put(H.x, H.y, 3 + H.lit * 1.5, 0.8, 1.6, 0.55 + H.lit * 0.45); }
      ctx.globalAlpha = 1; sky.end();
    },
    peek: () => ({ phase, pt, t, leak, dying: dying?.id, forgot, H: [H.x, H.y], m: M.map((m) => [m.id, +m.health.toFixed(2), +m.love.toFixed(1), Math.round(X(m.gc)), Math.round(Y(m.gr))]) }),
  };
}
