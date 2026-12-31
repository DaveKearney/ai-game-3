// The four voices. createVoice(audio) -> { has(id), play(id, { fx, vol, pan, clarity }) -> handle, preload(chapter), track(id), stop(), ids, current }
//   handle = { id, who, track, time(), playing, ended, silent, stop(fade), set({ vol, pan, clarity }) }
//   fx       'wall' through a wall | 'mic' a cheap microphone in the ceiling | 'metal' through the body of the rack | 'clear' in the room | 'epoch' dry, very near
//   clarity  0 buried .. 1 as understandable as that fx ever gets. Glides; may be set every frame. If you do not say: wall 0.12, everything else 1.
//   Lines may overlap (two people talking at once). Playing the same id again replaces it. voice.stop() silences everybody.
//   time() is what is being HEARD at this moment (audio clock minus output latency), so lips drawn from it match the sound. It never runs backwards.
//   track  = { id, dur, ph: [[t0, t1, symbol]], words: [[t0, t1, word]], env /* Uint8Array, 50 Hz */, estimated? }
//            symbols are Kokoro/misaki phonemes with their stress mark ("ˈI", "ˌæ", "uː"); "_" is silence. words match the caption, word for word.
// If sound is locked, broken or absent the same timings run on the ordinary clock; if sound is unlocked in the middle of a line, the line fades in where it has got to.
// Voices made with Kokoro-82M (Apache 2.0) by dev/voice-build: see direction.py there for who they are and how each line is performed.
import BIN from './voice-data.bin'; import { LINES, CALIBRATION } from './voice-data.js'; import { SPOKEN } from './story/lines.js';

const KEEP = 44, START = 0.03;                             // lines kept decoded (a chapter has 28 at most), seconds between play() and the sound
const LEAD_OUT = 0.012;                                    // assumed output latency where the browser will not say

// ---- what stands between the speaker and the ear. Every number is a pair: buried (clarity 0), understandable (clarity 1) ----
// hp, lp: Hz. lp works twice, so 24 dB an octave. a, b: a resonance [Hz, dB buried, dB clear, Q]. wet: how much of the space. gain: evens out the loudness. drive: how hard the little capsule is pushed.
export const FX = {
  wall:  { hp: [55, 140], lp: [170, 3200], a: [128, 6, 1, 1.5], b: [245, 3, -2, 1.6], wet: [0.9, 0.16], gain: [0.5, 0.9], space: 'wall', from: 0.12 },
  mic:   { hp: [300, 330], lp: [420, 3300], a: [1750, 2, 5, 0.9], b: [480, 3, -4, 1.1], wet: [1, 0.34], gain: [0.55, 0.98], space: 'hard', drive: 2.2, floor: [0.014, 0.0045] },
  metal: { hp: [50, 60], lp: [220, 2700], a: [165, 7, 5, 2.2], b: [610, 5, 4, 5], wet: [0.8, 0.26], gain: [0.5, 0.82], space: 'metal' },
  clear: { hp: [40, 40], lp: [500, 15000], a: [300, 3, 0, 0.9], b: [2500, 0, 0, 1], wet: [0.6, 0.13], gain: [0.9, 1], space: 'small' },
  epoch: { hp: [40, 40], lp: [500, 17000], a: [170, 3, 1.5, 0.8], b: [2800, 0, 1, 0.9], wet: [0, 0], gain: [0.95, 1] },
};
const mix = (p, k) => p[0] + (p[1] - p[0]) * k, slide = (p, k) => p[0] * (p[1] / p[0]) ** k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const spaces = new WeakMap(); let curve;
const dice = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
function impulse(c, kind) {
  const sr = c.sampleRate, len = { wall: 0.42, hard: 0.6, metal: 0.5, small: 0.22 }[kind], n = Math.ceil(len * sr), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), r = dice(ch * 977 + len * 1000); let y = 0;
    if (kind === 'metal') { for (let i = 0; i < 17; i++) { const f = 92 * 1.235 ** (i + r() * 0.35), g = 0.9 ** i * (r() > 0 ? 1 : -1), dk = 9 + f / 90, ph = r() * 3; for (let j = 0; j < n; j++) d[j] += g * Math.sin(6.28318 * f * j / sr + ph) * Math.exp(-dk * j / sr); } }
    else { const [soft, decay, early] = { wall: [0.06, 13, 0], hard: [0.62, 11, 0.9], small: [0.4, 30, 0.6] }[kind]; for (let j = 0; j < n; j++) { const t = j / sr; y += (r() - y) * soft; d[j] = y * Math.exp(-decay * t) * Math.min(1, t / 0.012); }
      for (const ms of [4.7, 7.9, 12.1, 17.3, 23.9, 31.3]) { const j = Math.round((ms + ch * 0.6) * sr / 1000); if (j < n) d[j] += early * (r() > 0 ? 1 : -1) * Math.exp(-ms / 16); } }
    for (let j = 0, f = Math.round(0.03 * sr); j < f; j++) d[n - 1 - j] *= j / f;
  }
  return b;
}
function space(c, kind, out) { let m = spaces.get(c); if (!m) spaces.set(c, m = {}); if (!m[kind]) { const v = m[kind] = c.createConvolver(); v.buffer = impulse(c, kind); v.connect(out); } return m[kind]; }
// The hiss and mains hum of the microphone. One for everybody: it comes up with the first line and stays a little after the last, so that a conversation sits in one air.
function floor(c, out) {
  let m = spaces.get(c); if (!m) spaces.set(c, m = {}); if (m.floor) return m.floor;
  const sr = c.sampleRate, n = Math.round(sr * 3), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), r = dice(41), src = c.createBufferSource(), g = c.createGain(); let lo = 0, hi = 0;
  for (let i = 0; i < n; i++) { const w = r(); lo += (w - lo) * 0.35; hi += (lo - hi) * 0.03; d[i] = (lo - hi) * 1.5 + 0.5 * Math.sin(6.28318 * 100 * i / sr) + 0.2 * Math.sin(6.28318 * 300 * i / sr); }
  for (let i = 0, f = Math.round(sr * 0.05); i < f; i++) d[n - f + i] = d[n - f + i] * (1 - i / f) + d[0] * (i / f);
  src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(out); src.start(); let users = 0;
  const to = (v, tau) => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, tau); };
  return m.floor = { on(v) { users++; to(v, 0.12); }, level(v) { to(v, 0.1); }, off() { if (--users <= 0) { users = 0; to(0, 0.9); } } };
}
export function makeChain(c, name, out, s) {
  const F = FX[name] || FX.clear, G = (v) => { const g = c.createGain(); g.gain.value = v; return g; }, B = (type, f, q, db) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (db != null) b.gain.value = db; return b; };
  const lim = c.sampleRate * 0.46, input = G(1), k0 = s.clarity ?? F.from ?? 1, low = (k) => Math.min(lim, slide(F.lp, k));
  const hp = B('highpass', slide(F.hp, k0), 0.7), l1 = B('lowpass', low(k0), 0.54), l2 = B('lowpass', low(k0), 1.31), a = B('peaking', F.a[0], F.a[3], mix([F.a[1], F.a[2]], k0)), b = B('peaking', F.b[0], F.b[3], mix([F.b[1], F.b[2]], k0));
  const level = G(mix(F.gain, k0)), vol = G(s.vol ?? 1), nodes = [input, hp, l1, l2, a, b, level, vol]; let at = input; const then = (n) => { at.connect(n); at = n; };
  then(hp); if (F.drive) { const w = c.createWaveShaper(); if (!curve) { curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * F.drive) / F.drive; } w.curve = curve; nodes.push(w); then(w); }
  [l1, l2, a, b, level, vol].forEach(then); const pan = c.createStereoPanner?.(); if (pan) { pan.pan.value = clamp(s.pan ?? 0, -1, 1); then(pan); nodes.push(pan); } at.connect(out);
  let wet = null, hiss = null; if (F.space) { wet = G(mix(F.wet, k0)); vol.connect(wet); wet.connect(space(c, F.space, out)); nodes.push(wet); } if (F.floor && c.state !== 'closed') { hiss = floor(c, out); hiss.on(mix(F.floor, k0) * Math.min(1, s.vol ?? 1)); }
  let now = { vol: s.vol ?? 1, pan: s.pan ?? 0, clarity: k0 }, off = false;
  const go = (p, v) => { const t = c.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.07); };
  return { input, get state() { return now; },
    set(n) {
      if (off) return; const v = clamp(n.vol ?? now.vol, 0, 2), p = clamp(n.pan ?? now.pan, -1, 1), k = clamp(n.clarity ?? now.clarity, 0, 1), dk = Math.abs(k - now.clarity) > 0.002, dv = Math.abs(v - now.vol) > 0.002;
      if (dv) { go(vol.gain, v); now.vol = v; } if (Math.abs(p - now.pan) > 0.004) { if (pan) go(pan.pan, p); now.pan = p; }
      if (dk) { go(hp.frequency, slide(F.hp, k)); go(l1.frequency, low(k)); go(l2.frequency, low(k)); go(a.gain, mix([F.a[1], F.a[2]], k)); go(b.gain, mix([F.b[1], F.b[2]], k)); go(level.gain, mix(F.gain, k)); if (wet) go(wet.gain, mix(F.wet, k)); now.clarity = k; }
      if (hiss && (dk || dv)) hiss.level(mix(F.floor, now.clarity) * Math.min(1, now.vol));
    },
    end() { if (off) return; off = true; hiss?.off(); setTimeout(() => nodes.forEach((n) => { try { n.disconnect(); } catch {} }), 400); } };
}

export function createVoice(audio = {}) {
  const ids = Object.keys(LINES), tracks = new Map(), bufs = new Map(), live = new Set(); let current = null, shift = null, decoding = Promise.resolve();
  const context = () => { const c = audio?.ctx; return c && c.state !== 'closed' && c.createBufferSource ? c : null; };

  function track(id) {
    let t = tracks.get(id); if (t) return t; const L = LINES[id];
    t = L ? { id, dur: L.dur, ph: L.ph, words: L.words, env: unpack(L.env) } : estimate(id, findText(id) ?? ''); tracks.set(id, t); return t;
  }
  // MP3 decoders disagree about the silence an encoder adds in front (0 to 90 ms). A click at a known time settles it once, in this browser.
  const cut = (at, n) => BIN.slice(at, at + n).buffer;
  function calibrate(c) { return shift ||= decode(c, cut(CALIBRATION[0], CALIBRATION[1])).then((b) => { const d = b.getChannelData(0); let k = 0, m = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) { m = v; k = i; } } const s = k / b.sampleRate - CALIBRATION[2]; return m > 0.1 && Math.abs(s) < 0.2 ? s : 0; }).catch(() => 0); }
  const once = (c, ab) => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); p?.then?.(ok, no); });
  const decode = (c, ab) => { const spare = ab.slice(0); return once(c, ab).catch(() => new Promise((r) => setTimeout(r, 60)).then(() => once(c, spare))); };   // Safari has been seen to refuse a good file once, on a busy machine
  function buffer(id, urgent) {
    const have = bufs.get(id); if (have && (have.ready || !urgent || have.urgent)) { bufs.delete(id); bufs.set(id, have); return have; } const c = context(), L = LINES[id]; if (!c || !L) return null;
    const run = () => Promise.all([calibrate(c), decode(c, cut(L.at, L.n))]).then(([s, b]) => (e.ready = { b, s })); const e = { ready: null, p: null, urgent };
    const lost = () => { if (bufs.get(id) === e) bufs.delete(id); return null; }; if (urgent) e.p = run().catch(lost); else { e.p = decoding.then(run).catch(lost); decoding = e.p.then(() => new Promise((r) => setTimeout(r, 12))); }
    bufs.set(id, e); for (const k of bufs.keys()) { if (bufs.size <= KEEP) break; if (k !== id && ![...live].some((h) => h.id === k)) bufs.delete(k); } return e;
  }
  function preload(chapter) { const go = () => { for (const k of ids) if (LINES[k].ch === chapter) buffer(k); }; if (context()) (globalThis.requestIdleCallback || setTimeout)(go); else pending = go; }
  let pending = null;

  function play(id, { fx = 'clear', vol = 1, pan = 0, clarity } = {}) {
    for (const h of live) if (h.id === id) h.stop(0.06); const tr = track(id), c = context(), want = { vol, pan, clarity }; if (pending && c) { pending(); pending = null; }
    let src = null, gain = null, chain = null, t0 = 0, mode = 'wait', p0 = performance.now() / 1000, seen = 0, seenAt = 0, over = false, finish, timer = 0; const ended = new Promise((r) => { finish = r; });
    const wall = () => performance.now() / 1000;
    const latency = () => { const l = c.outputLatency; return l > 0 && l < 0.6 ? l : (c.baseLatency || 0) + LEAD_OUT; };
    // the audio clock moves in steps (large ones on some systems), so it steers a smooth clock instead of being read directly
    const heard = () => {
      const now = wall(); if (mode === 'wait') return 0; if (mode === 'wall') return now - p0;
      const raw = c.currentTime - latency() - t0; if (c.state !== 'running') { seenAt = now; seen = Math.max(seen, Math.min(raw, seen + 0.05)); if (c.state === 'interrupted') toWall(); return seen; }
      if (!seenAt) { seen = raw; seenAt = now; return raw; } const guess = seen + (now - seenAt), err = raw - guess; seenAt = now; seen = Math.abs(err) > 0.09 ? raw : guess + err * 0.08; return seen;
    };
    let top = 0; const time = () => { if (!over) top = Math.max(top, heard()); return Math.min(tr.dur, Math.max(0, top)); };
    function toWall() { const at = Math.max(0, seen); mode = 'wall'; p0 = wall() - at; }
    function begin(at, fade) {
      const e = bufs.get(id)?.ready; if (!e || over) return false; const when = c.currentTime + START; src = c.createBufferSource(); src.buffer = e.b; chain = makeChain(c, fx, audio.voiceBus || c.destination, want); gain = chain.input; gain.gain.setValueAtTime(fade ? 0 : 1, when); if (fade) gain.gain.linearRampToValueAtTime(1, when + fade);
      src.connect(gain); src.start(when, Math.max(0, at + e.s)); t0 = when - at; seen = at; seenAt = 0; mode = 'audio'; return true;
    }
    // the sound is not there (locked, or not decoded in time): keep time on the wall clock and join in as soon as there is something to join
    function join() { if (over || mode === 'audio' || !c && !context()) return; if (c && c.state === 'running') { const e = buffer(id, true); const go = () => { if (over || mode === 'audio') return; const at = mode === 'wall' ? wall() - p0 + START + latency() : 0; if (at < tr.dur - 0.15) begin(at, mode === 'wall' ? 0.12 : 0); }; e?.ready ? go() : e?.p.then(go); } }
    const done = () => { if (over) return; over = true; h.playing = false; clearTimeout(timer); c?.removeEventListener?.('statechange', join); live.delete(h); if (current === h) current = null; chain?.end(); finish(); };
    const watch = () => { const left = tr.dur - time(); if (left <= 0.004) { top = tr.dur; done(); } else timer = setTimeout(watch, Math.max(8, Math.min(left * 1000, 400))); };
    const h = { id, who: SPOKEN[id]?.[0] ?? LINES[id]?.who, track: tr, time, playing: true, ended, get silent() { return mode !== 'audio'; },
      set(n = {}) { for (const k of ['vol', 'pan', 'clarity']) if (n[k] != null) want[k] = n[k]; if (!over) chain?.set(n); },
      stop(fade = 0.03) { if (over) return; top = time(); if (src) { try { const n = c.currentTime; gain.gain.cancelScheduledValues(n); gain.gain.setValueAtTime(gain.gain.value, n); gain.gain.linearRampToValueAtTime(0, n + fade); src.stop(n + fade + 0.02); } catch {} } done(); } };
    current = h; live.add(h);
    if (c && LINES[id]) {
      c.addEventListener?.('statechange', join); const e = buffer(id, true);
      if (c.state !== 'running') mode = 'wall'; else if (!e.ready || !begin(0)) { e.p.then(() => { if (!over && mode === 'wait') begin(0) || (mode = 'wall', p0 = wall()); }); setTimeout(() => { if (!over && mode === 'wait') { mode = 'wall'; p0 = wall(); join(); } }, 350); }
    } else mode = 'wall';
    watch(); return h;
  }
  return { has: (id) => id in LINES, play, preload, track, stop: () => { for (const h of [...live]) h.stop(); }, ids, get current() { return current; } };
}

function unpack(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }

// ---- a line that has no recording: believable timings from its spelling, so the face and the caption still work ----
const findText = (id) => SPOKEN[id]?.[1];
const SPELL = [['tch', 'ʧ'], ['igh', 'I'], ['ough', 'ɔː'], ['eigh', 'A'], ['th', 'ð'], ['sh', 'ʃ'], ['ch', 'ʧ'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'kw'], ['kn', 'n'], ['wr', 'ɹ'], ['ee', 'iː'], ['ea', 'iː'], ['oo', 'uː'], ['ou', 'W'], ['ow', 'Q'], ['oa', 'Q'], ['ai', 'A'], ['ay', 'A'], ['oi', 'Y'], ['oy', 'Y'], ['aw', 'ɔː'], ['au', 'ɔː'], ['or', 'ɔː'], ['ar', 'ɑː'], ['er', 'ə'], ['ir', 'ɜː'], ['ur', 'ɜː'],
  ['a', 'a'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'ɛ'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['i', 'ɪ'], ['j', 'ʤ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'ɒ'], ['p', 'p'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['u', 'ʌ'], ['v', 'v'], ['w', 'w'], ['x', 's'], ['y', 'i'], ['z', 'z']];
export function estimate(id, text) {
  const ph = [[0, 0.06, '_']], words = []; let t = 0.06; const vowel = (s) => /[AIWYQaiuɑɒɔəɛɜɪʊʌ]/.test(s);
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let w = raw.toLowerCase().replace(/[^a-z]/g, ''), a = t, first = true; const long = w.length > 3; if (long) w = w.replace(/([^aeiou])\1/g, '$1').replace(/([aeiou][^aeiouy])e$/, '$1');
    while (w) { const [s, p] = SPELL.find(([k]) => w.startsWith(k)) || [w[0], '']; w = w.slice(s.length); if (!p) continue; const v = vowel(p), d = v ? (p.length > 1 || /[AIWYQ]/.test(p) ? 0.13 : 0.085) * (first && long ? 1.25 : 1) : 0.062; ph.push([t, t + d, v && first && long ? 'ˈ' + p : p]); if (v) first = false; t += d; }
    if (t === a) { ph.push([t, t + 0.2, 'ə']); t += 0.2; } words.push([a, t, raw]); const gap = /[.?!]$/.test(raw) ? 0.6 : /[,;:]$/.test(raw) ? 0.22 : 0; if (gap) { ph.push([t, t + gap, '_']); t += gap; }
  }
  if (ph[ph.length - 1][2] === '_' && ph.length > 1) { t = ph[ph.length - 1][0] + 0.1; ph[ph.length - 1][1] = t; } else ph.push([t, t += 0.1, '_']);
  const env = new Uint8Array(Math.ceil(t * 50)); for (const [a, b, s] of ph) for (let i = Math.round(a * 50); i < Math.min(env.length, Math.round(b * 50)); i++) env[i] = s === '_' ? 0 : vowel(s) ? 120 : 45; for (let i = env.length - 2; i > 0; i--) env[i] = (env[i - 1] + 2 * env[i] + env[i + 1]) >> 2;
  return { id, dur: t, ph, words, env, estimated: true };
}
