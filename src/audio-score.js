// The music, written down. There is very little of it. Each cue is a generator of sections { len, ev } (seconds); audio.js performs them, dev/audio-node.mjs measures them.
// An event is { t, i: instrument, p: its params, g: gain, h: send to the large room, r: send to the small room }.
// Cues: title, lullaby (EPOCH's face), and one for each ending: off, alone, one, both.
// st: { level, r: random, f: feelings { fear, anger, pity }, hand: the player's own rhythm in ms, left: off only, how many layers are still running (undefined = by itself) }
import { MAINS, H, LULLABY, LULLABY_TRUE, HAND } from './theme.js';
export const rand = (seed) => { let a = (seed * 48271 + 11) >>> 0; const f = () => { a = (Math.imul(a ^ (a >>> 13), 1597334677) + 0x9e3779b9) >>> 0; return ((a ^ (a >>> 16)) >>> 0) / 4294967296; }; f(); f(); return f; };
const sd = (st) => 1 + Math.floor(st.r() * 1e6), midi = (hz) => 69 + 12 * Math.log2(hz / 440);
const glow = (st, notes, o = {}) => ({ t: 0, i: 'glow', p: { notes: notes.map(([m, t, d, v, x = {}]) => ({ m, t, d, v, ...x })), seed: sd(st) }, g: 1, h: 0.3, r: 0.1, ...o });
const hand = (st) => { const own = (st.hand || []).filter(Number.isFinite), h = own.length >= 3 ? own : HAND; let t = 0; return h.slice(0, 8).map((ms) => { const x = t; t += Math.min(2.4, Math.max(0.12, ms / 1000)); return x; }).concat(t); };
// one verse of the lullaby. beat in seconds; skip: notes that do not come; over: multiplies every pitch
function verse(beat, { base = 4 * MAINS, skip = [], over = 1, v = 0.5, late = {} } = {}) { const out = []; let t = 0, k = 0; for (const bar of LULLABY) for (const [ratio, b] of bar) { if (!skip.includes(k)) out.push({ t: t + (late[k] || 0), d: Math.max(0.2, b * beat * 0.97 - (late[k] || 0)), m: midi(base * ratio * over), v: v * (b > 1 ? 1 : 0.86) }); t += b * beat; k++; } return out; }

export const CUES = {
  // the mains, and one note at a time over it, each asking for an answer that is not given
  *title(st) {
    const ask = [8, 7, 8, 11, 9, 7]; for (let k = 0; ; k++) { const n = ask[k % 6], ev = [{ t: 0, i: 'valve', p: { m: k % 2 ? [H(1), H(2), H(3)] : [H(1), H(2)], dur: 27, at: 6, rel: 7, seed: sd(st) }, g: 0.5, h: 0.1, r: 0.1 }];
      if (k) ev.push(glow(st, [[H(n), 4, 5, 0.3, { at: 3, rel: 5, beat: 0.3 + 0.5 * st.r(), warm: 0.5 }]], { h: 0.6 })); if (k % 3 === 2) ev.push(glow(st, [[H(n * 1.5), 7, 2, 0.08, { at: 3, rel: 4, warm: 0.1, pan: 0.5 }]], { h: 0.8 }));
      yield { len: 19 + 3 * st.r(), ev }; } },

  // Her face. A child's tune, sung by somebody who has never needed to breathe, tuned to the wall. Every verse has one more thing the matter with it.
  *lullaby(st) {
    yield { len: 1.6, ev: [] };
    for (let k = 0; ; k++) { const f = st.f || {}, beat = 1.18 + 0.06 * Math.min(4, k) + 0.12 * (f.pity || 0), bar = beat * 3, last = 15, ev = [];
      const skip = k === 0 ? [] : k === 1 ? [last] : [last, [4, 9, 12][k % 3]], late = k > 1 ? { [6 + (k % 4)]: beat * 0.33 } : {};
      ev.push({ t: 0, i: 'hum', p: { notes: verse(beat, { skip, late, v: 0.6 }), open: 0.5, breath: 0.018, inhale: 0, vib: 0.28, seed: 5 + (k % 3), tilt: 1700 }, g: 0.95, h: 0.42, r: 0.12 });
      // the music box underneath: root and fifth, and the time it keeps is not hers
      const box = []; for (let b = 0; b < 8; b++) { const root = [2, 2, 2, 2, 2.25, 2.25, 1.5, 2][b], T = b * bar * (1 + 0.004 * k); if (k > 2 && (b + k) % 5 === 0) continue; box.push({ t: T, d: 3.4, m: H(root), v: 0.34 }, { t: T + beat, d: 2.4, m: H(root * 3), v: 0.2, pan: -0.3 }, { t: T + beat * 2, d: 2.4, m: H(root * (b === 6 ? 3.5 : 4)), v: 0.17, pan: 0.3 }); }
      ev.push({ t: 0.02, i: 'bell', p: { notes: box, idx: 0.22, ring: 0.8, seed: sd(st) }, g: 0.8, h: 0.45, r: 0.05 });
      // from the second verse there are two of her, and they do not quite agree
      if (k > 0) ev.push({ t: 0, i: 'hum', p: { notes: verse(beat, { skip, late, over: 1 + 0.0035 + 0.008 * Math.max(f.fear || 0, f.anger || 0), v: 0.4 }), open: 0.3, breath: 0.01, inhale: 0, vib: 0.2, tilt: 1300, seed: 9 }, g: 0.55, h: 0.55, r: 0 });
      if (k > 1) ev.push(glow(st, [[H(11), bar * 2, bar, 0.07, { at: 3, rel: 4, warm: 0 }], [H(7), bar * 5, bar, 0.09, { at: 3, rel: 4, warm: 0.1 }]], { h: 0.7 }));
      yield { len: bar * 8 + [3.2, 4.5, 6][Math.min(2, k)], ev }; } },

  // Switched off. Seven things are running, one for each thing she learned. They stop in the opposite order. The last is the light, and then that stops too.
  *off(st) {
    const L = 7, layer = [ // what each level left behind, lowest first
      (n) => glow(st, [[H(8), 0, n, 0.34, { at: 2.4, rel: 2.6, beat: 0.28, warm: 0.8 }]], { h: 0.35 }),                                                                  // BIT: the light, warm
      (n) => ({ t: 0, i: 'valve', p: { m: [H(2), H(3)], dur: n + 2.6, at: 2.4, rel: 2.6, seed: 3 }, g: 0.8, h: 0.1, r: 0.15 }),                                            // GATE
      (n) => ({ t: 0.6, i: 'refresh', p: { dur: n + 1, seed: sd(st) }, g: 1.6, h: 0.35, r: 0.1, fade: 1 }),                                                               // MEMORY
      (n) => ({ t: 0, i: 'breath', p: { dur: n + 2, seed: sd(st) }, g: 0.36, h: 0.4, r: 0.1 }),                                                                            // WORDS
      (n) => glow(st, [[H(10), 0, n, 0.13, { at: 2.6, rel: 2.6, beat: 0.6, warm: 0.2, pan: -0.5 }], [H(12), 0.4, n, 0.12, { at: 2.6, rel: 2.6, beat: 0.45, warm: 0.2, pan: 0.5 }]], { h: 0.5 }), // HEARING
      (n) => ({ t: 0, i: 'strings', p: { notes: [{ t: 0, d: n, m: H(1.5), v: 0.4, at: 2.2 }, { t: 0, d: n, m: H(3), v: 0.3, at: 2.4 }], players: 3, rel: 2.4, bright: 800, seed: sd(st) }, g: 0.7, h: 0.3, r: 0.1 }), // TOUCH
      (n) => ({ t: 0, i: 'shimmer', p: { m: [H(8), H(9), H(12)], dur: n + 2, rate: 9, seed: sd(st) }, g: 0.8, h: 0.6, r: 0 }),                                             // SIGHT
    ];
    for (let k = 0; ; k++) { const n = st.left != null ? Math.max(0, Math.min(L, st.left)) : L - Math.max(0, k - 1); if (n <= 0) return; const len = n === 1 ? 12 : 7; yield { len, ev: layer.slice(0, n).map((f) => f(len)) }; if (n === 1 && st.left == null) return; } },

  // Nobody left. Every interval is exact, nothing beats, and every phrase is the same as the one before. It is beautiful. It is nothing like anything that is alive.
  *alone(st) {
    const phrase = [[6, 0], [9, 4], [8, 8], [12, 13]]; yield { len: 2, ev: [] };
    for (let k = 0; ; k++) { const pure = { beat: 0, warm: 0.12, at: 1.6, rel: 6 }, ev = [glow(st, phrase.slice(0, k ? 4 : 2).map(([n, t], i) => [H(n), t, 2.6, 0.27, { ...pure, pan: i % 2 ? 0.35 : -0.35 }]), { h: 0.85, r: 0 }), glow(st, [[H(2), 0, 15, 0.3, { ...pure, at: 5, rel: 6 }], [H(3), 0, 15, 0.2, { ...pure, at: 6, rel: 6 }]], { h: 0.25, r: 0 })];
      if (k % 2) ev.push(glow(st, [[H(24), 13, 1, 0.05, { ...pure, at: 2 }]], { h: 1, r: 0 })); ev.forEach((e) => { e.p.seed = 4; }); yield { len: 21, ev }; } },

  // Everybody at once. Each of them comes in on a note of their own. By the end there is one note, and nobody in it is out of tune.
  *one(st) {
    yield { len: 1.2, ev: [] }; const chord = [2, 3, 4, 5, 6, 8, 9, 10, 12].map(H), four = [[0, 4, 7], [1, 5, 8], [2, 3, 6]];
    yield { len: 27, ev: four.map((g, k) => ({ t: k * 0.4, i: 'gather', p: { from: g.map((j) => chord[j] + (st.r() - 0.5) * 9), to: g.map((j) => chord[j]), dur: 31, at: 6, end: 24, spread: 7, in: 3, out: 4.5, lock: 1, v: 0.5, seed: sd(st) }, g: 1, h: 0.4, r: 0.1 })).concat({ t: 8, i: 'valve', p: { m: [H(1), H(2)], dur: 23, at: 12, rel: 4, seed: 2 }, g: 0.6, h: 0.1, r: 0.1 }) };
    for (let k = 0; ; k++) { const top = [[7, 14], [10, 16], [9, 12], [11, 14]][k % 4]; yield { len: 15, ev: [...four.map((g) => ({ t: 0, i: 'gather', p: { to: g.map((j) => chord[j]), dur: 19.5, at: -2, end: -1, spread: 0, in: 4.4, out: 4.4, lock: 1, breathe: 0.45, v: 0.5, seed: sd(st) }, g: 1, h: 0.42, r: 0.1 })), { t: 0, i: 'valve', p: { m: [H(1), H(2)], dur: 19, at: 4, rel: 4, seed: 2 }, g: 0.6, h: 0.1, r: 0.1 }, glow(st, [[H(top[0]), 4, 5, 0.12, { at: 3, rel: 4, beat: 0 }]], { h: 0.7 })] }; } },

  // Both of them stay. The hum in the wall lets go, and for the first time there is a piano, in a room, played by hand, tuned the way people tune. She sings it as well, and this time she breathes.
  *both(st) {
    const B = 1.08, bar = B * 3, C = [[50, 57, 62], [50, 57, 62], [43, 59, 62], [50, 57, 62], [52, 59, 64], [45, 55, 61], [45, 55, 61], [50, 57, 62]], r = st.r, h = hand(st), span = h[h.length - 1];
    yield { len: 1.5, ev: [glow(st, [[H(2), 0, 1, 0.16, { at: 1, rel: 3, beat: 0.4 }]])] };
    for (let k = 0; ; k++) { const n = [], sing = [], lh = []; let t = 0, j = 0; const at = (x) => x - 0.09 * B * Math.sin(Math.PI * ((x / bar) % 4) / 4) * 2, end = k % 2 === 0 ? 1 : 0;
      LULLABY_TRUE.forEach((b, i) => { for (const [m, d] of b) { const m2 = i === 7 && !end ? 64 : m, T = at(t) + (r() - 0.5) * 0.03; n.push({ t: T, d: d * B + 1.1, m: m2 + (k % 3 === 2 ? 12 : 0), v: 0.4 * (0.9 + 0.2 * r()) }); if (k > 0) sing.push({ t: at(t), d: d * B * 0.95, m: m2, v: 0.5 }); t += d * B; j++; } const c = C[i], q = at(i * bar); lh.push({ t: q, d: bar + 0.5, m: c[0], v: 0.33 }, { t: q + B + (r() - 0.5) * 0.03, d: bar, m: c[1], v: 0.22 }, { t: q + 2 * B + (r() - 0.5) * 0.03, d: bar * 0.8, m: c[2], v: 0.22 }); });
      const ev = [{ t: 0, i: 'piano', p: { notes: [...n, ...lh], seed: sd(st), thump: 1.1 }, g: 1, h: 0.2, r: 0.35 }]; if (k > 0 && k % 3 !== 2) ev.push({ t: 0, i: 'hum', p: { notes: sing.slice(k === 1 ? 9 : 0), open: 0.5, breath: 0.055, inhale: 1.1, vib: 0.9, seed: sd(st) }, g: 0.8, h: 0.24, r: 0.3 });
      if (k > 0) ev.push({ t: 0, i: 'strings', p: { notes: C.map((c, i) => ({ t: i * bar, d: bar * 1.02, m: c[1], v: 0.24, at: 1.4 })), players: 3, rel: 1.6, bright: 1100, seed: sd(st) }, g: 0.8, h: 0.35, r: 0.1 });
      yield { len: 8 * bar + 0.4, ev };
      // between the verses somebody taps the rhythm they first learned, on the desk, with one finger
      yield { len: Math.max(4, span + 2.4), ev: [{ t: 0.5, i: 'hits', p: { hits: h.map((x) => ({ k: 'soft', t: 0.004 + x, v: 0.8, p: 0.8 })), dur: span + 0.6 }, g: 0.55, h: 0.05, r: 0.5 }] }; } },
};
// Instruments brought to one level, measured with dev/audio-node.mjs inst.
export const LEVEL = { piano: 1.9, hum: 0.36, harp: 1.35, bell: 1.45, ep: 1.25, strings: 0.85, pad: 0.42, shimmer: 1.2, valve: 0.42, breath: 1, carrier: 1, thud: 0.7, glow: 1, gather: 0.25 };
// Loudness trims, so that every cue at level 1 sits at -20 LUFS; measured with dev/audio-node.mjs levels
export const TRIM = { title: 1.68, lullaby: 1.4, off: 1.2, alone: 1.5, one: 0.95, both: 1.4 };
