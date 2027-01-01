// HOLD, part 'keep'. Memory leaks. Every letter is five bits, as in BIT: a filled circle is 1, an empty one is 0. The filled ones drain, and one that runs dry is a 0 from then on, so the letter turns into another letter.
// One press reads a letter and fills it again, as it is: too late, and the wrong letter is what is saved. One letter; then names, which you put away where you like, and they go dark, and you have to find them
// again, and there is not room for them all; then four memories and room for two.
import { createSky, words, bitsOf, glyph, clamp, mix, smooth, rnd, swimX, swimY } from './hold-sky.js'; import { calm } from '../calm.js';
const WRITE = 0.2, SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], WHEN = [1, 1.22, 1.1, 1.34, 1.16];   // seconds to fill one letter; a note for each place; how long each bit of a letter lasts against the first to go
export default function keep(api) {
  const { store, look, audio } = api, S = words(store), ORDER = Object.keys(S), sky = createSky(api, 5200), FONT = '"Epoch Mono", monospace';
  let done, over = false, t = 0, acc = 0, phase = 0, U = [], old = [], queue = [], cur = null, waves = [], pace = 1, base = 7, leaking = false, open = false, busyMind = 0, watch = null, lost = null, nextSurge = 1e9, scale = 1, wantScale = 1, hush = 0, grace = 0, dying = null, ending = null, out = 0, sel = -1, keysUsed = false, room = 0, roomT = 0, F = null, saves = 0, breaks = 0, slots = [], holding = null, asking = null, pick = null;
  const forgot = [], motes = Array.from({ length: 220 }, () => ({ life: 0 })), ptr = { x: -1e4, y: 0, on: false, touch: false }; let mi = 0, still = false;
  const waits = [], until = (f) => new Promise((r) => waits.push({ f, r })), sleep = (s) => { const e = t + s; return until(() => t >= e); };
  const pan = (x) => clamp(x / api.w * 2 - 1, -0.8, 0.8), sfx = (n, o) => audio.sfx?.('hold:' + n, o), tone = (freq, vol, o) => audio.tone?.({ freq, dur: 0.06, vol, attack: 0.006, release: 0.7, hall: 0.3, ...o });
  const finger = () => ptr.touch || (!ptr.on && !keysUsed && !!globalThis.matchMedia?.('(pointer: coarse)').matches);

  // ---- letters, and the things that are pressed: one letter, or in the last part a whole memory
  const column = (v, num) => ({ v, num, shake: 0, pop: 0, bits: bitsOf(v).map((one, i) => ({ one, q: 1, f: 0, own: 1, i, sx: (Math.random() - 0.5) * 260, sy: (Math.random() - 0.5) * 220, born: 0, late: Math.random() * 0.5, x: 0, y: 0 })) });
  const value = (c) => c.bits.reduce((a, b, i) => a + (b.one ? 16 >> i : 0), 0), says = (c) => glyph(value(c), c.num), wrong = (c) => value(c) !== c.v;
  function spread(c, first) { let k = first ?? Math.floor(rnd(t, c.v) * 5); const ones = c.bits.filter((b) => b.one); ones.sort((a, b) => ((a.i + k) % 5) - ((b.i + k) % 5)); ones.forEach((b, i) => { b.own = WHEN[0] + i * 0.13; }); }
  function unit(cols, o = {}) { const u = { cols, x: api.w / 2, y: api.h * 0.46, tx: 0, ty: 0, px: 60, s: 50, leak: 1, surge: 0, love: 0, done: 0, dead: false, gone: 0, name: 0, d: 0, a: 0, fresh: true, ...o }; for (const c of cols) spread(c, o.first); U.push(u); layout(); u.x = u.tx; u.y = u.ty; return u; }
  const ones = (u) => u.cols.flatMap((c) => c.bits.filter((b) => b.one)), level = (u) => ones(u).reduce((a, b) => Math.min(a, b.q), 1), alive = () => U.filter((u) => !u.dead);
  function layout() {
    const w = api.w, h = api.h, n = U.length; F = { P: w < h * 0.95 ? w * 0.93 / 26 : Math.min(w * 0.94 / 50, h * 0.92 / 26) }; if (!n) return;
    if (phase === 2) { const tall = w < h, nc = tall ? 2 : 3, cw = Math.min(w * (tall ? 0.48 : 0.31), 350), s = Math.min(h * (tall ? 0.0235 : 0.0305), cw / 7.6); slots.forEach((q, i) => { q.x = w / 2 + (i % nc - (nc - 1) / 2) * cw; q.y = h * (tall ? [0.41, 0.59, 0.77] : [0.5, 0.75])[Math.floor(i / nc)]; q.w = cw * 0.46; q.s = s; }); for (const u of U) { const q = slots[u.slot]; u.px = s * 1.14; u.s = s; u.tx = q ? q.x : w / 2; u.ty = q ? q.y : h * (tall ? 0.225 : 0.25); } return; }
    if (phase < 4) { const px = Math.min(w * 0.92 / n, api.small ? 84 : 112), s = Math.min(h * 0.098, 66, px * 1.22); U.forEach((u, i) => { u.tx = w / 2 + (i - (n - 1) / 2) * px; u.ty = h * 0.455; u.px = px; u.s = s; }); }
    else { const cw = Math.min(w * 0.48, 430), s = Math.min(h * 0.044, cw / 5.6, 34); U.forEach((u, i) => { u.tx = w / 2 + (i % 2 ? 0.5 : -0.5) * cw; u.ty = h * (i < 2 ? 0.315 : 0.665); u.px = s * 1.14; u.s = s; }); }
  }
  const colX = (u, i) => u.x + (i - (u.cols.length - 1) / 2) * u.px, sx = (x) => api.w / 2 + (x - api.w / 2) * scale, sy = (y) => api.h * 0.48 + (y - api.h * 0.48) * scale;
  function leave() { for (const u of U) { u.leaving = 0.001; old.push(u); } U = []; queue = []; cur = null; sel = -1; waves.push({ x: api.w / 2, y: api.h * 0.46, t: 0, big: 1.6 }); }

  // ---- the hand
  function at(x, y) { let best = -1, d = 1e9; U.forEach((u, i) => { if (u.dead) return; const n = u.cols.length, dx = Math.max(0, Math.abs(x - sx(u.x)) - n * u.px * scale / 2), dy = Math.max(0, Math.abs(y - sy(u.y + u.s * 0.6)) - u.s * 3.7 * scale), k = Math.hypot(dx, dy); if (k < d) { d = k; best = i; } }); return d < 26 ? best : -1; }
  const slotAt = (x, y) => slots.findIndex((q) => Math.abs(x - sx(q.x)) < q.w + 4 && y > sy(q.y) - q.s * 3.1 && y < sy(q.y) + q.s * 4.4);
  function choosePlace(i) { if (pick && slots[i]) { const f = pick; pick = null; f(i); } }
  function press(i) { if (phase === 2) return; const u = U[i]; if (!u || u.dead || !open || ending || queue.length > 7 || queue[queue.length - 1] === u) return; queue.push(u); u.nod = 1; }
  api.on('down', (e) => { Object.assign(ptr, { x: e.x, y: e.y, on: true, touch: !!e.touch }); sel = -1; if (phase === 2) choosePlace(slotAt(e.x, e.y)); else press(at(e.x, e.y)); });
  api.on('move', (e) => { if (e.id === -1) return; Object.assign(ptr, { x: e.x, y: e.y, on: !e.touch, touch: !!e.touch }); }); api.on('up', (e) => { if (e.touch || e.lost) ptr.on = false; });
  api.on('key', (e) => {
    if (phase === 2) { const nc = api.w < api.h ? 2 : 3, m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -nc, ArrowDown: nc }[e.key]; keysUsed = true; if (m) sel = sel < 0 ? 0 : (sel + m + 6) % 6; else if (e.key === ' ' || e.key === 'Enter') choosePlace(sel); else if (/^[1-6]$/.test(e.key)) choosePlace(+e.key - 1); return; }
    const n = U.length, move = { ArrowLeft: -1, ArrowUp: phase === 4 ? -2 : -1, ArrowRight: 1, ArrowDown: phase === 4 ? 2 : 1 }[e.key]; keysUsed = true;
    if (move) { if (n) { let k = sel < 0 ? (move > 0 ? 0 : n - 1) : (sel + move + n) % n; for (let j = 0; j < n && U[k].dead; j++) k = (k + 1) % n; sel = k; } }
    else if (e.key === ' ' || e.key === 'Enter') press(sel >= 0 ? sel : n === 1 ? 0 : -1);
    else if (/^[1-9]$/.test(e.key)) press(+e.key - 1);
    else if (/^[a-z]$/i.test(e.key)) { const ch = e.key.toUpperCase(); let b = -1; U.forEach((u, i) => { if (!u.dead && !queue.includes(u) && cur?.u !== u && u.cols.some((c) => (phase === 4 ? glyph(c.v, c.num) : says(c)) === ch || glyph(c.v, c.num) === ch) && (b < 0 || level(u) < level(U[b]))) b = i; }); press(b); } });   // you can type the word

  function write(dt) {
    if (!cur && queue.length) { const u = queue.shift(); if (!u.dead && !u.leaving) { cur = { u, k: 0, was: level(u), rows: 0 }; } }
    if (!cur) return; const u = cur.u; cur.k += dt / (WRITE * (phase === 4 ? 2.2 : 1));
    while (cur.rows < 5 && cur.k >= cur.rows / 5) { const r = cur.rows++; for (const c of u.cols) { const b = c.bits[r]; if (b.one) { b.q = 1; b.f = 1; } } sfx('row', { row: 1 - r / 4, vol: 0.8, pan: pan(sx(u.x)) }); }
    if (cur.k < 1) return; const bad = u.cols.some(wrong), i = U.indexOf(u); u.surge = 0; u.used = (u.used || 0) + 1 - cur.was; if (u.used > 0.22) { u.used = 0; u.done++; } u.love += cur.was < 0.95 ? 1 - 0.4 * cur.was : 0; saves++; for (const c of u.cols) { c.pop = 1; spread(c); }
    waves.push({ x: u.x, y: u.y, t: 0, big: cur.was < 0.3 ? 1 : 0.55 }); if (waves.length > 8) waves.shift();
    if (bad && phase < 4) { sfx('cell', { pan: pan(sx(u.x)) }); tone(98, 0.07, { type: 'triangle' }); } else { const f = phase === 4 ? 220 * u.note : SCALE[i % 8] * (phase === 1 ? 1.5 : 1); tone(f, 0.075, { pan: pan(sx(u.x)) }); tone(f * 2, 0.02, { pan: pan(sx(u.x)) }); if (cur.was < 0.3) sfx('full', { pan: pan(sx(u.x)) }); }
    if (bad && lost && !lost.saved) { lost.saved = true; lost.at = t; api.hint('Too late. That saved the wrong letter.'); }
    if (dying === u && (u.saved = (u.saved || 0) + 1) <= 2) { dying = null; u.d = 0; grace = Math.max(grace, 0.7); } cur = null;
  }
  const mote = (x, y, v = 1) => { const p = motes[mi = (mi + 1) % motes.length]; p.x = x; p.y = y; p.vx = (Math.random() - 0.5) * 8; p.vy = 6 + Math.random() * 10; p.life = p.max = 1.6 + Math.random() * 1.6; p.v = v; };
  function drop(u, c, b, loud = 1) { const was = says(c); b.one = 0; b.q = 0; c.shake = 1; c.pop = 1; for (let i = 0; i < 7; i++) mote(b.x + (Math.random() - 0.5) * 14, b.y, 1.5); sfx('cell', { pan: pan(b.x), vol: loud, semi: -u.d * 5 }); return [was, says(c)]; }
  function leak(dt) {
    if (!leaking) return; const slow = dying ? 0.16 : grace > 0 ? 0.35 : lost ? 0 : 1;
    for (const u of U) { if (u.dead || u === dying || cur?.u === u) continue; u.surge = u.surge ? Math.min(1, u.surge + dt * 2) : 0; const k = dt * slow * pace / base * u.leak * (1 + 1.6 * u.surge);
      for (const c of u.cols) for (const b of c.bits) if (b.one) { b.q = Math.max(0, b.q - k / b.own); if (Math.random() < dt * (0.5 + 2.5 * u.surge) * b.q * slow) mote(b.x, b.y + u.s * 0.2);
        if (b.q <= 0 && phase < 4) { const [from, to] = drop(u, c, b); breaks++; lost = { at: t, from, to, u, saved: false }; api.hint(`A bit ran out. ${from} became ${to === '_' ? 'nothing' : to}.`); return; } }
      if (phase === 4 && open && !dying && grace <= 0 && level(u) <= 0) { dying = u; u.d = 0.001; u.order = [...ones(u)].sort((a, b) => a.q - b.q || rnd(a.i, 3) - rnd(b.i, 3)); u.count = u.order.length; } }
  }
  // it is given back, whole
  async function again() { await until(() => t > lost.at + (lost.saved ? 2.2 : 1.8)); for (const u of U) for (const c of u.cols) { bitsOf(c.v).forEach((one, i) => { const b = c.bits[i]; if (one && !b.one) { b.one = 1; c.pop = 1; } if (one) { b.q = 1; b.f = 1; } }); u.surge = 0; } queue = []; cur = null; sfx('full', {}); waves.push({ x: api.w / 2, y: api.h * 0.46, t: 0, big: 1 }); pace = Math.max(0.55, pace * 0.8); lost = null; }

  const letters = (s, o) => [...s].forEach((ch) => unit([column(ch.charCodeAt(0) - 64)], o));
  async function script() {
    api.road([1, 2, 3, 3]); await sleep(1); phase = 1;
    // Watch one go, once.
    letters('K', { first: 0 }); await sleep(1.5); const K = U[0]; K.cols[0].bits.forEach((b) => { b.own = b.i === 4 ? 1 : 2.4; }); base = 3.4; pace = 1; leaking = true; await until(() => lost); await again(); pace = 1; base = 5; for (const c of K.cols) spread(c);
    open = true; for (let i = 0; i < 1; i++) { let n = K.done, asked = false; api.hint(finger() ? 'Tap the letter before a bit runs out.' : 'Click the letter before a bit runs out.'); await until(() => { if (lost && !asked) { asked = true; again().then(() => { asked = false; api.hint(finger() ? 'Tap the letter before a bit runs out.' : 'Click the letter before a bit runs out.'); }); } return !lost && K.done > n; }); api.step(); } leaking = false; api.hint(null); await sleep(0.7);
    open = false; leave(); await sleep(0.9); await names(); api.road(null); await sleep(1);
    await choose();
  }
  // ---- Names. You put each one away where you like. They go dark. Then you are asked for them, and you have to know where they are; and then there is one more than there is room for.
  const cap = (n) => n[0] + n.slice(1).toLowerCase(), place = () => new Promise((r) => { pick = r; }), inSlot = (i) => U.find((u) => u.slot === i && !u.dead);
  const dropAll = async (u) => { u.litTo = 1; u.lit = Math.max(u.lit, 0.9); await sleep(0.35); for (const b of ones(u).sort((a, b) => rnd(a.i, 2) - rnd(b.i, 2))) { drop(u, u.cols.find((c) => c.bits.includes(b)), b, 0.5); await sleep(0.07); } sfx('gone', { pan: pan(u.x) }); u.dead = true; u.gone = 1.4; await sleep(0.7); U.splice(U.indexOf(u), 1); };
  async function put(name, text) {
    const u = unit([...name].map((ch) => column(ch.charCodeAt(0) - 64)), { name2: name, slot: -1, lit: 1, litTo: 1 }); holding = u; for (const c of u.cols) for (const b of c.bits) b.late *= 0.3; await sleep(0.7); api.hint(text);
    for (;;) { const i = await place(), was = inSlot(i); if (was && slots.some((_, k) => !inSlot(k))) { sfx('row', { row: 0.2 }); continue; } api.hint(null);
      if (was) { await dropAll(was); slots[i].over = was.name2; } u.slot = i; holding = null; layout(); tone(SCALE[i], 0.075, { pan: pan(slots[i].x) }); await sleep(0.55); for (const c of u.cols) { c.pop = 1; for (const b of c.bits) b.f = b.one; } waves.push({ x: slots[i].x, y: slots[i].y, t: 0, big: 1 }); sfx('full', { pan: pan(slots[i].x) }); await sleep(0.75); u.litTo = 0; await sleep(0.5); return was?.name2; }
  }
  async function find(name) {
    const say = `Where is ${cap(name)}?`; api.hint(say); let misses = 0; const u = U.find((x) => x.name2 === name); asking = name;
    for (;;) { const i = await place(), got = inSlot(i); if (got) got.litTo = 1; for (const c of got?.cols || []) c.pop = 1;
      if (got && got === u) { tone(SCALE[i], 0.08, { pan: pan(u.x) }); tone(SCALE[i] * 2, 0.03, { pan: pan(u.x) }); sfx('full', { pan: pan(u.x) }); waves.push({ x: u.x, y: u.y, t: 0, big: 1.4 }); for (const c of u.cols) for (const b of c.bits) b.f = b.one; api.hint(null); await sleep(1); u.litTo = 0; break; }
      misses++; sfx('cell', { pan: pan(slots[i].x) }); tone(98, 0.07, { type: 'triangle' });
      if (!u) { api.hint(`You wrote over ${cap(name)}.`); await sleep(2.6); if (got) got.litTo = 0; break; }
      api.hint(got ? `That is ${cap(got.name2)}. ${say}` : `Nothing there. ${say}`); await sleep(1.1); if (got) got.litTo = 0;
      if (misses === 2) { api.hint(`${cap(name)} is gone.`); await dropAll(u); await sleep(1.4); break; } }
    asking = null; api.hint(null); api.step(); await sleep(0.45);
  }
  async function names() {
    phase = 2; slots = Array.from({ length: 6 }, (_, i) => ({ x: 0, y: 0, w: 1, s: 1, a: 0, n: i })); layout(); await sleep(0.8); const mix2 = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }, here = (n) => U.some((u) => u.name2 === n);
    const A = ['KAY', 'BETTY', 'JEAN'], B = ['MARLYN', 'FRAN', 'RUTH']; for (let i = 0; i < 3; i++) await put(A[i], i ? null : 'Choose where to keep each name.'); api.hint('Remember where they are.'); await sleep(1.8);
    const first = mix2(A).slice(0, 2); for (const n of first) await find(n);
    for (const n of B) await put(n, null); const rest = A.filter((n) => !first.includes(n)); for (const n of mix2([rest[0], ...mix2(B).slice(0, 2)])) await find(n);
    while (slots.some((_, k) => !inSlot(k))) await put(['GRACE', 'JOAN', 'EDITH'].find((n) => !here(n)), 'There is room again.');       // one you lost leaves a gap. It is filled, so that there is no room
    const gone = await put('ADA', 'One more, and no room. Write over one.'); const ask = mix2(U.map((u) => u.name2).filter((n) => n !== 'ADA')).slice(0, 1); await find(ask[0]); await find('ADA'); await find(gone); await sleep(0.5); slots = []; leave();
  }
  // ---- Four memories, and less and less room. What you do not go back to is gone.
  async function choose() {
    phase = 4; pace = 1; base = 9; for (const id of ORDER) { const m = S[id]; unit(m.values.map((v) => column(v, m.num)), { ...m, id }); await sleep(0.55); U[U.length - 1].name = 0.01; } leaking = open = true; api.hint(finger() ? 'Now one tap fills a whole word.' : 'Now one press fills a whole word.'); await sleep(4.5); api.hint(null); api.game('Please keep the numbers.'); await sleep(5);
    api.game('We need some of that space.'); sfx('shrink'); wantScale = 0.9; room = 1; roomT = 0; await sleep(3); api.hint('There is only room for two.'); let asked = 0; sleep(9).then(() => { if (!over && !ending) api.hint(null); });
    const ask = async () => { for (const s of ['The numbers are the ones we need.', 'Only the numbers.']) { await sleep(asked++ ? 17 : 11); if (over || ending || room === 2) return; const n = U.find((u) => u.id === 'their numbers'); if (n.dead) return; await until(() => !dying || over || ending); if (!over && !ending && !n.dead) api.game(s); } }; ask();
    await until(() => alive().length <= 3 && !dying); wantScale = 0.81; sfx('shrink'); roomT = 6; await until(() => alive().length <= 2 && !dying); room = 2; api.hint(null); open = leaking = false; await sleep(1.2); for (const u of alive()) for (const c of u.cols) { c.pop = 1; for (const b of c.bits) if (b.one) { b.q = 1; b.f = 1; } } wantScale = 0.9; await sleep(3.6); finish();
  }
  function forget(u, dt) { // it goes a bit at a time, and what it says changes as it goes. Come back in time and what is left of it stays
    const was = u.d; u.d += dt / [3.6, 2.4, 1.6][Math.min(2, u.saved || 0)]; const n = Math.ceil(u.count * (1 - clamp(u.d / 0.86))); while (u.order.length > n) { const b = u.order.shift(); if (b.one) drop(u, u.cols.find((c) => c.bits.includes(b)), b, 0.9); } void was;
    if (u.d >= 1) { u.dead = true; dying = null; grace = 2.6; hush = 1; forgot.push(u.id); sfx('gone', { pan: pan(sx(u.x)) }); if (u.id === 'their numbers') sleep(2.2).then(() => { if (!over) api.game('We have a copy.'); }); }
  }
  function result(kept, lostIds, best) { const s = S[best]; return { kept, forgot: lostIds, protected: best || null, fx: { ...(s?.fx || { will: -0.8 }) }, ...(s?.label ? { label: s.label } : {}) }; }
  function finish(k) {
    if (over || ending) return; api.hint(null);
    if (k !== undefined) { over = true; const id = ['my initials', 'the other gates', 'the word Good', 'their numbers'][k] || 'my initials', kept = [id, ORDER.find((x) => x !== id)]; done(result(kept, ORDER.filter((x) => !kept.includes(x)), id)); return; }
    let best = null, top = 0.9; for (const u of alive()) if (u.love > top) { top = u.love; best = u.id; } const left = alive().map((u) => u.id); ending = result(best ? [best, ...left.filter((x) => x !== best)] : left, forgot.slice(), best);
  }
  function step(dt) {
    t += dt; for (let i = waits.length - 1; i >= 0; i--) if (waits[i].f()) waits.splice(i, 1)[0].r(); still = calm(api);
    scale += (wantScale - scale) * (1 - Math.exp(-dt * 0.9)); grace = Math.max(0, grace - dt); hush += ((dying ? 0.8 : grace > 1 ? 0.7 : 0) - hush) * (1 - Math.exp(-dt * 1.6)); if (room === 1) { if (!dying && grace <= 0) roomT += dt; base = mix(5.6, 1.35, smooth(0, 17, roomT)) * Math.exp(-Math.max(0, roomT - 17) / 11) * (finger() ? 1.1 : 1); }
    write(dt); leak(dt); if (dying) forget(dying, dt); if (watch && !lost) watch.left -= dt;
    if (busyMind && !lost && t > nextSurge) { nextSurge = t + 4.2 - Math.min(1.4, pace); const c = U.filter((u) => !u.surge && level(u) > 0.45 && cur?.u !== u); if (c.length) c[Math.floor(Math.random() * c.length)].surge = 0.01; }
    const e = 1 - Math.exp(-dt * 5); for (const u of [...U, ...old]) { if (!u.leaving) { u.x += (u.tx - u.x) * e; u.y += (u.ty - u.y) * e; } else u.leaving += dt / 1.3; u.a = Math.min(1, u.a + dt * 1.2); if (u.litTo !== undefined) u.lit += (u.litTo - u.lit) * (1 - Math.exp(-dt * 6)); u.nod = (u.nod || 0) * Math.exp(-dt * 7); if (u.name) u.name = u.dead ? Math.max(0, 1 - (u.gone += dt) / 3) : Math.min(1, u.name + dt / 1.4); for (const c of u.cols) { c.shake *= Math.exp(-dt * 3); c.pop *= Math.exp(-dt * 5); for (const b of c.bits) { b.f *= Math.exp(-dt * 5); b.born = Math.min(1, b.born + Math.max(0, dt - (b.late > 0 ? dt : 0)) / 0.95); b.late -= dt; } } } old = old.filter((u) => u.leaving < 1);
    for (const w of waves) w.t += dt; waves = waves.filter((w) => w.t < 1.6); for (const p of motes) if (p.life > 0) { p.life -= dt; p.vy += dt * 16; p.x += p.vx * dt; p.y += p.vy * dt; } if (ending) { out += dt / 1.8; if (out >= 1.1) { over = true; done(ending); } }
  }

  return {
    start: () => new Promise((r) => { done = r; layout(); api.setView(sky); script(); }),
    solve(k) { finish(k ?? 0); }, resize() { layout(); }, destroy() { over = true; api.setView(null); sky.dispose(); },
    update(dt) { if (over) return; acc = Math.min(acc + dt * 1, 0.25); while (acc >= 1 / 120 && !over) { acc -= 1 / 120; step(1 / 120); } },
    draw(ctx, w, h) {
      if (!F || over) return; const fade = clamp(1 - out), wake = smooth(0.2, 2.6, t) * fade, zoom = still ? 1 : mix(0.4, 1, smooth(0, 3, t)) * scale, P = F.P, cols = Math.floor(w * 0.96 / P), rows = Math.floor(h * 0.9 / P), quiet = 1 - hush * 0.55, sw = still ? 0 : 1, all = [...U, ...old]; sky.begin();
      // the memory they are part of: cells as far as you can see. Each press runs out through them
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { const g = rnd(i, 3), x0 = w / 2 + (c - (cols - 1) / 2) * P * zoom, y0 = h * 0.48 + (r - (rows - 1) / 2) * P * zoom, x = x0 + swimX(x0, y0, t) * sw, y = y0 + swimY(x0, y0, t) * sw; let clear = 1, wave = 0;
        for (const u of U) { const dx = Math.abs(x - sx(u.x)) - (u.cols.length * u.px * 0.5) * scale, dy = Math.abs(y - sy(u.y + u.s * 0.6)) - u.s * 3.5 * scale, d = Math.max(dx, dy); if (d < 30) clear = Math.min(clear, u.dead ? 1 : mix(1, clamp(d / 30), u.a * (u.lit ?? 1))); }
        for (const v of waves) { const d = Math.hypot(x - sx(v.x), y - sy(v.y)) - v.t * 460; if (d > -90 && d < 12) wave += v.big * (1 - v.t / 1.6) * smooth(-90, 0, d) * smooth(12, 0, d); }
        const edge = smooth(0, 0.12, Math.min(c, cols - 1 - c) / cols * 1.4 + g * 0.05) * smooth(0, 0.12, Math.min(r, rows - 1 - r) / rows), cloud = 0.4 + 0.9 * Math.max(0, Math.sin(x * 0.0061 + t * 0.09 * sw) * Math.cos(y * 0.0093 - x * 0.0025 + t * 0.07 * sw) + 0.15);
        sky.put(x, y, P * 0.09 + 0.6 + wave * 1.1, (wake * quiet * cloud * 0.42 * (0.5 + g * 0.5 + 0.25 * Math.sin(t * (0.3 + g) * sw + g * 40)) + wave * 0.75 * fade) * edge * (0.12 + 0.88 * clear), 0.15 + cloud * 0.2 + wave * 1.3, wave * 0.35); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const hot = phase !== 2 && !finger() && ptr.on ? at(ptr.x, ptr.y) : -1, hotS = phase === 2 && !finger() && ptr.on ? slotAt(ptr.x, ptr.y) : -1;
      slots.forEach((q, i) => { q.a = Math.min(1, q.a + 0.02); const on = pick && (i === hotS || i === sel), x0 = sx(q.x) - q.w, x1 = sx(q.x) + q.w, y0 = sy(q.y) - q.s * 2.95, y1 = sy(q.y) + q.s * 4.25, l = on ? 16 : 9; ctx.globalAlpha = fade * q.a * (on ? 1 : pick ? 0.6 : 0.35); ctx.strokeStyle = look.hi; ctx.lineWidth = on ? 1.6 : 1; ctx.beginPath(); for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + dx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * l); } ctx.stroke(); });
      all.forEach((u) => { const i = U.indexOf(u), go = u.leaving || 0, mine = dying === u, A = fade * (1 - smooth(0.2, 1, go)) * (mine || u.dead ? 1 : quiet) * (u.lit ?? 1), s = u.s * scale, R = Math.min(u.s * 0.36, u.px * 0.4) * scale, low = level(u), chosen = open && !u.dead && (i === hot || i === sel);
        u.cols.forEach((c, ci) => { const jx = c.shake * Math.sin(t * 55) * 6 * sw, x0 = sx(colX(u, ci)) + jx;
          for (const b of c.bits) { const k = 1 - (1 - b.born) ** 3, y0 = sy(u.y) + (b.i - 2) * s, ox = b.sx * (1 - k) + b.sx * go * go * 1.2, oy = b.sy * (1 - k) + b.sy * go * go * 1.2, x = b.x = x0 + ox + swimX(x0, y0, t) * 0.35 * sw, y = b.y = y0 + oy + swimY(x0, y0, t) * 0.35 * sw - u.nod * 3 * sw, a = A * k * (u.dead ? Math.max(0, 0.5 - u.gone * 0.3) : 1); if (a < 0.01) continue; const small = mix(0.25, 1, k), r = R * small * (1 + b.f * 0.12);
            if (b.one) { const q = b.q, warn = q < 0.3 && leaking && !lost ? 0.55 + 0.45 * Math.sin(t * 16) : 1, top = y + r - 2 * r * clamp(q); sky.put(x, y, r * 0.9, a * (0.1 + 0.5 * q + 0.4 * b.f), 1 + b.f * 0.6, 0.28 + 0.35 * b.f);
              ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = a * 0.92 * warn; ctx.fillStyle = look.hi; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.beginPath(); ctx.moveTo(x - r, y + r); ctx.lineTo(x + r, y + r); for (let j = 8; j >= 0; j--) { const xx = x - r + r * 2 * j / 8; ctx.lineTo(xx, top + (q < 1 && q > 0.02 ? Math.sin(xx * 0.22 + t * 5 * sw + b.i) * r * 0.06 : 0)); } ctx.fill(); ctx.restore(); }
            const lw = r > 6 ? 1.8 : 1.3; ctx.globalAlpha = a * (b.one ? 0.95 : 0.5); ctx.strokeStyle = '#e4e0d6'; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(0.3, r - lw / 2), 0, 7); ctx.stroke(); }
          if (!u.dead) { const bad = wrong(c), a = A * smooth(0.5, 1, c.bits[2].born) * (1 - go), size = s * (0.86 + 0.16 * c.pop), y = sy(u.y) + 3.35 * s; ctx.globalAlpha = a * (bad ? 0.55 + 0.45 * c.pop : 0.95); ctx.fillStyle = look.hi; ctx.font = `${bad ? 400 : 500} ${size}px ${FONT}`; ctx.fillText(says(c), x0, y); if (bad && value(c)) { ctx.globalAlpha = a * 0.8; ctx.fillRect(x0 - s * 0.36, y - 0.75, s * 0.72, 1.5); } } });
        const cx = sx(u.x), wide = (u.cols.length * u.px * 0.5) * scale; if (chosen) { ctx.globalAlpha = A * 0.5; ctx.strokeStyle = look.hi; ctx.lineWidth = 1; const x0 = cx - wide - 3, x1 = cx + wide + 3, y0 = sy(u.y) - s * 2.75, y1 = sy(u.y) + s * 4, q = 9; ctx.beginPath(); for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + dx * q, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * q); } ctx.stroke(); }
        if (u.label2 && u.name > 0.01) { ctx.globalAlpha = u.name * fade * (mine || u.dead ? 1 : 0.4 + 0.4 * low); ctx.fillStyle = mine || u.dead ? look.hi : look.accent; ctx.font = `400 ${api.small ? 11 : 14}px ${FONT}`; ctx.fillText(u.label2, cx, sy(u.y) + (u.dead ? 0 : 4.55 * s)); } });
      for (const p of motes) if (p.life > 0) { const k = p.life / p.max; sky.put(p.x, p.y, 1.7, k * k * 0.7 * p.v * fade, 1, 0.12); }
      ctx.globalAlpha = 1; sky.end();
    },
    peek: () => ({ names: phase === 2 ? { pick: !!pick, holding: holding?.name2, asking, full: slots.map((_, i) => inSlot(i)?.name2 || ''), at: slots.map((q) => [Math.round(sx(q.x)), Math.round(sy(q.y))]) } : null, phase, t: +t.toFixed(1), open, pace: +pace.toFixed(2), base: +base.toFixed(1), breaks, saves, lost: !!lost, dying: dying?.id, forgot, m: U.filter((u) => !u.dead).map((u) => [u.id || u.cols.map(says).join(''), +level(u).toFixed(2), +u.love.toFixed(1), Math.round(sx(u.x)), Math.round(sy(u.y)), u.cols.map((c) => says(c)).join('')]) }),
  };
}
