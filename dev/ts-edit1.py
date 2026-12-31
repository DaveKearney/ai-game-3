import re
p='src/games/touch.js'; s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)>=1,(a[:90]); assert n is None or s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
# frame: room for the line at the top and the marks at the bottom
r("return tall ? { cx: 0, cz: 0.8, s: Math.min(w / 8.1, h / 13.2), rot: Math.PI / 2 } : { cx: 0, cz: 0.8, s: Math.min(w / 12.5, h / 8.3), rot: 0 };","return tall ? { cx: 0, cz: 0.8, s: Math.min(w / 8.1, h / 14.4), rot: Math.PI / 2 } : { cx: 0, cz: 1.18, s: Math.min(w / 12.5, h / 9.7), rot: 0 };")
# walking: a walker can be made to wait
r("function walk(who, pts, { rate = 1, k = 1, slow = () => 1, step } = {})","function walk(who, pts, { rate = 1, k = 1, slow = () => 1, step, hold } = {})")
r("walkers.add({ who, g, P, rate, k, slow, step, r,","walkers.add({ who, g, P, rate, k, slow, step, hold, r,")
r("w.n++; w.d = d; w.wait = gap;","w.n++; w.d = d; w.wait = w.gap = gap;")
r("for (const w of [...walkers]) { w.wait -= dt;","for (const w of [...walkers]) { if (w.hold?.()) continue; w.wait -= dt;")
# following
a=s.index("  // ---- following the dots"); b=s.index("  // ---- the threads\n")
s=s[:a]+"""  // ---- following the dots. The whole way is laid out as faint points, the next one wears a ring that closes as the foot comes down. Be there and it fills; if not, it stays hollow.
  const guide = { who: null, pts: [], hit: [], n: 0, k: 0, want: 0, named: 0, t: 0 }; let finger = matchMedia('(pointer: coarse)').matches;
  const footfalls = (g, P) => { const out = []; let d = 0, i = 0, n = 0; for (;;) { const s = P.seg[i], t = clamp((d - s.at) / s.l), ux = (s.b[0] - s.a[0]) / s.l, uz = (s.b[1] - s.a[1]) / s.l, o = (n % 2 ? -1 : 1) * 0.1; out.push({ x: mix(s.a[0], s.b[0], t) - uz * o, z: mix(s.a[1], s.b[1], t) + ux * o }); if (d >= P.L - 1e-3 || out.length > 99) return out; d += g.len; if (d >= s.at + s.l - 0.12) { d = s.at + s.l; if (i < P.seg.length - 1) i++; } n++; } };
  const nearTo = (q) => { if (!ptr.on || !q) return false; const [x, y] = floor.toScreen(q.x, q.z, api.w, api.h); return Math.hypot(x - ptr.x, y - ptr.y) < Math.max(62, floor.V.s); };
  async function follow(who, pts, { first = false, rate = 1 } = {}) {
    Object.assign(guide, { who, pts: footfalls(GAIT[who], pathOf(pts)), hit: [], n: 0, want: 1, k: 0, named: 0 }); let go = false, good = 0; if (first) api.hint('Follow this dot.');
    const w = walk(who, pts, { rate, hold: () => !go, step: (q) => { const ok = nearTo(q); guide.hit[q.n] = ok; guide.n = q.n + 1; if (!ok) return; dots[dots.length - 1].lit = 1; good++; if (good === 4) api.hint(null); sfx('touch:follow', { n: good }); tone({ freq: 520 + (good % 5) * 60, dur: 0.02, release: 0.12, vol: 0.035 }); } });
    await until(() => nearTo(guide.pts[0]), ptr.on || first ? 4 : 2.5); if (!nearTo(guide.pts[0])) { api.hint(finger ? 'Touch the ring.' : key ? 'Go to the ring. Arrow keys.' : 'Move to the ring.'); await until(() => nearTo(guide.pts[0]), 6); } if (!first) api.hint(null); go = true; await w; api.hint(null);
    if (good < guide.pts.length / 2 && ptr.on && rate === 1) { await sleep(0.7); guide.want = 0; await sleep(0.4); api.hint('Once more, slower.'); await follow(who, pts, { rate: 0.68 }); return; }
    guide.named = 1; api.step(); tone({ freq: 294, dur: 0.05, release: 0.7, vol: 0.08, attack: 0.02 }); sfx('touch:guess', { right: true }); await sleep(1.7); guide.want = 0; await sleep(0.5);
  }
  function drawGuide(c, w, h, dt) { guide.k += (guide.want - guide.k) * Math.min(1, dt * 5); const K = guide.k * floor.light; if (K < 0.01 || mode !== 'floor') return; const at = guide.pts.map((q) => floor.toScreen(q.x, q.z, w, h)), z = clamp(floor.V.s / 75, 0.8, 1.6);
    for (let i = 0; i < at.length; i++) { const [x, y] = at[i], hit = guide.hit[i]; if (i < guide.n) { if (hit) { if (i && guide.hit[i - 1]) { c.strokeStyle = rgba(look.accent, 0.55 * K); c.lineWidth = 1.5; c.beginPath(); c.moveTo(...at[i - 1]); c.lineTo(x, y); c.stroke(); } disc(c, x, y, 2.8 * z, K * 0.95); } else { c.strokeStyle = rgba(look.hi, 0.4 * K); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 3 * z, 0, TAU); c.stroke(); } } else if (i > guide.n) disc(c, x, y, 1.6 * z, K * (i === at.length - 1 ? 0.75 : 0.42)); }
    if (guide.n < at.length) { const [x, y] = at[guide.n], q = [...walkers].find((v) => v.who === guide.who), wait = !q || q.hold?.() ? 0.5 + 0.2 * Math.sin(now * 4) : clamp(q.wait / (q.gap || 0.5)); glowAt(c, x, y, 26 * z, 0.4 * K); disc(c, x, y, 2.6 * z, K); c.strokeStyle = rgba(look.hi, 0.9 * K); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, (8 + 20 * wait) * z, 0, TAU); c.stroke(); }
    if (guide.named) { guide.t = guide.named === 1 ? 0 : guide.t + dt; guide.named = 2; const [x, y] = at[at.length - 1], size = w < 620 ? 12 : 15; label(c, nameOf(guide.who, 5), clamp(x + 18, 8, w - size * 13), y - 22, K * clamp(guide.t * 3), size); glowAt(c, x, y, 40, 0.5 * K * clamp(1.4 - guide.t)); } }

"""+s[b:]
# names
r("tilt: 0, tiltTo: 0, press: 0,","tilt: 0, tiltTo: 0, press: 0, only: null, miss: null,")
r("live = (n) => net.fix && (n === net.who || n === net.wrong),","live = (n) => net.fix && (n === net.who || n === net.wrong), open = (n, s) => net.fix && (net.only ? net.only.n === n && net.only.s === s : live(n)),")
r("let best = null, m = g.sm ? 46 : 40;","let best = null, m = net.only ? 80 : g.sm ? 46 : 40;")
r("{ if (!live(n)) continue; for (let s = 0; s < 3; s++) for (let i = 1; i < 16; i++) {","for (let s = 0; s < 3; s++) { if (!open(n, s)) continue; for (let i = 1; i < 16; i++) {")
a=s.index("  async function ask(i) {"); b=s.index("  // ---- the hand\n")
s=s[:a]+"""  const wrong = (n) => { net.miss = { n, t: 0 }; tone({ freq: 156, dur: 0.06, release: 0.5, vol: 0.1, attack: 0.01 }); sfx('touch:guess', { right: false }); };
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
    if (!won()) { let beat = 0, done = 0, t = now, k0 = null; await until(() => { const dt = now - t; t = now; if (key !== k0) { k0 = key; net.sel = key ? { n: i, s } : null; api.hint(key ? 'Make the ringed name brightest. Arrow keys.' : 'Pull threads until the ringed name is brightest.'); } beat -= dt; if (beat <= 0) { beat = 0.85; send(0.9); } if (net.hot || (key && (api.held.has('ArrowUp') || api.held.has('ArrowDown')))) net.idle = 0; else net.idle += dt;
      if (net.idle > 9) { W[i][s] = clamp(W[i][s] + dt * 0.22); W[g][s] = clamp(W[g][s] - dt * 0.14); }          // help: the thread that mattered moves by itself
      const ok = won(); if (ok && !net.good) net.flare[i] = 1; net.good = ok; done = ok && !net.hot ? done + dt : 0; return done > 0.4; }); }
    net.flare[i] = 1; tone({ freq: 294, dur: 0.05, release: 0.7, vol: 0.08, attack: 0.02 }); sfx('touch:guess', { right: true }); api.hint(null); await sleep(0.7); net.fix = net.good = false; net.hot = net.over = net.sel = null; net.wrong = -1; api.step(); }

"""+s[b:]
# parts
a=s.index("    put('all'); await sleep(0.9); floor.self = 0;"); b=s.index("  const dim = async")
s=s[:a]+"""    put('all'); floor.self = 0; await sleep(0.9); await follow('halloran', [[-1.8, 3.9], [2.6, 3.8], [2.6, 2.2], [0.9, 0.3, 0.5], [0.4, -1.3]], { first: true });
    api.game('Now this dot.'); await follow('pask', [[5.4, 3.7], [2.6, 3.8], [2.6, 2], [-1.6, 1.5], [-2.3, -0.9]]);
    api.game('This dot is late on every second step. Ignore that.'); await follow('tove', [[-3.2, 1.9], [-0.8, 1.7], [-1.9, -0.6], [0.3, -1.6]]); await sleep(0.4);
  }
"""+s[b:]
a=s.index("await dim(0, 0.8); trail.length = 0;"); b=s.index("    api.hint(null); mode = 'sorted';")
s=s[:a]+"""await dim(0, 0.8); dots.length = 0; put('hall'); await dim(1, 0.3); await ask(0); await ask(2); net.threads = 0.001; api.game('Now the threads guess.'); await sleep(1.6);
    for (const k of [0, 1, 2]) await learn(k, 1.05, k === 2); api.game('Now they guess alone.'); await sleep(0.6); for (const k of Math.random() < 0.5 ? [1, 0, 2] : [0, 2, 1]) await learn(k, 1.3);
"""+s[b:]
r("api.hint(null); mode = 'sorted'; await","api.hint(null); await sleep(0.5); api.road(null); mode = 'sorted'; await")
r("if (from < 1) await part1();","if (from < 2) api.road([3, 2, 3, 3], from ? 3 : 0); if (from < 1) await part1();")
# quicker to the hint on the hand
r("await until(() => palm.got, 5); if (!palm.got && !ptr.down) { thought('There","await until(() => palm.got, 3.6); if (!palm.got && !ptr.down) { thought('There")
# drawing
a=s.index(" if (trail.length > 1 && mode === 'floor')"); b=s.index("    const k = Math.min(2, floor.V.s / 90); for (const d of dots)")
s=s[:a]+"\n"+s[b:]
r("on = live(n), dimmed = net.fix && !on ? 0.3 : 1;","on = open(n, s), dimmed = net.fix && !on ? (net.only ? 0.22 : 0.3) : 1;")
r("if ((sel || hov) && net.fix) a = 0.95; a *= A;","if ((sel || hov || (on && net.only)) && net.fix) a = 0.95; a *= A;")
r("    for (const p of net.pulses) { const [x, y] = thread(","""    if (net.fix) { const bead = (n, s) => { const [x, y] = thread(n, s, 0.5, g), me = net.hot?.n === n && net.hot.s === s; glowAt(c, x, y, 24, 0.5 * A); disc(c, x, y, me ? 6 : 5, A); c.strokeStyle = rgba(look.hi, 0.6 * A); c.lineWidth = 1; c.beginPath(); c.arc(x, y, me ? 11 : 12 + 2 * Math.sin(now * 4), 0, TAU); c.stroke(); };        // what you can take hold of
      const o = net.only; if (o) { const y = mix(g.y[o.s], g.y[o.n], 0.5) + (1 - o.to) * g.S, x = mix(g.sx + 18, g.nx - 14, 0.5), was = W[o.n][o.s]; c.setLineDash([3, 7]); c.strokeStyle = rgba(look.hi, 0.5 * A); c.lineWidth = 1; W[o.n][o.s] = o.to; c.beginPath(); for (let i = 0; i <= 24; i++) { const [a, b] = thread(o.n, o.s, i / 24, g); i ? c.lineTo(a, b) : c.moveTo(a, b); } c.stroke(); W[o.n][o.s] = was; c.setLineDash([]); c.beginPath(); c.arc(x, y, 9, 0, TAU); c.stroke(); bead(o.n, o.s); } else if (!net.good) for (let n = 0; n < 3; n++) if (live(n)) for (let s = 0; s < 3; s++) if (net.x[s] > 0.6 || (net.hot?.n === n && net.hot.s === s)) bead(n, s); }
    for (const p of net.pulses) { const [x, y] = thread(""")
r("g.y[i] + (g.sm ? 27 : 36), (0.5 + 0.35","g.y[i] + (g.sm ? 28 : 37), (0.65 + 0.3"); r("* A, g.sm ? 9 : 11, 'center')","* A, g.sm ? 11 : 13, 'center')")
r("disc(c, g.nx, y, 2.4 + v * 4.5 + f * 2,","disc(c, g.nx, y, 2.4 + v * (net.fix ? 13 : 4.5) + f * 2,")
r("if (hv) { c.strokeStyle = rgba(look.hi, 0.7 * A);","if (hv || (net.ask && net.said == null)) { c.strokeStyle = rgba(look.hi, (hv ? 0.95 : 0.4) * A);")
r("clamp(score(i) / 1.15) * 0.75","clamp(score(i) / 1.7)")
r("label(c, nameOf(WHO[n], 5), g.nx + 24, y, a * A, g.sm ? 10 : 13);","const no = net.miss?.n === n ? clamp(1.9 - net.miss.t) : 0, sh = no && !calm() ? Math.sin(net.miss.t * 38) * 6 * Math.exp(-net.miss.t * 6) : 0; label(c, nameOf(WHO[n], 5), g.nx + 24 + sh, y, a * A, g.sm ? 12 : 15);")
r("if (net.fix && n === net.wrong) { c.strokeStyle = rgba(look.accent, 0.7 * A); c.lineWidth = 1; c.beginPath(); c.moveTo(g.nx - 9, y + 9); c.lineTo(g.nx + 9, y - 9); c.stroke(); }","if (no || (net.fix && n === net.wrong)) { c.strokeStyle = rgba(look.hi, Math.max(no, net.fix ? 0.75 : 0) * A); c.lineWidth = 1.75; c.beginPath(); for (const m of [-1, 1]) { c.moveTo(g.nx - 9 + sh, y + 9 * m); c.lineTo(g.nx + 9 + sh, y - 9 * m); } c.stroke(); }")
r("if (net.ring) net.ring.t += dt;","if (net.ring) net.ring.t += dt; if (net.miss) net.miss.t += dt;")
r("if (net.fix && key && net.sel?.n != null)","if (net.fix && key && net.sel?.n != null && open(net.sel.n, net.sel.s))")
r("} else if (net.fix) { const L =","} else if (net.fix && net.only) net.sel = net.only; else if (net.fix) { const L =")
# hands
r("api.on('move', (e) => { key = false;","api.on('move', (e) => { key = false; finger = e.touch;"); r("api.on('down', (e) => { key = false;","api.on('down', (e) => { key = false; finger = e.touch;")
r("draw(c, w, h) { if (!floor) return;","draw(c, w, h) { if (!floor) return; drawGuide(c, w, h, last);")
r("dbg: { palm, net,","dbg: { palm, net, guide, walkers,")
open(p,'w').write(s)
