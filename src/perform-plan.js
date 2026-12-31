// The actor's preparation for one line: which words matter, where the head falls on them, where to breathe, look away and blink.
// Body curves are baked at the same 100 Hz as the lips. Everything random comes from the seeded rng passed in.
import { RATE, PAD, smooth } from './perform-lips.js';
import { CUES } from './perform-moods.js';
export const BODY = ['pitch', 'yaw', 'roll', 'browIn', 'browOut', 'inhale']; const NB = BODY.length, SIG = [4.5, 7, 9, 5, 5, 5];
const SMALL = new Set('a an the of to in on at for from by with and or but so as if than that this these those it its is are was were be been am do does did has have had will would can could should i ill im ive you youd youre he she they we him her them me my your his their our there theres thats what which who whom when where how then not any some into out up down just because until while over'.split(' '));
const NOT = new Set('no not never nothing nobody dont didnt isnt wont cant doesnt wasnt'.split(' '));
export const plain = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');

export function planLine(track, lips, rng, opt, into) {
  const words = track.words || [], cue = CUES[track.id] || {}, F = lips.frames, need = F * NB, data = into && into.length >= need ? into : new Float32Array(Math.ceil(need * 1.3)); data.fill(0, 0, need);
  const start = lips.start, end = lips.end, acc = cue.accent ?? 1, still = cue.still || 0, ev = [];
  // words with their loudest vowel, and phrases split at the real silences
  const W = [], phrases = []; let ph = null;
  for (let i = 0; i < words.length; i++) {
    const [a, b0, text] = words[i], b = Math.min(b0, end), k = plain(text); if (!k) continue; let n = (a + b) / 2, l = 0, st = 0, vd = 0;
    for (const p of lips.phones) { if (p.b <= a + 0.01 || p.a >= b - 0.01 || p.s === '_') continue; const s = p.st * 0.35 + p.l * (/[^bdfhjklmnpstvwzɡŋɹʃʒʤʧðθʔ]/.test(p.s) ? 1 : 0.2); if (s > l) { l = s; n = (p.a + p.b) / 2; vd = p.d; } st = Math.max(st, p.st); }
    const w = { a, b, k, n, l, st, small: SMALL.has(k) && !NOT.has(k), i: W.length, last: false }; w.vd = vd;
    let gap = 1; if (W.length) { gap = 0; const q = W[W.length - 1]; for (const p of lips.phones) if (p.s === '_' && p.b > q.a && p.a < b && p.a >= q.b - 0.12 && p.b <= a + 0.12) gap = Math.max(gap, p.d); gap = Math.max(gap, a - q.b); }
    if (!ph || gap > 0.13) { if (ph) ph.words[ph.words.length - 1].last = true; ph = { a, b, words: [], gap }; phrases.push(ph); }
    ph.words.push(w); ph.b = b; W.push(w);
  }
  if (ph) ph.words[ph.words.length - 1].last = true;
  let mx = 0.01; for (const w of W) mx = Math.max(mx, w.l);
  for (const w of W) w.p = (w.small ? 0.10 : 0.42) + 0.34 * (w.l / mx) + (w.last ? 0.16 : 0) + (w.small ? 0 : Math.min(0.12, w.vd * 0.6));
  const add = (c, at, amp, sl, sr) => { const i0 = Math.max(0, Math.floor((at - sl * 3 + PAD) * RATE)), i1 = Math.min(F - 1, Math.ceil((at + sr * 3 + PAD) * RATE)); for (let f = i0; f <= i1; f++) { const d = f / RATE - PAD - at, s = d < 0 ? sl : sr; data[f * NB + c] += amp * Math.exp(-0.5 * (d / s) ** 2); } };
  const nod = (at, amp) => { add(0, at - 0.22, -0.0075 * amp, 0.07, 0.07); add(0, at + 0.03, 0.026 * amp, 0.075, 0.17); };
  const shake = (at, amp) => { for (let i = 0; i < 4; i++) add(1, at - 0.12 + i * 0.19, (i % 2 ? -1 : 1) * 0.024 * amp * [0.7, 1, 0.8, 0.4][i], 0.075, 0.075); };
  // accents: the strongest words, at least 0.42 s apart, never all of them
  const cand = W.filter((w) => w.p > 0.55).sort((a, b) => b.p - a.p), used = []; let side = rng() < 0.5 ? -1 : 1;
  if (acc > 0) for (const w of cand) { if (used.length > 1 + (end - start) * 1.15 || used.some((u) => Math.abs(u.n - w.n) < 0.42)) continue; used.push(w); }
  used.sort((a, b) => a.n - b.n); let last = -9;
  const cued = (at) => cue.on?.some((e) => (e[1] === 'nod' || e[1] === 'shake') && Math.abs(anchor(e[0]) - at) < 0.35);
  for (const w of used) {
    const g = Math.max(0, w.p - 0.42) * 1.5 * acc * (opt.energy ?? 1); if (g <= 0) continue; if (cued(w.n)) continue;
    if (NOT.has(w.k)) shake(w.n, g * 0.8); else nod(w.n, g);
    side = rng() < 0.65 ? -side : side; add(2, w.n + 0.05, side * 0.010 * g, 0.16, 0.34); add(1, w.n, side * (rng() - 0.3) * 0.016 * g, 0.14, 0.32);
    if (w.p > 0.74 && w.n - last > 1.3) { add(4, w.n - 0.07, (0.10 + 0.14 * rng()) * g, 0.10, 0.24); add(3, w.n - 0.07, 0.10 * g, 0.12, 0.28); last = w.n; }
  }
  // each phrase has its own way of holding the head; the last one comes home to the player
  let py = 0, pr = 0;
  phrases.forEach((q, i) => {
    const lastP = i === phrases.length - 1, k = (opt.sway ?? 1) * (1 - still) * Math.min(1, (q.b - q.a) / 1.2), y = lastP ? 0 : (rng() - 0.5) * 0.085 * k, r = lastP ? 0 : (rng() - 0.5) * 0.060 * k, p = lastP ? 0 : (rng() - 0.6) * 0.022 * k, i0 = Math.max(0, Math.floor((q.a - 0.25 + PAD) * RATE)), q1 = phrases[i + 1], i1 = q1 ? Math.floor((q1.a - 0.25 + PAD) * RATE) : F;
    for (let f = i0; f < i1; f++) { const o = f * NB, x = Math.min(1, (f - i0) / 55), e = x * x * (3 - 2 * x); data[o] += p * e * (1 - 0.0); data[o + 1] += py + (y - py) * e; data[o + 2] += pr + (r - pr) * e; } py = y; pr = r;
    if (i && q.gap > 0.24) add(5, q.a - 0.11, Math.min(1, q.gap / 0.45), Math.min(0.11, q.gap * 0.3), 0.035);
  });
  add(5, start - 0.15, 1, 0.13, 0.04);
  // where the eyes go. People look away while they plan a phrase and come back as they finish it: that is how you hand over a turn.
  if (!cue.hold && opt.eyes !== false) {
    const own = (at) => cue.on?.some((e) => e[1] === 'gaze' && Math.abs(anchor(e[0]) - at) < 0.9), off = opt.off;
    phrases.forEach((q, i) => { const d = q.b - q.a; if (d < 0.9 || own(q.a) || own((q.a + q.b) / 2) || rng() > (i === 0 ? 0.42 : 0.55)) return; const t0 = q.a + 0.06 + rng() * 0.12, back = q.words.find((w) => w.n > t0 + 0.55 && w.p > 0.5) || q.words[q.words.length - 1], f = rng() < 0.75 ? 1 : -1; if (back.n - t0 < 0.35 || back.n - t0 > 2.4) return;
      ev.push([t0, 'gaze', off[0] * f * (0.7 + 0.5 * rng()), off[1] * (0.7 + 0.6 * rng())], [back.a - 0.06, 'gaze', 'you']); });
    ev.push([Math.max(start, end - 0.35), 'gaze', 'you', undefined, true]);
  }
  // blinks: in the gaps, never on a word that matters
  if (!cue.hold && opt.blink < 2.5) {
    let lb = start - 1.2; const ownB = (at) => cue.on?.some((e) => e[1] === 'blink' && Math.abs(anchor(e[0]) - at) < 1.1), busy = (at) => used.some((w) => Math.abs(w.n - at) < 0.17);
    const put = (at) => { if (at - lb > 1.5 / (2 - Math.min(1.5, opt.blink)) * 0.8 && !ownB(at) && !busy(at)) { ev.push([at, 'blink', rng() < 0.12 ? 2 : 0]); lb = at; } };
    phrases.forEach((q, i) => { if (i && rng() < 0.8) put(q.a - Math.min(0.16, q.gap * 0.6)); for (const w of q.words) if (w.small && w.a - lb > 3.2 + rng() * 1.6) put(w.a); });
    put(end + 0.18 + rng() * 0.35);
  }
  // written direction
  function anchor(s) { if (typeof s === 'number') return s; const m = /^([a-z]+)(?:#(\d))?([+-][\d.]+)?$/.exec(s), k = m[1], d = +(m[3] || 0); if (k === 'start') return start + d; if (k === 'end') return end + d; let c = +(m[2] || 1), hit = null; for (const w of W) if (w.k === k || (w.k.startsWith(k) && k.length > 3)) { hit = w; if (!--c) break; } return hit ? (d < 0 ? hit.a : hit.n) + d : NaN; }
  const inline = { nod, shake, breath: (at) => add(5, at, 1, 0.12, 0.05) };
  if (cue.on) for (const [when, what, ...r] of cue.on) { const at = anchor(when); if (Number.isNaN(at)) { (opt.missing ||= []).push(track.id + ':' + when); continue; } if (inline[what]) inline[what](at, r[0] ?? 1); else ev.push([at, what, ...r]); }
  for (let c = 0; c < NB; c++) smooth(data, F, NB, c, SIG[c]);
  ev.sort((a, b) => a[0] - b[0]);
  return { data, frames: F, events: ev, start, end, words: W, phrases, accents: used, cue };
}
export function sampleBody(b, t, out) {
  const x = Math.min(b.frames - 1.001, Math.max(0, (t + PAD) * RATE)), i = Math.floor(x), f = x - i, o = i * NB;
  for (let c = 0; c < NB; c++) out[c] = b.data[o + c] + (b.data[o + NB + c] - b.data[o + c]) * f; return out;
}
