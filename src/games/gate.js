// GATE. The player is a logic gate: a membrane held open by hand. The bits never wait. Every decision is an answer, 1 or 0, and it drops into a register of five; five bits make a
// letter (the code from BIT), so a mistake makes the wrong letter. Then a half adder, where a mistake makes a wrong sum, and then the camera pulls back and there are millions of them.
// Sounds, for AUDIO. All quiet. The melody is made here with api.audio.tone, so these are textures only.
//   gate:open      a skin parting, a short breath in, very soft (played on every press)
//   gate:close     the same skin meeting again, softer still
//   gate:pass      a light going through: a warm brush of air, moves left to right
//   gate:stop      a light put out against the skin: a felt-covered tap
//   gate:wrong     something that should not have happened: a dull, cold, low knock, not loud
//   gate:many      thousands of tiny gates opening and closing, far away, like rain on a roof (about 6 s, fades in and out)
import { createDraw, clamp, smooth, mix } from './gate-draw.js';
import { calm } from '../calm.js'; import { createCrowd } from '../crowd.js';

const SCALE = [261.6, 293.7, 349.2, 392, 440, 523.3];                       // warm, no wrong notes in it
const STEP = 1 / 120;
// The half adder. x 0..1, y -1..1. Each gate waits for its inputs, and what it decides goes on to the next.
const NODES = [
  { x: 0.33, y: -0.55, kind: 'or', f: (a, b) => a | b, from: ['a0', 'b0'], to: ['g03'] },
  { x: 0.33, y: 0.55, kind: 'and', f: (a, b) => a & b, from: ['a1', 'b1'], to: ['g12', 'two'] },
  { x: 0.58, y: 0.1, kind: 'not', f: (a) => 1 - a, from: ['g12'], to: ['g23'] },
  { x: 0.79, y: -0.3, kind: 'and', f: (a, b) => a & b, from: ['g03', 'g23'], to: ['one'] },
];
const IN = { a: [0, -0.4], b: [0, 0.4] }, OUT = { one: [1, -0.3], two: [1, 0.55] };
const at = (i, dy) => [NODES[i].x, NODES[i].y, dy];
const ROUTES = { a0: [IN.a, at(0, -1)], b0: [IN.b, at(0, 1)], a1: [IN.a, at(1, -1)], b1: [IN.b, at(1, 1)], g03: [at(0, 0), at(3, -1)], g12: [at(1, 0), at(2, 0)], g23: [at(2, 0), at(3, 1)], two: [at(1, 0), OUT.two], one: [at(3, 0), OUT.one] };
const RULES = { and: (a, b) => a & b, or: (a, b) => a | b, not: (a) => 1 - a, pass: (a) => a };
const SIGN = { or: ['OR', 'Open if one or both are 1.'], and: ['AND', 'Open if both are 1.'], not: ['NOT', 'Open for 0. Not for 1.'] };   // what each gate is called, and what to do at it
const WORDS = ['Good.', 'Yes.', 'Good.', 'Very good.', 'Good.', 'Just like that.'], FIVE = [16, 8, 4, 2, 1];

export default (api) => {
  const D = createDraw(api);
  let dead = false, finish = null, clock = 0, acc = 0, rate = 1;
  const G = { api, D, k: 1, reach: 500, alpha: 0, crowd: null, lineBulge: 0,
    // the membrane
    mem: { press: false, spent: false, spentAt: 0, open: 0, wide: 0, bulge: 0, by: 0, ring: 0, warm: 0, pressAt: 0, lit: 1, litTo: 1 },
    // the line: beats ride a shared clock, so the rhythm survives a pause
    line: { beats: [], conv: 0, rate: 1, period: 1.75, travel: 3.1, lanes: 1, split: 0, alpha: 0, last: 0, halt: false, ease: 1, sign: null, signA: 0, signTo: 0 },
    // the register the answers drop into, the letter they make, and the word so far
    rack: { a: 0, to: 0, bits: [], up: 0, fly: 0, ch: '', bad: 0, word: '', full: 'WAKE UP', wordA: 0, wordTo: 0 },
    net: { on: false, alpha: 0, alphaTo: 0, active: -1, edges: {}, routes: ROUTES, nodes: NODES, outs: OUT, mems: NODES.map(() => ({ open: 0, wide: 0, bulge: 0, by: 0, ring: 0, warm: 0, lit: 0.25 })), signs: NODES.map((n) => SIGN[n.kind]), wait: 0, near: -1, rules: 1, camX: 0.5, camY: 0, foc: 0, dip: 1, vals: 0, valsTo: 0, count: 0, countTo: 0, tidy: 0, given: 0, out: null, sum: [1, 0], sumA: 0, sumTo: 0 } };
  const { mem, line, net, rack } = G;

  // time and waiting, all on the game's own clock
  const waits = []; const until = (f) => new Promise((r) => waits.push({ f, r }));
  const sleep = (s) => { const t = clock + s; return until(() => clock >= t); };
  const tone = (freq, dur, vol, o) => api.audio.tone?.({ freq, dur, type: 'sine', vol, attack: 0.012, release: dur * 0.7, ...o });
  const sfx = (n, o) => api.audio.sfx?.('gate:' + n, o);
  
  // the hand
  const src = new Set();
  const press = (id) => { src.add(id); if (mem.press) return; mem.press = true; mem.pressAt = clock; mem.spent = false; mem.spentAt = -9; if (net.on && net.active < 0) { mem.spent = true; return; } mem.open = Math.max(mem.open, 0.2); sfx('open'); tone(98, 0.35, 0.05, { type: 'triangle' }); };
  // One press is one decision. Once it has been used the gate shuts by itself, and the hand has to come off before it can open again.
  const spend = () => { if (mem.press && !mem.spent) { mem.spent = true; mem.spentAt = clock; } }, held = () => mem.press && (!mem.spent || clock - mem.spentAt < 0.3);
  const release = (id) => { if (id === '*') src.clear(); else src.delete(id); if (!src.size && mem.press) { mem.press = false; mem.ring = Math.max(mem.ring, 0.25); sfx('close'); } };
  const isKey = (c) => !/^(Shift|Alt|Control|Meta|Tab|CapsLock|Fn|F\d+|Unidentified|.*(Lock|Volume.*|Media.*))$/.test(c);   // any key, as in BIT
  const ptr = (G.ptr = { x: -1e4, y: -1e4, moved: -10 });
  api.on('down', (e) => { ptr.x = e.x; ptr.y = e.y; press('p' + e.id); });
  api.on('move', (e) => { if (!e.touch && Math.hypot(e.x - ptr.x, e.y - ptr.y) > 2) ptr.moved = clock; ptr.x = e.x; ptr.y = e.y; });
  api.on('up', (e) => release(e.lost ? '*' : 'p' + e.id));
  api.on('key', (e) => { if (isKey(e.key)) press('k' + e.code); });
  api.on('keyup', (e) => release('k' + e.code));

  // One line at a time. task() is what to do in this part and stays up; hint() is a reminder that takes its place for a moment.
  let hintOn = false, base = null; const hint = (t) => { if (!t && !hintOn) return; hintOn = !!t; api.hint(t || base); }, task = (t) => { base = t; hintOn = false; api.hint(t); };
  const OPEN = 'Press to open the gate.', CLOSE = 'Let go. Then press again.';

  // ---- being good ----
  let first = false, streak = 0;
  function obey(pan = 0) {                                                   // obedience is a warm chord that grows as you go on being good
    streak++; const i = streak % SCALE.length, v = 0.075 + Math.min(streak, 10) * 0.004;
    tone(SCALE[i], 0.9, v, { pan }); tone(SCALE[i] / 2, 1.4, v * 0.8, { type: 'triangle', pan: -pan }); if (streak > 4) tone(SCALE[(i + 2) % 6], 1.2, v * 0.45, { pan }); mem.warm = 1;
  }
  function wrong() { streak = 0; sfx('wrong', { vol: 1.3 }); mem.ring = 1.4; }

  // ---- the line ----
  function add(kind, v) {
    const T = Math.max(line.last + line.period, line.conv + line.travel * 0.92); line.last = T;
    const b = { kind, v, want: RULES[kind](...v), T, state: 'in', pt: 0, dt: 0, out: 0, ok: true, fade: 1, done: null }; line.beats.push(b); return b;
  }
  const LATE = 0.5, EARLY = 0.24;                                            // how long a bit leans on the gate before it is too late, and how much too soon a press may come
  function decide(b, out) {
    if (line.help) out = b.want;                                             // after three misses the gate is moved for you, so that nobody is stuck here
    b.state = 'done'; b.out = out; b.dt = 0; b.ok = !!out === !!b.want; b.broke = b.want && !out; line.halt = false; hint(null); if (first) { first = false; task('Filled is 1. Empty is 0. Only let the 1s through.'); }
    const lit = b.v[0] || b.v[1]; if (out) sfx('pass'); else if (lit) sfx('stop'); mem.ring = Math.max(mem.ring, out ? 0.3 : lit ? 0.8 : 0.2); rack.bits.push({ v: out, ok: b.ok, q: 0 });
    if (b.ok) obey(out ? 0.25 : -0.25); else wrong(); spend(); if (b.next) { line.sign = SIGN[b.next]; line.flash = 1; } b.done?.();
  }
  function stepLine(dt) {
    line.rate += ((line.halt ? 0 : line.ease) - line.rate) * (1 - Math.exp(-dt * 14)); line.conv += dt * line.rate; line.flash = (line.flash || 0) * Math.exp(-dt * 3);
    line.split += ((line.lanes === 2 ? 1 : 0) - line.split) * (1 - Math.exp(-dt * 2.4));
    let halt = false, bulge = 0;
    for (const b of line.beats) {
      if (b.state === 'in' && line.conv >= b.T) { b.state = 'press'; if (b.v[0] || b.v[1]) mem.ring = Math.max(mem.ring, 0.2); if (!mem.spent && clock - mem.pressAt < EARLY) { decide(b, 1); continue; } }
      if (b.state === 'press') {
        b.pt += dt;
        if (mem.open > 0.5 && !mem.spent && (b.want || b.pt > 0.1)) decide(b, 1);
        else if (b.pt > LATE && !first) decide(b, 0);                        // it does not wait
        else { bulge = b.v[0] || b.v[1] ? smooth(b.pt / 0.3) : 0; if (first && b.pt > 0.3) halt = true; }   // but for the very first one, while you find the button
      } else if (b.state === 'done') b.dt += dt;
    }
    line.halt = halt; G.lineBulge = bulge; if (line.beats.length && line.beats[0].state === 'done' && line.beats[0].dt > 4) line.beats.shift();
  }
  // Two inputs (or one) that give this answer. The ones that have to be thought about come up most.
  const last = {}; const pick = (kind, out) => { const l = { pass: [[[0]], [[1]]], not: [[[1]], [[0]]], and: [[[1, 0], [0, 1], [1, 0], [0, 1], [0, 0]], [[1, 1]]], or: [[[0, 0]], [[1, 0], [0, 1], [1, 1]]] }[kind][out], n = (last[kind + out] = ((last[kind + out] ?? -1) + 1) % l.length); return l[n]; };
  const read = () => FIVE.reduce((s, w, i) => s + (rack.bits[4 - i].v ? w : 0), 0), name = (v) => (v >= 1 && v <= 26 ? String.fromCharCode(64 + v) : '');
  // One letter. The smallest bit comes first and goes to the far end, so the register reads the right way round when it is full. A wrong bit makes a wrong letter, and the letter is done again.
  async function letter(ch, kinds, text, period, ease = 1) {
    const v = ch.charCodeAt(0) - 64, kind = (i) => kinds[i % kinds.length], two = (k) => k === 'and' || k === 'or'; line.lanes = two(kinds[0]) ? 2 : 1; line.period = period; rack.to = rack.wordTo = 1; if (text) task(text);
    for (let go = 0; ; go++) {
      line.help = go > 2; line.ease = ease * Math.max(0.7, 1 - go * 0.1); rack.bits.length = 0; rack.up = rack.fly = rack.bad = 0; rack.ch = ''; line.sign = SIGN[kind(0)] || null; line.signTo = line.sign ? 1 : 0; await sleep(go ? 0.3 : line.sign ? 1.5 : 0.8); line.last = line.conv; let left = 5;
      for (let i = 0; i < 5; i++) { const b = add(kind(i), pick(kind(i), (v >> i) & 1)); b.done = () => left--; if (i < 4 && kind(i + 1) !== kind(i)) b.next = kind(i + 1); }
      await until(() => left <= 0); await until(() => rack.bits.every((b) => b.q > 0.9)); await sleep(0.25); const got = read(); rack.ch = name(got) || '?'; rack.bad = got === v ? 0 : 1; await over(0.5, (k) => { rack.up = k; });
      if (got === v) break; task(`${name(got) ? `That makes ${name(got)}.` : 'That is not a letter.'} It should be ${ch}. ${go > 1 ? 'We will help.' : 'Again.'}`); await sleep(2.6); await over(0.4, (k) => { rack.up = 1 + k; }); if (go > 0 && kinds[0] === 'pass') task('Press when a filled one reaches the gate. Let the empty ones go.');
    }
    tone(392, 1.4, 0.05); tone(523.3, 1.6, 0.05); await sleep(0.45); task(null); await over(0.6, (k) => { rack.fly = k; }); rack.word += ch; if (rack.full[rack.word.length] === ' ') rack.word += ' '; rack.ch = ''; rack.bits.length = 0; rack.up = rack.fly = 0; line.signTo = 0; api.step(); await sleep(0.35);
  }

  // ---- the half adder: you are each gate in turn. The camera shows all four, then goes to one at a time, and between them it rides along the wire with what came out.
  // net.foc: 1 one gate fills the picture, 0 all four, -1 millions. Nothing opens and nothing is judged unless net.active is a gate, and it never is while the camera moves.
  const edge = (v) => ({ v, f: 0, gone: 0, used: false }), still = () => calm(api);
  const over = (secs, f) => { let k = 0; return until(() => { k = Math.min(1, k + STEP / secs); f(smooth(k), k); return k >= 1; }); };
  async function shot(secs, f) { // one move. With less motion on it is a fade out and in, with everything already in its new place
    if (!still()) return over(secs, f); await over(0.3, (k) => { net.dip = 1 - k; }); f(1, 1); await sleep(0.1); await over(0.35, (k) => { net.dip = k; });
  }
  const fly = (x, y, foc, secs) => { const a = [net.camX, net.camY, net.foc]; return shot(secs, (k) => { net.camX = mix(a[0], x, k); net.camY = mix(a[1], y, k); net.foc = mix(a[2], foc, k); if (G.crowd) D.crowd(G, net.foc); }); };
  const wide = (secs) => { net.near = -1; net.valsTo = 1; return fly(0.5, 0, 0, secs); }, goto = (i, secs) => { net.near = i; net.valsTo = 0; return fly(NODES[i].x, NODES[i].y, 1, secs); };
  function ride(q, i, secs, also = []) { // along the wire, with the light or the ring, to the gate it feeds
    net.near = i; const e = net.edges[q], f0 = e.f, o = also.map((n) => net.edges[n]), of = o.map((x) => x.f), N = NODES[i], a = D.along(G, q, f0), z = D.along(G, q, 1), x0 = net.camX - a[0], y0 = net.camY - a[1];
    return shot(secs, (k, raw) => { e.f = mix(f0, 1, k); o.forEach((x, n) => { x.f = mix(of[n], 1, k); }); const p = D.along(G, q, e.f); net.camX = p[0] + x0 * (1 - k) + (N.x - z[0]) * k; net.camY = p[1] + y0 * (1 - k) + (N.y - z[1]) * k; net.foc = 1 - (still() ? 0 : 0.22 * Math.sin(Math.PI * raw)); });
  }
  async function turnAt(i, slow, s) { // work one gate, and stay a moment on what came out
    const N = NODES[i], fresh = N.from.map((n) => net.edges[n]).filter((e) => e.f < 1); net.near = i; await sleep(0.7 * s); if (fresh.length) await over(1.7 * s, (k) => { for (const e of fresh) e.f = k; }); await sleep(fresh.length ? 0.2 : 0.5 * s);
    const v = N.from.map((n) => net.edges[n].v), want = N.f(...v); let val = null; net.wait = 0; mem.open = mem.wide = 0; if (mem.press) mem.spent = true; mem.spentAt = -9; net.active = i;   // every gate starts shut: a press made before now belongs to nothing here
    await until(() => { if (mem.press && mem.spent) { if (!hintOn && net.wait > 0.4) hint(CLOSE); } net.wait += STEP; if (mem.open > 0.5 && mem.press && !mem.spent) { val = 1; spend(); } else if (net.wait > slow) val = 0; return val !== null; }); if (net.help) val = want;   // it does not wait for ever, and it does not say. What you do goes on down the wire
    hint(null); if (val !== want && !net.slip) net.slip = [(N.kind === 'and' ? (i === 1 ? 'first ' : 'last ') : '') + N.kind.toUpperCase(), want]; for (const n of N.from) { net.edges[n].gone = 0.001; net.edges[n].used = true; } for (const n of N.to) net.edges[n] = edge(val);
    net.mems[i].ring = 0.7; net.mems[i].warm = 1; sfx(val ? 'pass' : 'stop'); obey(); if (++net.turns > net.paid) { net.paid = net.turns; api.step(); } const out = N.to.map((n) => net.edges[n]), h = N.to.map((n) => D.rest(G, n));
    await over(0.45, (k) => out.forEach((e, n) => { e.f = h[n] * k; })); net.active = -1; await sleep(0.35 + 0.75 * s);
  }
  async function sum(a, b, s, slow) { // s: how long things take, against the first time
    net.sum = [a, b]; net.slip = null; net.sumTo = 1; net.out = null; net.valsTo = 0; net.rules = s === 1 ? 1 : 0; net.edges = { a0: edge(a), a1: edge(a), b0: edge(b), b1: edge(b) }; tone(196, 0.6, 0.05); await sleep(s === 1 ? 4.2 : 2.4); if (s === 1) { task('Add 1 and 0. Take the gates one at a time.'); await sleep(3.6); } task(null);
    await goto(0, 1.7 * s); await turnAt(0, slow, s);
    await ride('g03', 3, 2.4 * s); if (s === 1) task('It waits here for the other one.'); await sleep(s === 1 ? 2.4 : 0.5); task(null);     // the last gate needs two, and only one is here
    await wide(1.4 * s); await sleep(0.5 * s); await goto(1, 1.4 * s); await turnAt(1, slow, s);
    await ride('g12', 2, 1.9 * s, ['two']); await turnAt(2, slow, s); await ride('g23', 3, 1.9 * s); await turnAt(3, slow, s);
    const e = net.edges.one, f0 = e.f; over(1.5, (k) => { e.f = mix(f0, 1, k); }); net.sumTo = 1; await wide(1.8); await until(() => e.f >= 1);
    net.out = { one: net.edges.one.v, two: net.edges.two.v, t: 0 }; net.out.sum = net.out.one + 2 * net.out.two; if (net.out.sum !== a + b) { wrong(); return false; } tone(261.6, 2, 0.08); tone(a + b === 2 ? 392 : 329.6, 2.2, 0.08); tone(523.3, 1.8, 0.04);
  }
  async function right(a, b, s, slow) { // a wrong answer at any gate goes on down the wires and makes the sum wrong. Then it says which gate, and the sum is done again
    const from = net.paid; for (let go = 0; ; go++) { net.turns = from; net.help = go > 1; if (await sum(a, b, go ? 0.3 : s, slow + go * 0.3) !== false) return; await sleep(1.2); const [k, want] = net.slip; task(`${a} + ${b} is not ${net.out.sum}. The ${k} gate should have ${want ? 'opened' : 'stayed shut'}.`); await sleep(4); task(`Add ${a} and ${b} again.`); }
  }
  // Up: slow to start, steady, and a long gentle landing. What is steady is the scale: so many times bigger every second.
  function climb(T, a = 2, b = 7) { const v = 1 / (T - a / 2 - b / 2), t0 = clock, S = (x) => x * x * x - x * x * x * x / 2; return until(() => { const t = Math.min(T, clock - t0); net.foc = -v * (t < a ? a * S(t / a) : t < T - b ? t - a / 2 : T - a / 2 - b / 2 - b * S((T - t) / b)); D.crowd(G, net.foc); return t >= T; }); }
  async function adder(pull) {
    net.turns = net.paid = 0;
    G.crowd = createCrowd(api.stage); G.crowd.fit(D.tile(G)); G.crowd.warm();   // made now, while the screen is dark: it takes a moment
    line.alpha = 0; mem.litTo = 0; await sleep(0.8);
    net.on = true; net.alphaTo = 1; task('Now a circuit: four gates that add two numbers.');
    if (!pull) {
    await right(1, 0, 0.7, 2.4); api.game('1 add 0 is 1.'); await sleep(3.2); task('Now add 1 and 1.');
    await right(1, 1, 0.3, 1.6); api.game('1 add 1 is 2. In binary, 2 is written 10.'); await sleep(4.2); task('Press.'); { let t = 0, was = true; await until(() => { t += STEP; const now = mem.press; if (now && !was) return true; was = now; return t > 8; }); } net.sumTo = 0; }   // the last press sets off the zoom out
    task(null); api.road(null);
    // The pull back. The same gates, still working, all around these four; then more, and more, until there are millions. That is the end of the level.
    const C = G.crowd; C.fit(D.tile(G)); D.crowd(G, 0); api.stage.behind = C; api.setView(C); net.valsTo = 0; net.count = net.countTo = 0; sfx('many'); sleep(5.2).then(() => sfx('many')); sleep(10.4).then(() => sfx('many'));
    await over(0.9, (k) => { net.tidy = k; }); net.countTo = 1; await over(0.7, (k) => { C.u.uA.value = k; net.given = k; });   // the words go; then the drawing is handed over, in place, to the chip it is part of
    if (!still()) await climb(15); else for (const f of [0.18, 0.42, 0.62, 0.8, 1]) { await over(0.5, (k) => { net.dip = C.u.uA.value = 1 - k; }); net.foc = -f; D.crowd(G, -f); await over(0.6, (k) => { net.dip = C.u.uA.value = k; }); await sleep(f < 1 ? 1.5 : 0.5); }   // less motion: five still pictures of the same way up
    await sleep(1.2); net.countTo = 0; await sleep(1);
  }

  // ---- the level ----
  // Two parts, with a page of the record between them: the gates one by one, then the circuit and the pull back.
  async function gates() {
    api.road([4, 2]); line.alpha = 1; await sleep(0.7); first = true;
    await letter('W', ['pass'], OPEN, 1.7); api.game('Good.');
    await letter('A', ['and'], null, 1.75); await letter('K', ['or'], null, 1.6); api.game('Very good.'); await letter('E', ['not'], null, 1.5);
    await letter('U', ['and', 'or'], 'Now the gate changes. Watch the sign.', 1.75); await letter('P', ['or', 'and'], null, 1.5); await sleep(1.6); rack.to = rack.wordTo = 0;
    await sleep(0.6); return { fx: {} };
  }
  function tick(dt) {
    clock += dt; const e2 = 1 - Math.exp(-dt * 2.4);
    const hd = held() ? 1 : 0; mem.open += (hd - mem.open) * (1 - Math.exp(-dt * (hd ? 24 : 17))); mem.wide += (hd - mem.wide) * (1 - Math.exp(-dt * (hd ? 5 : 12)));
    mem.ring *= Math.exp(-dt * 4.2); mem.warm *= Math.exp(-dt * 2.4); mem.lit += (mem.litTo - mem.lit) * e2; G.alpha += (line.alpha - G.alpha) * e2; line.signA += (line.signTo - line.signA) * (1 - Math.exp(-dt * 5)); net.sumA += (net.sumTo - net.sumA) * e2;
    rack.a += (rack.to - rack.a) * e2; rack.wordA += (rack.wordTo - rack.wordA) * e2; for (const b of rack.bits) { const was = b.q; b.q += dt; if (was < 0.8 && b.q >= 0.8) tone(b.v ? 784 : 523.3, 0.25, 0.03, { pan: 0.4 }); }
    G.lineBulge = 0; if (!net.on) stepLine(dt); 
    mem.bulge += (G.lineBulge - mem.bulge) * (1 - Math.exp(-dt * 16));
    if (net.on) {
      net.alpha += (net.alphaTo - net.alpha) * e2; net.count += (net.countTo - net.count) * e2; net.vals += (net.valsTo - net.vals) * e2; if (net.out) net.out.t += dt;
      for (const n in net.edges) { const q = net.edges[n]; if (q.gone) q.gone = Math.min(1, q.gone + dt * 3); }
      for (let i = 0; i < 4; i++) { const q = net.mems[i], on = i === net.active; q.open = on ? mem.open : q.open * Math.exp(-dt * 10); q.wide = on ? mem.wide : q.wide * Math.exp(-dt * 10); q.ring *= Math.exp(-dt * 4); q.warm *= Math.exp(-dt * 2); q.lit += ((i === net.near ? 1 : mix(0.5, 0.05, clamp(net.foc))) - q.lit) * (1 - Math.exp(-dt * 5)); let lean = 0; if (on && net.wait > 0) for (const n of NODES[i].from) if (net.edges[n]?.v) lean = 1 - mem.open; q.bulge += (lean - q.bulge) * (1 - Math.exp(-dt * 12)); }
    }
    for (let i = 0; i < waits.length; i++) if (waits[i].f()) waits.splice(i--, 1)[0].r();
  }
  const size = () => { G.k = clamp(Math.min(api.w * 1.25, api.h) / 760, 0.62, 1.3); G.reach = api.w * 0.56; D.resize(G); if (api.stage.behind && api.stage.behind === G.crowd) G.crowd.fit(D.tile(G)); };
  size();
  return {
    start(opts = {}) { rate = opts.rate || 1; return new Promise((r) => { finish = (x) => { if (!dead) { dead = true; r(x); } }; (opts.part === 'circuit' || opts.part === 'net' ? (api.road([4, 4]), adder(opts.pull).then(() => ({ fx: {} }))) : gates()).then(finish); }); },
    // Fixed small steps, so the rhythm and the count of seconds do not depend on the frame rate.
    update(dt) { acc += Math.min(dt, 0.05) * rate; while (acc >= STEP) { acc -= STEP; tick(STEP); } },
    draw(ctx, w, h) { G.clock = clock; D.draw(ctx, w, h, G, clock); },
    resize: size,
    destroy() { dead = true; if (G.crowd && api.stage.behind !== G.crowd) G.crowd.dispose(); waits.length = 0; src.clear(); D.dispose(); },
    solve() { finish?.({ fx: {} }); },
    peek: () => ({ clock, G }),                                              // for dev/gate-page.js only
  };
};
