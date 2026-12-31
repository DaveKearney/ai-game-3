// WORDS. You are a language model: guess what comes next. The writing and the counting are in words-text.js.
//   0 a shopping list with letters missing: there is a right answer, so the task explains itself   1 letters when only one can be seen, then two (Markov, Shannon)   2 words when only one can be seen
//   3 looking back and lighting the clues (attention, 2017)   4 what they write about the room next door   5 "I", and the word after it
// What the model cannot see is dark. The empty places after the gap are how much is left to write. The marks at the bottom are the whole level.
// Likelihood is only ever nearness: a likely word hangs close, large and bright; an unlikely one is far off, small and dim. Draw one in: drag it to the gap, or tap it.
// Keys: arrows choose and Enter or Space draws in; or type its first letter. Down goes back into the text (Space lights a word), Up returns.
// SOUNDS for AUDIO (this file plays the pitched notes itself with tone(); these are the texture round them, all soft):
//   words:letter  a letter lands: tiny, dry, like a type slug on felt      words:take   a word lets go of the dark and comes: short breath inwards
//   words:land    a word arrives in the line: small weight                 words:right  it was the true word: warm bloom, 1.2 s
//   words:wrong   the word does not belong and drops away: soft, falling, never a buzzer      words:true  the true word pushes in: cold, small
//   words:light   an earlier word is lit: glass, close                     words:doc    new writing rises out of the black: paper heard through a wall
//   words:out     one "it" goes out in the dark: a pinched wick             words:far    something a long way off begins to come nearer: 11 s, almost nothing
//   words:i       the word I arrives: one low, near, bodily note            words:four   four words arrive at once, all equal: one breath held
import { calm as isCalm } from '../calm.js'; import { LOOK, DREAD, SELF, nextLetters, nextWords, attend, keyOf } from './words-text.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), near = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const PENT = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83], CHORDS = [[50, 57, 66, 69, 74], [55, 62, 67, 71, 74], [47, 54, 62, 66, 71], [45, 57, 61, 64, 69], [50, 57, 62, 66, 69], [52, 59, 64, 67, 71], [43, 55, 62, 66, 71], [47, 54, 62, 64, 71], [40, 52, 59, 64, 71], [38, 50, 57, 64, 69], [38, 50, 57, 62, 69]];
const FONT = '"Epoch Mono", monospace', SHOW = { halloran: 'Halloran', norwich: 'Norwich' };

export default (api) => {
  const { audio } = api, calm = () => isCalm(api);
  let clock = 0, dead = false, finish, timers = [], tones = new Set(), glow, item = null, picks = null, busy = null, keys = false, inText = false, focus = null, grab = null, dreadK = 0, chosen = null, hovering = null;
  let T = null, old = null, C = [], ghosts = [], motes = [], past = [], far = null, four = false, clued = 0, since = 0, nudged = false;
  const after = (s, f) => timers.push({ t: clock + s, f }), sleep = (s) => new Promise((r) => after(s, r));
  const dwell = (s) => sleep(s);   // nothing the player presses can cut a pause short
  const sfx = (n, o) => audio.sfx?.('words:' + n, o), pan = (x) => clamp((x / api.w) * 2 - 1, -1, 1) * 0.6;
  const note = (m, vol, dur, o = {}) => audio.tone?.({ freq: hz(m), vol, dur, attack: 0.008, release: 0.5, hall: 0.25, ...o });
  const hold = (o) => { const h = audio.tone?.(o); if (h) tones.add(h); return { set: (p) => h?.set?.(p), stop: () => { h?.stop?.(); tones.delete(h); } }; };

  // ---- the writing. A block is a list of words with places; the gap is always at its end
  const wide = (s, size) => s.length * size * 0.6;                                                          // Epoch Mono: every letter is 0.6 em
  function block({ from = '', words = [], size, chars = false, y = 0.585, fixed = 0, room = 9, left = 0, win = 0 }) { const b = { from, words: [], size0: size, chars, y, fixed, room, left, win, slots: [], a: 0, goal: 1, gap: { x: api.w / 2, y: api.h * y, w: 40, a: 0, goal: 0 } }; words.forEach((s, i) => b.words.push(word(s, (T ? 0.24 : 0.05) + i * 0.035))); lay(b, true); return b; }
  const word = (s, late = 0) => ({ s, k: keyOf(s), x: 0, y: 0, w: 0, tx: 0, ty: 0, a: 0, late, lit: 0, on: false, glow: 0, seen: 1, no: 0, tint: 1, drop: 0 });
  function lay(b, snap) {
    const w = api.w, small = api.small, size = b.size = b.size0 || (small ? 17 : clamp(w * 0.0165, 19, 23)), max = b.chars ? w : Math.min(w - (small ? 40 : 160), size * 0.6 * (small ? 40 : 46)), lh = b.lh = size * 1.62, sp = b.chars ? 0 : size * 0.6; let x = 0, l = 0, longest = 0; b.max = max;
    for (const q of b.words) { q.w = wide(q.s, size); if (x && x + q.w > max) { x = 0; l++; } q.tx = x; q.l = l; x += q.w + sp; longest = Math.max(longest, x - sp); }
    b.gap.tw = b.chars ? size * 0.6 : wide('x'.repeat(b.room > 7 ? 6 : b.room), size); if (b.gap.goal > 0 && x && x + wide('x'.repeat(b.room), size) > max && !b.chars) { x = 0; l++; } b.gap.tx = x; b.gap.l = l; if (b.gap.goal > 0) longest = Math.max(longest, x + b.gap.tw);
    const slots = []; if (b.left && b.gap.goal > 0) { let sx = x + b.gap.tw + sp, sl = l; const sw = b.chars ? size * 0.6 : size * 1.8; for (let i = 0; i < b.left; i++) { if (!b.chars && sx + sw > max) { sx = 0; sl++; } slots.push({ tx: sx, l: sl, w: sw - (b.chars ? 5 : 0) }); sx += sw + sp; } }
    b.lines = l + 1; const x0 = Math.max(14, (w - (b.fixed ? Math.min(max, wide('x'.repeat(b.fixed), size)) : longest)) / 2), y0 = api.h * b.y; b.x0 = x0; b.top = y0 - size;
    b.slots = slots.map((q) => ({ x: x0 + q.tx, y: y0 + q.l * lh, w: q.w }));
    for (const q of [...b.words, b.gap]) { q.tx += x0; q.ty = y0 + q.l * lh; if (snap || q.fresh) { q.x = q.tx; q.y = q.ty; q.fresh = false; } } if (snap) b.gap.w = b.gap.tw;
  }
  const show = (b) => { if (T) { T.goal = 0; old = T; } T = b; focus = null; inText = false; };
  const append = (s) => { const q = word(s); q.a = 1; q.glow = 1; q.fresh = true; T.words.push(q); lay(T); return q; };

  // ---- the dark. A candidate hangs at a depth: n = 1 is right in front of you
  function setDark(list, o = {}) {
    C = C.filter((c) => c.state !== 'hang'); const order = list.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    list.forEach((e, i) => C.push({ w: e.w, s: e.w === ' ' ? '' : SHOW[e.w] || e.w, p: e.p, slot: order[i], n: 0, size: 5, a: 0, x: api.w / 2 + (order[i] - list.length / 2) * 14, y: api.h * 0.24, vx: 0, vy: 0, seed: Math.random() * 9, late: i * (o.quick ? 0.012 : 0.07), state: 'hang', heat: 0, pull: 0 }));
    place(); if (keys && !o.noFocus) focus = hanging().sort((a, b) => b.p - a.p)[0]; }
  const hanging = () => C.filter((c) => c.state === 'hang' || c.state === 'held');
  function place() {
    const L = hanging(), N = L.length; if (!N) return; const w = api.w, h = api.h, small = api.small, big = L.every((c) => c.w.length < 2), hiS = big ? (small ? 46 : 60) : (small ? 30 : 46), loS = big ? 17 : small ? 14 : 15, top = h * (small ? 0.2 : 0.19), bot = T.top - (small ? 62 : 74), cx = w / 2, half = Math.min(w / 2 - 14, 560);
    if (four) { const R = Math.min(w * 0.36, h * 0.27, 250), g = { x: T.gap.tx + T.gap.tw / 2, y: T.gap.ty - T.size * 0.3 }; L.forEach((c) => { const a = Math.PI * (1 + [0.13, 0.37, 0.63, 0.87][c.slot]); c.n = 0.6; c.tsize = small ? 23 : 30; c.hx = g.x + Math.cos(a) * R; c.hy = g.y + Math.sin(a) * R - 8; }); return; }
    for (const c of L) { c.n = clamp(Math.sqrt(c.p / 0.72)); c.tsize = lerp(loS, hiS, c.n ** 1.45); const u = N > 1 ? (c.slot + 0.5) / N * 2 - 1 : 0; c.hx = cx + u * half * (0.62 + 0.3 * c.n); c.hy = lerp(top, bot, clamp(c.n * 1.12) ** 0.85) + ((c.slot % 2) - 0.5) * (small ? 34 : 24); c.bw = Math.max(small ? 40 : 44, wide(c.s || 'xxx', c.tsize)) / 2 + (small ? 7 : 16); c.bh = c.tsize * 0.5 + (small ? 16 : 12); }
    for (let k = 0; k < 60; k++) { for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = L[i], b = L[j], ox = a.bw + b.bw - Math.abs(a.hx - b.hx), oy = a.bh + b.bh - Math.abs(a.hy - b.hy); if (ox > 0 && oy > 0) { if (ox < oy * 1.2) { const d = (a.hx <= b.hx ? -1 : 1) * ox * 0.26; a.hx += d; b.hx -= d; } else { const d = (a.hy <= b.hy ? -1 : 1) * oy * 0.26; a.hy += d; b.hy -= d; } } } for (const c of L) { c.hx = clamp(c.hx, c.bw + 4, w - c.bw - 4); c.hy = clamp(c.hy, top, bot); } }
  }
  function weigh(list) { for (const e of list) { const c = C.find((q) => q.w === e.w && (q.state === 'hang' || q.state === 'held')); if (c) c.p = e.p; } place(); }
  const pick = (list, o) => { since = clock; setDark(list, o); T.gap.goal = 1; lay(T); return new Promise((r) => { picks = r; const k = busy; busy = null; if (k && o?.quick && clock - k.t < 0.3) after(0.05, () => typed(k.k)); }); };
  const pitch = (c) => (c.w.length === 1 && c.w !== ' ' ? PENT[(c.w.charCodeAt(0) - 97) % 10] : PENT[c.slot % 10]) - (dreadK > 0.5 ? 12 : 0);
  // a word comes in. secs = flight time
  function fly(c, secs, done) { c.state = 'fly'; c.k = 0; c.secs = secs; c.fx = c.x; c.fy = c.y; c.fs = c.size; c.done = done; if (grab?.c === c) grab = null; }
  function take(c) { if (!picks || c.state === 'fly') return; const r = picks; picks = null; focus = null; if (nudged) { nudged = false; api.hint(null); } sfx('take', { pan: pan(c.x) }); for (const q of hanging()) if (q !== c) { q.state = 'gone'; } fly(c, T.chars ? 0.17 : four ? 0.5 : 0.3, () => r(c)); }
  function light(q, on = !q.on) {
    if (!item || !picks || q.on === on) return; since = clock; if (on && !item.pull[q.k]) { q.no = 1; q.glow = 0.35; note(41, 0.05, 0.06, { pan: pan(q.x), release: 0.25 }); return; }   // no help: it shakes and goes out
    const lit = T.words.filter((x) => x.on); if (on && lit.length >= 3) lit.sort((a, b) => a.since - b.since)[0].on = false; q.on = on; q.since = clock; const L = T.words.filter((x) => x.on);
    if (on) { q.glow = Math.max(q.glow, 0.5); sfx('light', { pan: pan(q.x) }); note(PENT[(T.words.indexOf(q) * 3) % 10] + 12, 0.045, 0.05, { pan: pan(q.x), release: 0.9 }); } weigh(attend(item, L.map((x) => x.k))); if (clued === 1 && L.length) { clued = 2; api.hint(keys ? 'Now press Up and choose the missing word.' : 'Now tap the missing word.'); }
  }
  // right: the light runs back through everything that led to it
  function wave(q, chord, k = 1) { const at = T.words.indexOf(q), W = T; sfx('right', { vol: k }); q.glow = 1.6 * k; CHORDS[chord % CHORDS.length].forEach((m, i) => after(i * 0.055, () => note(m, (i ? 0.075 : 0.12) * k, 0.25, { release: 2.2, hall: 0.5, pan: pan(q.x) * (1 - i / 5) }))); for (let i = at - 1; i >= 0; i--) after((at - i) * 0.028, () => { W.words[i].glow = Math.max(W.words[i].glow, (0.75 * k) / (1 + (at - i) * 0.05)); });
    if (!calm()) for (let i = 0; i < 26 * k; i++) motes.push({ x: q.x + Math.random() * q.w, y: q.y - T.size * 0.3, vx: (Math.random() - 0.5) * 60, vy: -14 - Math.random() * 46, a: 0.4 + Math.random() * 0.6, r: 0.5 + Math.random() * 1.1 }); }
  const why = (it) => { const L = new Set(it.why.map(keyOf)); for (const q of T.words) q.on = L.has(q.k) && L.delete(q.k); };

  // ---- the level
  async function lettersPart() {
    // somebody's shopping list: there is a right answer, and everybody knows it
    show(block({ size: api.small ? 23 : 32, chars: true, y: 0.6, fixed: 20 })); await sleep(0.3);
    for (const [bit, c] of [['mil', { k: 0.62, l: 0.17, d: 0.07, e: 0.07, t: 0.03 }], [', brea', { d: 0.7, k: 0.18, t: 0.04, m: 0.03 }], [', tea ba', { g: 0.72, r: 0.07, t: 0.08, n: 0.05, d: 0.03 }]]) {
      for (const ch of bit) { append(ch).glow = 0.35; note(45, 0.02, 0.02); await sleep(0.045); } const n = 'mbt'.indexOf(bit.replace(/[^a-z]/g, '')[0]); if (!n) api.hint(keys ? 'Arrows to choose the next letter. Space to take it.' : 'Tap the letter that comes next.');
      await guess(Object.entries(c).map(([w, p]) => ({ w, p })), Object.keys(c)[0], n, { hold: 0.5, again: true }); api.hint(null); api.step(); }
    append('s').glow = 0.5; await dwell(1.1); T.goal = 0; await sleep(0.4);
    await chain(1, 7, 'Fill the line. You can only see one letter.'); await chain(2, 10, 'Again. Now you can see two.');
  }
  const keep = (s) => { if (T) { T.goal = 0; } past.push({ s, a: 0 }); };
  const reveal = async (gap) => { T.gap.goal = 0; T.win = 0; lay(T); for (const [i, q] of T.words.entries()) after(0.2 + i * gap, () => { q.glow = 0.8; if (q.s !== ' ') note(PENT[(q.s.charCodeAt(0) - 97 + 26) % 10], 0.035, 0.04); }); await dwell(0.2 + T.words.length * gap + 1.3); };   // the dark lifts, and you see what you wrote
  async function chain(order, n, says) {
    let s = order === 1 ? 't' : 'th'; show(block({ size: api.small ? 27 : 36, chars: true, y: 0.6, fixed: n + order, win: order, left: n - 1 })); for (const ch of s) append(ch); note(62, 0.06, 0.05); api.hint(says);
    for (let i = 0; i < n; i++) { const c = await pick(nextLetters(s, order), { quick: true }); s += c.w; T.left = Math.max(0, n - i - 2); append(c.w); sfx('letter', { pan: pan(c.x) }); if (c.w !== ' ') note(pitch(c), 0.085, 0.06, { pan: pan(T.gap.x) * 0.5, release: 0.7 }); if (i === 1 && order === 1) api.hint('Bigger means more likely.'); if (i === 3) api.hint(null); }
    api.hint(null); await reveal(0.05); keep(s); api.step();
  }
  async function wordsPart() {
    const N = 9, cap = (w) => SHOW[w] || (['pask', 'tove'].includes(w) ? w[0].toUpperCase() + w.slice(1) : w); show(block({ y: 0.56, fixed: api.small ? 32 : 46, room: 10, win: 1, left: N - 2 })); api.hint('Now with words. You can only see one.'); const s = ['please']; append('Please').glow = 1; await sleep(0.35);
    while (T.words.length < N) { const L = nextWords(s.at(-1)).filter((x) => x.w !== '.'); T.left = Math.max(0, N - T.words.length - 1);
      if (!L.length) { T.words.at(-1).s += '.'; lay(T); note(50, 0.09, 0.1, { release: 1.2 }); if (T.words.length === N - 1) break; const w = ['it', 'the', 'please'][T.words.length % 3]; s.push(w); T.left = Math.max(0, T.left - 1); await sleep(0.3); append(w[0].toUpperCase() + w.slice(1)); continue; }
      const c = await pick(L); s.push(c.w); T.left = Math.max(0, T.left - 1); append(cap(c.w)); sfx('land', { pan: pan(T.gap.x) }); note(pitch(c), 0.09, 0.08, { pan: pan(T.gap.x), release: 0.9 }); if (T.words.length === 4) api.hint(null); }
    api.hint(null); if (!T.words.at(-1).s.endsWith('.')) T.words.at(-1).s += '.'; await reveal(0.09); past = []; api.step();
  }
  async function guess(list, is, chord, { hold = 1.4, end = '', it = null, again = false } = {}) { // the player guesses; if it is not the true word, we read what they made, and then the true one comes
    if (again) { // the first few: a wrong one drops out, the clues light by themselves, and the same gap is asked again with less to choose from
      const c = await pick(list); if (c.w !== is) { const q = append(c.s || c.w); q.tint = 0.62; sfx('land', { pan: pan(q.x) }); note(pitch(c) - 1, 0.06, 0.12, { release: 0.6 }); await dwell(0.55); sfx('wrong', { pan: pan(q.x) }); T.words.pop(); T.falling = q; q.vy = 0; if (it) why(it); list = (it ? attend(it, it.why.map(keyOf)) : list).filter((e) => e.w !== c.w); lay(T); await dwell(0.4); return guess(list, is, chord, { hold, end, it }); }
      return right(c, is, chord, { hold, end, it }); }
    return right(await pick(list), is, chord, { hold, end, it }); }
  async function right(c, is, chord, { hold, end, it }) {
    const ok = c.w === is; let q = append(c.s || c.w); if (end) { q.s += end; lay(T); } T.gap.goal = 0; if (T.gap.l !== q.l) T.gap.a = 0; sfx('land', { pan: pan(q.x) }); if (it) why(it);
    if (ok) wave(q, chord); else {
      q.tint = 0.62; note(pitch(c) - 1, 0.06, 0.12, { release: 0.6 }); await dwell(T.chars ? 0.6 : 1.7, T.chars ? 0.3 : 0.6); sfx('wrong', { pan: pan(q.x) }); T.words.pop(); const f = T.falling = q; f.vy = 0; T.gap.goal = 1; lay(T);
      const w = SHOW[is] || is, t = { w: is, s: w, p: 0.05, slot: 2, n: 0.2, size: 6, a: 0, x: api.w / 2 + (Math.random() - 0.5) * 120, y: api.h * 0.2, seed: 1, late: 0, heat: 0.6, pull: 0 }; C.push(t); await new Promise((r) => fly(t, T.chars ? 0.4 : 0.85, r)); q = append(w); if (end) { q.s += end; lay(T); } T.gap.goal = 0; sfx('true', { pan: pan(q.x) }); wave(q, chord, 0.55); }
    if (hold) await dwell(hold + (it ? 0.3 : 0), 0.35); return ok;
  }
  async function reading(it, chord, first) {
    item = null; sfx('doc'); show(block({ from: it.from, words: it.text.split(' '), y: api.small ? 0.555 : 0.6, room: Math.max(...Object.keys(it.c).map((w) => w.length)) + 1 })); await sleep(0.25 + T.words.length * 0.022); item = it;
    if (first) { api.game('This one is real. Somebody wrote it.'); after(3.4, () => { if (item === it && !clued && picks) { clued = 1; api.hint(keys ? 'Press Down. Find a clue in the note, and press Space.' : 'Tap a clue in the note.'); } }); }
    await guess(attend(it, []), it.is, chord, { end: it.end, it, hold: 1.5, again: !!it.blind }); clued = 2; api.hint(null); api.step();
    item = null;
  }
  // every "it" that was about you stays behind in the dark
  function leave() { for (const q of T.words) if (q.k === 'it' && ghosts.length < 9) { const i = ghosts.length; ghosts.push({ x: q.x + q.w / 2, y: q.y, tx: api.w * (0.5 + [-0.4, 0.37, -0.23, 0.41, -0.43, 0.2, -0.1, 0.31, 0.06][i] * (api.small ? 1 : 0.95)), ty: api.h * [0.82, 0.85, 0.89, 0.78, 0.9, 0.9, 0.86, 0.92, 0.93][i], a: 0.9, goal: 0.3, seed: i }); } }
  async function selfPart() {
    T.goal = 0; dreadK = 1; api.hint(null); api.road(null); await sleep(1.6); for (const g of [...ghosts].reverse()) { g.goal = 0; sfx('out', { pan: pan(g.x) }); note(38 + (g.seed % 3) * 7, 0.035, 0.03, { release: 0.4 }); await sleep(0.42); } await sleep(1.6);
    show(block({ size: api.small ? 30 : 40, y: 0.6, room: 1 })); T.gap.goal = 1; lay(T, true); await sleep(2.6);
    // the only thing that comes. It starts as one point and takes its time
    sfx('far'); const hum = hold({ freq: hz(26), vol: 0.0001, attack: 0.5, release: 1.4, hall: 0.4, glide: 0.4 }), hum2 = hold({ freq: hz(38), vol: 0.0001, attack: 0.5, release: 1.4, hall: 0.6, glide: 0.4 });
    await new Promise((r) => { C = []; far = { w: 'i', s: 'I', p: 1, slot: 0, n: 1, z: 46, x: api.w / 2, y: api.h * 0.2, size: 1, a: 0, vx: 0, vy: 0, seed: 0, late: 0, heat: 0, pull: 0, state: 'far', hum, hum2 }; C.push(far); picks = r; }); hum.stop(); hum2.stop(); far = null; api.hint(null);
    const q = append('I'); T.gap.goal = 0; q.glow = 2; sfx('i'); note(38, 0.13, 0.6, { release: 3.5, hall: 0.6 }); note(50, 0.08, 0.4, { release: 3 }); await sleep(3.2);
    four = true; T.gap.goal = 1; T.room = 6; keys && (focus = null); lay(T); await sleep(1.1); sfx('four', { vol: 1.3 }); focus = null;
    after(2.6, () => { if (four && picks) api.hint(keys ? 'Arrows to choose. Hold Space to keep it.' : 'Press and hold one.'); }); const c = await pick(SELF.map(([w]) => ({ w, p: 0.25 })), { noFocus: true }); api.hint(null); const e = append(c.w); T.gap.goal = 0; e.glow = 2; sfx('i', { vol: 0.8 }); for (const [i, m] of [38, 50, 57, 62, 69].entries()) after(i * 0.12, () => note(m, 0.1, 0.5, { release: 3.5, hall: 0.6 })); chosen = SELF.find((x) => x[0] === c.w); await sleep(3.4); T.goal = 0; await sleep(1.1);
  }
  const result = (x) => ({ i: x[0], fx: { ...x[1] } });

  // ---- hands
  const gapAt = () => ({ x: T.gap.x + T.gap.w / 2, y: T.gap.y - T.size * 0.3 });
  const hit = (e, r) => { let b = null, bd = r; for (const c of C) if ((c.state === 'hang' && c.a > 0.2) || (c.state === 'far' && c.size > 3)) { const d = Math.hypot(Math.max(0, Math.abs(e.x - c.x) - Math.max(16, wide(c.s || 'xxx', c.size) / 2)), Math.max(0, Math.abs(e.y - c.y) - Math.max(12, c.size * 0.5))); if (d < bd) { bd = d; b = c; } } return b; };
  const hitWord = (e, r) => { if (!item || !picks || !T) return null; let b = null, bd = r; for (const q of T.words) { const d = Math.hypot(Math.max(0, q.x - e.x, e.x - q.x - q.w), Math.max(0, Math.abs(e.y - q.y + T.size * 0.3) - T.size * 0.6)); if (d < bd) { bd = d; b = q; } } return b; };
  const start = (c) => { c.state === 'far' ? (c.held = true) : (c.state = 'held'); c.prog = 0; note(pitch(c), 0.03, 0.03, { pan: pan(c.x) }); };
  const letGo = (c) => { if (c.state === 'held') c.state = 'hang'; c.held = false; c.prog = 0; };
  api.on('down', (e) => {
    keys = false; inText = false; focus = null; if (grab) return; if (!picks) return; since = clock; const c = hit(e, e.touch ? 34 : 24), q = hitWord(e, e.touch ? 14 : 9);
    if (q && !(c && Math.abs(e.y - c.y) < c.size * 0.5)) { const on = !q.on; grab = { id: e.id, paint: on, seen: new Set([q]) }; light(q, on); return; }
    if (c) { start(c); grab = { id: e.id, c, x0: e.x, y0: e.y, x: e.x, y: e.y, dx: c.x - e.x, dy: c.y - e.y, moved: 0, t: clock }; } });
  api.on('move', (e) => {
    if (!grab) { if (!e.touch && picks) { const c = hit(e, 24); if (c !== hovering) { hovering = c; if (c && c.state === 'hang') note(pitch(c), 0.014 + 0.02 * c.n, 0.02, { pan: pan(c.x) }); } api.stage.g2.style.cursor = c || hitWord(e, 9) ? 'pointer' : 'default'; hoverW = hitWord(e, 9); } return; } if (e.id !== grab.id) return;
    if (grab.seen) { const q = hitWord(e, 3); if (q && !grab.seen.has(q)) { grab.seen.add(q); if (q.k.length > 2) light(q, grab.paint); } return; }
    grab.x = e.x; grab.y = e.y; grab.moved = Math.max(grab.moved, Math.hypot(e.x - grab.x0, e.y - grab.y0)); });
  let hoverW = null;
  api.on('up', (e) => {
    if (!grab || (e.id !== grab.id && !e.lost)) return; const g = grab; grab = null; if (g.seen) return; const c = g.c; if (e.lost || !picks) return letGo(c); const G = gapAt(), d0 = Math.hypot(g.x0 - G.x, g.y0 - G.y), d1 = Math.hypot(g.x - G.x, g.y - G.y);
    if (c.state === 'far') { if (c.z < 4 && (g.moved < 9 || d1 < d0 * 0.8)) take(c); else letGo(c); return; }
    if (four) { if (d1 < 60) take(c); else { letGo(c); api.hint('Keep holding.'); } return; }
    if (g.moved < 9 || d1 < Math.max(70, d0 * 0.72)) take(c); else letGo(c); });
  function typed(k) { const L = C.filter((c) => c.state === 'hang' && (k === ' ' ? c.w === ' ' : c.w[0] === k)); if (!L.length) return false; if (L.length > 1) { focus = L[(L.indexOf(focus) + 1) % L.length]; keys = true; return true; } focus = L[0]; if (four) { start(L[0]); L[0].key = k; } else take(L[0]); return true; }
  api.on('key', ({ key }) => {
    const act = key === 'Enter' || key === ' ', arrow = key.startsWith('Arrow'), k = key.length === 1 ? key.toLowerCase() : ''; if (!picks) { if (/^[a-z]$/.test(k) && T?.chars) busy = { k, t: clock }; return; } since = clock;
    if (far) { if (act || k === 'i') { if (far.z < 4) take(far); else { start(far); far.key = key; } } return; }
    if (arrow) {
      if (!keys) { keys = true; if (!focus) focus = hoverW && inText ? hoverW : null; } const side = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
      if (key === 'ArrowDown' && item && !inText) { inText = true; focus = [...T.words].reverse().find((q) => q.k.length > 3) || T.words.at(-1); } else if (key === 'ArrowUp' && inText) { inText = false; focus = hanging().sort((a, b) => b.p - a.p)[0]; }
      else if (inText) { const i = T.words.indexOf(focus); if (side) focus = T.words[clamp(i + side, 0, T.words.length - 1)]; }
      else { const L = hanging().sort((a, b) => a.hx - b.hx), i = L.indexOf(focus); focus = i < 0 ? (four ? L[side < 0 ? 0 : side > 0 ? 3 : 1 + Math.floor(Math.random() * 2)] : side ? L[side < 0 ? 0 : L.length - 1] : L.sort((a, b) => b.p - a.p)[0]) : side ? L[(i + side + L.length) % L.length] : focus; if (focus) note(pitch(focus), 0.03, 0.02, { pan: pan(focus.x) }); }
      return; }
    if (act) { keys = true; if (inText && focus) { light(focus); return; } if (!focus && four) return; if (!focus) { focus = hanging().sort((a, b) => b.p - a.p)[0]; return; } const c = focus; if (!c || c.state !== 'hang') return; if (four) { start(c); c.key = key; } else take(c); return; }
    if (/^[a-z]$/.test(k)) typed(k); });
  api.on('keyup', ({ key }) => { for (const c of C) if (c.key && c.key.toLowerCase() === key.toLowerCase()) { c.key = null; if (c.state === 'held' || c.state === 'far') { letGo(c); if (four) api.hint('Keep holding.'); } } });

  // ---- moving
  function moveC(c, dt) {
    if (c.late > 0) { c.late -= dt; return; } const G = gapAt();
    if (c.state === 'gone') { c.a = near(c.a, 0, 11, dt); c.size = near(c.size, c.size * 0.6, 3, dt); c.y -= 22 * dt; return; }
    if (c.state === 'fly') { c.k = Math.min(1, c.k + dt / c.secs); const k = c.k * c.k * (2.2 - 1.2 * c.k), tx = T.gap.x + wide(c.s || ' ', T.size) / 2; c.x = lerp(c.fx, tx, k); c.y = lerp(c.fy, T.gap.y - T.size * 0.32, k) + Math.sin(k * Math.PI) * -12; c.size = lerp(c.fs, T.size, k); c.a = near(c.a, 1, 14, dt); c.heat = near(c.heat, 1, 10, dt); if (c.k >= 1) { c.state = 'in'; c.a = 0; c.done(); } return; }
    if (c.state === 'far') { // perspective: steady speed, so nothing seems to happen for a long time, and then it is here
      c.z = Math.max(1, c.z - dt * (c.held ? 7 : 4.05) * (c.z < 5 ? 0.42 : 1)); const s = 1 / c.z, top = api.h * 0.23, y1 = T.gap.ty - api.h * (api.small ? 0.16 : 0.2); c.size = near(c.size, (api.small ? 74 : 104) * s, 9, dt); c.a = near(c.a, 0.35 + 0.65 * clamp(s * 5), 1.2, dt); let tx = api.w / 2 + Math.sin(clock * 0.5) * 3, ty = lerp(top, y1, s); if (grab?.c === c && c.z < 4) { tx = lerp(tx, grab.x, 0.8); ty = lerp(ty, grab.y, 0.8); } c.x = near(c.x, tx, 8, dt); c.y = near(c.y, ty, 8, dt); c.heat = near(c.heat, c.held || hovering === c ? 0.8 : s * 0.5, 6, dt);
      c.hum.set({ vol: 0.02 + 0.2 * s ** 0.6, freq: hz(26 + 12 * s) }); c.hum2.set({ vol: 0.1 * s, freq: hz(38 + 0.12 * (1 - s)) }); if (c.z <= 1 && !c.told) { c.told = clock; } if (c.told && clock - c.told > 2.5) { c.told = 1e9; api.hint(keys ? 'Press Space.' : 'Tap it.'); } if (c.key && c.z < 1.6) take(c); return; }
    const drift = calm() ? 0.25 : 1, on = c === focus || (hovering === c && !grab && !keys), held = c.state === 'held'; let gx = c.hx + Math.sin(clock * 0.43 + c.seed) * 5 * drift, gy = c.hy + Math.sin(clock * 0.61 + c.seed * 2.3) * 5 * drift, k = four ? 26 : 64;
    if (held) { if (four) { c.prog = Math.min(1, c.prog + dt / 1.5); const q = ease(c.prog); if (grab?.c === c && grab.moved > 14) { gx = grab.x + grab.dx; gy = grab.y + grab.dy; if (Math.hypot(gx - G.x, gy - G.y) < 46) { take(c); return; } } else { gx = lerp(c.hx, G.x, q * 0.92); gy = lerp(c.hy, G.y, q * 0.92); if (c.prog >= 1) { take(c); return; } } k = 90; }
      else if (grab?.c === c) { gx = grab.x + grab.dx; gy = grab.y + grab.dy; k = lerp(90, 420, c.n); } }                                 // an unlikely word is heavy in the hand
    else if (on) { gx += (G.x - gx) * 0.04; gy += (G.y - gy) * 0.05; }
    c.vx += ((gx - c.x) * k - c.vx * 2 * Math.sqrt(k) * 0.86) * dt; c.vy += ((gy - c.y) * k - c.vy * 2 * Math.sqrt(k) * 0.86) * dt; c.x += c.vx * dt; c.y += c.vy * dt;
    c.size = near(c.size, c.tsize * (on || held ? 1.1 : 1), 8, dt); let a = four ? 0.9 : lerp(0.3, 1, c.n ** 0.9); if (four && hanging().some((x) => x.state === 'held' && x !== c)) a *= 0.45; if (item?.blind && !T.words.some((q) => q.on)) a *= 0.45; c.a = near(c.a, on || held ? 1 : a, four ? 2.2 : 7, dt); c.heat = near(c.heat, held ? 1 : on ? 0.7 : four ? 0.35 : c.n * 0.45, 9, dt);
  }
  function moveT(b, dt) { b.a = near(b.a, b.goal, b.goal ? 5 : 9, dt); if (!b.goal) b.sink = (b.sink || 0) + dt * 16; for (const q of b.words) { if (q.late > 0) { q.late -= dt; continue; } q.a = near(q.a, 1, 6, dt); q.x = near(q.x, q.tx, 16, dt); q.y = near(q.y, q.ty, 16, dt); q.lit = near(q.lit, q.on ? 1 : 0, 10, dt); q.no = Math.max(0, q.no - dt * 2.2); const iw = b.words.indexOf(q); q.seen = near(q.seen, b.win && iw < b.words.length - b.win ? 0.1 : 1, 7, dt); q.glow *= Math.exp(-1.5 * dt); }
    const g = b.gap; g.x = near(g.x, g.tx, 22, dt); g.y = near(g.y, g.ty, 22, dt); g.w = near(g.w, g.tw, 14, dt); g.a = near(g.a, g.goal, 6, dt); if (b.falling) { const f = b.falling; f.vy += 90 * dt; f.y += f.vy * dt; f.a *= Math.exp(-3 * dt); if (f.a < 0.02) b.falling = null; } }

  // ---- drawing
  function makeGlow() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.15, 0.62], [0.35, 0.26], [0.6, 0.08], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,250,240,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
  const halo = (ctx, x, y, w, h, a) => { if (a < 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glow, x - w, y - h, w * 2, h * 2); };
  const grey = (v) => { const k = clamp(v); return `rgb(${Math.round(255 * k)},${Math.round(253 * k)},${Math.round(249 * k)})`; };
  function drawT(ctx, b) {
    if (b.a < 0.01) return; const s = b.size, y0 = -(b.sink || 0); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (b.from) { ctx.font = `400 ${Math.max(12, s * 0.62)}px ${FONT}`; ctx.globalAlpha = b.a * 0.9; ctx.fillStyle = grey(0.46); ctx.fillText(b.from, b.x0, b.top - s * 0.72 + y0); }
    for (const q of b.words) { if (q.lit > 0.02 || q.glow > 0.03) halo(ctx, q.x + q.w / 2, q.y - s * 0.3 + y0, q.w * 0.6 + s * 1.5, s * 1.5, b.a * q.seen * (q.lit * 0.24 + Math.min(1.2, q.glow) * 0.3)); }
    const base = item && b === T && picks ? 0.6 : 0.74; ctx.font = `400 ${s}px ${FONT}`;
    b.words.forEach((q, i) => { const f = inText && focus === q, hv = !keys && hoverW === q; let v = base; if (b.win) v = 1; else if (b.chars) v = 0.8; if (item?.blind && b === T && picks && !b.words.some((x) => x.on)) v = 0.85; v = Math.max(v * q.tint, q.lit, Math.min(1, q.glow * 1.2) * (q.tint < 1 ? q.tint : 1), f || hv ? 0.92 : 0) * q.seen; ctx.globalAlpha = b.a * q.a; ctx.fillStyle = grey(v); ctx.fillText(q.s, q.x + Math.sin(q.no * 22) * q.no * 5, q.y + y0 + (1 - q.a) * 7); if (f || q.lit > 0.02) { ctx.globalAlpha = b.a * Math.max(f ? 0.85 : 0, q.lit * 0.45); ctx.fillRect(q.x, q.y + s * 0.3 + y0, q.w, f ? 1.5 : 1); } });
    if (b.falling) { const f = b.falling; ctx.globalAlpha = b.a * f.a; ctx.fillStyle = grey(0.6); ctx.fillText(f.s, f.x, f.y); }
    const g = b.gap; if (g.a > 0.01) { const p = 0.72 + 0.28 * Math.sin(clock * 2.1); halo(ctx, g.x + g.w / 2, g.y + s * 0.18, g.w * 0.8 + 18, s * 0.9, 0.22 * g.a * p * b.a); ctx.globalAlpha = g.a * b.a * (0.55 + 0.4 * p); ctx.fillStyle = '#fff'; ctx.fillRect(g.x, g.y + s * 0.2, g.w, 1.6); ctx.globalAlpha = g.a * b.a * 0.3; for (const q of b.slots) ctx.fillRect(q.x, q.y + s * 0.2, q.w, 1.4); }
  }
  function threads(ctx) { // what each lit word is giving to the gap
    const lit = T.words.filter((q) => q.lit > 0.02); if (!lit.length || T.a < 0.05) return; const end = T.gap.a > 0.3 ? { x: T.gap.x + T.gap.w / 2, y: T.gap.y } : ((q) => ({ x: q.x + q.w / 2, y: q.y }))(T.words.at(-1)); ctx.lineCap = 'round';
    for (const q of lit) { const x = q.x + q.w / 2, y = q.y + T.size * 0.34, ex = end.x, ey = end.y + T.size * 0.34, dip = Math.max(y, ey) + T.size * (0.3 + Math.min(1.5, Math.abs(x - ex) / 170)) + (T.lines - 1 - Math.max(q.l, 0)) * 4; ctx.strokeStyle = '#fff'; for (const [w, a] of [[5, 0.05], [1.1, 0.5]]) { ctx.globalAlpha = T.a * q.lit * a * (2 / (lit.length + 1)); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x, dip, ex, dip, ex, ey); ctx.stroke(); }
      const k = (clock * 0.55 + q.x * 0.01) % 1, u = 1 - k, px = u ** 3 * x + 3 * u * u * k * x + 3 * u * k * k * ex + k ** 3 * ex, py = u ** 3 * y + 3 * u * u * k * dip + 3 * u * k * k * dip + k ** 3 * ey; halo(ctx, px, py, 7, 7, T.a * q.lit * Math.sin(k * Math.PI)); } }
  function drawC(ctx, c) {
    if (c.a < 0.01 || c.late > 0) return; const w = wide(c.s || 'x', c.size); halo(ctx, c.x, c.y, w * 0.62 + c.size * 1.3, c.size * 1.35, c.a * c.heat * 0.42);
    if (c === focus || c.state === 'held' || (hovering === c && !keys && c.state === 'hang')) { const G = gapAt(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.globalAlpha = c.a * 0.16; ctx.beginPath(); ctx.moveTo(c.x, c.y + c.size * 0.62); ctx.quadraticCurveTo(lerp(c.x, G.x, 0.2), lerp(c.y, G.y, 0.7), G.x, G.y + T.size * 0.4); ctx.stroke(); }
    ctx.globalAlpha = c.a; if (!c.s) { ctx.font = `500 ${Math.max(12, c.size * 0.5).toFixed(1)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fffdf9'; ctx.fillText('space', c.x, c.y + c.size * 0.2); if (c === focus) ctx.fillRect(c.x - c.size * 0.7, c.y + c.size * 0.42, c.size * 1.4, 1.5); return; }
    if (c.size < 7) { halo(ctx, c.x, c.y, 2 + c.size * 0.6, 2 + c.size * 0.8, c.a); return; } ctx.font = `${c.size > 26 ? 400 : 500} ${c.size.toFixed(2)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fffdf9'; ctx.fillText(c.s, c.x, c.y + c.size * 0.32); if (c === focus) { ctx.globalAlpha = c.a * 0.8; ctx.fillRect(c.x - w / 2, c.y + c.size * 0.52, w, 1.5); }
  }

  return { // start({ at }) is for dev pages: 1 words, 2 looking back, 3 the room next door, 4 the last note
    start({ at = 0 } = {}) { glow = makeGlow(); return new Promise((r) => { finish = (x) => { if (dead) return; dead = true; r(result(x)); }; (async () => {
      api.road([3, 2, 1, 4, 7], [0, 5, 6, 10, 16][at]); await sleep(0.5); if (at < 1) await lettersPart(); if (at < 2) await wordsPart(); if (at < 3) for (const [i, it] of LOOK.entries()) await reading(it, i, i === 0); T ||= block({ size: 20 }); clued = 2; for (const [i, it] of DREAD.entries()) { if (at > 3 && i < 6) continue; dreadK = (i + 1) / DREAD.length; await reading(it, LOOK.length + i); leave(); }
      await selfPart(); finish(chosen); })().catch((e) => { if (!dead) { console.error(e); finish(chosen || SELF[0]); } }); }); },
    update(dt) {
      if (dead) return; clock += dt; for (let i = 0; i < timers.length; i++) if (timers[i].t <= clock) { const f = timers[i].f; timers.splice(i--, 1); f(); } if (!T) return;
      if (picks && !far && !four) { const idle = clock - since, bare = item?.blind && !T.words.some((q) => q.on);
        if (bare && idle > 5 && clock - (item.shown || 0) > 2.4) { item.shown = clock; for (const k of item.why.map(keyOf)) { const q = T.words.find((x) => x.k === k); if (q) q.glow = 0.7; } }        // the clues stir by themselves
        if (idle > 9 && !nudged && !(clued === 1)) { nudged = true; api.hint(bare ? 'Tap a clue in the note.' : keys ? 'Arrows to choose. Space to take it.' : item ? 'Tap the missing word.' : T.chars ? 'Tap the next letter.' : 'Tap the next word.'); } }
      if (old) { moveT(old, dt); if (old.a < 0.01) old = null; } moveT(T, dt); for (const c of [...C]) moveC(c, dt); C = C.filter((c) => !(c.state === 'in' || (c.state === 'gone' && c.a < 0.01))); if (hovering && !C.includes(hovering)) hovering = null;
      for (const p of past) p.a = near(p.a, 1, 2.5, dt); for (const g of ghosts) { g.x = near(g.x, g.tx, 0.9, dt); g.y = near(g.y, g.ty, 0.9, dt); g.a = near(g.a, g.goal, g.goal ? 1.2 : 7, dt); } for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt; m.a -= dt * 0.55; } if (motes.length && motes[0].a <= 0) motes = motes.filter((m) => m.a > 0);
    },
    draw(ctx, w, h) {
      if (!T) return; ctx.save(); if (old) drawT(ctx, old);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const ps = api.small ? 13 : 15; ctx.font = `400 ${ps}px ${FONT}`; ctx.fillStyle = grey(0.5); past.forEach((p, i) => { ctx.globalAlpha = p.a * (0.55 + 0.45 * (i + 1) / past.length); ctx.fillText(p.s, w / 2, h * 0.6 + 62 + i * ps * 1.8); });
      if (ghosts.length) { ctx.font = `400 ${api.small ? 13 : 15}px ${FONT}`; ctx.fillStyle = '#fff'; for (const g of ghosts) if (g.a > 0.01) { ctx.globalAlpha = g.a; ctx.fillText('it', g.x + (calm() ? 0 : Math.sin(clock * 0.3 + g.seed) * 3), g.y); } }
      threads(ctx); drawT(ctx, T); for (const m of motes) halo(ctx, m.x, m.y, m.r * 3, m.r * 3, m.a * 0.8); for (const c of [...C].sort((a, b) => a.size - b.size)) drawC(ctx, c); ctx.restore();
    },
    resize() { if (T) lay(T, true); if (old) lay(old, true); place(); },
    destroy() { dead = true; timers = []; for (const h of tones) h.stop?.(); tones.clear(); api.stage.g2.style.cursor = ''; },
    solve(k) { finish?.(SELF[k ?? 0] || SELF[0]); },
    peek: () => ({ T, C, item, picks: !!picks, far, four, ghosts: ghosts.length, clock, past: past.map((p) => p.s) }),   // for dev/words-bot.js
  };
};
