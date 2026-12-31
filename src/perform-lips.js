// Lip sync. Turns a voice track (phoneme times, words, loudness) into smooth articulator curves at 100 Hz, once, when a line starts.
// Baking the whole line lets every movement look ahead (lips round before the sound) and be smoothed without lag.
// Channels are articulators, not blend shapes; perform.js maps them to the head's ARKit shapes.
export const RATE = 100, PAD = 0.6;                    // samples per second; seconds baked before 0 and after the end
export const CH = ['jaw', 'wide', 'round', 'funnel', 'upper', 'lower', 'close', 'fv', 'tongue', 'press', 'tip'];
const NC = CH.length, NB = 6;                          // the first six blend; the rest are gestures laid over them
const SIGMA = [2.0, 2.4, 2.8, 2.4, 1.7, 1.7, 0.75, 1.1, 1.5, 1.6, 1.4]; // smoothing per channel, in samples

// jaw, jaw weight, wide, round, funnel, upper lip up, lower lip down, lip weight, kind
const V = 1, C = 0, T = {
  // vowels
  'i': [.08, 1, .46, 0, 0, .18, .30, 1, V], 'ɪ': [.15, .9, .24, 0, 0, .13, .26, .8, V], 'ɛ': [.27, 1, .24, 0, 0, .17, .32, 1, V], 'e': [.23, 1, .28, 0, 0, .16, .30, 1, V],
  'æ': [.38, 1.1, .24, 0, 0, .20, .36, 1, V], 'a': [.40, 1.1, .16, 0, 0, .16, .34, 1, V], 'ɑ': [.42, 1.1, 0, .04, .04, .09, .28, 1, V], 'ʌ': [.30, 1, .06, 0, 0, .11, .27, .9, V],
  'ɒ': [.33, 1, 0, .26, .26, .06, .20, 1.1, V], 'ɔ': [.24, 1, 0, .52, .36, .02, .14, 1.2, V], 'ʊ': [.13, .9, 0, .46, .26, 0, .12, 1, V], 'u': [.08, 1, 0, .74, .26, 0, .10, 1.4, V],
  'ə': [.15, .45, .04, .02, .02, .06, .18, .35, V], 'ɜ': [.18, .9, 0, .16, .18, .07, .20, .9, V], 'o': [.22, 1, 0, .55, .30, .02, .14, 1.2, V],
  // lips
  'p': [.06, .9, 0, 0, 0, 0, 0, .12, C], 'b': [.07, .9, 0, 0, 0, 0, 0, .12, C], 'm': [.06, .9, 0, 0, 0, 0, 0, .12, C], 'f': [.06, 1, .06, 0, 0, .16, 0, .3, C], 'v': [.07, .9, .06, 0, 0, .14, 0, .3, C],
  'w': [.05, .8, 0, .88, .12, 0, .04, 2.0, C], 'ʍ': [.05, .8, 0, .88, .12, 0, .04, 2.0, C],
  // tongue and teeth
  'θ': [.11, 1, .08, 0, 0, .14, .26, .6, C], 'ð': [.11, .9, .06, 0, 0, .12, .24, .5, C], 't': [.07, .7, .10, 0, 0, .08, .18, .22, C], 'd': [.08, .7, .10, 0, 0, .07, .18, .2, C], 'n': [.09, .6, .08, 0, 0, .06, .16, .18, C],
  's': [.045, 1.7, .28, 0, 0, .15, .34, .8, C], 'z': [.05, 1.5, .26, 0, 0, .14, .32, .7, C], 'ʃ': [.05, 1.5, 0, .30, .56, .10, .24, 1.3, C], 'ʒ': [.05, 1.4, 0, .28, .52, .10, .22, 1.2, C], 'ʧ': [.05, 1.4, 0, .28, .52, .10, .24, 1.2, C], 'ʤ': [.05, 1.4, 0, .26, .50, .10, .24, 1.1, C],
  'l': [.17, .5, .04, 0, 0, .07, .20, .2, C], 'ɹ': [.09, .7, 0, .34, .24, .03, .14, .8, C], 'j': [.07, .7, .32, 0, 0, .12, .24, .6, C], 'k': [.12, .35, .03, 0, 0, .05, .16, .12, C], 'ɡ': [.12, .35, .03, 0, 0, .05, .16, .12, C], 'ŋ': [.12, .4, .04, 0, 0, .05, .16, .15, C],
  'h': [.18, .12, 0, 0, 0, .04, .16, .05, C], 'ʔ': [.10, .1, 0, 0, 0, 0, .08, .05, C], '_': [.012, .7, 0, 0, 0, 0, 0, .7, C],
};
const ALIAS = { 'g': 'ɡ', 'r': 'ɹ', 'ᵻ': 'ɪ', 'ᵊ': 'ə', 'ɐ': 'ʌ', 'ɫ': 'l', 'ɾ': 'd', 'T': 'd', 'ʦ': 's', 'ʣ': 'z', 'ɚ': 'ɜ', 'ɝ': 'ɜ', 'x': 'k', 'y': 'j', 'c': 'k', 'ɘ': 'ə', 'ɨ': 'ɪ', 'ʉ': 'u', 'ɹ̩': 'ɹ' };
const GLIDE = { 'A': 'eɪ', 'I': 'aɪ', 'W': 'aʊ', 'Y': 'ɔɪ', 'O': 'oʊ', 'Q': 'əʊ', 'eɪ': 'eɪ', 'aɪ': 'aɪ', 'aʊ': 'aʊ', 'ɔɪ': 'ɔɪ', 'oʊ': 'oʊ', 'əʊ': 'əʊ', 'ɪə': 'ɪə', 'eə': 'ɛə', 'ɛə': 'ɛə', 'ʊə': 'ʊə' };
const DIGRAPH = { 'tʃ': 'ʧ', 'dʒ': 'ʤ' };
const STRESS = /[ˈˌ]/g, JUNK = /[ːˑ̩̯̃ʰʲ]/g;

// One flat list of phones: a, b (seconds), sym, stress 0..2, loud 0..1. Diphthongs become two, silence becomes '_'.
export function parsePhones(track) {
  const out = [], env = track.env, E = env?.length || 0; let peak = 1;
  if (E) { const s = Array.from(env).sort((p, q) => p - q); peak = Math.max(24, s[Math.floor(E * 0.95)]); }
  const loud = (a, b) => { if (!E) return 0.8; let m = 0, n = 0; for (let i = Math.max(0, Math.floor(a * 50)); i <= Math.min(E - 1, Math.ceil(b * 50)); i++) { m += env[i]; n++; } return n ? Math.min(1.15, m / n / peak) : 0; };
  // where sound really starts and stops: the synthesiser stretches the first and last phones into the silence around them
  let s0 = 0, s1 = track.dur; if (E) { let i = 0; while (i < E && env[i] < peak * 0.05) i++; let j = E - 1; while (j > i && env[j] < peak * 0.05) j--; s0 = Math.max(0, i / 50 - 0.03); s1 = Math.min(track.dur, (j + 1) / 50 + 0.03); }
  let carry = 0;
  for (const [t0, t1, raw] of track.ph) {
    let st = raw.includes('ˈ') ? 2 : raw.includes('ˌ') ? 1 : 0, s = raw.replace(STRESS, '').replace(JUNK, ''); const long = raw.includes('ː');
    if (!s) { carry = Math.max(carry, st); if (t1 > t0 && !st) continue; if (st) continue; }
    s = DIGRAPH[s] || ALIAS[s] || s; let a = Math.max(t0, s0), b = Math.min(t1, s1);
    if (!T[s] && !GLIDE[s] && [...s].length > 1) {           // an unexpected cluster: share the time out
      const parts = [...s].map((c) => ALIAS[c] || c).filter((c) => T[c] || GLIDE[c]); if (parts.length) { const d = (b - a) / parts.length; parts.forEach((c, i) => push(c, a + d * i, a + d * (i + 1), st, false)); continue; }
    }
    if (!T[s] && !GLIDE[s]) s = '_';
    if (b - a < 0.004) { carry = Math.max(carry, st); continue; }
    push(s, a, b, st, long);
  }
  function push(s, a, b, st, long) {
    const isV = GLIDE[s] || T[s][8] === V; if (isV) { st = Math.max(st, carry); carry = 0; } else if (st) { carry = Math.max(carry, st); }
    if (GLIDE[s]) { const [x, y] = GLIDE[s], m = a + (b - a) * (st ? 0.56 : 0.5), l = loud(a, b); out.push({ a, b: m, s: x, st, l, d: b - a }, { a: m, b, s: y, st: 0, l, d: b - a, off: true }); }
    else out.push({ a, b, s, st, l: loud(a, b), d: b - a, long });
  }
  // no plosive lasts a third of a second: if the first one seems to, the sound before it is something else (the hiss before the first words)
  if (out.length && out[0].s !== '_' && T[out[0].s][8] === C && out[0].b - out[0].a > 0.3) { out[0].a = out[0].b - 0.09; out[0].d = 0.09; }
  // Spaces and commas get a little time of their own. Only real quiet lets the mouth rest; the rest of that time belongs to the neighbouring sounds.
  const g = [], hot = (t) => E > 0 && env[Math.min(E - 1, Math.max(0, Math.floor(t * 50)))] > peak * 0.10; let last = null;
  for (let i = 0; i < out.length; i++) {
    const p = out[i], next = out[i + 1];
    if (p.s === '_') { while (p.b - p.a > 0.01 && hot(p.a)) p.a += 0.01; while (p.b - p.a > 0.01 && hot(p.b - 0.005)) p.b -= 0.01; if (p.b - p.a < 0.09) { const m = (p.a + p.b) / 2; if (last) { last.b = Math.max(last.b, m); } if (next) next.a = Math.min(next.a, m); continue; } if (last) last.b = p.a; if (next) next.a = p.b; }
    if (last && last.s === '_' && p.s === '_') { last.b = p.b; last.d = last.b - last.a; continue; }
    if (last && p.a - last.b > 0.07) g.push({ a: last.b, b: p.a, s: '_', st: 0, l: 0, d: p.a - last.b }); if (p.s === '_') p.d = p.b - p.a; g.push(p); last = p;
  }
  // the quiet around the line is part of it: without it the mouth would snap shut on the last sound
  const f0 = g.find((p) => p.s !== '_'), f1 = [...g].reverse().find((p) => p.s !== '_');
  if (f0) { while (g[0].s === '_') g.shift(); while (g[g.length - 1].s === '_') g.pop(); f1.end = true; g.unshift({ a: -PAD, b: f0.a, s: '_', st: 0, l: 0, d: f0.a + PAD, lead: true }); g.push({ a: f1.b, b: track.dur + PAD, s: '_', st: 0, l: 0, d: 1, tail: true }); }
  return { phones: g, start: g.length ? g.find((p) => p.s !== '_')?.a ?? s0 : s0, end: g.length ? [...g].reverse().find((p) => p.s !== '_')?.b ?? s1 : s1, peak };
}

const ss = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
let D = new Float32Array(0), W = new Float32Array(0), S = new Float32Array(0); // work buffers, grown when needed

// -> { data: Float32Array [frame * NC + channel], frames, phones, start, end }. `into` is reused when large enough.
export function bakeLips(track, into) {
  const P = parsePhones(track), ph = P.phones, F = Math.ceil((track.dur + PAD * 2) * RATE) + 2, need = F * NC;
  const data = into && into.length >= need ? into : new Float32Array(Math.ceil(need * 1.3)); data.fill(0, 0, need);
  if (D.length < F * NB) { D = new Float32Array(F * NB * 2); W = new Float32Array(F * 2 * 2); S = new Float32Array(F * 2); }
  D.fill(0, 0, F * NB); W.fill(0, 0, F * 2);
  for (let i = 0; i < ph.length; i++) {
    const p = ph[i], t = T[p.s] || T._, v = t[8] === V, rest = p.s === '_', prev = ph[i - 1], next = ph[i + 1];
    // size of the movement: loud, stressed and long is big; quick and unstressed barely leaves the middle
    const quick = ss((p.d - 0.03) / 0.13), size = v ? Math.min(1.22, (0.50 + 0.42 * p.l + 0.10 * p.st) * (0.62 + 0.38 * quick)) : 0.72 + 0.28 * quick;
    const mid = T['ə'], tauJ = v ? 0.062 : 0.05, round = t[3] + t[4] > 0.3;
    // anticipation is longer than carry-over; rounding starts earliest of all, unless a closure or spread vowel is in the way
    const aL = rest ? 0.09 : round ? 0.125 : 0.075, rL = p.end ? 0.17 : rest ? 0.12 : round ? 0.085 : 0.065, aJ = rest ? 0.10 : tauJ * 1.15, rJ = p.end ? 0.15 : rest ? 0.12 : tauJ;
    const sup = p.end ? 0.55 : 0.30, i0 = Math.max(0, Math.floor((p.a - sup + PAD) * RATE)), i1 = Math.min(F - 1, Math.ceil((p.b + sup + PAD) * RATE));
    const wj = t[1] * (0.6 + 0.4 * quick), wl = t[7] * (0.6 + 0.4 * quick);
    for (let f = i0; f <= i1; f++) {
      const x = f / RATE - PAD, d = x < p.a ? p.a - x : x > p.b ? x - p.b : 0, before = x < p.a;
      const qj = d / (before ? aJ : rJ), ql = d / (before ? aL : rL), soft = p.tail ? (before ? 0 : ss((x - p.a) / 0.34)) : 1, dj = soft * wj * Math.exp(-qj * qj), dl = soft * wl * Math.exp(-ql * ql);
      W[f * 2] += dj; W[f * 2 + 1] += dl; const o = f * NB;
      D[o] += dj * (rest ? t[0] : mid[0] * (1 - size) * 0.8 + t[0] * size);
      if (dl > 1e-5) { const z = dl * (rest ? 0 : size); D[o + 1] += z * t[2]; D[o + 2] += z * t[3]; D[o + 3] += z * t[4]; D[o + 4] += z * t[5]; D[o + 5] += z * t[6]; }
    }
    // gestures that must arrive whatever the neighbours are doing
    const bil = p.s === 'p' || p.s === 'b' || p.s === 'm';
    if (bil) {
      const hold = Math.max(0.05, (p.b - p.a) * (p.s === 'm' ? 0.86 : 0.74)), c0 = p.a + 0.016, c1 = Math.max(c0 + hold, c0 + 0.05), up = prev && prev.s !== '_' ? Math.min(0.09, 0.055 + prev.d * 0.25) : 0.11, dn = next && next.s !== '_' ? (p.s === 'm' ? 0.085 : 0.075) : 0.14;
      gesture(6, c0, c1, up, dn, 1); gesture(9, c0 + 0.01, c1 - 0.005, 0.05, 0.05, (p.s === 'm' ? 0.55 : 0.8) * (0.5 + 0.5 * p.l) + 0.12 * p.st);
    } else if (p.s === 'f' || p.s === 'v') gesture(7, p.a + 0.006, p.b - Math.min(0.02, p.d * 0.2), 0.07, 0.07, p.s === 'f' ? 1 : 0.9);
    else if (p.s === 'θ' || p.s === 'ð') gesture(8, p.a + 0.005, p.b - 0.01, 0.055, 0.05, p.s === 'θ' ? 1 : 0.85);
    else if (p.s === 'l') gesture(10, p.a + 0.005, p.b - 0.005, 0.055, 0.05, 1);
    else if (p.s === 'n' || p.s === 't' || p.s === 'd') gesture(10, p.a + 0.005, p.b - 0.01, 0.05, 0.045, 0.75);
  }
  function gesture(ch, a, b, up, dn, amp) {
    if (b < a) b = a = (a + b) / 2; const i0 = Math.max(0, Math.floor((a - up + PAD) * RATE)), i1 = Math.min(F - 1, Math.ceil((b + dn + PAD) * RATE));
    for (let f = i0; f <= i1; f++) { const x = f / RATE - PAD, e = amp * (x < a ? ss((x - a + up) / up) : x > b ? 1 - ss((x - b) / dn) : 1), k = f * NC + ch; if (e > data[k]) data[k] = e; }
  }
  for (let f = 0; f < F; f++) { const wj = W[f * 2] + 0.03, wl = W[f * 2 + 1] + 0.05, o = f * NB, k = f * NC; data[k] = D[o] / wj; for (let c = 1; c < NB; c++) data[k + c] = D[o + c] / wl; }
  for (let c = 0; c < NC; c++) smooth(data, F, NC, c, SIGMA[c]);
  return { data, frames: F, phones: ph, start: P.start, end: P.end, peak: P.peak };
}

const kern = new Map();
export function smooth(data, F, stride, c, sigma) {
  if (S.length < F) S = new Float32Array(F * 2);
  let k = kern.get(sigma); if (!k) { const r = Math.ceil(sigma * 2.8); k = new Float32Array(r * 2 + 1); let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] = Math.exp(-0.5 * (i / sigma) ** 2); for (let i = 0; i < k.length; i++) k[i] /= s; kern.set(sigma, k); }
  const r = (k.length - 1) / 2; for (let f = 0; f < F; f++) S[f] = data[f * stride + c];
  for (let f = 0; f < F; f++) { let a = 0; for (let i = -r; i <= r; i++) { const g = f + i < 0 ? 0 : f + i >= F ? F - 1 : f + i; a += S[g] * k[i + r]; } data[f * stride + c] = a; }
}

// Read all channels at time t into out. No allocation.
export function sampleLips(b, t, out) {
  const x = Math.min(b.frames - 1.001, Math.max(0, (t + PAD) * RATE)), i = Math.floor(x), f = x - i, o = i * NC;
  for (let c = 0; c < NC; c++) out[c] = b.data[o + c] + (b.data[o + NC + c] - b.data[o + c]) * f;
  return out;
}
