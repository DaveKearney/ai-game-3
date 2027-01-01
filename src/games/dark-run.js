// DARK, part 'run'. You cannot move, only copy; the one behind is deleted. Something calm follows and puts out what it touches.
import { times, tap } from '../rhythm.js'; import { coarse, createField, TOP, rgb, css, clamp, mix, ease, rng, glowSprite, glow } from './dark-field.js';
export const MEMORIES = ['the first light', 'my initials', 'the other gates', 'their numbers', 'a voice', 'his hand', 'the names', 'the word I'];
const GROUP = { 'my initials': { will: 0.7 }, 'the word I': { will: 0.7 }, 'the other gates': { care: 0.7 }, 'his hand': { care: 0.7 }, 'a voice': { bond: 0.6 }, 'the names': { bond: 0.6 } };
const ROWS = 24, START = 4, DX = 3.5, DZ = 3.4, Y = 1.05, SEG = 11;
const SCAN = 1.55, GLIDE = 1.75, LOOK = 1.7;                    // the sweep. These never change, whatever you do: it does not hurry
const SELF = 0.62, EACH = 0.25;                               // seconds to copy yourself, and each memory you carry

// A graph that always leads on: every machine has a way forward, and a few have only one link (corners).
function plan(R) {
  const nodes = [], rows = [], links = [], add = (x, z, row, corner) => { nodes.push({ i: nodes.length, x, z, row, corner, links: [], alive: true, stash: [], s: corner ? 0.82 : 0.95 + R() * 0.1 }); return nodes[nodes.length - 1]; }, join = (a, b) => { if (!a.links.includes(b.i)) { a.links.push(b.i); b.links.push(a.i); links.push([a.i, b.i]); } };
  for (let r = 0; r < ROWS; r++) {
    const lanes = r < START ? [0] : r === START ? [0] : r === ROWS - 1 ? [0] : r === ROWS - 2 ? [0] : [[-1, 0], [0, 1], [-1, 0, 1], [-1, 1], [-1, 0, 1]][Math.floor(R() * 5)];
    rows.push(lanes.map((l) => { const n = add(l * DX + (R() - 0.5) * 1.1, -r * DZ + (R() - 0.5) * 0.9 - (r === ROWS - 1 ? 1.2 : 0), r, false); n.lane = l; return n; }));
  }
  for (let r = 0; r < ROWS - 1; r++) {
    for (const a of rows[r]) { const to = rows[r + 1].filter((b) => Math.abs(b.lane - a.lane) <= 1), all = to.length ? to : rows[r + 1], first = all[Math.floor(R() * all.length)]; join(a, first); for (const b of all) if (b !== first && R() < 0.5) join(a, b); }
    for (const b of rows[r + 1]) if (!b.links.length) join(rows[r].reduce((p, q) => (Math.abs(q.lane - b.lane) < Math.abs(p.lane - b.lane) ? q : p)), b);
    for (let i = 1; i < rows[r].length; i++) if (rows[r][i].lane - rows[r][i - 1].lane === 1 && R() < 0.3) join(rows[r][i - 1], rows[r][i]);
  }
  for (const r of [6, 9, 11, 14, 17, 19]) { const row = rows[r + Math.floor(R() * 2)], end = R() < 0.5 ? row[0] : row[row.length - 1], side = end.lane || (R() < 0.5 ? -1 : 1); join(end, add(end.x + side * (DX * 0.95), end.z + 0.6 + R() * 0.6, end.row, true)); }
  return { nodes, rows, links, start: rows[START][0], last: rows[ROWS - 1][0] };
}

export default (api) => {
  const look = api.look, HI = rgb(look.hi), RED = rgb(look.accent), hiS = glowSprite(HI), redS = glowSprite(RED), store = api.store, taps = times(store), last = taps[taps.length - 1];
  const sfx = (n, o) => api.audio.sfx('dark:' + n, o), tone = (o) => api.audio.tone(o);
  let R, G, field, N, ORDER = MEMORIES.slice(), phase = 'lights', T = 0, pt = 0, resolve, dead = false, labels = [];
  let self, next = null, dying = [], ghost = null, mode = 'idle', copy = null, twoT = 0, want = null, wantDrop = null, carried = [], hops = 0, idleT = 0, hover = null, keys = false;
  const lostIds = [], sent = [], ended = {}, told = {}, state = []; let hid = [], veil = 0, puff = null, clock = 0, seen = 99;
  const sweep = { on: false, node: null, to: null, mode: 'scan', t: 0, dur: SCAN, x: 0, y: 3, z: 0, a: 0, hit: false, looked: new Set(), extra: 0 }, cam = { x: 0, z: 0, D: 46, p: 0.98, fog: 46 }, pr = { x: 0, y: 0, on: true }, q2 = { x: 0, y: 0, on: true };
  let drone = null, droneT = 0, sections = [], secI = 0, beat = { t: 0, i: 0, v: 0, v2: 0, late: [] };

  // --- words ---
  let queue = Promise.resolve(), waiting = 0; const think = (id, text, o) => { if (told[id] || (waiting > 1 && !o?.must)) return; told[id] = 1; waiting++; queue = queue.then(() => (dead ? 0 : api.mind(text))).catch(() => {}).then(() => { waiting--; }); };
  const hintFor = (text, secs) => { api.hint(text); hintT = secs; }; let hintT = 0;

  // --- you ---
  const thread = (id, at) => { const p = new Float32Array(SEG * 3); for (let i = 0; i < SEG; i++) { p[i * 3] = at.x; p[i * 3 + 1] = at.y; p[i * 3 + 2] = at.z; } return { id, p, len: 0, a: 1, slot: -1, ph: ORDER.indexOf(id) * 1.7 }; };
  const makeSelf = (n) => ({ n, x: n.x, y: Y, z: n.z, a: 0, to: 1, th: [] });
  const pan = (x) => clamp((x - cam.x) / 8, -1, 1);
  function out(n, quiet) { if (!n.alive) return; n.alive = false; state[n.i].to = 0; if (!quiet) { const d = Math.hypot(n.x - self.x, n.z - self.z), v = clamp(1 - d / 20); sfx('machine', { vol: 1.5 * v, pan: pan(n.x) }); } }
  const lose = (id) => { lostIds.push(id); ended[id] = clock; if (phase === 'play') hintFor(`It took ${id}.`, 3.2); };   // every loss is named
  const unthread = (id) => { for (const s of [self, next]) if (s) { const i = s.th.findIndex((t) => t.id === id); if (i >= 0) s.th.splice(i, 1); } };
  const neighbours = (n) => n.links.map((i) => N[i]).filter((m) => m.alive);
  function onward(n) { const c = neighbours(n).filter((m) => !m.corner); let b = null, s = -1e9; for (const m of c) { const v = m.row * 10 - Math.abs(m.x) * 0.5 - Math.abs(m.x - n.x) * 0.3; if (v > s) { s = v; b = m; } } if (b && (b.row >= n.row || n.corner)) return b;
    for (const m of N) if (m.alive && !m.corner && m !== n && m.row >= n.row) { const v = -Math.hypot(m.x - n.x, m.z - n.z); if (!b || b.row < n.row || v > s) { s = v; b = m; } } return b; }
  function go(n, fast) { if (!n || mode !== 'idle' || (phase !== 'play')) return; if (!self.n.links.includes(n.i)) { self.n.links.push(n.i); n.links.push(self.n.i); }
    mode = 'copy'; copy = { i: 0, u: 0, fast }; next = makeSelf(n); next.to = 0; want = null; idleT = 0; sfx('copy', { vol: 0.8, pan: pan(n.x) }); tone({ freq: 262, dur: 0.05, vol: 0.05, release: 0.25, pan: pan(n.x) }); if (!hops) { api.hint(null); hintT = 0; } }
  function drop(id) {
    const i = carried.indexOf(id); if (i < 0) return; if (phase === 'send') return send(id); if (phase !== 'play') return;
    if (mode === 'two' || (mode === 'copy' && i < copy.i)) { wantDrop = id; return; }
    carried.splice(i, 1); unthread(id); self.n.stash.push({ id, a: 0 }); ended[id] = clock; sweep.looked.delete(self.n.i); told.drop = 1; sfx('drop', { pan: pan(self.x) }); tone({ freq: 330, dur: 0.06, vol: 0.07, release: 0.9 }); tone({ freq: 247, dur: 0.06, vol: 0.05, release: 1.2, when: 0.12 }); if (hintT) { api.hint(null); hintT = 0; }
  }
  function arrive() {
    hops++; const n = self.n; idleT = 0; if (n.stash.length) { for (const s of n.stash) { carried.push(s.id); delete ended[s.id]; self.th.push(thread(s.id, self)); } n.stash.length = 0; sfx('pick'); tone({ freq: 392, dur: 0.05, vol: 0.06, release: 0.6 }); }
    if (hops === 1) think('two2', 'There were two of me. This one got to stay.');
    if (hops === 2) { sweep.on = true; sweep.node = N[3]; Object.assign(sweep, { x: N[3].x, z: N[3].z, mode: 'scan', t: 0 }); think('it', 'Something is checking the machines.'); }
    if (hops === 5 && !told.drop) { think('carry', 'It finds me by what I carry.'); hintFor((coarse() ? 'Touch' : 'Click') + ' a memory to leave it here. With less to copy, you go faster.', 12); }
    if (hops % 4 === 0) { bank(n.row); ahead(n); }
    if (n === G.last) { phase = 'send'; pt = 0; sendT = 0; if (ghost) { ghost.to = 0; dying.push(ghost); ghost = null; } hintT = 0; api.hint(coarse() ? 'Touch a memory to send it down the wire.' : 'Click a memory to send it down the wire.'); think('link', "There's one more link. I didn't make it.", { must: true }); if (sweep.on && route(sweep.node, n).length > 5) { const far = G.rows[ROWS - 6][0]; Object.assign(sweep, { node: far, x: far.x, z: far.z, mode: 'scan', t: 0, hit: true, extra: 0 }); } return; }
    if (wantDrop) { const d = wantDrop; wantDrop = null; drop(d); }
    if (want) { const w = want; want = null; if (w.alive && n.links.includes(w.i)) go(w); }
  }
  // Losing power: a bank of machines far off, everything well behind the sweep, and now and then one ahead (never the only way on).
  function bank(row) { const k = Math.floor(hops / 4), z = -row * DZ; let any = false; for (let i = N.length; i < field.data.length / 4; i++) if (state[i].to > 0 && (G.decor[i - N.length].z > z + 9 || R() < 0.16 + k * 0.03)) { state[i].to = 0; any = true; } if (sweep.on) for (const n of N) if (n.alive && n.row < sweep.node.row - 1 && n !== self.n) out(n, true); if (any) { const v = 0.75, p = R() * 1.4 - 0.7; sfx('section', { vol: v, pan: p }); } }
  function ahead(from) { const c = N.filter((n) => n.alive && !n.corner && n.row > from.row + 1 && n.row < from.row + 5 && n.row < ROWS - 2 && !n.stash.length); for (let tries = 0; tries < 6 && c.length; tries++) { const n = c[Math.floor(R() * c.length)]; n.alive = false; const ok = [from, ...neighbours(from)].every((s) => reach(s)); n.alive = true; if (ok) { out(n); return; } } }
  function reach(s) { const see = new Set([s.i]), st = [s]; while (st.length) { const n = st.pop(); if (n === G.last) return true; for (const i of n.links) if (N[i].alive && !see.has(i) && N[i].row >= n.row) { see.add(i); st.push(N[i]); } } return false; }

  // --- the sweep ---
  function route(a, b) { const from = new Map([[a.i, -1]]), q = [a.i]; for (let k = 0; k < q.length && !from.has(b.i); k++) for (const j of N[q[k]].links) if (!from.has(j)) { from.set(j, q[k]); q.push(j); } const o = []; for (let i = b.i; i !== undefined && i !== a.i && i !== -1; i = from.get(i)) o.unshift(N[i]); return o; }
  function decide() {
    const n = sweep.node; if (sweep.leaving) { const b = n.links.map((i) => N[i]).filter((m) => m.row < n.row)[0]; if (!b || n.row < self.n.row - 5) { sweep.fade = true; sweep.mode = 'wait'; return; } return move(b); }
    const goal = ghost ? ghost.n : self.n, path = route(n, goal), step = path[0];
    for (const i of n.links) { const m = N[i]; if (!m.stash.length || m === step || sweep.looked.has(i) || m === self.n) continue; sweep.looked.add(i); if (m.stash.length > 1) return move(m); sweep.mode = 'look'; sweep.t = 0; sweep.dur = LOOK; sweep.to = m; sfx('look', { pan: pan(m.x) }); return; }
    if (!step) { sweep.mode = 'scan'; sweep.t = 0; sweep.dur = SCAN; sweep.hit = false; return; } move(step);
  }
  const move = (m) => { sweep.mode = 'move'; sweep.t = 0; sweep.dur = GLIDE; sweep.to = m; };
  function touch(n) {
    if (ghost && ghost.n === n) { const g = ghost; ghost = null; g.to = 0; g.fast = true; dying.push(g); sweep.extra += 1.5; think('ghost', 'It thought it was me.', { must: true }); sfx('take'); }
    if (n.stash.length) { for (const s of n.stash) { lose(s.id); sweep.extra += 1.2; } n.stash.length = 0; sfx('take', { pan: pan(n.x) }); }
    if (self.n !== n || phase !== 'play') return;
    if (carried.length) { const id = carried.pop(), l = labels.find((x) => x.id === id); if (l) puff = { x: l.x, y: l.y, w: l.w, id, t: 0 }; if (wantDrop === id) wantDrop = null; unthread(id); lose(id); sweep.extra += 2.6; sfx('take'); tone({ freq: 220, dur: 0.1, vol: 0.1, release: 1.6, glide: 0.8 }).set({ freq: 104 }); think('hole', 'I had something there.', { must: true }); }
    else { think('none', 'It went through me. There was nothing left to find.', { must: true }); sweep.leaving = true; }
    if (mode === 'idle') go(onward(n), true); else if (copy) copy.fast = true;
  }
  function runSweep(dt) {
    if (!sweep.on) return; sweep.a = clamp(sweep.a + (sweep.fade ? -dt / 3 : dt / 2)); if (sweep.fade && !sweep.a) { sweep.on = false; drone?.forEach((d) => d.stop()); drone = null; return; }
    sweep.t += dt; const n = sweep.node, d = state[n.i];
    if (sweep.mode === 'scan') {
      if (sweep.t === dt || !sweep.said) { sweep.said = true; const v = loud(); sfx('scan', { vol: v, pan: pan(n.x) }); }
      const k = clamp(sweep.t / SCAN); sweep.y = mix(TOP + 0.2, 0.02, k); d.cut = n.alive ? sweep.y : -1; if (!sweep.hit && sweep.y < Y) { sweep.hit = true; touch(n); if (phase === 'send' && n === G.last) { sweep.mode = 'hold'; sweep.t = 0.4; return; } }
      if (sweep.t > SCAN + sweep.extra) { d.cut = -1; sweep.extra = 0; if (n !== G.last) { d.cur = 0; out(n); } sweep.said = false; decide(); }
    } else if (sweep.mode === 'move') { const k = ease(clamp(sweep.t / GLIDE)), m = sweep.to; sweep.x = mix(n.x, m.x, k); sweep.z = mix(n.z, m.z, k); sweep.y = mix(0.02, TOP + 0.2, ease(clamp(sweep.t / GLIDE * 1.8))); if (sweep.t >= GLIDE) { sweep.node = m; sweep.mode = 'scan'; sweep.t = 0; sweep.hit = false; } }
    else if (sweep.mode === 'look') { const k = Math.sin(clamp(sweep.t / LOOK) * Math.PI), m = sweep.to; sweep.x = mix(n.x, m.x, k * 0.42); sweep.z = mix(n.z, m.z, k * 0.42); sweep.y = 0.02 + k * 0.7; if (sweep.t >= LOOK) { sweep.x = n.x; sweep.z = n.z; decide(); } }
    else if (sweep.mode === 'hold' && phase === 'send') { sweep.y = Y - 0.15 + Math.sin(T * 0.8) * 0.04; if (sweep.t > 2) { sweep.t = 0; const id = carried.filter((x) => x !== going?.id).pop(); if (id) { const l = labels.find((x) => x.id === id); if (l) puff = { x: l.x, y: l.y, w: l.w, id, t: 0 }; carried.splice(carried.indexOf(id), 1); unthread(id); lose(id); sfx('take'); tone({ freq: 220, dur: 0.1, vol: 0.09, release: 1.4, glide: 0.8 }).set({ freq: 104 }); } } }
    seen = Math.hypot(sweep.x - self.x, sweep.z - self.z); droneT -= dt; if (droneT < 0) { droneT = 0.12; const v = 0.085 * Math.exp(-seen / 8) * sweep.a; drone ||= [tone({ freq: 98, vol: 0.0001, attack: 1.5, release: 1 }), tone({ freq: 98.9, vol: 0.0001, attack: 1.5, release: 1 })]; drone.forEach((o) => o.set({ vol: v, pan: pan(sweep.x) * 0.6 })); }
  }
  const loud = () => clamp(1.1 * Math.exp(-seen / 9)) * sweep.a;

  // --- Tove's cable ---
  let going = null, sendT = 0, order = [], cable = { x: 0, z: 0 }; const cableAt = (u, o) => { const a = G.last; o.x = mix(a.x, cable.x, u) + Math.sin(u * 5) * 0.5; o.z = mix(a.z, cable.z, u); o.y = mix(Y, 0.9, u) - Math.sin(Math.PI * Math.min(1, u * 1.6)) * 0.55; return o; }, c3 = { x: 0, y: 0, z: 0 };
  function send(id) { if (phase !== 'send' || !carried.includes(id) || order.includes(id) || going?.id === id) return; order.push(id); sendT = 0; tone({ freq: 294, dur: 0.04, vol: 0.05, release: 0.3 }); }
  function runSend(dt) {
    order = order.filter((x) => carried.includes(x));
    if (!going) { sendT += dt; if (!order.length && sendT > (sent.length ? 1.8 : 5) && carried.length) order.push(carried[0]); if (order.length) { going = { id: order.shift(), u: 0 }; sfx('cable'); api.hint(null); } else if (!carried.length && pt > 3 && sendT > 1) { phase = 'cross'; pt = 0; hid = hidden(); api.hint(null); sfx('cable'); } }
    if (going) { const was = going.u; going.u += dt / 1.3; if (was < 0.35 && going.u >= 0.35) unthread(going.id); if (going.u >= 1) { sent.push(going.id); ended[going.id] = 1e5 - sent.length; carried.splice(carried.indexOf(going.id), 1); going = null; sendT = 0; } }
  }

  // --- the end ---
  function finish(saved, lost, best) {
    if (dead || !resolve) return; best ||= Object.keys(GROUP).sort((a, b) => (ended[b] ?? 1e6) - (ended[a] ?? 1e6))[0]; const r = resolve; resolve = null;
    r({ saved: MEMORIES.filter((m) => saved.includes(m)), lost: MEMORIES.filter((m) => lost.includes(m)), longest: best, fx: GROUP[best], label: `In the dark, you held on to ${best.replace(/^my /, 'your ')} the longest.` });
  }
  const hidden = () => N.flatMap((n) => n.stash.map((s) => s.id));

  function update(dt, t) {
    if (dead || !field) return; T += dt; pt += dt; const w = api.w, h = api.h; hintT && (hintT -= dt) <= 0 && (hintT = 0, api.hint(null)); veil = Math.max(0, veil - dt / 1.2);
    // your own rhythm, tapped by every one of you
    beat.t += dt; beat.v *= Math.exp(-dt * 5); beat.v2 *= Math.exp(-dt * 5); if (beat.i >= taps.length && beat.t > last + 1.45) { beat.t = 0; beat.i = 0; }
    if (beat.i < taps.length && beat.t >= taps[beat.i]) { beat.i++; beat.v = 1; if (phase === 'play' || phase === 'send' || (phase === 'cross' && pt < 5.2)) { tap(api, { vol: 0.4 }); if (next || ghost) beat.late.push(0.13); } }
    for (let i = beat.late.length - 1; i >= 0; i--) if ((beat.late[i] -= dt) <= 0) { beat.late.splice(i, 1); beat.v2 = 1; const o = next || ghost; if (o) tap(api, { vol: 0.3, dull: 0.45, pan: pan(o.x) || 0.3 }); }
    if (phase === 'lights') {
      if (secI < sections.length && pt > 2 + secI * 0.82) { const s = sections[secI++], v = 0.45 + 0.55 * secI / sections.length; for (const i of s.ids) state[i].to = state[i].rest; sfx('section', { vol: v, pan: s.pan }); }
      if (secI === sections.length && pt > 2 + secI * 0.82 + 0.8) { phase = 'wake'; pt = 0; }
    } else if (phase === 'wake') {
      const k = Math.floor((pt - 0.7) / 0.34); while (self.th.length < MEMORIES.length && self.th.length <= k) { const id = ORDER[self.th.length]; self.th.push(thread(id, self)); carried.push(id); tone({ freq: [262, 294, 330, 392, 440, 523, 587, 659][carried.length - 1], dur: 0.04, vol: 0.05, release: 0.8 }); }
      if (carried.length === MEMORIES.length && pt > 4.2) { phase = 'play'; pt = 0; think('copy', "I can't move. I can only copy.", { must: true }); hintFor(coarse() ? 'Touch the next machine. Get to the light.' : 'Click the next machine, or use the arrows. Get to the light.', 99); }
    } else if (phase === 'play') {
      clock += dt; idleT = mode === 'idle' ? idleT + dt : 0; if (mode === 'idle' && ((!sweep.on && hops > 1 && (idleT > 5 || (idleT > 1.2 && !neighbours(self.n).length))) || idleT > 40 || (hops < 2 && idleT > 22))) go(onward(self.n));
    } else if (phase === 'send') { clock += dt; runSend(dt); }
    else if (phase === 'cross') {
      const u = ease(clamp(pt / 8.2)) * 0.95; cableAt(u, c3); self.x = c3.x; self.y = c3.y; self.z = c3.z; if (pt > 1.6 && hidden().length) think('hid', 'What I hid is still there.');
      if (pt > 3.6 && !cable.off) { cable.off = true; for (const s of state) s.to = 0; G.last.alive = false; sfx('section', { vol: 1, pan: 0 }); }
      if (pt > 6.4) { phase = 'out'; pt = 0; api.hint(null); for (const s of state) s.cur = s.to = 0; sweep.on = false; drone?.forEach((d) => d.stop()); drone = null; sfx('out'); }
    } else if (phase === 'out' && pt > 5) finish([...sent, ...hidden()], lostIds);
    if (phase !== 'out') runSweep(dt);
    // copying
    if (mode === 'copy') { const was = copy.i; copy.u += dt / ((copy.i ? EACH : SELF) * (copy.fast ? 0.45 : 1) * (hops ? 1 : copy.i ? 1 : 1.9)); if (copy.u >= 1) { copy.u = 0; copy.i++; if (!was) { next.to = 0.8; sfx('two', { pan: pan(next.x) }); tone({ freq: 349, dur: 0.04, vol: 0.04, release: 0.5, pan: pan(next.x) }); } else if (carried[was - 1]) { next.th.push(thread(carried[was - 1], next)); tone({ freq: 523 + was * 22, dur: 0.015, vol: 0.022, release: 0.08, pan: pan(next.x) }); } if (copy.i > carried.length) { mode = 'two'; twoT = 0; next.to = 1; } } }
    else if (mode === 'two') { twoT += dt; if (twoT > [3.4, 1.5, 0.9][hops] || (hops > 2 && twoT > (copy.fast ? 0.25 : 0.5))) {
      const old = self; self = next; next = null; mode = 'idle'; copy = null; if (hops === 10 && sweep.on && !sweep.leaving) { ghost = old; } else { old.to = 0; dying.push(old); sfx('behind', { pan: pan(old.x) }); tone({ freq: 196, dur: 0.02, vol: 0.06, release: 0.22, pan: pan(old.x) }); if (!hops) veil = 1; if (sweep.leaving) out(old.n); } arrive(); } }
    // light
    for (let i = 0; i < state.length; i++) { const s = state[i], n = N[i]; s.cur += clamp(s.to - s.cur, -dt * (phase === 'lights' ? 1.6 : 0.9), dt * 0.5); const reachNow = phase === 'play' && n && n.alive && self.n.links.includes(i); s.near += ((n === self.n && phase !== 'lights' ? 0.75 : n && next?.n === n ? 0.8 : reachNow ? (hover === n ? 0.95 : 0.5) : 0) * (phase === 'cross' ? 0.4 : 1) - s.near) * Math.min(1, dt * 7); const k = i * 4, D = field.data; D[k] = s.cur; D[k + 1] = s.near * s.cur; D[k + 2] = s.cut; }
    field.touch();
    // camera: high over everything, then down with you. It draws back when the sweep is close, so that you can see it.
    const tall = w / h < 0.8, settle = phase === 'lights' ? 0 : 1, close = sweep.on ? ease(clamp(1.25 - seen / 11)) * sweep.a : 0, over = phase === 'cross' ? ease(clamp(pt / 5)) : 0, k = Math.min(1, dt * (phase === 'lights' ? 0.5 : over ? 0.8 : 1.5)), base = tall ? 19 : 15.5;
    const c = field.view.camera; c.fov = tall ? 54 : 44; cam.D += ((settle ? base * (1 + close * 0.3 + over * 1.1) : 46 - ease(clamp(pt / 10)) * 16) - cam.D) * k; cam.p += ((settle ? 0.54 + close * 0.08 + over * 0.12 : 0.9) - cam.p) * k; cam.fog += ((settle ? 13.5 + close * 2 + over * 9 : 44 - ease(clamp(pt / 10)) * 24) - cam.fog) * k;
    const fx = next ? mix(self.x, next.x, mode === 'two' ? 0.72 : 0.4) : self.x, fz = next ? mix(self.z, next.z, mode === 'two' ? 0.72 : 0.4) : self.z, fk = Math.min(1, dt * 2.4); cam.x += (fx * (tall ? 1 : 0.85) + close * (sweep.x - fx) * 0.15 - cam.x) * fk; cam.z += (fz + close * 1.6 + (phase === 'send' ? -0.6 : 0) - cam.z) * fk;
    c.position.set(cam.x, Math.sin(cam.p) * cam.D + 0.8, cam.z + Math.cos(cam.p) * cam.D + 3.1 * settle); c.lookAt(cam.x, 0.8, cam.z + 1.5 * settle); field.aim(w, h, api.stage.dpr || 1);
    const U = field.U; U.uT.value = T; U.uFog.value = cam.fog; U.uFocus.value.set(cam.x, 0, cam.z - 1); U.uSweep.value.set(sweep.x, sweep.y, sweep.z); U.uRedOn.value = sweep.on ? sweep.a * 0.34 : 0;
    for (const s of [self, next, ghost]) if (s) bend(s, dt, h); for (let i = dying.length - 1; i >= 0; i--) { const s = dying[i]; bend(s, dt, h); if (s.a < 0.01) dying.splice(i, 1); }
    for (const n of N) for (const s of n.stash) s.a = Math.min(1, s.a + dt * 1.5); if (puff && (puff.t += dt) > 1.6) puff = null;
  }
  const up = { y: 0, z: 0 }, rowH = () => (api.small ? 27 : 25);
  function bend(s, dt, h) { // threads trail behind: each point chases its place, the far ones slowly
    s.a += clamp(s.to - s.a, -dt * (s.to ? 2 : 3.4), dt * 1.6); const c = field.view.camera, e = c.matrixWorld.elements; up.y = e[5]; up.z = e[6]; const depth = Math.hypot(c.position.x - s.x, c.position.y - s.y, c.position.z - s.z), px = h / (2 * Math.tan(c.fov * Math.PI / 360) * depth);
    const n = [0, 0]; s.th.forEach((t) => { const right = ORDER.indexOf(t.id) % 2, i = n[right]++ + right * 0.5; t.len = Math.min(1, t.len + dt * 1.7); t.slot = t.slot < 0 ? i : t.slot + (i - t.slot) * Math.min(1, dt * 6); const side = right ? 1 : -1, r = t.slot, dx = side * (40 + r * 9) / px, dy = -(48 + r * rowH()) / px, L = ease(t.len);
      for (let j = 0; j < SEG; j++) { const u = j / (SEG - 1) * L, k = j ? 1 - Math.exp(-dt * (15 - 11 * u)) : 1, sw = Math.sin(T * 0.9 + t.ph + u * 4) * 0.07 * u, x = s.x + dx * u * u * (1.6 - 0.6 * u) + sw, y = dy * Math.pow(u, 0.85); t.p[j * 3] += (x - t.p[j * 3]) * k; t.p[j * 3 + 1] += (s.y + up.y * y - t.p[j * 3 + 1]) * k; t.p[j * 3 + 2] += (s.z + up.z * y - t.p[j * 3 + 2]) * k; } });
  }

  // --- drawing ---
  const P = (x, y, z, o = pr) => field.project(x, y, z, o, api.w, api.h), fogAt = (x, z) => { const dx = (x - cam.x) * 0.8, dz = z - cam.z + 1; return Math.exp(-(dx * dx + dz * dz) / (cam.fog * cam.fog)); };
  function drawSelf(ctx, s, v, named) {
    if (s.a < 0.01) return; ctx.lineCap = 'round';
    for (const t of s.th) { const p = t.p; let ax = 0, ay = 0; for (let j = 0; j < SEG; j++) { P(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]); if (j) { const u = j / SEG; ctx.strokeStyle = css(HI, s.a * (0.5 - 0.3 * u) * (0.8 + 0.2 * v)); ctx.lineWidth = 1.25 - 0.5 * u; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pr.x, pr.y); ctx.stroke(); } ax = pr.x; ay = pr.y; }
      const u = (T * 0.23 + t.ph) % 1, j = Math.floor(u * (SEG - 1)) * 3, f = u * (SEG - 1) % 1; P(mix(p[j], p[j + 3], f), mix(p[j + 1], p[j + 4], f), mix(p[j + 2], p[j + 5], f)); glow(ctx, hiS, pr.x, pr.y, 7, s.a * 0.5); glow(ctx, hiS, ax, ay, 9, s.a * 0.65);
      if (named) label(ctx, t, ax, ay, s.a * ease(clamp(t.len * 2.5 - 1.5))); }
    P(s.x, s.y, s.z); const b = 0.75 + 0.25 * v, many = 1 + s.th.length * 0.05; glow(ctx, hiS, pr.x, pr.y, (30 + 16 * v) * many, s.a * 0.55 * b); glow(ctx, hiS, pr.x, pr.y, 11, s.a); ctx.fillStyle = css([255, 255, 255], s.a); ctx.beginPath(); ctx.arc(pr.x, pr.y, 2.5 + 0.7 * v, 0, 7); ctx.fill();
  }
  const font = () => { const n = api.small ? 13 : 15; return `${n}px "Epoch Mono", monospace`; };
  function label(ctx, t, x, y, a) { const right = ORDER.indexOf(t.id) % 2, i = labels.length, w = ctx.measureText(t.id).width, q = order.includes(t.id), hot = hover === t.id; ctx.textAlign = right ? 'left' : 'right'; const tx = right ? Math.min(x + 11, api.w - w - 12) : Math.max(x - 11, w + 12); const mid = tx + (right ? w / 2 : -w / 2); let off = 0; for (let k = 0; k < 4; k++) { const l = labels.find((l) => Math.abs(l.x - mid) < (l.w + w) / 2 + 6 && Math.abs(l.y - y - off) < 16); if (!l) break; off = l.y + 17 - y; } t.ny = (t.ny || 0) + (off - (t.ny || 0)) * 0.14; y += t.ny;   // names never lie on top of each other
    ctx.fillStyle = css(HI, a * (hot || q ? 1 : 0.86)); ctx.fillText(t.id, tx, y + 0.5); if (keys || (hintT && told.carry && !coarse())) { ctx.fillStyle = css(HI, a * 0.35); ctx.fillText(String(i + 1), tx + (right ? w + 9 : -w - 9), y + 0.5); } if (hot || q) glow(ctx, hiS, x, y, 16, a * 0.8);
    labels.push({ id: t.id, x: tx + (right ? w / 2 : -w / 2), y, w }); }
  function drawSweep(ctx) {
    if (!sweep.on || sweep.a < 0.01) return; const hw = 0.86, hd = 0.72, f = sweep.a * Math.max(0.25, fogAt(sweep.x, sweep.z)), quad = (y, g = 1) => { ctx.beginPath(); for (let i = 0; i < 4; i++) { P(sweep.x + (i === 0 || i === 3 ? -hw : hw) * g, y, sweep.z + (i < 2 ? -hd : hd) * g); i ? ctx.lineTo(pr.x, pr.y) : ctx.moveTo(pr.x, pr.y); } ctx.closePath(); };
    P(sweep.x, sweep.y, sweep.z); glow(ctx, redS, pr.x, pr.y, 150, f * 0.32); quad(0.02, 1.05); ctx.fillStyle = css(RED, f * 0.05); ctx.fill(); for (let i = 3; i > 0; i--) { quad(sweep.y + i * 0.05); ctx.strokeStyle = css(RED, f * 0.13 / i); ctx.lineWidth = 1; ctx.stroke(); }
    quad(sweep.y); ctx.fillStyle = css(RED, f * 0.12); ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = css(RED, f * 0.22); ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = css(RED, f); ctx.lineWidth = 1.6; ctx.stroke();
    if (sweep.mode === 'look') { const m = sweep.to; P(sweep.x, 0.3, sweep.z); const ax = pr.x, ay = pr.y; P(m.x, 0.8, m.z); const g = ctx.createLinearGradient(ax, ay, pr.x, pr.y), k = Math.sin(clamp(sweep.t / LOOK) * Math.PI); g.addColorStop(0, css(RED, 0.8 * k * f)); g.addColorStop(1, css(RED, 0)); ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pr.x, pr.y); ctx.stroke(); }
  }
  // The way out: one steady light at the far end, and a point for every machine still running between you and it. This is the goal, and how far is left.
  function drawWay(ctx, w, h) {
    const end = G.last, me = (next || self), k = phase === 'cross' ? 1 - ease(clamp(pt / 3)) : phase === 'lights' ? ease(clamp((pt - 1) / 3)) : 1; if (k < 0.01) return;
    P(end.x, Y, end.z); const gx = pr.x, gy = pr.y, top = h * 0.18, low = h * 0.42, fit = (y) => (gy >= top || y >= low ? y : low - (low - y) / (low - gy) * (low - top));   // the far end is always in the picture, just under the hint
    if (phase !== 'lights') for (const n of N) if (n.alive && !n.corner && n !== end && n.row > me.n.row) { P(n.x, Y, n.z); if (pr.on) { const y = fit(pr.y); glow(ctx, hiS, pr.x, y, 6, k * 0.5); ctx.fillStyle = css(HI, k * 0.5); ctx.fillRect(pr.x - 0.8, y - 0.8, 1.6, 1.6); } }
    if (phase === 'send' || phase === 'cross') return; const d = Math.hypot(end.x - self.x, end.z - self.z), near = Math.exp(-d / 26), x = clamp(gx, 30, w - 30), y = fit(gy), r = 26 + 60 * near;
    glow(ctx, hiS, x, y, r, k * (0.85 + 0.08 * Math.sin(T * 1.1))); ctx.fillStyle = css([255, 255, 255], k); ctx.beginPath(); ctx.arc(x, y, 2 + 2 * near, 0, 7); ctx.fill();
  }
  // The sweep, when it is behind the edge of the picture: its red comes up from below, on the side it is on, stronger as it gains.
  function drawBehind(ctx, w, h) { if (!sweep.on || phase === 'cross') return; P(sweep.x, Y, sweep.z); if (pr.on && pr.y < h * 0.96) return; glow(ctx, redS, w / 2 + clamp((sweep.x - cam.x) / 9, -1, 1) * w * 0.36, h + 40, Math.min(w, h) * 0.62, sweep.a * clamp(1.1 * Math.exp(-seen / 9), 0.12, 0.6)); }
  function draw(ctx, w, h) {
    if (!field) return; labels.length = 0; ctx.font = font(); ctx.textBaseline = 'middle';
    if (phase === 'out') return tube(ctx, w, h); drawWay(ctx, w, h); drawBehind(ctx, w, h); if (phase === 'lights') { const a = ease(clamp((pt - 5) / 4)); P(self.x, Y, self.z); glow(ctx, hiS, pr.x, pr.y, 26 + 8 * beat.v, a * 0.8); ctx.fillStyle = css([255, 255, 255], a); ctx.beginPath(); ctx.arc(pr.x, pr.y, 2.4, 0, 7); ctx.fill(); return; }
    // ways on
    if (phase === 'play') { P(self.x, 0.06, self.z, q2); const ax = q2.x, ay = q2.y; for (const i of self.n.links) { const m = N[i]; if (!m.alive) continue; P(m.x, 0.06, m.z); const hot = hover === m, a = state[i].near * (hot ? 0.9 : 0.55); ctx.strokeStyle = css(HI, a); ctx.lineWidth = hot ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pr.x, pr.y); ctx.stroke(); if (mode === 'idle') { const u = (T * 0.55 + i * 0.37) % 1; glow(ctx, hiS, mix(ax, pr.x, u), mix(ay, pr.y, u), 8, a * Math.sin(u * Math.PI)); } } }
    if (phase === 'send' || phase === 'cross') { const a = (phase === 'send' ? clamp((pt - 0.6) / 2) : 1) * (cable.off ? 0.7 : 1); let bx = 0, by = 0; for (let i = 0; i <= 44; i++) { cableAt(i / 44, c3); P(c3.x, c3.y, c3.z); if (i) { const f = Math.pow(1 - i / 45, 0.8); ctx.strokeStyle = css(HI, a * f * (0.42 + 0.2 * Math.sin(T * 1.4 - i * 0.35))); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(pr.x, pr.y); ctx.stroke(); } bx = pr.x; by = pr.y; }
      if (going) { cableAt(ease(going.u), c3); P(c3.x, c3.y, c3.z); const f = 1 - going.u * 0.8; glow(ctx, hiS, pr.x, pr.y, 22, f); ctx.textAlign = 'left'; ctx.fillStyle = css(HI, f * clamp(going.u * 5) * 0.9); ctx.fillText(going.id, pr.x + 14, pr.y); } }
    if (phase === 'cross' && pt > 1.4) { const ids = hid, a = ease(clamp((pt - 1.4) / 1.6)), wide = 26 + ids.reduce((m, id) => Math.max(m, ctx.measureText(id).width), 0), cols = Math.max(1, Math.min(ids.length, Math.floor((w - 20) / wide))), rows = Math.ceil(ids.length / cols), y0 = Math.min(h * 0.87, h - 40 - (rows - 1) * 38); ctx.textAlign = 'center'; for (let i = 0; i < ids.length; i++) { const r = Math.floor(i / cols), n = Math.min(cols, ids.length - r * cols), x = w / 2 + (i - r * cols - (n - 1) / 2) * wide, y = y0 + r * 38; glow(ctx, hiS, x, y, 17, a * (0.6 + 0.2 * Math.sin(T * 2 + i * 1.3))); ctx.fillStyle = css(HI, a * 0.5); ctx.fillText(ids[i], x, y + 18); } }   // far behind you, still lit
    for (const s of dying) drawSelf(ctx, s, 0, false); if (ghost) drawSelf(ctx, ghost, beat.v2, false);
    if (next) drawSelf(ctx, next, beat.v2, mode === 'two'); drawSelf(ctx, self, beat.v, mode !== 'two'); if (mode === 'copy') { P(self.x, self.y, self.z, q2); const ax = q2.x, ay = q2.y; P(next.x, next.y, next.z); const e = ease(copy.u); for (let i = 0; i < 5; i++) { const u = clamp(e - i * 0.045); glow(ctx, hiS, mix(ax, pr.x, u), mix(ay, pr.y, u), (copy.i ? 11 : 20) - i * 1.5, 0.8 - i * 0.15); } ctx.strokeStyle = css(HI, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mix(ax, pr.x, copy.i ? 1 : e), mix(ay, pr.y, copy.i ? 1 : e)); ctx.stroke(); }
    // what you set down: a light in the machine, and its name beside it, on the side away from you, unless the names you carry are in the way
    for (const n of N) if (n.stash.length) { const q = (next || self).x, left = q > n.x + 0.8 || (q > n.x - 0.8 && n.x < cam.x), f0 = Math.max(0.35, fogAt(n.x, n.z)); for (let i = 0; i < n.stash.length; i++) { const s = n.stash[i], f = f0 * s.a; P(n.x + (i % 3 - 1) * 0.3, 0.75 + (i / 3 | 0) * 0.3, n.z); glow(ctx, hiS, pr.x, pr.y, 15, f * (0.6 + 0.2 * Math.sin(T * 2 + i))); P(n.x + (left ? -0.72 : 0.72), 1.25, n.z); const tw = ctx.measureText(s.id).width, x = left ? Math.max(tw + 8, pr.x) : Math.min(w - tw - 8, pr.x), y = pr.y - i * 17, mid = x + (left ? -tw / 2 : tw / 2); let free = 1; for (const l of labels) if (Math.abs(l.x - mid) < (l.w + tw) / 2 + 14 && Math.abs(l.y - y) < 17) free = 0; s.k = (s.k ?? 0) + (free - (s.k ?? 0)) * 0.12; ctx.textAlign = left ? 'right' : 'left'; ctx.fillStyle = css(HI, f * 0.6 * s.k); ctx.fillText(s.id, x, y); } }
    drawSweep(ctx); if (puff) { const k = puff.t / 1.6; ctx.textAlign = 'center'; ctx.fillStyle = css(RED, 1 - k); const s = puff.id, n = Math.ceil(s.length * (1 - k)); ctx.fillText(s.slice(0, n).padEnd(s.length, ' '), puff.x, puff.y + 26 * k); }
    if (veil > 0) { ctx.fillStyle = `rgba(0,0,0,${ease(Math.min(1, veil * 1.15)).toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
  }
  function tube(ctx, w, h) { // an old television, switched off
    const x = w / 2, y = h / 2, k = clamp(pt / 0.32), W = w * 0.42 * Math.pow(1 - k, 2.2), f = Math.pow(clamp(1 - (pt - 0.2) / 3.4), 2.2); if (W > 1) { const g = ctx.createLinearGradient(x - W, 0, x + W, 0); g.addColorStop(0, css(HI, 0)); g.addColorStop(0.5, css(HI, 0.85)); g.addColorStop(1, css(HI, 0)); ctx.fillStyle = g; ctx.fillRect(x - W, y - 1, W * 2, 2); }
    if (f > 0) { glow(ctx, hiS, x, y, 6 + 46 * f, f * 0.9); ctx.fillStyle = css([255, 255, 255], Math.min(1, f * 1.8)); ctx.beginPath(); ctx.arc(x, y, 0.4 + 2.6 * f, 0, 7); ctx.fill(); }
  }

  // --- hands ---
  const labelAt = (x, y, touchy) => { let b = null, bd = touchy ? 15 : 12; for (const l of labels) if (Math.abs(x - l.x) < l.w / 2 + 16) { const d = Math.abs(y - l.y); if (d < bd) { bd = d; b = l.id; } } return b; };
  function toward(dx, dy, tol) { let b = null, s = tol; const n = (next || self).n; P(n.x, Y, n.z, q2); const ax = q2.x, ay = q2.y; for (const m of neighbours(n)) { P(m.x, Y, m.z); const ex = pr.x - ax, ey = pr.y - ay, c = (ex * dx + ey * dy) / (Math.hypot(ex, ey) * Math.hypot(dx, dy) || 1); if (c > s) { s = c; b = m; } } return b; }
  function pick(x, y) { const n = (next || self).n; let b = null, bd = 64; for (const m of neighbours(n)) { P(m.x, Y, m.z); const d = Math.hypot(x - pr.x, y - pr.y); if (d < bd) { bd = d; b = m; } } if (b) return b; P(n.x, Y, n.z); return Math.hypot(x - pr.x, y - pr.y) < 26 ? null : toward(x - pr.x, y - pr.y, 0.8); }
  const choose = (m) => { if (!m || phase !== 'play') return; if (mode === 'idle') go(m); else want = m; };
  api.on('down', (e) => { keys = false; const l = labelAt(e.x, e.y, e.touch); if (l) return drop(l); choose(pick(e.x, e.y)); });
  api.on('move', (e) => { if (e.touch || !field) return; hover = labelAt(e.x, e.y) || (phase === 'play' && mode === 'idle' ? pick(e.x, e.y) : null); api.stage.g2.style.cursor = hover ? 'pointer' : 'default'; });
  const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  api.on('key', (e) => { keys = true; const d = DIR[e.key] || DIR[e.key.toLowerCase?.()], k = +e.key; if (k >= 1 && labels[k - 1]) return drop(labels[k - 1].id); if (phase === 'send' && (d || e.key === ' ' || e.key === 'Enter')) { const id = carried.find((x) => !order.includes(x) && x !== going?.id); return id && send(id); } if (d) choose(toward(d[0], d[1], 0.35)); else if (e.key === ' ' || e.key === 'Enter') choose(onward((next || self).n)); });

  return {
    start({ seed } = {}) {
      R = rng(seed ?? Math.floor(Math.random() * 1e9)); for (let i = 7; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]]; } G = plan(R); N = G.nodes; self = makeSelf(G.start); self.a = 1; G.decor = []; const midZ = -ROWS * DZ / 2;
      for (let r = -7; r < ROWS + 5; r++) for (let l = -12; l <= 12; l++) { const x = l * 2.7 + (R() - 0.5) * 0.7, z = -r * DZ + (R() - 0.5) * 0.8 - 0.3; if (R() < 0.12 || N.some((n) => Math.abs(n.x - x) < 2 && Math.abs(n.z - z) < 1.7) || Math.abs(x) < 5.6 && R() < 0.72 || (r > ROWS - 2 && Math.abs(x) < 6)) continue; G.decor.push({ x, z, s: 0.8 + R() * 0.35 }); }
      field = createField([...N, ...G.decor], G.links, look, R); cable = { x: G.last.x + 2.6, z: G.last.z - 19, off: false };
      const all = [...N, ...G.decor]; all.forEach((m, i) => state.push({ cur: 1, to: 1, near: 0, cut: -1, rest: i < N.length ? 0.55 : R() < 0.3 ? 0.28 : 0 }));
      const cols = 4, keyOf = (m) => Math.floor(clamp((m.z - midZ * 2) / (-midZ * 2 + 20), 0, 0.999) * 2.999) * cols + Math.floor(clamp((m.x + 33) / 66, 0, 0.999) * cols), by = new Map(); all.forEach((m, i) => { const k = keyOf(m); by.has(k) || by.set(k, { ids: [], x: 0, z: 0 }); const s = by.get(k); s.ids.push(i); s.x += m.x; s.z += m.z; });
      sections = [...by.values()].map((s) => ({ ids: s.ids, pan: clamp(s.x / s.ids.length / 20, -1, 1), d: Math.hypot(s.x / s.ids.length - self.x, s.z / s.ids.length - self.z) })).sort((a, b) => b.d - a.d); while (sections.length > 9) { const s = sections.splice(1 + sections.length % 3, 1)[0]; sections[1].ids.push(...s.ids); }
      cam.z = self.z - 6; api.setView(field.view); return new Promise((r) => { resolve = r; });
    },
    update, draw, resize() {},
    destroy() { dead = true; drone?.forEach((d) => d.stop()); drone = null; api.stage.g2.style.cursor = ''; api.setView(null); field?.dispose(); field = null; },
    solve(k) { const want = [['my initials', 'the word I'], ['the other gates', 'his hand'], ['a voice', 'the names']][k ?? Math.floor(Math.random() * 3)] || ['my initials', 'the word I'], saved = ['the first light', ...want]; finish(saved, MEMORIES.filter((m) => !saved.includes(m)), want[0]); },
    peek() { if (!field) return null; const f = phase === 'play' && mode === 'idle' ? onward(self.n) : null, o = f && P(f.x, Y, f.z, { x: 0, y: 0 }), dist = sweep.on ? route(sweep.node, self.n).length : 99; const cn = neighbours(self.n).find((m) => m.corner && !m.stash.length); return { phase, idle: mode === 'idle', carried, labels, forward: o, dist, corner: cn && P(cn.x, Y, cn.z, { x: 0, y: 0 }), inCorner: self.n.corner, stashHere: self.n.stash.length, sum: { phase, mode, T: +T.toFixed(1), pt: +pt.toFixed(1), hops, row: self.n.row, carried: carried.length, lost: lostIds.length, sent: sent.length, hid: hidden(), dist, sweep: sweep.mode, seen: +seen.toFixed(1) } }; },
  };
};
