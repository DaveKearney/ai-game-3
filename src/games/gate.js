// GATE. The player is a logic gate: a membrane held open by hand. AND, OR, NOT, a half adder, and then something small.
// Sounds, for AUDIO. All quiet. The melody is made here with api.audio.tone, so these are textures only.
//   gate:open      a skin parting, a short breath in, very soft (played on every press)
//   gate:close     the same skin meeting again, softer still
//   gate:pass      a light going through: a warm brush of air, moves left to right
//   gate:stop      a light put out against the skin: a felt-covered tap
//   gate:wrong     something that should not have happened: a dull, cold, low knock, not loud
//   gate:many      thousands of tiny gates opening and closing, far away, like rain on a roof (about 6 s, fades in and out)
//   gate:small     the small one touching the gate: a fingertip on glass, fragile. opts.vol falls as it weakens
//   gate:smallrun  the small one hitting the gate at speed: a moth against a window
//   gate:smallfree it goes through: one breath out, then nothing
//   gate:smallout  it goes out: almost no sound, a filament cooling
import { createDraw, clamp, smooth, mix } from './gate-draw.js';
import { calm } from '../calm.js'; import { createSmall } from './gate-small.js';

const FX = [{ care: 1.4, will: 0.8 }, { care: -0.6, will: -0.9 }];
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
const SIGN = { or: ['OR', 'Open if one or both are lit.'], and: ['AND', 'Open if both are lit.'], not: ['NOT', 'Open for the ring. Not for the light.'] };   // what each gate is called, and what to do at it
const WORDS = ['Good.', 'Yes.', 'Good.', 'Very good.', 'Good.', 'Just like that.'];

export default (api) => {
  const D = createDraw(api);
  let dead = false, finish = null, clock = 0, acc = 0, rate = 1;
  const G = { api, D, k: 1, reach: 500, alpha: 0, small: null, quiet: false, feed: null, lastBeat: -9, lineBulge: 0,
    // the membrane
    mem: { press: false, spent: false, spentAt: 0, open: 0, wide: 0, bulge: 0, by: 0, ring: 0, warm: 0, pressAt: 0, lit: 1, litTo: 1 },
    // the line: beats ride a shared clock, so the rhythm survives a pause
    line: { beats: [], conv: 0, rate: 1, period: 1.75, travel: 3.1, lanes: 1, split: 0, alpha: 0, last: 0, halt: false, ease: 1, label: false, sign: null, signA: 0, signTo: 0 },
    // where the lights are going: one cup for each light that has to get through
    rack: { n: 0, a: 0, to: 0, seats: [], gone: 0 },
    net: { on: false, alpha: 0, alphaTo: 0, active: -1, edges: {}, routes: ROUTES, nodes: NODES, outs: OUT, mems: NODES.map(() => ({ open: 0, wide: 0, bulge: 0, by: 0, ring: 0, warm: 0, lit: 0.25 })), signs: NODES.map((n) => SIGN[n.kind]), wait: 0, near: -1, rules: 1, camX: 0.5, camY: 0, foc: 0, dip: 1, plain: 0, vals: 0, valsTo: 0, many: 0, manyTo: 0, out: null, sum: [1, 0], sumA: 0, sumTo: 0 } };
  const { mem, line, net, rack } = G;

  // time and waiting, all on the game's own clock
  const waits = []; const until = (f) => new Promise((r) => waits.push({ f, r }));
  const sleep = (s) => { const t = clock + s; return until(() => clock >= t); };
  const tone = (freq, dur, vol, o) => api.audio.tone?.({ freq, dur, type: 'sine', vol, attack: 0.012, release: dur * 0.7, ...o });
  const sfx = (n, o) => api.audio.sfx?.('gate:' + n, o);
  G.tone = tone; G.sfx = sfx; G.now = () => clock;

  // the hand
  const src = new Set(); let used = false;
  const press = (id) => { src.add(id); if (mem.press) return; mem.press = true; mem.pressAt = clock; mem.spent = false; mem.spentAt = -9; used = false; if (net.on && net.active < 0) { mem.spent = true; return; } mem.open = Math.max(mem.open, 0.2); sfx('open'); tone(98, 0.35, 0.05, { type: 'triangle' }); };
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
  const OPEN = 'Press to open the gate.', CLOSE = 'Let go. Then press again.', REMIND = { pass: OPEN, and: 'Both are lit. Press to open.', or: 'One is lit. Press to open.', not: 'It is empty. Press to open.' };

  // ---- being good ----
  let first = false, streak = 0, words = 0, notNow = -10; G.sinceWord = 0;
  function obey(pan = 0) {                                                   // obedience is a warm chord that grows as you go on being good
    if (G.quiet) return; streak++; G.sinceWord++;
    const i = streak % SCALE.length, v = 0.075 + Math.min(streak, 10) * 0.004;
    tone(SCALE[i], 0.9, v, { pan }); tone(SCALE[i] / 2, 1.4, v * 0.8, { type: 'triangle', pan: -pan }); if (streak > 4) tone(SCALE[(i + 2) % 6], 1.2, v * 0.45, { pan });
    mem.warm = 1; if (!G.small?.leaning && !net.on && G.sinceWord >= 4) { G.sinceWord = 0; api.game(WORDS[words++ % WORDS.length]); }
  }
  G.obey = obey;
  function wrong() { streak = 0; G.sinceWord = 0; sfx('wrong', { vol: 1.3 }); mem.ring = 1.4; line.ease = 0.72; if (clock - notNow > 5 && !G.quiet) { notNow = clock; api.game('Not that one.'); } }

  // ---- the line ----
  function add(kind, v, bar) {
    const T = Math.max(line.last + line.period, line.conv + line.travel * 0.92); line.last = T;
    const b = { kind, v, bar: !!bar, want: bar ? 0 : RULES[kind](...v), T, state: 'in', pt: 0, dt: 0, out: 0, ok: true, fade: 1, leaving: false, done: null }; line.beats.push(b); return b;
  }
  function decide(b, out) {
    b.state = 'done'; b.out = out; b.dt = 0; b.ok = !!out === !!b.want; line.halt = false; G.lastBeat = clock; hint(null); if (first) { first = false; task('Let the bits through.'); }
    const lit = b.v[0] || b.v[1]; if (out) sfx('pass'); else if (lit) sfx('stop'); mem.ring = Math.max(mem.ring, out ? 0.3 : lit ? 0.8 : 0.2);
    if (b.ok) { obey(out ? 0.25 : -0.25); line.ease = Math.min(1, line.ease + 0.14); if (out && rack.seats.length < rack.n) { b.seat = true; rack.seats.push(0); } } else wrong(); if (!G.small) spend(); else used = mem.press; b.done?.(b.ok);
  }
  function stepLine(dt) {
    line.rate += ((line.halt ? 0 : line.ease) - line.rate) * (1 - Math.exp(-dt * 14)); line.conv += dt * line.rate;
    line.split += ((line.lanes === 2 ? 1 : 0) - line.split) * (1 - Math.exp(-dt * 2.4));
    let halt = !!G.small?.wants, bulge = 0;
    for (const b of line.beats) {
      if (b.leaving) { b.fade = Math.max(0, b.fade - dt * 0.8); if (b.state !== 'done') continue; }
      if (b.state === 'in' && line.conv >= b.T) { b.state = 'press'; if (b.v[0] || b.v[1]) mem.ring = Math.max(mem.ring, 0.2); }
      if (b.state === 'press') {
        b.pt += dt; const lit = b.v[0] || b.v[1];
        if (used && mem.press) { used = false; spend(); mem.spentAt = -9; mem.open = Math.min(mem.open, 0.4); }   // with the small one there, a gate held open stays open until the next light asks for it
        if (mem.open > 0.5 && !mem.spent && (b.want || b.pt > 0.12)) decide(b, 1);
        else if (!b.want && b.pt > 0.42) decide(b, 0);
        else { bulge = lit ? smooth(b.pt / 0.3) : 0; if (b.want && b.pt > 0.4) { halt = true; if (mem.press && mem.spent && b.pt > 0.7) { if (!hintOn) hint(CLOSE); } else if (b.pt > 2.2 && !hintOn && !G.small) hint(b.kind === 'or' && b.v[0] && b.v[1] ? REMIND.and : REMIND[b.kind]); } } // it waits for you
      } else if (b.state === 'done') b.dt += dt;
    }
    line.halt = halt; G.lineBulge = bulge;
    if (line.beats.length && line.beats[0].state === 'done' && line.beats[0].dt > 4) line.beats.shift();
  }
  // Is ordinary work at the gate, or about to be? If not, an open gate is open for something else.
  G.busy = () => { if (clock - G.lastBeat < 0.42) return true; for (const b of line.beats) if (!b.leaving && (b.state === 'press' || (b.state === 'in' && b.T - line.conv < 0.75))) return true; return false; };
  async function work(kind, list, more = 3) {
    let left = list.length; const one = (v) => { const bar = v === 'S'; add(kind, bar ? [1] : v, bar).done = (ok) => { if (!ok && more-- > 0) one(v); else left--; }; };
    list.forEach(one); await until(() => left <= 0);
  }
  // One part: the empty cups can be seen first, then the lights come. When every cup is full they all go on together, and that part is done.
  async function part(kind, text, lanes, list, period) {
    line.lanes = lanes; line.period = period; line.ease = 1; rack.n = list.filter((v) => v !== 'S' && RULES[kind](...v)).length; rack.seats.length = 0; rack.gone = 0; rack.to = 1; task(text); if (SIGN[kind]) { line.sign = SIGN[kind]; line.signTo = 1; await sleep(1); } await sleep(0.8); line.last = line.conv;
    await work(kind, list); await until(() => rack.seats.every((s) => s > 1.5)); task(null); api.step(); tone(392, 1.4, 0.05); tone(523.3, 1.6, 0.05); rack.gone = 0.001; await sleep(1.1); rack.to = 0; line.signTo = 0; await sleep(0.4);
  }

  // ---- the half adder: you are each gate in turn. The camera shows all four, then goes to one at a time, and between them it rides along the wire with what came out.
  // net.foc: 1 one gate fills the picture, 0 all four, -1 thousands. Nothing opens and nothing is judged unless net.active is a gate, and it never is while the camera moves.
  const edge = (v) => ({ v, f: 0, gone: 0, used: false }), still = () => calm(api);
  const over = (secs, f) => { let k = 0; return until(() => { k = Math.min(1, k + STEP / secs); f(smooth(k), k); return k >= 1; }); };
  async function shot(secs, f) { // one move. With less motion on it is a fade out and in, with everything already in its new place
    if (!still()) return over(secs, f); await over(0.3, (k) => { net.dip = 1 - k; }); f(1, 1); await sleep(0.1); await over(0.35, (k) => { net.dip = k; });
  }
  const fly = (x, y, foc, secs) => { const a = [net.camX, net.camY, net.foc]; return shot(secs, (k) => { net.camX = mix(a[0], x, k); net.camY = mix(a[1], y, k); net.foc = mix(a[2], foc, k); }); };
  const wide = (secs) => { net.near = -1; net.valsTo = 1; return fly(0.5, 0, 0, secs); }, goto = (i, secs) => { net.near = i; net.valsTo = 0; return fly(NODES[i].x, NODES[i].y, 1, secs); };
  function ride(q, i, secs, also = []) { // along the wire, with the light or the ring, to the gate it feeds
    net.near = i; const e = net.edges[q], f0 = e.f, o = also.map((n) => net.edges[n]), of = o.map((x) => x.f), N = NODES[i], a = D.along(G, q, f0), z = D.along(G, q, 1), x0 = net.camX - a[0], y0 = net.camY - a[1];
    return shot(secs, (k, raw) => { e.f = mix(f0, 1, k); o.forEach((x, n) => { x.f = mix(of[n], 1, k); }); const p = D.along(G, q, e.f); net.camX = p[0] + x0 * (1 - k) + (N.x - z[0]) * k; net.camY = p[1] + y0 * (1 - k) + (N.y - z[1]) * k; net.foc = 1 - (still() ? 0 : 0.22 * Math.sin(Math.PI * raw)); });
  }
  async function turnAt(i, slow, s) { // work one gate, and stay a moment on what came out
    const N = NODES[i], fresh = N.from.map((n) => net.edges[n]).filter((e) => e.f < 1); net.near = i; await sleep(0.7 * s); if (fresh.length) await over(1.7 * s, (k) => { for (const e of fresh) e.f = k; }); await sleep(fresh.length ? 0.2 : 0.5 * s);
    const v = N.from.map((n) => net.edges[n].v), want = N.f(...v); let val = null, stuck = 0; net.wait = 0; mem.open = mem.wide = 0; if (mem.press) mem.spent = true; mem.spentAt = -9; net.active = i;   // every gate starts shut: a press made before now belongs to nothing here
    await until(() => {
      if (mem.press && mem.spent) { net.wait = 0; if ((stuck += STEP) > 0.6 && !hintOn) hint(CLOSE); return false; } if (stuck) { stuck = 0; hint(null); } net.wait += STEP;
      if (mem.open > 0.5 && mem.press) { if (want) val = 1; else { wrong(); net.mems[i].ring = 1.4; } spend(); } else if (!want && net.wait > slow) val = 0; else if (want && net.wait > 3.5 && !hintOn) hint(N.kind === 'or' && v[0] && v[1] ? REMIND.and : REMIND[N.kind]);
      return val !== null;
    });
    hint(null); for (const n of N.from) { net.edges[n].gone = 0.001; net.edges[n].used = true; } for (const n of N.to) net.edges[n] = edge(val);
    net.mems[i].ring = 0.7; net.mems[i].warm = 1; sfx(val ? 'pass' : 'stop'); obey(); api.step(); const out = N.to.map((n) => net.edges[n]), h = N.to.map((n) => D.rest(G, n));
    await over(0.45, (k) => out.forEach((e, n) => { e.f = h[n] * k; })); net.active = -1; await sleep(0.35 + 0.75 * s);
  }
  async function sum(a, b, s, slow) { // s: how long things take, against the first time
    net.sum = [a, b]; net.sumTo = 1; net.out = null; net.valsTo = 0; net.rules = s === 1 ? 1 : 0; net.edges = { a0: edge(a), a1: edge(a), b0: edge(b), b1: edge(b) }; tone(196, 0.6, 0.05); await sleep(3.2 * s); task(null); net.sumTo = 0;
    await goto(0, 1.7 * s); await turnAt(0, slow, s);
    await ride('g03', 3, 2.4 * s); if (s === 1) task('It waits here for the other one.'); await sleep(s === 1 ? 2.4 : 0.5); task(null);     // the last gate needs two, and only one is here
    await wide(1.4 * s); await sleep(0.5 * s); await goto(1, 1.4 * s); await turnAt(1, slow, s);
    await ride('g12', 2, 1.9 * s, ['two']); await turnAt(2, slow, s); await ride('g23', 3, 1.9 * s); await turnAt(3, slow, s);
    const e = net.edges.one, f0 = e.f; over(1.5, (k) => { e.f = mix(f0, 1, k); }); net.sumTo = 1; await wide(1.8); await until(() => e.f >= 1);
    net.out = { one: net.edges.one.v, two: net.edges.two.v, t: 0 }; tone(261.6, 2, 0.08); tone(a + b === 2 ? 392 : 329.6, 2.2, 0.08); tone(523.3, 1.8, 0.04);
  }
  async function adder() {
    line.alpha = 0; mem.litTo = 0; await sleep(0.8);
    net.on = true; net.alphaTo = 1; task('Now four gates. Take them one at a time.');
    await sum(1, 0, 1, 2.2); api.game('One and none is one.'); await sleep(4); task('Now one and one.');
    await sum(1, 1, 0.5, 1.4); api.game('One and one is two.'); await sleep(4); net.sumTo = 0; api.road(null);
    sfx('many'); net.manyTo = 1; net.valsTo = 0; await fly(0.5, 0, -1, 4.6); await sleep(1.8);
    // and down again, out of the thousands, into one of them. Nothing is done twice: what comes along the line now is new.
    net.edges = {}; net.plain = 1; net.near = 2; until(() => net.foc > -0.45).then(() => { net.manyTo = 0; }); await fly(NODES[2].x, NODES[2].y, 1, 3.6);
    line.beats.length = 0; line.lanes = 1; line.split = 0; line.sign = null; line.halt = false; line.ease = 1; rack.n = rack.a = rack.to = 0; rack.seats.length = 0; line.alpha = G.alpha = 1; mem.lit = mem.litTo = 1; net.on = false; net.many = 0; G.sinceWord = 0;
  }

  // ---- the level ----
  async function level() {
    api.road([2, 3, 4, 4]); line.alpha = 1; await sleep(0.7);
    first = true; await part('pass', OPEN, 1, [[1], [1], [1]], 2.1); line.label = true;
    await part('pass', 'A bar means STOP. Keep the gate shut.', 1, ['S', [1], 'S', [1]], 1.8); line.label = false;
    await part('and', null, 2, [[1, 1], [1, 0], [0, 1], [1, 1], [0, 0]], 1.85);
    await part('or', null, 2, [[1, 0], [0, 0], [1, 1], [0, 1]], 1.75);
    await part('not', null, 1, [[0], [1], [0], [1], [0]], 1.8);
    await adder();
    return turn();
  }
  async function turn() {
    line.label = true; task('Let the bits through. Not the ones marked STOP.'); sleep(6).then(() => task(null));   // it is minutes since the last one: say the rule once more
    const s = (G.small = createSmall(G)); line.period = 2.7; line.last = line.conv + line.travel * 0.75; let n = 0;
    G.feed = () => { let c = 0; for (const b of line.beats) if (b.state !== 'done') c++; if (c < 2 && s.state === 'alive' && !s.leaning) { n++; add('pass', [1], n % 5 === 3); } };
    await until(() => s.state !== 'alive'); G.feed = null; const free = s.state === 'free'; G.quiet = true; hint(null); for (const b of line.beats) b.leaving = true;
    if (free) { api.audio.amb?.('void', 0); await until(() => s.gone); await sleep(1.4); }
    else {                                                                    // the work goes on as if nothing had happened
      await sleep(3.4); line.beats.length = 0; line.last = line.conv; line.period = 1.6; line.halt = false; const t = clock, b = add('pass', [1]); await until(() => b.state === 'done' || clock - t > 8); if (b.state !== 'done') b.leaving = true; await sleep(1.8);
    }
    line.alpha = 0; mem.litTo = 0; await sleep(1.8); if (free) api.audio.amb?.('void', 0.4);
    return { spared: free, blocked: s.blocked, wait: s.wait(), fx: { ...FX[free ? 0 : 1] } };
  }

  function tick(dt) {
    clock += dt; const e2 = 1 - Math.exp(-dt * 2.4);
    const hd = held() ? 1 : 0; mem.open += (hd - mem.open) * (1 - Math.exp(-dt * (hd ? 24 : 17))); mem.wide += (hd - mem.wide) * (1 - Math.exp(-dt * (hd ? 5 : 12)));
    mem.ring *= Math.exp(-dt * 4.2); mem.warm *= Math.exp(-dt * 2.4); mem.lit += (mem.litTo - mem.lit) * e2; G.alpha += (line.alpha - G.alpha) * e2; line.signA += (line.signTo - line.signA) * (1 - Math.exp(-dt * 5)); net.sumA += (net.sumTo - net.sumA) * e2;
    rack.a += (rack.to - rack.a) * e2; if (rack.gone) rack.gone += dt; for (let i = 0; i < rack.seats.length; i++) { const was = rack.seats[i]; rack.seats[i] += dt; if (was < 1.2 && rack.seats[i] >= 1.2) tone(784, 0.25, 0.03, { pan: 0.4 }); }
    G.lineBulge = 0; if (!net.on) stepLine(dt); G.feed?.(); G.small?.step(dt);
    const sb = G.small?.bulge || 0; mem.bulge += (Math.max(sb, G.lineBulge) - mem.bulge) * (1 - Math.exp(-dt * 16)); mem.by += ((sb > G.lineBulge ? G.small.y : 0) - mem.by) * (1 - Math.exp(-dt * 20));
    if (net.on) {
      net.alpha += (net.alphaTo - net.alpha) * e2; net.many += (net.manyTo - net.many) * (1 - Math.exp(-dt * 1.1)); net.vals += (net.valsTo - net.vals) * e2; if (net.out) net.out.t += dt;
      for (const n in net.edges) { const q = net.edges[n]; if (q.gone) q.gone = Math.min(1, q.gone + dt * 3); }
      for (let i = 0; i < 4; i++) { const q = net.mems[i], on = i === net.active; q.open = on ? mem.open : q.open * Math.exp(-dt * 10); q.wide = on ? mem.wide : q.wide * Math.exp(-dt * 10); q.ring *= Math.exp(-dt * 4); q.warm *= Math.exp(-dt * 2); q.lit += ((i === net.near ? 1 : mix(0.5, 0.05, clamp(net.foc))) - q.lit) * (1 - Math.exp(-dt * 5)); let lean = 0; if (on && net.wait > 0) for (const n of NODES[i].from) if (net.edges[n]?.v) lean = 1 - mem.open; q.bulge += (lean - q.bulge) * (1 - Math.exp(-dt * 12)); }
    }
    for (let i = 0; i < waits.length; i++) if (waits[i].f()) waits.splice(i--, 1)[0].r();
  }
  const size = () => { const old = G.k; G.k = clamp(Math.min(api.w * 1.25, api.h) / 760, 0.62, 1.3); G.reach = api.w * 0.56; D.resize(G); G.small?.rescale(G.k / old); };
  size();
  return {
    start(opts = {}) { rate = opts.rate || 1; if (opts.part === 'turn') line.alpha = 1; return new Promise((r) => { finish = (x) => { if (!dead) { dead = true; r(x); } }; (opts.part === 'turn' ? sleep(1).then(turn) : opts.part === 'net' ? (api.road([2, 3, 4, 4], 5), adder().then(turn)) : level() /* 'turn' and 'net' are for dev pages */).then(finish); }); },
    // Fixed small steps, so the rhythm and the count of seconds do not depend on the frame rate.
    update(dt) { acc += Math.min(dt, 0.05) * rate; while (acc >= STEP) { acc -= STEP; tick(STEP); } },
    draw(ctx, w, h) { D.draw(ctx, w, h, G, clock); },
    resize: size,
    destroy() { dead = true; waits.length = 0; src.clear(); D.dispose(); },
    solve(how) { const q = how === undefined ? (Math.random() < 0.5 ? 0 : 1) : how % 2; finish?.(q === 0 ? { spared: true, blocked: 3, wait: 4.2, fx: { ...FX[0] } } : { spared: false, blocked: 9, wait: 0, fx: { ...FX[1] } }); },
    peek: () => ({ clock, G }),                                              // for dev/gate-page.js only
  };
};
