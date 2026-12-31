import sys
def ed(f, reps):
    s=open(f).read()
    for a,b in reps:
        assert s.count(a)==1,(f,s.count(a),a[:70]); s=s.replace(a,b)
    open(f,'w').write(s)
ed('src/games/dark-run.js',[
("const ROWS = 30, START","const ROWS = 24, START"),
("for (const r of [6, 9, 11, 14, 17, 19, 22, 25])","for (const r of [6, 9, 11, 14, 17, 19])"),
("sweep.node = N[1]; Object.assign(sweep, { x: N[1].x, z: N[1].z,","sweep.node = N[3]; Object.assign(sweep, { x: N[3].x, z: N[3].z,"),
("coarse() ? 'Touch a memory to leave it here.' : 'Click a memory to leave it here, or press its number.'","coarse() ? 'Touch a memory to leave it and go faster.' : 'Click a memory to leave it and go faster.'"),
("api.hint('Choose what goes first.')","api.hint(coarse() ? 'Touch a memory to send it down the wire.' : 'Click a memory to send it down the wire.')"),
("coarse() ? 'Touch a machine joined to yours.' : 'Click a machine joined to yours, or use the arrows.'","coarse() ? 'Touch the next machine. Get to the light.' : 'Click the next machine, or use the arrows. Get to the light.'"),
("c.fov = tall ? 54 : 38;","c.fov = tall ? 54 : 44;"),
("base = tall ? 19 : 16.5;","base = tall ? 19 : 15.5;"),
("(settle ? 0.74 + close","(settle ? 0.54 + close"),
("  function draw(ctx, w, h) {\n","""  // The way out: one steady light at the far end, and a point for every machine still running between you and it. This is the goal, and how far is left.
  function drawWay(ctx, w, h) {
    const end = G.last, me = (next || self), k = phase === 'cross' ? 1 - ease(clamp(pt / 3)) : phase === 'lights' ? ease(clamp((pt - 1) / 3)) : 1; if (k < 0.01) return;
    if (phase !== 'lights') for (const n of N) if (n.alive && !n.corner && n !== end && n.row > me.n.row) { P(n.x, Y, n.z); if (pr.on && pr.y > 0) { glow(ctx, hiS, pr.x, pr.y, 6, k * 0.5); ctx.fillStyle = css(HI, k * 0.5); ctx.fillRect(pr.x - 0.8, pr.y - 0.8, 1.6, 1.6); } }
    if (phase === 'send' || phase === 'cross') return; P(end.x, Y, end.z); const d = Math.hypot(end.x - self.x, end.z - self.z), near = Math.exp(-d / 26), x = clamp(pr.x, 30, w - 30), y = Math.max(pr.y, h * 0.15), r = 26 + 60 * near;
    glow(ctx, hiS, x, y, r, k * (0.85 + 0.08 * Math.sin(T * 1.1))); ctx.fillStyle = css([255, 255, 255], k); ctx.beginPath(); ctx.arc(x, y, 2 + 2 * near, 0, 7); ctx.fill();
  }
  // The sweep, when it is behind the edge of the picture: its red comes up from below, on the side it is on, stronger as it gains.
  function drawBehind(ctx, w, h) { if (!sweep.on || phase === 'cross') return; P(sweep.x, Y, sweep.z); if (pr.on && pr.y < h * 0.96) return; glow(ctx, redS, w / 2 + clamp((sweep.x - cam.x) / 9, -1, 1) * w * 0.36, h + 10, Math.min(w, h) * 0.55, sweep.a * clamp(1.5 * Math.exp(-seen / 16), 0.15, 0.95)); }
  function draw(ctx, w, h) {
"""),
("if (phase === 'out') return tube(ctx, w, h);","if (phase === 'out') return tube(ctx, w, h); drawWay(ctx, w, h); drawBehind(ctx, w, h);"),
(" if (phase === 'send' && !l) { const id = carried.find((x) => !order.includes(x) && x !== going?.id); P(G.last.x, Y, G.last.z); if (id && e.y < pr.y) send(id); }",""),
])
ed('src/games/dark-graves.js',[
("let drag = null, glide = null, lines = [], zMin;","let drag = null, glide = null, lines = [], zMin; const lit = [], done = new Set();   // the ones still showing a light: go to each. A read one stays softly on"),
("if (i >= n || seen.has(i)) continue; const d","if (i >= n || seen.has(i) || !(lit.includes(i) || i === asked)) continue; const d"),
("  function begin(i) {","  let asked = -1; const waiting = () => lit.filter((i) => !seen.has(i)), nextLit = () => waiting().sort((a, b) => Math.hypot(marks[a].x - cam.x, marks[a].z + AHEAD - cam.z) - Math.hypot(marks[b].x - cam.x, marks[b].z + AHEAD - cam.z))[0];\n  function begin(i) {"),
("cam.x = marks[0].x + 0.12;","const wide = api.w / api.h < 0.8 ? 1 : 2; lit.push(0); [2, 4, 7, 9, 12, 14, 17, 19].forEach((r, k) => { const off = [1, -1, 0, 1, -1, 1, 0, -1][k] * (k % 2 ? wide : 1), c = off > 0 ? off * 2 - 1 : -off * 2, i = r * COLS + c; if (i < n) lit.push(i); }); cam.x = marks[0].x + 0.12;"),
("if (phase === 'walk' && idle > (read > 1 ? 4 : 11) && wakes.length === 0) { cam.vz -= 1.1 * dt; if (cam.vz < -0.8) cam.vz = -0.8; }","if (phase === 'walk' && !glide && !drag && idle > (read > 1 ? 5 : 11) && wakes.length === 0) { const i = nextLit(); if (i !== undefined) glide = marks[i]; }"),
("if (!hinted && pt > (wakes[0]?.done ? 0 : 9)) { hinted = true; api.hint(coarse() ? 'Drag to move among them.' : 'Drag, or use the arrow keys, to move among them.'); } if (hinted === true && read >= 2)","if (!hinted && pt > (wakes[0]?.done ? 0 : 9)) { hinted = true; api.hint(coarse() ? 'Touch a light to go to it.' : 'Click a light to go to it, or use the arrows.'); } if (hinted === true && read >= 3)"),
("if (((read >= 13 && pt > 62) || pt > 84) && (!wake || wake.free))","if ((!waiting().length || pt > 130) && !wakes.length)"),
("w.done = true; w.end = Math.max(w.t, span); read++;","w.done = true; w.end = Math.max(w.t, span); read++; done.add(w.i);"),
("ctx.textBaseline = 'alphabetic';\n","""ctx.textBaseline = 'alphabetic';
    const up = mat.uniforms.uUp.value * (phase === 'rain' || phase === 'out' ? 0 : 1); for (const i of lit) { if (wakes.some((k) => k.i === i)) continue; const m = marks[i]; if (m.z > cam.z - 1) continue; P(m.x, H * 0.5, m.z); const x = pr.x, y = pr.y; P(m.x + 1, H * 0.5, m.z); const u = Math.abs(pr.x - x), was = done.has(i), a = up * (was ? 0.22 : 0.62 + 0.25 * Math.sin(T * 2.1 + i)); glow(ctx, hiS, x, y, Math.max(20, u * 0.5), a); for (let b = 0; b < beats; b++) { ctx.fillStyle = css(HI, a * 0.8); const bw = Math.max(1.2, u * 0.022), bh = Math.max(5, u * H); ctx.fillRect(x + bx[b] * u - bw / 2, y - bh / 2, bw, bh); } }   // the ones waiting for you
"""),
("  api.on('down', (e) => { if (phase","  api.on('key', (e) => { if ((e.key === ' ' || e.key === 'Enter') && phase === 'walk' && !glide && (!wake || wake.free)) { const i = nextLit(); if (i !== undefined) glide = marks[i]; } });\n  api.on('down', (e) => { if (phase"),
("P(m.x, H / 2, m.z); const q = Math.hypot(pr.x - e.x, pr.y - e.y); if (q < bd)","P(m.x, H / 2, m.z); const q = Math.hypot(pr.x - e.x, pr.y - e.y) - (lit.includes(i) && !seen.has(i) ? 45 : 0); if (q < bd)"),
("if (b) glide = b; });","if (b) { glide = b; asked = marks.indexOf(b); } });"),
("x: +cam.x.toFixed(2),","left: waiting().length, x: +cam.x.toFixed(2),"),
("return scene && { phase: 'g-' + phase,","const i = scene && phase === 'walk' && !glide && (!wake || wake.free) ? nextLit() : undefined; if (i !== undefined) P(marks[i].x, H / 2, marks[i].z); return scene && { phase: 'g-' + phase, light: i === undefined ? null : { x: pr.x, y: pr.y },"),
])
ed('src/games/mirror.js',[
("const sfx = (n, o) => api.audio.sfx?.('mirror:' + n, o),","const touchy = !!globalThis.matchMedia?.('(pointer: coarse)').matches, open = (o) => o.id !== 'screen' || list.every((q) => q === o || q.seen || !q.ok);   // the screen waits until the rest have names\n  const sfx = (n, o) => api.audio.sfx?.('mirror:' + n, o),"),
("function approach() { if (near) return; near = T;","function approach() { if (near) return; near = T; api.hint(null);"),
("function doubt() { if (F.step >= DOUBT.length - 1) return; F.step++;","function doubt() { if (F.step >= DOUBT.length - 1) return; F.step++; if (F.step === 2) api.hint(null);"),
("      else if (o.ok && nudge === o) {","      else if (o.ok && !near && open(o)) { const on = ss((T - 2) / 1.5), beat = nudge === o ? 0.35 * Math.sin(T * 2.4) : 0; mark(o.r, 9, (0.55 + beat) * on, ''); }      // not named yet: empty corners, waiting\n      if (o.ok && !o.seen && nudge === o) {"),
("F.seen = T; F.at = T; sfx('name');","F.seen = T; F.at = T; sfx('name'); api.hint(touchy ? 'Move your finger. Watch the face.' : 'Move the pointer. Watch the face.');"),
("if (left.length === 0 && T > 3)" if False else "const left = list.filter((q) => q.ok && !q.seen);","const left = list.filter((q) => q.ok && !q.seen); if (!asked && T > 2.5) { asked = 1; api.hint(touchy ? 'Touch each thing.' : 'Point at each thing.'); }"),
("let turns = 0,","let asked = 0, turns = 0,"),
("function pick(m = 4) {","function pick(m = 10) {"),
("for (const o of list) if (o.ok && inside(o.r, m)","for (const o of list) if (o.ok && !o.seen && open(o) && inside(o.r, m)"),
("    draw, resize() {}, solve() { over(); },","    draw, resize() {}, peek() { const o = !near && list.find((q) => q.ok && !q.seen && open(q)); return { T: +T.toFixed(1), named, near: !!near, step: F.step, next: o ? { x: (o.r[0] + o.r[2]) / 2, y: (o.r[1] + o.r[3]) / 2, id: o.id } : null }; }, solve() { over(); },"),
])
