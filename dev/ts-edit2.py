p='src/games/touch.js'; s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:110]); s=s.replace(a,b)
r("disc(c, x, y, 1.6 * z, K * (i === at.length - 1 ? 0.75 : 0.42))","disc(c, x, y, (i === at.length - 1 ? 2.6 : 1.8) * z, K * (i === at.length - 1 ? 0.9 : 0.62))")
r("for (const m of [-1, 1]) { c.moveTo(g.nx - 9 + sh, y + 9 * m); c.lineTo(g.nx + 9 + sh, y - 9 * m); }","for (const m of [-1, 1]) { c.moveTo(g.nx - 13 + sh, y + 13 * m); c.lineTo(g.nx + 13 + sh, y - 13 * m); }")
open(p,'w').write(s)
p='src/games/sonar.js'; s=open(p).read()
# ---- learn
a=s.index("    aim(first); V.jump(); phaseOn.ping = () => { n++; };"); b=s.index("    // they stop. They look at the thing that is looking")
s=s[:a]+"""    let pw = 0; aim(first); V.jump(); phaseOn.ping = (p) => { n++; pw = Math.max(pw, p); }; const tap = touch ? 'Tap.' : 'Press, or space.', again = touch ? 'Tap again.' : 'Press again.';
    // one press, one more piece of the room
    const press = async (text, max) => { const a = n, t0 = T; hint(text); await until(() => n > a || T - t0 > max); if (n === a) ping(0); hint(null); await wait(0.5); api.step(); };
    api.road([3, 1, 2, 2]); await wait(1); limit = 3.9; await press(tap, 1e9); wait(0.4).then(() => tag(V3(3.98, 1.5, -2.98), 'a corner', { life: 4 })); await wait(1.9); limit = 5.4; await press(again, 14); spots = [{ ...base, a: [1.3, 0.9, -2.35] }, spots[1], spots[2]]; wait(0.7).then(() => tag(V3(1.55, 0.8, -2.0), 'a table', { life: 4 })); await wait(2.4);
    limit = 0; V.figs.forEach((f) => { f.on = true; f.mute = true; }); await press(again, 14); spots = [base, spots[1], spots[2]]; await wait(3.4);
    // hold: the ring round your finger closes
    { const t0 = T; pw = 0; hint('Hold until the ring closes, then let go.'); await until(() => pw > 0.72 || T - t0 > 22); if (pw <= 0.72) ping(1); hint(null); await wait(0.6); api.step(); await wait(1.6); }
    // one of them at a time: drag them into the ring and keep them there
    const [fh, fp] = V.figs; V.figs.forEach((f) => { f.mute = false; f.lock = 0; f.seen = 0; }); for (const [f, text] of [[fp, 'the sitting one'], [fh, 'the standing one']]) { target = f; f.lock = 0; const t0 = T; if (f === fp) { pask.look(0.95, -0.05); f.stir = T + 1.3; wait(1.2).then(() => pask.look(0, 0.05)); } let inside = null; await until(() => { const k = wanted(f.b.heartAt, 0.21) > 0.12; if (k !== inside) { inside = k; hint(k ? 'Keep them there.' : keyed ? `Put ${text} in the ring. Arrow keys.` : `Drag ${text} into the ring.`); } if (T - t0 > 20) { const q = V.project(f.b.heartAt, {}); u = clamp(u + (q.x - stage.w / 2) / stage.w * 0.05, -1, 1); v = clamp(v - (q.y - stage.h * 0.48) / stage.h * 0.05, -1, 1); } return f.seen || T - t0 > 36; }); f.seen = 1; f.lock = 1; hint(null); sfx('clue', { vol: 1.6 }); api.step(); f.hit = targetAt = T; await wait(2.2); } target = null;
    // the same two, from the other lights
    canSwitch = true; for (const i of [1, 2]) { want = i; const t0 = T, say = () => (touch ? `Touch the light marked ${i + 1}.` : `Press ${i + 1}, or click the light marked ${i + 1}.`); hint(say()); await until(() => r === i || T - t0 > 16); goto(i); want = -1; hint(null); await wait(0.5); api.step(); await wait(i === 1 ? 2.6 : 2.2); } api.road(null); await wait(0.6);
"""+s[b:]
r("    const [fh, fp] = V.figs, you = {","    const you = {")
r("let slow = false, limit = 0,","let target = null, targetAt = -9, want = -1, slow = false, limit = 0,")
r("let V, T = 0,","let hands = { x: 0, y: 0 }, pickAt = 0, V, T = 0,")
# only the one you are asked for counts
r("if (f.on && !f.mute) { const w = wanted(f.b.heartAt, 0.21);","if (f.on && !f.mute && (!target || f === target)) { const w = wanted(f.b.heartAt, 0.21);")
# ---- night: things not made out yet are a small swarm of sparks; from this light, in the direction of them
r("  // ---- a person's heart: only while","""  // what there is to be made out from here. Not sharp yet: a swarm that draws together as you catch it
  const there = (k) => CLUES[k].from.includes(r) && !N.clues.includes(k) && (k !== 'phone' || rung || ringing), swarms = {};
  function swarm(ctx, dt, M) { if (part !== 'night') return; const n0 = pings > 0 && phase === 'watch' && T - lookOn > 1.6 ? 1 : 0; for (const k in CLUES) { const z = swarms[k] ||= { a: 0, lit: 0 }; z.a += ((n0 && there(k) ? 1 : 0) - z.a) * Math.min(1, dt * 2.5); if (z.a < 0.02) continue; const p = k === 'tool' ? tpos : CLUES[k].at, q = edge(p), res = N.res[k] || 0, w = q.out ? 0 : wanted(p, 0.24) > 0.05 ? 1 : 0; z.lit += (w - z.lit) * Math.min(1, dt * 6); const R = q.out ? 5 : 7 + 19 * (1 - res), slow = still() ? 0.25 : 1; for (let i = 0; i < 9; i++) { const g = i * 2.4 + T * (0.5 + (i % 3) * 0.3) * slow * (i % 2 ? 1 : -1), e = R * (0.45 + 0.55 * Math.sin(i * 5.1 + T * 0.9 * slow)); ctx.fillStyle = hx(z.lit > 0.5 ? look.hi : look.accent, M * z.a * (q.out ? 0.5 : 0.5 + 0.4 * z.lit)); ctx.fillRect(q.x + Math.cos(g) * e - 1, q.y + Math.sin(g) * e - 1, 2, 2); } } }
  let lookOn = 0;
  // ---- a person's heart: only while""")
r("r = i; u = v = 0; sfx('switch'","r = i; u = v = 0; lookOn = T; sfx('switch'")
r("wait(3).then(() => { if (!pings) hint(touch ? 'Tap.' : 'Press, or space.'); });","wait(2).then(() => { if (!pings) hint(touch ? 'Tap.' : 'Press, or space.'); });")
a=s.index("wait(17).then(() => { if (phase === 'watch' && used"); b=s.index("wait(44).then(async () =>")
s=s[:a]+"""guide(t0); """+s[b:]
r("  let rung = 0, orbit = 0,","""  // one line at a time, and only while it is needed
  async function guide(t0) { const on = () => phase === 'watch' && !over, left = () => Object.keys(CLUES).some(there), any = () => N.clues.length; await wait(3.4); if (!on()) return; if (!any()) { hint(keyed ? 'Arrow keys: bring the sparks to the middle. Then space.' : touch ? 'Drag the sparks to the middle. Then tap.' : 'Drag the sparks to the middle. Then press.'); await until(() => !on() || any() || T - t0 > 26); if (!on()) return; hint(null); }
    await until(() => !on() || !left() || T - t0 > 24); if (!on()) return; await wait(1); const seen = () => used.filter(Boolean).length; if (!on() || seen() > 2) return; hint(touch ? 'More of them can be seen from the other lights. Touch one.' : 'More of them can be seen from lights 1, 2 and 3.'); await until(() => !on() || seen() > 2 || T - t0 > 42); if (on()) hint(null); }
  let rung = 0, orbit = 0,""")
r("(N.clues.length >= 6 && T - t0 > 60) || (N.clues.length >= 5 && T - t0 > 78) || (N.clues.length >= 3 && T - t0 > 96) || T - t0 > 114","(N.clues.length >= 6 && T - t0 > 42) || (N.clues.length >= 5 && T - t0 > 66) || (N.clues.length >= 3 && T - t0 > 88) || T - t0 > 104")
# ---- read: four sides, marked on the floor; hold to choose
r("hint(keyed ? 'Left and right go round him. Every side is different.' : 'Drag round him. Every side is different.');","hint(keyed ? 'Go round him. Left and right.' : 'Drag to go round him.');")
a=s.index("phaseOn.ping = () => { if (!aligned) return; if (four"); b=s.index("await until(() => pick || (T - readAt > 48")
s=s[:a]+"""phaseOn.ping = null; onHold = () => { if (aligned && four.filter((q) => q.met).length > 1) pick = aligned; };
    until(() => pick || phase !== 'read' || four.filter((q) => q.met).length > 2 || T - readAt > 14).then(() => { if (phase === 'read' && !pick) hint(keyed ? 'Stop at the one you believe. Hold space.' : 'Stop at the one you believe. Press and hold.'); }); """+s[b:]
r("orbit = pick.az; settled = pick;","orbit = pick.az; settled = pick; onHold = null; charging = -1;")
r("let centre = null, readAt = 0, settled = null;","let centre = null, readAt = 0, settled = null, onHold = null;")
r("    // the middle of your attention\n","""    if (phase === 'read' && centre) { const fl = clamp((T - readAt - 1.4) / 1.2) * M; for (let i = 0; i < 48; i++) { const g = i / 48 * TAU, q = V.project(V3(centre.x + Math.sin(g) * 0.95, 0.02, centre.z + Math.cos(g) * 0.95), {}); if (!q.front) continue; ctx.fillStyle = hx(look.accent, 0.3 * fl * (settled ? 0.4 : 1)); ctx.fillRect(q.x - 0.75, q.y - 0.75, 1.5, 1.5); }
      for (const z of four) { const q = V.project(V3(centre.x + Math.sin(z.az) * 0.95, 0.02, centre.z + Math.cos(z.az) * 0.95), {}), on = z === aligned || z === settled; if (!q.front || (settled && !on)) continue; dot(q.x, q.y, on ? 22 : 11, fl * (z.met ? 0.6 : 0.25)); ctx.strokeStyle = ctx.fillStyle = hx(look.hi, fl * (z.met || on ? 0.95 : 0.7)); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(q.x, q.y, on ? 5 : 3.6, 0, TAU); z.met ? ctx.fill() : ctx.stroke(); } }
    swarm(ctx, 1 / 60, M);
    // holding: a ring closes round your finger
    if (charging >= 0 && !acts && T - charging > 0.16 && (phase !== 'read' || (aligned && four.filter((q) => q.met).length > 1))) { const k = clamp((T - charging - 0.18) / 1.1), x = down ? hands.x : w / 2, y = down ? hands.y : h * 0.48, R = touch ? 46 : 26; ctx.lineWidth = 1; ctx.strokeStyle = hx(look.accent, 0.35 * M); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = hx(look.hi, 0.95 * M); ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); if (k >= 1) dot(x, y, R * 1.6, 0.25 * M); }
    // the one to keep in the middle, and how nearly you have them
    if (target || T - targetAt < 1) { const R = Math.min(w, h) * 0.17, done = !target || target.seen, a = M * (done ? clamp(1 - (T - targetAt)) : 1), k = done ? 1 : target.lock, x = w / 2, y = h * 0.48; ctx.lineWidth = 1; ctx.strokeStyle = hx(look.accent, 0.5 * a); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = hx(look.hi, 0.95 * a); ctx.beginPath(); ctx.arc(x, y, R + (done ? 14 * (1 - a) : 0), -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
      if (!done) { const q = V.project(target.b.heartAt, {}), d = Math.hypot(q.x - x, q.y - y); if (q.front && d > R * 0.8) { const g = Math.atan2(y - q.y, x - q.x); dot(q.x, q.y, 16, 0.5 * a); ctx.setLineDash([2, 7]); ctx.lineWidth = 1.2; ctx.strokeStyle = hx(look.hi, 0.6 * a); ctx.beginPath(); ctx.moveTo(q.x + Math.cos(g) * 14, q.y + Math.sin(g) * 14); ctx.lineTo(x - Math.cos(g) * R, y - Math.sin(g) * R); ctx.stroke(); ctx.setLineDash([]); } } }
    // the middle of your attention
""")
r("if (phase !== 'read' && !acts && !spotsFixed) { const R = Math.min(w, h) * 0.17, a = M * (down?.drag || moved > 0 ? 0.3 : 0.1);","if (phase !== 'read' && !acts && !spotsFixed && !target) { const R = Math.min(w, h) * 0.17, a = M * (down?.drag || moved > 0 ? 0.6 : part === 'night' ? 0.35 : 0.1);")
# the light you are asked for
r("ctx.fillStyle = hx(look.hi, M); ctx.fillRect(q.x - 1, q.y - 1, 2, 2); if (canSwitch) {","ctx.fillStyle = hx(look.hi, M); ctx.fillRect(q.x - 1, q.y - 1, 2, 2); if (i === want) { const z = (T * 0.8) % 1; ctx.strokeStyle = hx(look.hi, M * (1 - z)); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(q.x, q.y, 8 + 26 * z, 0, TAU); ctx.stroke(); } if (canSwitch) {")
r("ctx.font = font(11); ctx.textAlign = 'center'; ctx.fillStyle = hx(on ? look.hi : look.accent, M * (on ? 0.7 : 0.55));","ctx.font = font(14); ctx.textAlign = 'center'; ctx.fillStyle = hx(on || i === want ? look.hi : look.accent, M * (on || i === want ? 0.9 : 0.7));")
# ---- act: the time you have, in the lights themselves
r("hot = reach?.k === k ? reach.n : 0, a = clamp((T - actAt - 0.8) * 0.8) * M,","hot = reach?.k === k ? reach.n : 0, a = clamp((T - actAt - 0.8) * 0.8) * M * (hot ? 1 : 1 - 0.72 * clamp((T - actAt - 5) / 19)),")
# input
r("api.on('down', (e) => { if (down || over) return;","api.on('down', (e) => { if (down || over) return; hands.x = e.x; hands.y = e.y;")
r("api.on('move', (e) => { keyed = false;","api.on('move', (e) => { keyed = false; if (!down || e.id === down.id) { hands.x = e.x; hands.y = e.y; }")
r("reaching(dt); const ch =","reaching(dt); if (onHold && charging >= 0 && T - charging > 1.25) { charging = -1; onHold(); } const ch =")
r("wait(9).then(() => phase === 'act' && !reach && hint(null)); ","")
r("get dbg() { return { V, N,","get dbg() { return { target, want, hands, four, there, clues: CLUES, tpos, orbit, V, N,")
s=s.replace("let hands = { x: 0, y: 0 }, pickAt = 0, V,","const hands = { x: 0, y: 0 }; let V,")
open(p,'w').write(s)
