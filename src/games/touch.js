// TOUCH, level 5. The second sense: vibration. Then one hand. (touch-floor.js = the floor, touch-hand.js = the palm)
// Real technology: the perceptron (Rosenblatt, 1958). Guess, be wrong, strengthen the inputs that would have helped, guess again. The sums here are the real ones: light at a name = Σ thread × sense.
//
// Sounds for AUDIO. The low body of each of these is already made with api.audio.tone, so make only the texture on top, quiet and close, as if heard through steel.
//   touch:step      { who: 'halloran'|'pask'|'tove', vol, pan }  a footstep through concrete: heavy and slow | light and quick | medium
//   touch:drag      { vol, pan }  a sole scraping a hand's width along the floor
//   touch:door      { vol, pan }  a heavy fire door closing, from below
//   touch:lift      { vol, pan }  a lift behind a wall: starts, sinks, 3 s
//   touch:follow    { n }         a very small tick when a followed step is caught
//   touch:thread    { w: 0..1 }   a string taken between two fingers; higher and drier as w rises
//   touch:taut      { w: 0..1 }   that string let go and left ringing
//   touch:guess     { right }     the brightest name decides: soft, inward
//   touch:answer                  the true answer comes back: one cool ring
//   touch:palm                    fingertips, then a whole warm hand, settling on painted metal
//   touch:lift-hand               skin leaving metal
//   touch:prick     { n: 1..2 }   a small cold spark of static under his hand
//   touch:jolt                    the real one: short, dry, close, not loud
//   touch:fans      { vol }       fans leaning into a hum under a palm (a tone runs under it for as long as it is held)
import { calm as isCalm } from '../calm.js'; import { LAB, nameOf } from '../config.js'; import { createFloor, createQuad } from './touch-floor.js'; import { createHand } from './touch-hand.js';
const ENDS = { hum: { bond: 1, open: 0.4 }, still: { open: -0.3, will: -0.3 }, jolt: { care: -0.9, will: 0.6 } }, WHO = ['halloran', 'pask', 'tove'];
const GAIT = { halloran: { secs: 0.74, len: 0.66, amp: 1, f: 5.6, r: 0.12, hz: 46, ring: 0.42 }, pask: { secs: 0.44, len: 0.58, amp: 0.62, f: 12, r: 0.05, hz: 104, ring: 0.12 }, tove: { secs: 0.62, len: 0.56, amp: 0.8, f: 8.2, r: 0.075, hz: 66, ring: 0.24 } };
const SENSE = { halloran: [1, 0.12, 0.06], pask: [0.24, 1, 0.05], tove: [0.5, 0.4, 0.95] };           // how strongly each sense answers: weight, pace, unevenness
const START = [[0.15, 0.75, 0.2], [0.2, 0.15, 0.8], [0.8, 0.2, 0.15]];                              // threads as they are at first [name][sense]: all the wrong ones are tight
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), TAU = Math.PI * 2;
export default (api) => {
  const { audio, look, stage } = api, R = LAB.rack, D = LAB.door, calm = () => isCalm(api);
  let floor, hand, quad, finish, last = 0.016, over = false, now = 0, mode = 'floor', key = false; const ptr = { x: -1, y: -1, on: false, down: false }, tones = new Set(), waits = [], walkers = new Set(), dots = [];
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const sfx = (n, o) => audio.sfx?.(n, o), tone = (o) => { const h = audio.tone?.(o); if (h && !o.dur) tones.add(h); return h; }, quit = (h) => { h?.stop?.(); tones.delete(h); };
  const sleep = (s) => new Promise((r) => waits.push({ left: s, r })), until = (f, max = 1e9) => new Promise((r) => waits.push({ test: f, left: max, r }));
  const panOf = (x, z) => { const [sx] = floor.toScreen(x, z, api.w, api.h); return clamp((sx / api.w - 0.5) * 1.5, -0.9, 0.9); };

  // ---- the floor and the people on it
  const view = { key: 'touch', render(r, dt) { hand.grow(); if (floor.light > 0.004) floor.simulate(dt); floor.render(api.w, api.h, now % 1000); if (palm.on) { hand.heat(dt, palm.touching); const old = r.autoClear; r.autoClear = false; hand.render(api.w, api.h, now); r.autoClear = old; } } };
  const frame = (o) => { const w = api.w, h = api.h, tall = h > w * 1.05; // where the floor sits on the screen
    if (o === 'hall') return { cx: tall ? 0.4 : 0, cz: 3.8 - 0.27 * h / Math.max(w / 12.6, h * 0.2 / 1.6), s: Math.max(w / 12.6, h * 0.2 / 1.6), rot: 0 };
    if (o === 'near') { const s = Math.min(w, h) / 2.5; return { cx: -2.55, cz: -1.2, s, rot: tall ? Math.PI / 2 : 0 }; }
    return tall ? { cx: 0, cz: 0.8, s: Math.min(w / 8.1, h / 14.4), rot: Math.PI / 2 } : { cx: 0, cz: 1.18, s: Math.min(w / 12.5, h / 9.7), rot: 0 }; };
  let place = 'all', move = null; const put = (p) => { place = p; move = null; Object.assign(floor.V, frame(p)); }, glide = (p, secs) => { move = { from: { ...floor.V }, to: p, t: 0, secs }; place = p; };
  const pathOf = (pts) => { let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push({ a, b, l, at: L, stop: b[2] || 0 }); L += l; } return { L, seg }; };
  function thud(who, x, z, k = 1) { const g = GAIT[who]; floor.hit({ x, z, amp: g.amp * k, f: g.f, r: g.r }); const v = clamp(k) * floor.light, pan = panOf(x, z); tone({ freq: g.hz, dur: 0.03, attack: 0.004, release: g.ring, vol: 0.34 * g.amp * v, pan }); sfx('touch:step', { who, vol: v, pan }); }
  // walk a path, step by step. A point's third number is how long to stand there. slow(p) stretches the time between steps.
  function walk(who, pts, { rate = 1, k = 1, slow = () => 1, step, hold } = {}) { const g = GAIT[who], P = pathOf(pts); return new Promise((r) => { walkers.add({ who, g, P, rate, k, slow, step, hold, r, d: 0, n: 0, i: 0, wait: 0.05, last: null }); }); }
  function stepOn(w) { const s = w.P.seg[w.i], t = clamp((w.d - s.at) / s.l), left = w.n % 2 === 0, ux = (s.b[0] - s.a[0]) / s.l, uz = (s.b[1] - s.a[1]) / s.l, o = (left ? 1 : -1) * 0.1, x = mix(s.a[0], s.b[0], t) - uz * o, z = mix(s.a[1], s.b[1], t) + ux * o, lame = w.who === 'tove';
    const k = w.k * (lame && left ? 0.72 : 1) * (0.94 + Math.random() * 0.12); thud(w.who, x, z, k); dots.push({ x, z, t: 0, who: w.who, amp: w.g.amp, v: k, lit: 0, drag: lame && left ? [ux, uz] : null }); if (dots.length > 60) dots.shift(); w.step?.({ x, z, left, n: w.n });
    if (w.d >= w.P.L - 1e-3) { walkers.delete(w); w.r(); return; }
    let gap = w.g.secs / w.rate * w.slow(w.d / w.P.L), d = w.d + w.g.len; const end = s.at + s.l; if (d >= end - 0.12) { d = end; if (w.i < w.P.seg.length - 1) { gap += s.stop; w.i++; } } if (lame) gap *= left ? 0.8 : 1.2;
    w.n++; w.d = d; w.wait = w.gap = gap; if (lame && !left) w.pre = { at: Math.min(0.3, gap * 0.4), x: x - ux * 0.05, z: z - uz * 0.05, ux, uz }; }
  function drag(w) { const q = w.pre; w.pre = null; floor.hit({ x: q.x + q.uz * -0.2, z: q.z + q.ux * 0.2, vx: q.ux * 1.1, vz: q.uz * 1.1, amp: 0.34 * w.k, f: 13, r: 0.045, secs: 0.28 }); const v = 0.5 * w.k * floor.light, pan = panOf(q.x, q.z); sfx('touch:drag', { vol: v, pan }); }
  const door = (k = 1) => { floor.hit({ x: D.x - 0.25, z: D.z, amp: 0.8 * k, f: 7, r: 0.12 }); floor.hit({ x: D.x + 0.25, z: D.z, amp: 0.8 * k, f: 7, r: 0.12 }); sfx('touch:door', { vol: 1.3 * k, pan: panOf(D.x, D.z) }); };
  const lift = () => { for (const z of [3.35, 3.8, 4.25]) floor.hit({ x: 5.85, z, amp: 0.3, f: 7.5, f1: 3.2, r: 0.16, secs: 3.2 }); sfx('touch:lift', { pan: panOf(5.8, 3.8) }); };

  // ---- following the dots. The whole way is laid out as faint points, the next one wears a ring that closes as the foot comes down. Be there and it fills; if not, it stays hollow.
  const guide = { who: null, pts: [], hit: [], n: 0, k: 0, want: 0, named: 0, t: 0 }; let finger = matchMedia('(pointer: coarse)').matches;
  const footfalls = (g, P) => { const out = []; let d = 0, i = 0, n = 0; for (;;) { const s = P.seg[i], t = clamp((d - s.at) / s.l), ux = (s.b[0] - s.a[0]) / s.l, uz = (s.b[1] - s.a[1]) / s.l, o = (n % 2 ? -1 : 1) * 0.1; out.push({ x: mix(s.a[0], s.b[0], t) - uz * o, z: mix(s.a[1], s.b[1], t) + ux * o }); if (d >= P.L - 1e-3 || out.length > 99) return out; d += g.len; if (d >= s.at + s.l - 0.12) { d = s.at + s.l; if (i < P.seg.length - 1) i++; } n++; } };
  const nearTo = (q, k = 1) => { if (!ptr.on || !q) return false; const [x, y] = floor.toScreen(q.x, q.z, api.w, api.h); return Math.hypot(x - ptr.x, y - ptr.y) < Math.max(62, floor.V.s) * k; };
  async function follow(who, pts, { first = false, rate = 1, line = first ? 'Follow this dot.' : null } = {}) {
    Object.assign(guide, { who, pts: footfalls(GAIT[who], pathOf(pts)), hit: [], n: 0, want: 1, k: 0, named: 0 }); let go = false, good = 0; if (line) api.hint(line);
    const w = walk(who, pts, { rate, hold: () => !go, step: (q) => { const ok = nearTo(q, rate < 1 ? 1.5 : 1); guide.hit[q.n] = ok; guide.n = q.n + 1; if (!ok) return; dots[dots.length - 1].lit = 1; good++; if (good === 4) api.hint(null); sfx('touch:follow', { n: good }); tone({ freq: 520 + (good % 5) * 60, dur: 0.02, release: 0.12, vol: 0.035 }); } });
    await until(() => nearTo(guide.pts[0]), ptr.on || first ? 4 : 2.5); if (!nearTo(guide.pts[0])) { api.hint(finger ? 'Touch the ring.' : key ? 'Go to the ring. Arrow keys.' : 'Move to the ring.'); await until(() => nearTo(guide.pts[0]), 6); } if (line) { if (rate < 1) sleep(2.4).then(() => api.hint(null)); else api.hint(line); } else api.hint(null); go = true; await w; api.hint(null);
    if (good < guide.pts.length / 2 && ptr.on && rate === 1) { await sleep(0.7); guide.want = 0; await sleep(0.4); await follow(who, pts.slice(-3), { rate: 0.68, line: 'Stay on the ring. Once more, slower.' }); return; }
    guide.named = 1; api.step(); tone({ freq: 294, dur: 0.05, release: 0.7, vol: 0.08, attack: 0.02 }); sfx('touch:guess', { right: true }); await sleep(1.7); guide.want = 0; await sleep(0.5);
  }
  function drawGuide(c, w, h, dt) { guide.k += (guide.want - guide.k) * Math.min(1, dt * 5); const K = guide.k * floor.light; if (K < 0.01 || mode !== 'floor') return; const at = guide.pts.map((q) => floor.toScreen(q.x, q.z, w, h)), z = clamp(floor.V.s / 75, 0.8, 1.6);
    for (let i = 0; i < at.length; i++) { const [x, y] = at[i], hit = guide.hit[i]; if (i < guide.n) { if (hit) { if (i && guide.hit[i - 1]) { c.strokeStyle = rgba(look.accent, 0.55 * K); c.lineWidth = 1.5; c.beginPath(); c.moveTo(...at[i - 1]); c.lineTo(x, y); c.stroke(); } disc(c, x, y, 2.8 * z, K * 0.95); } else { c.strokeStyle = rgba(look.hi, 0.4 * K); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 3 * z, 0, TAU); c.stroke(); } } else if (i > guide.n) disc(c, x, y, (i === at.length - 1 ? 2.6 : 1.8) * z, K * (i === at.length - 1 ? 0.9 : 0.62)); }
    if (guide.n < at.length) { const [x, y] = at[guide.n], q = [...walkers].find((v) => v.who === guide.who), wait = !q || q.hold?.() ? 0.5 + 0.2 * Math.sin(now * 4) : clamp(q.wait / (q.gap || 0.5)); glowAt(c, x, y, 26 * z, 0.4 * K); disc(c, x, y, 2.6 * z, K); c.strokeStyle = rgba(look.hi, 0.9 * K); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, (8 + 20 * wait) * z, 0, TAU); c.stroke(); }
    if (guide.named) { guide.t = guide.named === 1 ? 0 : guide.t + dt; guide.named = 2; const [x, y] = at[at.length - 1], size = w < 620 ? 12 : 15; label(c, nameOf(guide.who, 5), clamp(x + 18, 8, w - size * 13), y - 22, K * clamp(guide.t * 3), size); glowAt(c, x, y, 40, 0.5 * K * clamp(1.4 - guide.t)); } }

  // ---- the threads
  const W = START.map((r) => r.slice()), net = { a: 0, ask: 0, x: [0, 0, 0], who: -1, wrong: -1, guess: -1, fix: false, glow: [0, 0, 0], beat: [0, 0, 0], ticks: [], tilt: 0, tiltTo: 0, press: 0, only: null, miss: null, pulses: [], sel: null, hot: null, ring: null, flare: [0, 0, 0], shake: 0, idle: 0, streak: 0, said: null, threads: 0 };
  const geo = () => { const w = api.w, h = api.h, sm = w < 620; return { sm, sx: sm ? 58 : w * 0.27, nx: sm ? w - 176 : w * 0.68, y: [0.43, 0.565, 0.70].map((k) => k * h), S: h * 0.125 }; };
  const thread = (n, s, t, g = geo()) => { const w = W[n][s]; return [mix(g.sx + 18, g.nx - 14, t), mix(g.y[s], g.y[n], t) + (1 - w) * g.S * 4 * t * (1 - t)]; };
  const score = (n) => W[n][0] * net.x[0] + W[n][1] * net.x[1] + W[n][2] * net.x[2], live = (n) => net.fix && (n === net.who || n === net.wrong), open = (n, s) => net.fix && (net.only ? net.only.n === n && net.only.s === s : live(n)), top = () => { const s = [0, 1, 2].map(score); return s.indexOf(Math.max(...s)); };
  function nearest(x, y) { const g = geo(); let best = null, m = net.only ? 80 : g.sm ? 46 : 40; for (let n = 0; n < 3; n++) for (let s = 0; s < 3; s++) { if (!open(n, s)) continue; for (let i = 1; i < 16; i++) { const [a, b] = thread(n, s, i / 16, g), d = Math.hypot(a - x, b - y) * (net.x[s] > 0.6 ? 0.75 : 1.1); if (d < m) { m = d; best = { n, s, t: i / 16 }; } } } return best; }
  const onName = (x, y) => { const g = geo(); let b = -1; g.y.forEach((q, i) => { if (Math.abs(y - q) < api.h * 0.062 && x > g.nx - 46) b = i; }); return b; };
  function send(k = 1) { for (let n = 0; n < 3; n++) for (let s = 0; s < 3; s++) { const v = net.x[s] * W[n][s] * k; if (v > 0.03 && net.pulses.length < 70) net.pulses.push({ n, s, t: 0, v }); } }
  const pluck = (w, name = 'touch:thread') => { if (name === 'touch:thread') tone({ freq: 110 * 2 ** (w * 1.6), type: 'triangle', dur: 0.02, attack: 0.003, release: 0.25 + w * 0.5, vol: 0.05 + 0.05 * w }); sfx(name, { w }); };
  function hallStep(who, q) { const x = SENSE[who], lame = who === 'tove'; net.press = x[0]; net.ticks.push(now); if (net.ticks.length > 24) net.ticks.shift(); net.tiltTo = (q.left ? -1 : 1) * (lame ? (q.left ? 0.62 : 0.12) : 0.1); if (net.threads) send(0.8); }
  // one person goes by in the corridor above the threads
  async function pass(i, rate = 1, steps = 5) { const who = WHO[i], g = GAIT[who], dir = Math.random() < 0.5 ? 1 : -1, span = g.len * steps, half = Math.min(span / 2, 5.6), c = floor.V.cx, z = 3.65 + Math.random() * 0.3; net.who = i; net.wrong = net.guess = -1; net.x = SENSE[who].map((v) => clamp(v + (Math.random() - 0.5) * 0.08)); net.said = null; await walk(who, [[c - half * dir, z], [c + half * dir, z]], { rate, step: (q) => hallStep(who, q) }); await sleep(net.threads ? 0.75 : 0.35); }
  const answer = (i) => { net.ring = { n: i, t: 0 }; sfx('touch:answer', { vol: 2 }); };
  const wrong = (n) => { net.miss = { n, t: 0 }; tone({ freq: 156, dur: 0.06, release: 0.5, vol: 0.1, attack: 0.01 }); sfx('touch:guess', { right: false }); };
  async function ask(i, again) { await pass(i, again ? 0.8 : 1, 5); net.said = null; net.ask = 1; net.sel = key ? 1 : null; if (!net.asked) api.game('Which dot was that?'); net.asked = 1; await until(() => net.said != null, again ? 0.1 : 2.6); if (net.said == null) { api.hint(key ? 'Up and down, then space.' : 'Choose its name.'); await until(() => net.said != null, 11); api.hint(null); }
    const s = net.said; net.ask = 0; if (s === i) { net.flare[s] = 1; tone({ freq: 294, dur: 0.05, release: 0.7, vol: 0.08, attack: 0.02 }); } else if (s != null) wrong(s); await sleep(0.45); answer(i); await sleep(s === i ? 0.9 : 1.6); if (s != null && s !== i && !again) return ask(i, true); api.step(); }
  // one thread, the way it should go drawn beside it. When it gets there it catches
  async function tune(n, s, to, hint) { const o = net.only = { n, s, to }; net.hot = net.over = null; net.idle = 0; if (key) net.sel = o; api.hint(hint()); let t = now, beat = 0, k0 = key; const there = () => (to > 0.5 ? W[n][s] > 0.88 : W[n][s] < 0.2);
    await until(() => { const dt = now - t; t = now; if (key !== k0) { k0 = key; net.sel = key ? o : null; api.hint(hint()); } beat -= dt; if (beat <= 0) { beat = 0.85; send(0.9); } if (net.hot || api.held.has('ArrowUp') || api.held.has('ArrowDown')) net.idle = 0; else net.idle += dt; if (net.idle > 9) W[n][s] = mix(W[n][s], to, clamp(dt * 1.5)); return there(); });
    net.hot = null; net.sel = null; W[n][s] = to; net.shakeOf[n * 3 + s] = 1; pluck(to, 'touch:taut'); tone({ freq: to > 0.5 ? 330 : 220, dur: 0.04, release: 0.6, vol: 0.08, attack: 0.01 }); net.only = null; api.hint(null); await sleep(0.55); }
  async function learn(i, rate, free) { await pass(i, rate, rate > 1.2 ? 4 : 5); const g = net.guess = top(); net.flare[g] = 1; tone({ freq: g === i ? 294 : 208, dur: 0.05, release: 0.6, vol: 0.09, attack: 0.02 }); if (g === i) { sfx('touch:guess', { right: true }); await sleep(0.3); answer(i); await sleep(0.7); api.step(); return; }
    await sleep(0.6); wrong(g); await sleep(0.5); answer(i); await sleep(0.5); net.wrong = g; net.fix = true; net.idle = 0; const s = net.x.indexOf(Math.max(...net.x));
    if (!free) { await tune(i, s, 1, () => (key ? 'Hold the up arrow.' : 'Pull the bright thread up.')); await tune(g, s, 0.08, () => (key ? 'Now hold the down arrow.' : 'Now pull this one down.')); }
    const won = () => score(i) > Math.max(...[0, 1, 2].filter((n) => n !== i).map(score)) + 0.1;
    if (!won()) { let beat = 0, done = 0, t = now, k0 = null; await until(() => { const dt = now - t; t = now; if (key !== k0) { k0 = key; net.sel = key ? { n: i, s } : null; api.hint(key ? 'Make the ringed name brightest. Left and right choose a thread.' : 'Pull threads until the ringed name is brightest.'); } beat -= dt; if (beat <= 0) { beat = 0.85; send(0.9); } if (net.hot || (key && (api.held.has('ArrowUp') || api.held.has('ArrowDown')))) net.idle = 0; else net.idle += dt;
      if (net.idle > 9) { W[i][s] = clamp(W[i][s] + dt * 0.22); W[g][s] = clamp(W[g][s] - dt * 0.14); }          // help: the thread that mattered moves by itself
      const ok = won(); if (ok && !net.good) net.flare[i] = 1; net.good = ok; done = ok && !net.hot ? done + dt : 0; return done > 0.4; }); }
    net.flare[i] = 1; tone({ freq: 294, dur: 0.05, release: 0.7, vol: 0.08, attack: 0.02 }); sfx('touch:guess', { right: true }); api.hint(null); await sleep(0.7); net.fix = net.good = false; net.hot = net.over = net.sel = null; net.wrong = -1; api.step(); }

  // ---- the hand
  const palm = { on: false, touching: 0, land: 0, to: 0, rate: 0.4, bpm: 66, want: 66, ph: 0, hum: 0, held: 0, charge: 0, jolt: 0, hush: 0, hushed: 0, can: false, live: false, downAt: 0, taps: [], got: null, light: 0, fan: null, squeeze: 0, print: 1, moved: [] };
  const frameHand = () => { const w = api.w, h = api.h; hand.U.c.value.x = h > w ? 0.09 : 0.04; hand.U.px.value = h > w ? Math.min(h * 0.92, w * 1.4) : Math.min(h * 1.1, w * 1.2); };
  const thought = (t) => { palm.hush = 1; Promise.resolve(api.mind(t)).then(() => { palm.hush = 0; }); };
  function spark(v) { if (!palm.live || palm.got === 'jolt') return; palm.charge += v; if (palm.charge >= 1) { palm.got = 'jolt'; palm.charge = 0; palm.jolt = 1; sfx('touch:jolt'); tone({ freq: 62, dur: 0.05, attack: 0.002, release: 0.5, vol: 0.28 }); return; }
    palm.want = Math.min(84, palm.want + 7); sfx('touch:prick', { n: Math.min(2, Math.ceil(palm.charge / 0.4)) }); }
  function beat() { const v = clamp(palm.land) * palm.touching, up = clamp((palm.bpm - 60) / 90); tone({ freq: 47, dur: 0.05, attack: 0.012, release: 0.17, vol: (0.30 + up * 0.14) * v }); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(palm.bpm > 100 ? 22 : 14); }
  const beat2 = () => tone({ freq: 39, dur: 0.05, attack: 0.02, release: 0.2, vol: 0.16 * clamp(palm.land) * palm.touching });
  function stepPalm(dt) {
    const U = hand.U; palm.land += clamp(palm.to - palm.land, -dt * palm.rate * 3, dt * palm.rate); palm.bpm += (palm.want - palm.bpm) * (1 - Math.exp(-dt * (palm.want > palm.bpm ? 5 : 0.35))); if (palm.got !== 'jolt' && palm.want > 66) palm.want -= dt * 3;
    const was = palm.ph; palm.ph += dt * palm.bpm / 60; const a = was % 1, b = palm.ph % 1; if (palm.touching > 0.05 && ((a < 0.05 && b >= 0.05) || (b < a && b >= 0.05))) beat(); if (palm.touching > 0.05 && a < 0.36 && b >= 0.36) beat2();
    const press = palm.live && ptr.down && palm.got !== 'jolt', long = press && now - palm.downAt > 0.22; if (long) palm.held += dt; else if (!press) palm.held = Math.max(0, palm.held - dt * 2.5);
    const h = long ? clamp((now - palm.downAt - 0.1) / 1.5) : 0; palm.hum += (h - palm.hum) * (1 - Math.exp(-dt * (h > palm.hum ? 3.2 : 2)));
    if (long && !palm.fan) { palm.fan = tone({ freq: 73.4, type: 'triangle', vol: 0.001, attack: 0.2, release: 0.6 }); palm.fan2 = tone({ freq: 110.3, vol: 0.001, attack: 0.2, release: 0.6 }); sfx('touch:fans', { vol: 0.6 }); } if (palm.fan) { palm.fan.set({ vol: 0.13 * palm.hum + 0.0001, freq: 69 + 5 * palm.hum }); palm.fan2.set({ vol: 0.06 * palm.hum + 0.0001 }); if (!press && palm.hum < 0.03) { quit(palm.fan); quit(palm.fan2); palm.fan = null; } }
    palm.charge = Math.max(0, palm.charge - dt * 0.3); palm.jolt = Math.max(0, palm.jolt - dt * 1.7); palm.touching = clamp(palm.touching + (palm.to > 0 ? dt * 1.2 : -dt * 3)); if (palm.can && palm.held > 2.1 && !palm.got) palm.got = 'hum'; if (palm.to <= 0 && palm.land < 0.02) palm.print = Math.max(0, palm.print - dt * 0.11);
    palm.hushed += (palm.hush - palm.hushed) * Math.min(1, dt * 2.5); U.hush.value.set(palm.hushed, api.w < 620 ? 190 : 216); U.land.value = palm.land; U.beat.value = palm.ph; U.hum.value = palm.hum; U.charge.value = clamp(palm.charge); U.jolt.value = calm() ? palm.jolt * 0.45 : palm.jolt; U.squeeze.value = palm.squeeze; U.print.value = palm.to > 0 ? 0 : palm.print; U.light.value = palm.light;
    if (ptr.down && ptr.x >= 0) { const [x, y] = hand.toHand(ptr.x, ptr.y, api.w, api.h); if (palm.fresh) { U.at.value.set(x, y); palm.fresh = false; } else { U.at.value.x += (x - U.at.value.x) * Math.min(1, dt * 9); U.at.value.y += (y - U.at.value.y) * Math.min(1, dt * 9); } }
  }

  // ---- the level
  async function part1() {
    put('all'); floor.self = 0; await sleep(0.9); await follow('halloran', [[-1.8, 3.9], [2.6, 3.8], [2.6, 2.2], [0.9, 0.3, 0.5], [0.4, -1.3]], { first: true });
    api.game('Now this dot.'); await follow('pask', [[2.6, 3.8], [2.6, 2], [-1.6, 1.5], [-2.3, -0.9]]);
    api.game('This dot is late on every second step. Ignore that.'); await follow('tove', [[-3.2, 1.9], [-0.8, 1.7], [-1.9, -0.6], [0.3, -1.6]]); await sleep(0.4);
  }
  const dim = async (to, secs) => { const a = floor.light, t0 = now; await until(() => { const k = clamp((now - t0) / secs); floor.light = mix(a, to, ease(k)); return k >= 1; }); };
  async function part2() {
    mode = 'net'; await dim(0, 0.8); dots.length = 0; put('hall'); await dim(1, 0.3); await ask(0); await ask(2); net.threads = 0.001; api.game('Now the threads guess.'); await sleep(1.6);
    for (const k of [0, 1, 2]) await learn(k, 1.05, k > 0); api.game('Now they guess alone.'); await sleep(0.6); for (const k of Math.random() < 0.5 ? [1, 0, 2] : [0, 2, 1]) await learn(k, 1.3);
    api.hint(null); await sleep(0.5); api.road(null); mode = 'sorted'; await dim(0, 0.7); dots.length = 0; put('all'); await dim(1, 0.3);
    // now nobody has to try
    await Promise.all([walk('halloran', [[0.9, -1.4], [-1.4, 0.4], [1.2, 1.6]], { rate: 1.05 }), sleep(0.8).then(() => walk('pask', [[5, 3.8], [2.6, 3.7], [2.6, 2], [-0.6, -0.8], [2.2, 0.6]], { rate: 1 })), sleep(1.6).then(() => walk('tove', [[-2.4, 2.3], [-2.3, -0.4], [0.2, -0.9]], { rate: 1.05 }))]);
    api.game("That's all the dots for today."); await sleep(0.8);
  }
  async function part3() {
    mode = 'night'; const a = walk('pask', [[2.2, 0.6], [2.6, 2.4], [2.6, 3.7], [5.6, 3.8]]).then(() => sleep(0.4)).then(lift); await sleep(1.9); await Promise.all([a, walk('halloran', [[1.2, 1.6], [2.5, 2.2], [2.6, 3.7], [5.6, 3.9]]).then(async () => { await sleep(0.4); door(0.8); await sleep(0.6); lift(); })]);
    await sleep(3); const t0 = now; until(() => { floor.self = clamp((now - t0) / 14); return floor.self >= 1; });
    await walk('tove', [[0.2, -0.9], [2.2, -0.6, 1.4], [2.3, 1.7, 2.2], [0.4, 0.7], [-0.4, 1.9]], { slow: (p) => 1 + p * 0.35, k: 0.85 }); await sleep(2.8); glide('near', 13);
    await walk('tove', [[-0.4, 1.9], [-1.1, 0.4, 1.3], [-2.1, -0.9], [-2.72, -1.2]], { slow: (p) => 1.35 + p * p * 1.35, k: 1 }); await sleep(2.6);
  }
  async function part4() {
    mode = 'palm'; frameHand(); if (!hand.ready) await until(() => hand.ready, 3); palm.on = true; palm.light = 1; { const t0 = now, a = floor.self; until(() => { floor.self = a * (1 - clamp((now - t0) / 3)); return floor.self <= 0; }); } palm.to = 1.02; palm.rate = 0.34; sfx('touch:palm'); tone({ freq: 55, dur: 1.6, attack: 1.2, release: 2, vol: 0.09 }); dim(0.16, 5); await sleep(1.6); palm.live = true; await sleep(2);
    const jolted = () => palm.got === 'jolt', say = async (id, o = {}) => { const x = api.say(id, { fx: 'metal', ...o }); let d = false; x.done.then(() => { d = true; }); await until(() => d || (id !== 't_jesus' && id !== 't_sorry' && jolted()), 12); if (!d) x.stop(); }, rest = (s) => until(jolted, s);
    await say('t_hey'); await rest(1.3); if (!jolted()) await say('t_cantfeel'); palm.can = true; await rest(1.6); if (!palm.got) { thought('I can feel that.'); await until(() => palm.got, 3.6); if (!palm.got && !ptr.down) { thought('There are fans under his hand. They are mine.'); until(() => palm.got || ptr.down, 2.5).then(() => { if (!palm.got && !ptr.down) api.hint(key ? 'Hold space, or keep still.' : 'Press and hold, or keep still.'); }); } await until(() => palm.got, 11); api.hint(null); await until(() => palm.got || !ptr.down, 4); }
    let ans = palm.got || 'still';
    if (ans === 'hum') { palm.want = 78; await say('t_did'); await rest(0.9); if (!jolted()) await say('t_again'); const from = palm.held; let on = 0, t = now; palm.held = 0; await until(() => { const dt = now - t; t = now; on = ptr.down && palm.hum > 0.25 ? on + dt : Math.max(0, on - dt); return on > 1.3 || jolted(); }, 10); palm.want = 62; if (!jolted()) await say(on > 1.3 ? 't_wonttell' : 't_goodnight'); await rest(from ? 2.2 : 2); }
    if (ans === 'still' && !jolted()) await say('t_goodnight'); await rest(ans === 'still' ? 1.2 : 0.1); if (jolted()) ans = 'jolt'; palm.live = false; sfx('touch:lift-hand');
    if (ans === 'jolt') { palm.want = palm.bpm = 138; const t0 = now; until(() => { palm.squeeze = 1 - clamp((now - t0 - 0.9) / 0.4); return palm.squeeze <= 0; }); say('t_jesus'); await sleep(1.25); palm.to = -0.02; palm.rate = 1.3; await sleep(0.5); put('all'); dim(0.9, 0.5); door(0); say('t_sorry');
      await walk('tove', [[-2.5, -1.1], [-0.6, 0.6], [2.6, 2.4], [2.6, 3.7], [5.6, 3.8]], { rate: 1.75, k: 1.25 }); door(1); await sleep(1.4); }
    else { palm.to = -0.02; palm.rate = 0.22; await sleep(4.2); put('all'); dim(0.55, 3); await walk('tove', [[-2.4, -1], [-0.2, 1.1], [2.6, 2.6], [2.6, 3.7]], { k: 0.7, slow: () => 1.05 }); door(0.5); await sleep(2.2); }
    finish(ans);
  }

  // ---- drawing on top: footmarks, names, threads
  const label = (c, text, x, y, a, size, align = 'left') => { if (a < 0.01) return; c.font = `500 ${size}px "Epoch Mono", monospace`; c.letterSpacing = '0.08em'; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = rgba(look.hi, a); c.fillText(text, x, y); };
  const glowAt = (c, x, y, r, a, hex = look.accent) => { if (a < 0.004 || r < 0.5) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(hex, a)); g.addColorStop(0.35, rgba(hex, a * 0.35)); g.addColorStop(1, rgba(hex, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const disc = (c, x, y, r, a, hex = look.hi) => { c.fillStyle = rgba(hex, clamp(a)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function drawDots(c, w, h) { const life = mode === 'sorted' ? 1.6 : 2.4, L = floor.light;
    const k = Math.min(2, floor.V.s / 90); for (const d of dots) { const a = clamp(1 - d.t / (d.lit ? 5 : life)) ** 1.6 * L; if (a < 0.01) continue; const [x, y] = floor.toScreen(d.x, d.z, w, h), r = (1.5 + d.amp * 2.1) * k; glowAt(c, x, y, r * 6, a * 0.4 * d.v); disc(c, x, y, r * (0.75 + 0.25 * a), a * (0.5 + 0.5 * d.v)); if (d.drag) { const [x2, y2] = floor.toScreen(d.x - d.drag[0] * 0.32, d.z - d.drag[1] * 0.32, w, h); c.strokeStyle = rgba(look.accent, a * 0.7); c.lineWidth = r * 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x2, y2); c.lineTo(x, y); c.stroke(); } } }
  const tag = {}; function drawTags(c, w, h, dt) { for (const who of WHO) { const g = tag[who] ||= { a: 0, x: 0, y: 0 }, k = [...walkers].find((q) => q.who === who), on = k && k.n > 1 && (mode === 'sorted' || (mode === 'night' && who === 'tove' && k.n < 9 && floor.self < 0.6)); g.a += ((on ? 0.85 : 0) - g.a) * Math.min(1, dt * 3.5); const d = dots.findLast((q) => q.who === who); if (d) { const [x, y] = floor.toScreen(d.x, d.z, w, h); if (!g.x) { g.x = x; g.y = y; } g.x += (x - g.x) * Math.min(1, dt * 5); g.y += (y - g.y) * Math.min(1, dt * 5); } const s = w < 620 ? 10 : 12; label(c, nameOf(who, 5), clamp(g.x + 18, 8, w - 150), g.y - 20, g.a * floor.light, s); } }
  function drawNet(c, w, h) { const g = geo(), T = net.threads, A = net.a; if (A < 0.005) return; c.lineCap = 'round';
    if (T > 0.01) for (let n = 0; n < 3; n++) for (let s = 0; s < 3; s++) { const k = W[n][s], sel = (net.hot && net.hot.n === n && net.hot.s === s) || (key && net.fix && net.sel?.n === n && net.sel?.s === s), hov = !net.hot && net.over?.n === n && net.over?.s === s, on = open(n, s), dimmed = net.fix && !on ? (net.only ? 0.22 : 0.3) : 1; let a = (0.13 + 0.55 * k * k) * dimmed * T * A; if (on) a += 0.24; if ((sel || hov || (on && net.only)) && net.fix) a = 0.95; a *= A; const tremble = net.fix && net.idle > 5 && n === net.who && net.x[s] > 0.85 ? Math.sin(now * 34) * 3.2 : 0, buzz = net.shakeOf?.[n * 3 + s] || 0;
      c.strokeStyle = rgba(k > 0.5 || sel ? look.hi : look.accent, clamp(a)); c.lineWidth = 0.7 + k * 1.5 + (sel ? 0.7 : 0); c.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24, [x, y] = thread(n, s, t, g), q = y + Math.sin(t * Math.PI * 3) * Math.sin(now * (40 + k * 50)) * buzz * 4 * (1.2 - k * 0.6) + Math.sin(t * Math.PI) * tremble; i ? c.lineTo(x, q) : c.moveTo(x, q); } c.stroke(); }
    if (net.fix) { const bead = (n, s) => { const [x, y] = thread(n, s, 0.5, g), me = (net.hot?.n === n && net.hot.s === s) || (key && !net.only && net.sel?.n === n && net.sel.s === s); glowAt(c, x, y, 24, 0.5 * A); disc(c, x, y, me ? 7 : key && !net.only ? 3 : 5, A); c.strokeStyle = rgba(look.hi, 0.6 * A); c.lineWidth = 1; c.beginPath(); c.arc(x, y, me ? 13 : (key && !net.only ? 8 : 12) + 2 * Math.sin(now * 4), 0, TAU); c.stroke(); };        // what you can take hold of
      const o = net.only; if (o) { const y = mix(g.y[o.s], g.y[o.n], 0.5) + (1 - o.to) * g.S, x = mix(g.sx + 18, g.nx - 14, 0.5), was = W[o.n][o.s]; c.setLineDash([3, 7]); c.strokeStyle = rgba(look.hi, 0.5 * A); c.lineWidth = 1; W[o.n][o.s] = o.to; c.beginPath(); for (let i = 0; i <= 24; i++) { const [a, b] = thread(o.n, o.s, i / 24, g); i ? c.lineTo(a, b) : c.moveTo(a, b); } c.stroke(); W[o.n][o.s] = was; c.setLineDash([]); c.beginPath(); c.arc(x, y, 9, 0, TAU); c.stroke(); bead(o.n, o.s); } else if (!net.good) for (let n = 0; n < 3; n++) if (live(n)) for (let s = 0; s < 3; s++) if (net.x[s] > 0.6 || (net.hot?.n === n && net.hot.s === s)) bead(n, s); }
    for (const p of net.pulses) { const [x, y] = thread(p.n, p.s, ease(p.t), g), a = clamp(p.v * 1.5) * (net.fix && !live(p.n) ? 0.35 : 1) * A; glowAt(c, x, y, 7 + p.v * 13, a * 0.8); disc(c, x, y, 1 + p.v * 1.8, a); }
    // three senses: how hard, how fast, how even
    const x = g.sx, m = g.sm ? 0.8 : 1.15; c.lineWidth = 1.2; const r = (5 + 12 * net.press) * m; glowAt(c, x, g.y[0], r * 2.4, 0.42 * net.press * A); c.strokeStyle = rgba(look.hi, (0.3 + 0.6 * net.press) * A); c.beginPath(); c.arc(x, g.y[0], 17 * m, 0, TAU); c.stroke(); disc(c, x, g.y[0], r * 0.8, (0.25 + 0.7 * net.press) * A);
    c.strokeStyle = rgba(look.ink, 0.9 * A); c.beginPath(); c.moveTo(x - 20 * m, g.y[1]); c.lineTo(x + 17 * m, g.y[1]); c.stroke(); for (const t of net.ticks) { const d = (now - t) * 26 * m, a = clamp(1 - d / (40 * m)) * A; if (a <= 0) continue; c.strokeStyle = rgba(look.hi, a); c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 17 * m - d, g.y[1] - 8 * m); c.lineTo(x + 17 * m - d, g.y[1] + 8 * m); c.stroke(); }
    { const a = net.tilt, L = 17 * m, dx = Math.cos(a) * L, dy = Math.sin(a) * L; c.strokeStyle = rgba(look.hi, 0.75 * A); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - dx, g.y[2] - dy); c.lineTo(x + dx, g.y[2] + dy); c.stroke(); disc(c, x - dx, g.y[2] - dy, 2.6, 0.9 * A); disc(c, x + dx, g.y[2] + dy, 2.6, 0.9 * A); disc(c, x, g.y[2], 1.6, 0.5 * A, look.accent); }
    ['how hard', 'how fast', 'how uneven'].forEach((q, i) => label(c, q, x, g.y[i] + (g.sm ? 28 : 37), (0.65 + 0.3 * (net.fix && net.x[i] > 0.6)) * A, g.sm ? 11 : 13, 'center'));
    for (let n = 0; n < 3; n++) { const y = g.y[n], v = net.glow[n], f = net.flare[n], hv = net.ask && net.said == null && (net.overName === n || (key && net.sel === n)); glowAt(c, g.nx, y, 16 + v * 34 + f * 34, (0.12 + v * 0.5 + f * 0.4) * A); disc(c, g.nx, y, 2.4 + v * (net.fix ? 13 : 4.5) + f * 2, (0.35 + v * 0.6 + f) * A); if (hv || (net.ask && net.said == null)) { c.strokeStyle = rgba(look.hi, (hv ? 0.95 : 0.4) * A); c.lineWidth = 1; c.beginPath(); c.arc(g.nx, y, 13, 0, TAU); c.stroke(); }
      const q = net.ring?.n === n ? net.ring : null; if (q) { const e = ease(clamp(q.t / 0.45)), a = net.fix ? 0.9 : clamp(1.8 - q.t); c.strokeStyle = rgba(look.hi, a * A * clamp(q.t * 6)); c.lineWidth = 1.5; c.beginPath(); c.arc(g.nx, y, mix(70, 17, e), 0, TAU); c.stroke(); }
      const known = net.ask ? 0.72 : 0.42, a = clamp(known + v * 0.3 + f * 0.5 + (q ? 0.35 : 0) + (hv ? 0.3 : 0)) * (net.fix && !live(n) ? 0.5 : 1); const no = net.miss?.n === n ? clamp(1.9 - net.miss.t) : 0, sh = no && !calm() ? Math.sin(net.miss.t * 38) * 6 * Math.exp(-net.miss.t * 6) : 0; label(c, nameOf(WHO[n], 5), g.nx + 24 + sh, y, a * A, g.sm ? 12 : 15); if (no || (net.fix && n === net.wrong)) { c.strokeStyle = rgba(look.hi, Math.max(no, net.fix ? 0.75 : 0) * A); c.lineWidth = 1.75; c.beginPath(); for (const m of [-1, 1]) { c.moveTo(g.nx - 13 + sh, y + 13 * m); c.lineTo(g.nx + 13 + sh, y - 13 * m); } c.stroke(); } }
  }
  function stepNet(dt) { const goal = mode === 'net' ? 1 : 0; net.a += (goal - net.a) * Math.min(1, dt * 3); if (net.threads) net.threads = Math.min(1, net.threads + dt * 0.9); net.press *= Math.exp(-dt * 4.2); net.tiltTo *= Math.exp(-dt * 1.4); net.tilt += (net.tiltTo - net.tilt) * Math.min(1, dt * 14); const Z = net.shakeOf ||= new Float32Array(9); for (let i = 0; i < 9; i++) Z[i] *= Math.exp(-dt * 4); for (let i = 0; i < 3; i++) { net.flare[i] *= Math.exp(-dt * 2.6); net.glow[i] += ((net.fix ? clamp(score(i) / 1.7) : 0) - net.glow[i]) * (1 - Math.exp(-dt * (net.fix ? 9 : 1.1))); }
    for (let i = net.pulses.length - 1; i >= 0; i--) { const p = net.pulses[i]; p.t += dt * 1.9; Z[p.n * 3 + p.s] = Math.max(Z[p.n * 3 + p.s], p.v * 0.6); if (p.t >= 1) { net.glow[p.n] = clamp(net.glow[p.n] + p.v * (net.fix ? 0.06 : 0.22)); net.pulses.splice(i, 1); } } if (net.ring) net.ring.t += dt; if (net.miss) net.miss.t += dt;
    if (net.fix && key && net.sel?.n != null && open(net.sel.n, net.sel.s)) { const v = (api.held.has('ArrowUp') ? 1 : 0) - (api.held.has('ArrowDown') ? 1 : 0); if (v) setW(net.sel, W[net.sel.n][net.sel.s] + v * dt * 0.85); } }
  function setW(q, v) { const a = W[q.n][q.s], b = clamp(v); W[q.n][q.s] = b; if (Math.floor(a * 9) !== Math.floor(b * 9)) pluck(b); net.shakeOf[q.n * 3 + q.s] = Math.max(net.shakeOf[q.n * 3 + q.s], 0.35); }
  const dragTo = (y) => { const q = net.hot, g = geo(), f = 4 * q.t * (1 - q.t); setW(q, 1 - (y - q.off - mix(g.y[q.s], g.y[q.n], q.t)) / (g.S * Math.max(0.45, f))); };

  // ---- hands on it
  api.on('move', (e) => { key = false; finger = e.touch; ptr.on = true; const d = Math.hypot(e.x - ptr.x, e.y - ptr.y); ptr.x = e.x; ptr.y = e.y; if (mode === 'net') { if (net.hot) dragTo(e.y); else { net.over = nearest(e.x, e.y); net.overName = net.ask ? onName(e.x, e.y) : -1; stage.g2.style.cursor = net.over || net.overName >= 0 ? 'grab' : ''; } }
    if (mode === 'palm' && ptr.down && !ptr.key) { const m = palm.moved; m.push([now, d]); while (m.length && now - m[0][0] > 0.12) m.shift(); if (m.reduce((a, q) => a + q[1], 0) > Math.min(api.w, api.h) * 0.42 && !palm.slam) { palm.slam = true; spark(0.75); } } });
  api.on('down', (e) => { key = false; finger = e.touch; ptr.key = false; Object.assign(ptr, { x: e.x, y: e.y, on: true, down: true }); if (mode === 'net') { if (net.fix) { net.hot = nearest(e.x, e.y); if (net.hot) { const [, y] = thread(net.hot.n, net.hot.s, net.hot.t); net.hot.off = e.y - y; pluck(W[net.hot.n][net.hot.s]); } } else if (net.ask && net.said == null) { const n = onName(e.x, e.y); if (n >= 0) net.said = n; } } pressPalm(); });
  api.on('up', () => { ptr.down = false; if (net.hot) { pluck(W[net.hot.n][net.hot.s], 'touch:taut'); net.shakeOf[net.hot.n * 3 + net.hot.s] = 1; net.hot = null; } releasePalm(); });
  const pressPalm = () => { if (mode !== 'palm') return; palm.downAt = now; palm.fresh = false; hand.U.at.value.set(...hand.toHand(ptr.x, ptr.y, api.w, api.h)); palm.slam = false; palm.moved.length = 0; }, releasePalm = () => { if (mode === 'palm' && palm.live && palm.downAt && now - palm.downAt < 0.17) spark(0.42); palm.downAt = 0; };
  api.on('key', ({ key: k }) => { key = true; const step = k === 'ArrowRight' || k === 'Tab' ? 1 : k === 'ArrowLeft' ? -1 : 0, act = k === ' ' || k === 'Enter';
    if (mode === 'net') { if (net.ask && net.said == null) { const s = step || (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0); if (s) net.sel = ((typeof net.sel === 'number' ? net.sel : s > 0 ? -1 : 0) + s + 3) % 3; if ('123'.includes(k)) net.said = +k - 1; if (act && typeof net.sel === 'number') net.said = net.sel; } else if (net.fix && net.only) net.sel = net.only; else if (net.fix) { const L = [net.who, net.wrong].flatMap((n) => [0, 1, 2].filter((s) => net.x[s] > 0.6 || (net.sel?.n === n && net.sel.s === s)).map((s) => ({ n, s }))), i = L.findIndex((q) => q.n === net.sel?.n && q.s === net.sel?.s); if (step || i < 0) { net.sel = L[(Math.max(i, 0) + (step || 0) + L.length) % L.length]; pluck(W[net.sel.n][net.sel.s]); } } }
    if (mode === 'palm' && act) { ptr.down = ptr.key = true; ptr.x = api.w / 2; ptr.y = api.h * 0.55; pressPalm(); } });
  api.on('keyup', ({ key: k }) => { if ((k === ' ' || k === 'Enter') && ptr.key) { ptr.down = ptr.key = false; releasePalm(); } });

  return {
    start(opts = {}) { return new Promise((res) => { finish = (answer) => { if (over) return; over = true; res({ answer, fx: { ...ENDS[answer] } }); }; quad = createQuad(); floor = createFloor({ renderer: stage.renderer, quad, look }); hand = createHand({ renderer: stage.renderer, quad, look }); put('all'); api.setView(view);
      (async () => { const from = opts.from || 0; if (from < 2) api.road([3, 2, 3, 3], from ? 3 : 0); if (from < 1) await part1(); if (from < 2) await part2(); if (from < 3) await part3(); else { put('near'); floor.self = 1; } await part4(); })(); }); },
    update(dt) { if (!floor || over) return; dt *= api.speed || 1; now += dt;
      for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (!w) continue; w.left -= dt; if (w.left <= 0 || w.test?.()) { waits.splice(i, 1); w.r(); } }
      for (const w of [...walkers]) { if (w.hold?.()) continue; w.wait -= dt; if (w.pre && w.wait <= w.pre.at) drag(w); if (w.wait <= 0) stepOn(w); }
      for (const d of dots) d.t += dt; while (dots.length && dots[0].t > 6) dots.shift();
      if (move) { move.t += dt / move.secs; const k = ease(clamp(move.t)), to = frame(move.to), V = floor.V; for (const q in to) V[q] = q === 's' ? move.from.s * (to.s / move.from.s) ** k : mix(move.from[q], to[q], k); if (move.t >= 1) move = null; }
      if (key && mode !== 'net') { const v = dt * 420, H = api.held; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => H.has(k))) { if (!ptr.on) { ptr.on = true; ptr.x = api.w / 2; ptr.y = api.h / 2; } ptr.x = clamp(ptr.x + v * (H.has('ArrowRight') - H.has('ArrowLeft')), 0, api.w); ptr.y = clamp(ptr.y + v * (H.has('ArrowDown') - H.has('ArrowUp')), 0, api.h); } }
      if (ptr.on) { const [x, z] = floor.toWorld(ptr.x, ptr.y, api.w, api.h), F = floor.focus, k = Math.min(1, dt * 12); F.x += (x - F.x) * k; F.z += (z - F.z) * k; F.k += ((mode === 'palm' ? 0 : 1) - F.k) * Math.min(1, dt * 4); }
      stepNet(dt); if (palm.on) stepPalm(dt); last = dt; },
    draw(c, w, h) { if (!floor) return; drawGuide(c, w, h, last); if (mode !== 'palm' || palm.to <= 0) drawDots(c, w, h); drawTags(c, w, h, last); drawNet(c, w, h); if (ptr.on && mode !== 'palm' && mode !== 'net') { c.strokeStyle = rgba(look.accent, ptr.down ? 0.5 : 0.22); c.lineWidth = 1; c.beginPath(); c.arc(ptr.x, ptr.y, ptr.down ? 15 : 18, 0, TAU); c.stroke(); } },
    resize() { if (!floor) return; if (!move) put(place); frameHand(); },
    destroy() { over = true; waits.length = 0; walkers.clear(); tones.forEach((t) => t.stop?.()); tones.clear(); stage.g2.style.cursor = ''; api.setView(null); floor?.dispose(); hand?.dispose(); quad?.dispose(); floor = hand = null; },
    solve(k = 0) { finish?.(['hum', 'still', 'jolt'][k % 3]); },
    dbg: { palm, net, guide, walkers, W, geo, thread, dots, onName, get mode() { return mode; }, get now() { return now; }, floor: () => floor },
  };
};
