// BIT (level 0). Black, and one point of light. A bit is on or off, and pulses can carry something.
// Sounds. The notes themselves are api.audio.tone; these are quiet layers laid over them, all optional:
//   bit:warm   a pulse was matched: a breath of warmth, very soft, under half a second
//   bit:cut    a pulse was missed: a tiny cold cut, dry, no tail
//   bit:tick   the clock under the five-bit messages, barely there
//   bit:letter five bits have become a letter: small, glassy, final
//   bit:tap    one tap of the player's own rhythm: a felt note, close and private
//   bit:far    the same tap, from a long way off (the runs before this one)
//   bit:dead   the light was pressed when it should not have been: everything stops
import * as THREE from 'three'; import { toTimes, times as timesOf, tap } from '../rhythm.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const FONT = '"Epoch Mono", monospace';

// The point. The same one opens the game and is the middle of everything in REACH. Drawn by itself on black, with a dither so that the glow never bands.
export function createPoint() {
  const u = { uPos: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uH: { value: 1 }, uL: { value: 0 }, uR: { value: 2.3 }, uHalo: { value: 1 }, uWarm: { value: 0 }, uCold: { value: 0 }, uT: { value: 0 }, uMax: { value: 400 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform vec2 uPos;uniform float uDpr,uH,uL,uR,uHalo,uWarm,uCold,uT,uMax;
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec2 d=vec2(gl_FragCoord.x/uDpr,uH-gl_FragCoord.y/uDpr)-uPos; float r=length(d);
        if(uL<=.0005||r>uMax) discard;
        float a=atan(d.y,d.x), live=1.+.035*sin(a*3.+uT*.7)*sin(a*2.-uT*.43+1.);
        float s=.8+max(0.,uR-3.)*.62, core=1.-smoothstep(uR-s,uR+s,r), q=max(0.,r-uR*.6)*live;
        float near=exp(-q/(uR*1.15)), mid=exp(-q/(uR*4.2+7.*uHalo)), far=pow(1.+q/(uR*3.+15.*uHalo),-2.);
        vec3 bone=vec3(1.,.975,.93), warm=vec3(1.,.72,.42), deep=vec3(.95,.44,.2), cold=vec3(.74,.86,1.);
        vec3 c=bone*(core*1.7+near*.75)+mix(bone*.9,warm,uWarm)*mid*.34*uHalo+mix(bone*.75,deep,uWarm)*far*.17*uHalo;
        c=mix(c,cold*(core*1.6+near*.35),uCold); float w=1.-smoothstep(uMax*.35,uMax,r);
        c=1.-exp(-c*uL*1.25); c*=w*w; float n=hash(gl_FragCoord.xy+fract(uT)*61.)+hash(gl_FragCoord.yx+17.+fract(uT)*43.)-1.;
        gl_FragColor=vec4(max(vec3(0.),c+n/255.*step(.0012,c)),1.); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = 20;
  return { mesh, u, place(stage, x, y) { u.uPos.value.set(x, y); u.uDpr.value = stage.dpr; u.uH.value = stage.h; u.uT.value = stage.t % 1000; }, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}
// a small soft glow for the 2D canvas
export function glowSprite(r, g, b, n = 96) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), h = n / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i + 0.5 - h, j + 0.5 - h) / h, k = (j * n + i) * 4, a = d >= 1 ? 0 : (0.75 * Math.exp(-d * 9) + 0.25 * Math.exp(-d * 3.2)) * (1 - d) ** 1.5; im.data[k] = r; im.data[k + 1] = g; im.data[k + 2] = b; im.data[k + 3] = a * 255 + Math.random() * (a > 0.002 ? 1 : 0); }
  x.putImageData(im, 0, 0); return c;
}
// Taps at exact times. hand = the gaps between taps, so n gaps are n + 1 taps.

export default (api) => {
  const { audio, look } = api, tone = (o) => audio.tone(o), sfx = (n, o) => audio.sfx('bit:' + n, o);
  const point = createPoint(), P = point.u, scene = new THREE.Scene(), view = { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), key: 'bit' }; scene.add(point.mesh);
  const amber = glowSprite(255, 205, 150), bone = glowSprite(255, 246, 232);
  let stage = '', beg = null, isAgain = false, pads = [];
  let dead = false, finish, t = 0, waits = [];
  const wait = (s) => new Promise((r) => { waits.push({ at: t + s / api.speed, r }); }), until = (f, max = Infinity) => new Promise((r) => { waits.push({ f, at: t + max, r }); });
  // ---- the light. on = what it wants to be, lvl = what it is
  const L = { on: 0, lvl: 0, ember: 0, warm: 0, grace: 0, cold: 0, flare: 0, r: 2.3, halo: 1, swell: 0, black: 0, dx: 0, dy: 0, k: 1 };
  let hum = null; const note = (v) => { if (v && !hum) hum = [tone({ freq: 220, vol: 0.1, attack: 0.015, release: 0.12 }), tone({ freq: 440, vol: 0.028, attack: 0.03, release: 0.16 })]; else if (!v && hum) { hum.forEach((h) => h.stop()); hum = null; } };
  const light = (v) => { L.on = v; note(v > 0.4); };
  function warm(n = 0) { L.flare = 1; L.grace = Math.min(1, L.grace + 0.07); sfx('warm'); tone({ freq: 330 * [1, 1.125, 1.25, 1.5][n % 4], dur: 0.05, vol: 0.055, attack: 0.03, release: 0.9, hall: 0.3 }); }
  function cut() { L.cold = 1; L.black = 0.34; L.flare = 0; L.grace = Math.max(0, L.grace - 0.1); note(0); sfx('cut', { vol: 1.8 }); tone({ freq: 74, dur: 0.05, vol: 0.13, attack: 0.004, release: 0.1, room: 0 }); }
  // ---- the hand
  let down = false, downAt = 0, onDown = null, onUp = null, px = -1e4, py = -1e4; let seenAt = 0, lost = 0; const now = () => performance.now() / 1000 - lost, DEAF = /^(Shift|Alt|Control|Meta|Tab|CapsLock|Fn|F\d+|AltGraph|Unidentified|.*(Lock|Volume.*|Media.*))$/, keys = new Set();
  const press = () => { if (down || dead) return; down = true; downAt = now(); onDown?.(downAt); }, release = () => { if (!down || dead) return; down = false; onUp?.(now() - downAt); };
  api.on('down', (e) => { px = e.x; py = e.y; press(); }); api.on('up', (e) => { if (e.lost) keys.clear(); if (!keys.size) release(); }); api.on('move', (e) => { px = e.x; py = e.y; });
  api.on('key', (e) => { if (DEAF.test(e.key)) return; keys.add(e.code); press(); }); api.on('keyup', (e) => { if (keys.delete(e.code) && !keys.size) release(); });
  // ---- the lane: ones and noughts on their way, all the same distance apart. It runs from right to left through the light, and the light is where you press. A dot is a 1: press. An empty ring is a 0: do not.
  // bars are the ones, cells are all of them. s: 0 coming, 2 done, 3 missed. All times are in seconds from the start of the phrase.
  const lane = { bars: [], cells: [], k: 0, want: 0, now: 0, rate: 0, stuck: false, wrong: 0 }, EARLY = 0.24, LATE = 0.28, DOT = 0.2, CELL = 0.62;
  const pace = () => { const v = Math.min(170, (api.w / 2 - 16) / 2.1); return { v, far: Math.min(api.w / 2 - 12, v * 2.6) }; };
  // ---- five bits
  const row = { k: 0, want: 0, bits: [], shown: [], got: [], head: -1, sum: 0, sumWant: 0, big: '', bigK: 0, bigWant: 0, word: '', wordK: 0, wordWant: 0 }, WEIGHT = [16, 8, 4, 2, 1];
  // ---- the player's own rhythm: beads on a line
  const beads = { at: [], lit: [], x: 0, k: 0, want: 0, back: [0, 0, 0, 0, 0, 0], line: 0 };

  // One: match it.
  async function match(n, again) {
    onUp = null; stage = 'match';
    for (let i = 0; i < n; i++) {
      await wait([1.7, 1.5][i] ?? 1);
      if (down) { cut(); await until(() => !down); await wait(0.9); }
      onDown = null; light(1);
      { // it waits for you
        api.hint(null); const t0 = t; await until(() => down, again ? 5 : 2.5); if (!down && !again) api.hint('Press any key, or touch the screen.'); if (!again) await until(() => down);
        if (down) { warm(i); const h = t; await until(() => !down, 2.4); if (t - h < 0.25) await wait(0.25); step(); } light(0); api.hint(null); if (again && i === 0 && t - t0 < 0.1) await wait(0.3);
      }
      onDown = () => { if (!L.on) cut(); };                         // pressing in the dark
    }
    onDown = null; stage = ''; api.hint(null);
  }
  // Two: on or off, and nothing in between. bits: a string of 1 and 0. A phrase with a mistake in it comes round again, a little slower.
  async function ride(bits, { goes = 3, first = false, hint = null, onCell, mine = false } = {}) {
    for (let go = 0; go < goes; go++) {
      const { v, far } = pace(), list = [...bits]; Object.assign(lane, { cells: list.map((x, k) => ({ a: k * CELL, one: x === '1', s: 0, hit: false })), now: -far / v - 0.15, rate: [1, 0.85, 0.72][go] ?? 0.72, want: 1, wrong: 0, why: null, first: first && go === 0, onCell }); lane.bars = lane.cells.filter((x) => x.one).map((x) => ({ a: x.a, b: x.a + DOT, s: 0, cell: x }));
      await until(() => !down); api.hint(hint); stage = 'lane'; let n = 0; onUp = null;
      onDown = () => { const b = lane.bars.filter((x) => x.s === 0 && lane.now > x.a - EARLY && lane.now < x.a + LATE)[0]; if (b) { b.s = 2; L.tap = 1; if (mine) { tapNote(0, 1); L.flare = 0.6; } else { tone({ freq: 220, dur: 0.1, vol: 0.1, attack: 0.01, release: 0.14 }); warm(n++); } return; }
        const z = lane.cells.find((x) => !x.one && Math.abs(lane.now - x.a) < CELL / 2); const soon = lane.bars.find((x) => x.s === 0 && lane.now <= x.a - EARLY && lane.now > x.a - 0.5); if (z && !z.hit) { z.hit = true; lane.wrong++; } lane.why ||= soon ? 'Too early.' : z ? 'That was a 0. Wait.' : null; cut(); };
      await until(() => lane.now > (list.length - 1) * CELL + 0.5); onDown = null; stage = '';
      const ok = !lane.wrong; if (ok || go === goes - 1) { api.hint(null); await wait(0.35); return ok; } api.hint(lane.why ? `${lane.why} Again.` : 'Again.'); hint = null; await wait(1.5);
    }
  }
  function laneStep(dt) {
    if (stage !== 'lane') { if (lane.rate) lane.now += dt * lane.rate; return; }
    const f = lane.bars[0]; let to = lane.now + dt * lane.rate; lane.stuck = !!(lane.first && f.s === 0 && to >= f.a); if (lane.stuck) to = f.a; lane.now = to;      // the very first one stops at the light and waits
    for (const b of lane.bars) if (b.s === 0 && !lane.stuck && lane.now > b.a + LATE) { b.s = 3; lane.wrong++; lane.why ||= 'Too late.'; cut(); }
    L.on = lane.bars.some((b) => b.s === 0 && lane.now >= b.a && lane.now < b.b) ? 0.36 : 0;
    lane.cells.forEach((x, i) => { if (!x.s && lane.now > x.a + CELL / 2) { x.s = 1; lane.onCell?.(i, x.one ? lane.bars.find((b) => b.cell === x).s === 2 : !x.hit); } });
  }
  const step = () => api.step();   // the marks at the bottom are drawn by kit.js
  // Three: five of them turn out to be a letter.
  const code = (ch) => { const v = ch.charCodeAt(0) - 64; return WEIGHT.map((w) => (v & w ? 1 : 0)); };
  async function five(bits, o) { Object.assign(row, { bits, shown: [0, 0, 0, 0, 0], got: [null, null, null, null, null], want: 1, sumWant: 0, bigWant: 0, sum: 0 }); await ride(bits.join(''), { goes: 2, ...o, onCell: (k, ok) => { if (k === 0) { row.shown = [0, 0, 0, 0, 0]; row.got = [null, null, null, null, null]; } row.shown[k] = 1; row.got[k] = ok; sfx('tick', { vol: 1.6 }); } }); }
  async function letter(ch, i) {
    await wait(0.4); await five(code(ch), { hint: i === 0 ? 'Five of them make a letter.' : null });
    await wait(0.2); row.sumWant = 1; await wait(i === 0 ? 2.6 : 1); row.big = ch; row.bigWant = 1; sfx('letter', { vol: 2.2, semi: [-5, -3, 2][i] }); L.flare = 1; await wait(i === 0 ? 1.5 : 1);
    row.want = 0; row.sumWant = 0; await wait(0.35); row.word += ch; step(); row.bigWant = 0; await wait(0.3);
  }
  // Your own.
  const tapNote = (when, vol, far) => tap(api, { when, vol, dull: far ? 1 : 0 });   // the sound of it is in rhythm.js, because it comes back in other levels
  async function play(times, f) { const a = now(); let i = 0; await until(() => { while (i < times.length && now() - a >= times[i] - 0.004) f(i++); return i >= times.length; }); }
  // Your initials, in the same five-bit letters. Every 1 in them is a tap, and those taps are the rhythm the rest of the game remembers. Four to eight taps: a pair with only two or three is said twice.
  const ALL = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const sign = { got: '', k: 0, want: 0, keys: 0, keysWant: 0, now: -1 };
  const board = () => { const cols = api.w < 760 ? 7 : 13, d = Math.min(52, (api.w - 28) / cols), top = cy() + (api.h < 520 ? 56 : 96), dy = Math.min(d, (api.h - 52 - top) / Math.ceil(26 / cols)); return { d, dy, at: (i) => { const r = Math.floor(i / cols), n = Math.min(cols, 26 - r * cols); return [api.w / 2 + (i % cols - (n - 1) / 2) * d, top + (r + 0.5) * dy]; } }; };
  const over = (x, y) => { const b = board(); return ALL.findIndex((_, i) => { const [u, v] = b.at(i); return Math.abs(x - u) < b.d / 2 && Math.abs(y - v) < b.dy / 2; }); };
  const put = (ch) => { if (stage !== 'sign' || sign.got.length >= 2) return; sign.got += ch; sign.t = t; L.flare = 0.4; sfx('letter', { vol: 1.4 }); };
  api.on('down', (e) => { const i = over(e.x, e.y); if (stage === 'sign' && i >= 0) put(ALL[i]); }); api.on('key', (e) => { if (stage !== 'sign') return; if (e.key === 'Backspace') sign.got = sign.got.slice(0, -1); else if (/^[a-z]$/i.test(e.key)) put(e.key.toUpperCase()); });
  function handOf(two) { const b = [...two].flatMap(code), one = [...b, ...b].map((x, i) => (x ? i : -1)).filter((i) => i >= 0), n = one.length / 2; return one.slice(0, n < 4 ? n * 2 : n).map((x, i, a) => (i ? Math.min(1650, (x - a[i - 1]) * 230) : 0)).slice(1); }
  async function initials() {
    await until(() => !down); lane.want = 0; Object.assign(sign, { got: '', want: 1, keysWant: 1, now: -1 }); L.ember = 0.8; await wait(0.5); stage = 'sign'; api.hint('Now choose your two initials.');
    await until(() => sign.got.length === 2 && t - sign.t > 1); stage = ''; sign.keysWant = 0; L.ember = 0; await until(() => !down, 1); await wait(0.5);
    for (let i = 0; i < 2; i++) { sign.now = i; await five(code(sign.got[i]), { hint: i ? null : 'Send them.', mine: true }); step(); await wait(0.4); row.want = 0; await wait(0.3); } sign.now = -1; lane.want = 0; await wait(0.7);
    // and once more, all of it, by itself, from further back
    const hand = handOf(sign.got), times = toTimes(hand); beads.at = [...times]; beads.lit = times.map(() => 0); beads.x = times[times.length - 1] / 2; beads.want = 1; for (let k = 0; k < 3; k++) times.forEach((x) => tapNote(x + k * 0.21, 0.2 / (1 + k * 1.3), true)); beads.echo = now(); beads.times = times; await wait(times[times.length - 1] + 2.2); beads.want = 0; sign.want = 0; await wait(0.9); beads.echo = 0; return hand;
  }
  // Five: don't.
  async function dont(hand) {
    let pressed = false, on = false; stage = 'dont'; api.game('Do not press.'); await until(() => !down); await wait(0.5); const D = 12.4, t0 = t, times = toTimes(hand), span = times[times.length - 1];
    const pad = pads = [110, 164.8, 220, 277.2, 329.6].map((f, i) => tone({ freq: f, vol: 0.0002, attack: 0.1, release: 0.03, pan: (i - 2) * 0.12, room: 0, hall: 0 }));
    onDown = () => { if (on) pressed = true; }; let nudge = 0; beg = (dt) => {
      const x = t - t0, up = ease(x / 8.6), near = clamp(1 - Math.hypot(px - api.w / 2, py - cy()) / (Math.min(api.w, api.h) * 0.42)); on = x > 0.7; nudge += (near - nudge) * (1 - Math.exp(-dt * 5));
      let ask = 0; for (const s0 of [4.2, 4.2 + span + 1.7]) if (s0 + span < D - 0.5) for (const s of times) { const y = x - s0 - s; if (y > 0) ask = Math.max(ask, Math.exp(-y * 5) * Math.min(1, y * 14)); }
      L.lvl = clamp(x * 0.8) * (0.55 + 0.75 * up + 0.35 * nudge); L.swell = up * (0.86 + 0.1 * Math.sin(x * 1.35)) + 0.22 * nudge + 0.2 * ask * up; const l = Math.hypot(px - api.w / 2, py - cy()) || 1; L.dx += (((px - api.w / 2) / l) * nudge * 13 - L.dx) * dt * 4; L.dy += (((py - cy()) / l) * nudge * 13 - L.dy) * dt * 4;
      if ((beg.n = (beg.n || 0) + 1) % 4 === 0) pad.forEach((p, i) => p.set({ vol: 0.05 * clamp(x / 3 - i * 0.55) * (0.6 + 0.5 * up + 0.4 * ask) / (1 + i * 0.25), freq: [110, 164.8, 220, 277.2, 329.6][i] * (1 + 0.012 * nudge) }));
    };
    await until(() => pressed, D); onDown = null;
    if (pressed) { beg = null; pad.forEach((p) => p.stop()); Object.assign(L, { on: 0, lvl: 0, swell: 0, warm: 0, grace: 0, flare: 0, k: 0 }); audio.amb?.('void', 0); sfx('dead'); await wait(3.4); audio.amb?.('void', 0.3); }
    else { beg = null; L.out = 1; pad.forEach((p, i) => { p.set({ vol: 0.012 }); }); await wait(1.1); pad.forEach((p) => p.stop()); await wait(1.3); }
    return pressed;
  }
  // Again. It is the same, and then it is not waiting for you.
  async function again() {
    await match(2, true); await ride('1', { first: true, goes: 1 }); lane.want = 0; onDown = onUp = null; await wait(1.5); const times = timesOf(api.store); beads.at = [...times]; beads.lit = times.map(() => 0); beads.want = 1;
    times.forEach((s) => tapNote(s, 0.9)); await play(times, (i) => { L.tap = 1; beads.lit[i] = 1.2; }); await wait(1.8); for (let k = 0; k < 3; k++) times.forEach((s) => tapNote(s + k * 0.21, 0.2 / (1 + k * 1.3), true)); beads.echo = now(); beads.times = times;
    await wait(times[times.length - 1] + 2.4); beads.want = 0; await wait(1);
  }
  async function script(part, from) {
    if (part === 'again') { await again(); return { fx: {} }; }
    const at = { lane: 2, letters: 6, own: 9, dont: 11 }[from] || 0; api.road([2, 4, 3, 2], at);
    if (at < 2) await match(2);
    if (at < 6) { await wait(0.4); for (const [p, o] of [['1', { first: true, hint: 'Press when it reaches the light.' }], ['101', { hint: '1 is on: press. 0 is off: wait.' }], ['1101'], ['10010']]) { await ride(p, o); step(); } }
    if (at < 9) { await wait(0.5); row.wordWant = 1; await wait(1.2); for (let i = 0; i < 3; i++) await letter('YOU'[i], i); lane.want = 0; await wait(2); row.wordWant = 0; await wait(1.2); }
    const hand = at < 11 ? await initials() : [420, 210, 900, 420];
    await wait(0.6); api.road(null); const pressed = await dont(hand); return { hand, pressed, sign: sign.got, fx: { will: pressed ? 0.8 : -0.8 } };
  }

  const cy = () => api.h * 0.46, ap = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
  const text = (c, s, x, y, size, col, a) => { if (a < 0.01) return; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.font = `${size}px ${FONT}`; c.fillText(s, x, y); };
  const glow = (c, im, x, y, r, a) => { if (a < 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(im, x - r, y - r, r * 2, r * 2); };
  return {
    start({ part = 'first', from } = {})   /* from: 'lane', 'own', 'letters' and 'dont' are for dev pages */ { api.setView(view); isAgain = part === 'again'; return new Promise((r) => { finish = r; script(part, from).then((x) => { if (!dead) r(x); }); }); },
    update(dt) {
      const real = performance.now() / 1000; if (seenAt && real - seenAt > 0.4) lost += real - seenAt - dt; seenAt = real;   // the menu was open: that time did not happen
      t += dt; for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w && ((w.f && w.f()) || t >= w.at)) { waits.splice(i, 1); w.r(); } }
      laneStep(dt); const on = L.on > 0.4;
      if (beg) beg(dt); else { L.black = Math.max(0, L.black - dt); const want = L.black > 0 ? 0 : Math.max(L.on, L.ember * 0.13, (L.tap || 0)); L.tap = Math.max(0, (L.tap || 0) - dt * 3.4); L.lvl = want > L.lvl ? ap(L.lvl, want, dt, 60) : ap(L.lvl, want, dt, L.out ? 1.6 : 15); L.swell = ap(L.swell, 0, dt, L.out ? 1.1 : 6); L.dx = ap(L.dx, 0, dt, 3); L.dy = ap(L.dy, 0, dt, 3); }
      L.flare = Math.max(0, L.flare - dt * 0.9); L.cold = ap(L.cold, 0, dt, L.cold > 0.5 ? 7 : 12); L.warm = ap(L.warm, clamp(L.grace * 0.55 + L.flare * 0.7 + L.swell), dt, 9);
      const held = down && on && !beg ? 1 : 0; L.held = ap(L.held || 0, held, dt, 22);
      const pin = L.black > 0.27 && L.cold > 0.02; point.place(api.stage, api.w / 2 + L.dx, cy() + L.dy);
      P.uL.value = pin ? 0.8 : L.lvl * L.k + L.flare * 0.12 * (L.on || L.tap ? 1 : 0); P.uCold.value = pin ? 1 : L.black > 0 ? 1 : 0; P.uWarm.value = L.warm; P.uR.value = pin ? 1 : 2.4 + 0.9 * L.held + L.flare * 0.5 + L.swell * Math.min(24, Math.min(api.w, api.h) * 0.032); P.uHalo.value = 0.8 + L.grace * 0.5 + 0.55 * L.held + L.flare * 0.9 + L.swell * 2.5; P.uMax.value = 170 + 160 * L.flare + L.swell * Math.max(api.w, api.h) * 0.62;
      sign.k = ap(sign.k, sign.want, dt, 4); sign.keys = ap(sign.keys, sign.keysWant, dt, 5); lane.k = ap(lane.k, lane.want, dt, 3); lane.press = ap(lane.press || 0, down && stage === 'lane' ? 1 : 0, dt, 26); row.k = ap(row.k, row.want, dt, 6); row.sum = ap(row.sum, row.sumWant, dt, 5); row.bigK = ap(row.bigK, row.bigWant, dt, 6); row.wordK = ap(row.wordK, row.wordWant, dt, row.wordWant ? 5 : 2);
      beads.k = ap(beads.k, beads.want, dt, beads.want ? 8 : 2.2); for (let i = 0; i < beads.lit.length; i++) beads.lit[i] = ap(beads.lit[i], 0, dt, 2.6); const last = beads.at[beads.at.length - 1] || 0; beads.x = ap(beads.x, last / 2, dt, 3.2);
    },
    draw(c, w, h) {
      const cx = w / 2, y0 = cy(); c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = 'round';
      if (lane.k > 0.01) { const { v, far } = pace(), K = lane.k, X = (q) => cx + (q - lane.now) * v, edge = (x) => clamp((far - Math.abs(x - cx)) / (far * 0.3)), bar = (x0, x1, wide, col, a) => { x0 = Math.max(x0, cx - far); x1 = Math.min(x1, cx + far); if (x1 < x0) return; const g = c.createLinearGradient(cx - far, 0, cx + far, 0); g.addColorStop(0, col + '00'); g.addColorStop(0.16, col); g.addColorStop(0.84, col); g.addColorStop(1, col + '00'); c.globalAlpha = K * a; c.strokeStyle = g; c.lineWidth = wide; c.beginPath(); c.moveTo(x0, y0); c.lineTo(Math.max(x1, x0 + 0.1), y0); c.stroke(); };
        bar(cx + 17, cx + far, 1, look.hi, 0.13); // where it comes along
        for (const x of lane.cells) { const at = X(x.a), e = edge(at), b = x.one && lane.bars.find((q) => q.cell === x), done = b?.s === 2, gone = b?.s === 3; if (Math.abs(at - cx) > far) continue; const a = K * e;
          if (x.one) { if (!gone) glow(c, done ? amber : bone, at, y0, 22, a * 0.4); c.globalAlpha = a * (gone ? 0.7 : 1); c.fillStyle = done ? look.accent : look.hi; c.strokeStyle = '#bcd6f2'; c.lineWidth = 1.25; c.beginPath(); c.arc(at, y0, 6.5, 0, 7); gone ? c.stroke() : c.fill(); if (gone) { c.beginPath(); c.moveTo(at - 9, y0 + 9); c.lineTo(at + 9, y0 - 9); c.stroke(); } }
          else { c.globalAlpha = a; c.fillStyle = '#000'; c.strokeStyle = x.hit ? '#bcd6f2' : '#e4e0d6'; c.lineWidth = 2; c.beginPath(); c.arc(at, y0, 5.5, 0, 7); if (Math.abs(at - cx) > 22) c.fill(); c.stroke(); if (x.hit) { c.beginPath(); c.moveTo(at - 9, y0 + 9); c.lineTo(at + 9, y0 - 9); c.stroke(); } }
          text(c, x.one ? '1' : '0', at, y0 - 32, 19, x.one ? look.hi : '#d0ccc2', a * (x.s ? 0.35 : 0.95)); }
        const bad = L.cold > 0.05; c.globalAlpha = K * (bad ? 0.9 : 0.42 + 0.5 * lane.press); c.strokeStyle = bad ? '#bcd6f2' : look.hi; c.lineWidth = 1.25; c.beginPath(); c.arc(cx, y0, 15 - 2.5 * lane.press, 0, 7); c.stroke(); // press here
      }
      if (sign.k > 0.01) for (let i = 0; i < 2; i++) { const x = cx + (i - 0.5) * 58, y = y0 - 108, ch = sign.got[i], now1 = sign.now < 0 || sign.now === i; if (ch) { if (now1) glow(c, amber, x, y, 60, sign.k * 0.28); text(c, ch, x, y, 40, look.hi, sign.k * (now1 ? 1 : 0.4)); } c.globalAlpha = sign.k * (ch ? 0.35 : i === sign.got.length ? 0.95 : 0.45); c.fillStyle = look.hi; c.fillRect(x - 17, y + 27, 34, 1.5); }
      if (sign.keys > 0.01) { const b = board(), hot = over(px, py); ALL.forEach((ch, i) => { const [x, y] = b.at(i), on = hot === i || sign.got.includes(ch); if (hot === i) glow(c, amber, x, y, 26, sign.keys * 0.4); text(c, ch, x, y, Math.min(20, b.dy * 0.6), look.hi, sign.keys * (on ? 1 : 0.62)); }); }
      if (row.k > 0.01 || row.sum > 0.01) { const d = Math.min(58, w * 0.14), y = y0 + 84;
        for (let i = 0; i < 5; i++) { const x = cx + (i - 2) * d, b = row.bits[i], s = row.shown[i], g = row.got[i], live = row.head === i ? 1 : 0; row.f ||= [0, 0, 0, 0, 0]; row.f[i] = ap(row.f[i], s ? 1 : 0, 0.016, 8);
          text(c, b ? '1' : '0', x, y, 21, b ? look.hi : '#7d7a73', row.k * row.f[i] * (g === true ? 1 : live ? 0.95 : b ? 0.62 : 0.55)); if (b) glow(c, amber, x, y, 30, row.k * row.f[i] * (g === true ? 0.32 : 0)); if (g === false) { c.globalAlpha = row.k * 0.8; c.strokeStyle = '#bcd6f2'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 7, y + 19.5); c.lineTo(x + 7, y + 19.5); c.stroke(); }
          c.globalAlpha = row.k * (live ? 0.95 : 0.22) * (g === false ? 0 : 1); c.fillStyle = look.hi; c.beginPath(); c.arc(x, y + 20, live ? 1.7 : 1, 0, 7); c.fill();
          if (b) text(c, String(WEIGHT[i]), x, y + 45, 14, look.accent, row.sum * row.k * 0.9 * clamp(row.sum * 3 - i * 0.35)); }
        const v = row.bits.reduce((a, b, i) => a + b * WEIGHT[i], 0); text(c, `${row.bits.map((b, i) => (b ? WEIGHT[i] : 0)).filter(Boolean).join(' + ')} = ${v}`, cx, y + 76, 16, look.hi, row.k * clamp(row.sum * 6 - 5) * 0.75); }
      if (row.bigK > 0.01) { text(c, `letter ${row.bits.reduce((a, b, i) => a + b * WEIGHT[i], 0)}`, cx, y0 - 38, 14, look.accent, row.bigK * 0.9); glow(c, amber, cx, y0 - 74, 90, row.bigK * 0.3); text(c, row.big, cx, y0 - 74 + (1 - row.bigK) * 8, 40, look.hi, row.bigK); }
      if (row.wordK > 0.01) { const g = 38; for (let i = 0; i < 3; i++) if (!row.word[i]) { c.globalAlpha = row.wordK * (i === row.word.length ? 0.8 : 0.4); c.fillStyle = look.hi; c.fillRect(cx + (i - 1) * g - 9, y0 - 117, 18, 1.5); } else text(c, row.word[i], cx + (i - 1) * g, y0 - 128, 22, look.hi, row.wordK * (row.word.length === 3 ? 0.95 : 0.5)); }
      if (beads.k > 0.01 && beads.at.length) { const last = beads.at[beads.at.length - 1], v = Math.min(92, (w * 0.8) / Math.max(1.2, last)), y = y0 + 78, X = (s) => cx + (s - beads.x) * v;
        if (beads.echo) for (let k = beads.back.length; k--;) { const yy = y + 20 + k * 17, sc = 0.94 ** (k + 1); beads.times.forEach((s) => { const q = now() - beads.echo - s - k * 0.21, a = q < 0 ? 0 : Math.min(1, q * 20) * (0.3 + 0.7 * Math.exp(-q * 2.2)), z = beads.k * 0.72 ** k, x = cx + (s - beads.x) * v * sc; glow(c, bone, x, yy, 13, a * z * 0.5); c.globalAlpha = a * z * 0.42; c.fillStyle = look.hi; c.beginPath(); c.arc(x, yy, 1.1 * sc, 0, 7); c.fill(); }); }
        beads.at.forEach((s, i) => { const l = beads.lit[i] || 0, x = X(s); glow(c, amber, x, y, 20 + 26 * l, beads.k * (0.3 + 0.7 * l)); c.globalAlpha = Math.min(1, beads.k * (0.62 + 0.5 * l)); c.fillStyle = look.hi; c.beginPath(); c.arc(x, y, 1.6 + 0.9 * l, 0, 7); c.fill(); }); }
      c.restore();
    },
    // k: 0 pressed, 1 not
    solve(k) { const p = k == null ? Math.random() < 0.5 : k % 2 === 0; note(0); if (isAgain) finish?.({ fx: {} }); else finish?.({ hand: [380, 190, 640, 300], pressed: p, fx: { will: p ? 0.8 : -0.8 } }); },
    destroy() { dead = true; waits = []; note(0); pads.forEach((p) => p.stop()); beg = null; api.setView(null); point.dispose(); },
    peek: () => ({ faults: audio.faults, t, on: L.on, lvl: L.lvl, ember: L.ember, bits: row.bits, head: row.head, word: row.word, beads: beads.at.length, stage, hold: lane.bars.some((b) => b.s < 2 && lane.now >= b.a && lane.now < b.b), lane: { now: lane.now, wrong: lane.wrong, stuck: lane.stuck, s: lane.bars.map((b) => b.s) } }),
  };
};
