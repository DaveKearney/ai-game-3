// EPOCH 3 sound. createAudio() -> the API in dev/CONTRACT.md. No recordings: audio-dsp.js computes every sound in a worker,
// audio-score.js writes the music, audio-sfx.js lists the sound effects and the rooms, and this file is the mixing desk.
// More than the contract: hand(ms[]) = the player's own rhythm (store.hand), used by the score; strip(n) = only the first n of the seven layers of the body are left (0 to 7);
// pulse(bpm | null) = set the heart by hand instead of by fear; amb('body', x) = how much of the body is heard, 1 unless told. All are optional.
import { makeDsp } from './audio-dsp.js';
import { CUES, TRIM, LEVEL, rand } from './audio-score.js';
import { SFX, resolveSfx, weather, body, moods, LAYERS, preloadFor, tidy } from './audio-sfx.js';

const ROOM_IR = { t60: 0.95, pre: 0.006, bands: [0.9, 1, 0.8, 0.5, 0.3], er: 26, span: 0.045, erg: 0.7, build: 0.004, hp: 110, seed: 9 };
const HALL_IR = { t60: 4, pre: 0.028, bands: [0.95, 1, 0.8, 0.48, 0.26], er: 18, span: 0.11, erg: 0.18, build: 0.05, hp: 120, air: 0.2, seed: 10 };
const CHEAP = new Set(['hits', 'puffs', 'blips', 'beeps', 'crackle', 's:relay', 'sweeps', 'heart', 'hums', 'glow']); // quick enough to compute while the finger is still on the key
const LOOK = 5;                                                   // seconds of music written ahead
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function createAudio({ context, manual = false } = {}) {
  let ctx; try { ctx = context || new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return silent(); }
  const sr = ctx.sampleRate, rnd = rand(manual ? 7 : (Date.now() % 1e6) + 1), offline = manual;
  let vt = 0, live = manual, muted = false, era = 0, disposed = false; const clock = () => (offline ? vt : ctx.currentTime);
  // `when` may be a moment on now()'s clock or a wait in seconds: a small number that is already well in the past can only have been a wait
  const moment = (w) => { const t = clock(); return !(w > 0) ? 0 : w < 20 && w < t - 0.5 ? t + w : w; };
  const gain = (v = 1, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // ease a parameter to v in about `secs`, from wherever it is; the last event pins the value so that the browser can stop computing it
  const glide = (p, v, secs = 0.1, at = clock()) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, Math.max(0.001, secs / 3)); p.setValueAtTime(v, at + Math.max(0.01, secs * 3.4)); };
  const filt = (type, f, q, g, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (g != null) b.gain.value = g; if (to) b.connect(to); return b; };

  // ---- the desk: music, rooms, effects, voice -> limiter -> soft ceiling -> mute
  const mute = gain(1, ctx.destination), ceil = ctx.createWaveShaper(); { const n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.24 * Math.tanh((a - 0.7) / 0.24)); } ceil.curve = c; } ceil.connect(mute);
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 7; lim.ratio.value = 14; lim.attack.value = 0.004; lim.release.value = 0.22; const post = gain(0.72, ceil); lim.connect(post);
  const master = gain(1, lim), roomIn = gain(1), hallIn = gain(1), room = ctx.createConvolver(), hall = ctx.createConvolver(); room.normalize = hall.normalize = false; roomIn.connect(room); hallIn.connect(hall); const wetR = gain(1, master), wetH = gain(1, master); room.connect(wetR); hall.connect(wetH);
  const mDuck = gain(1, master), mDip = filt('peaking', 1900, 0.7, 0, mDuck), mVol = gain(1, mDip), music_ = gain(1, mVol), mHall = gain(1, hallIn), mRoom = gain(1, roomIn), mHold = gain(1, mHall), mHoldR = gain(1, mRoom);
  const aDuck = gain(1, master), aDip = filt('peaking', 2200, 0.7, 0, aDuck), aHold = gain(1, aDip), aVol = gain(1, aHold), aRoom = gain(1, roomIn);
  const sVol = gain(1, master), sRoom = gain(1, roomIn), sHall = gain(1, hallIn), voiceBus = gain(1), vVol = gain(1, master), vRoom = gain(0.07, roomIn); voiceBus.connect(vVol); vVol.connect(vRoom);
  const vol = { music: 1, sfx: 1, voice: 1 }; let ducked = 0;

  // ---- the kitchen: workers that compute buffers, most urgent first
  // Nothing in here may throw into the game's frame loop. A sound that fails is a sound you do not hear, and it is written down in audio.faults.
  const faults = [], fault = (where, e) => { if (faults.length < 40) faults.push(`${where}: ${e?.message || e}`); };
  const safely = (where, f, other) => (...a) => { try { return f(...a); } catch (e) { fault(`${where} ${typeof a[0] === 'string' ? a[0] : ''}`, e); return other?.(); } };
  const EMPTY = () => [new Float32Array(1)], bake = (name, p) => { try { return local().render(name, p, sr) || EMPTY(); } catch (e) { fault('render ' + name, e); return EMPTY(); } };
  const queue = [], pool = []; let jobId = 0, dsp = null; const waiting = new Map(), local = () => (dsp ||= makeDsp());
  const toBuffer = (d) => { const b = ctx.createBuffer(d.length, Math.max(1, d[0].length), sr); d.forEach((x, i) => (b.copyToChannel ? b.copyToChannel(x, i) : b.getChannelData(i).set(x))); return b; };
  function cook() { queue.sort((a, b) => a.due - b.due); for (const w of pool) if (!w.job && queue.length) { const k = w.quick ? queue.findIndex((q) => q.quick) : 0; if (k < 0) continue; const j = queue.splice(k, 1)[0]; w.job = j; waiting.set(j.id, j); w.postMessage([j.id, j.name, j.p, sr]); } if (!pool.length && queue.length && !cook.t) cook.t = setTimeout(() => { cook.t = 0; const j = queue.shift(); if (j) { j.ok(toBuffer(bake(j.name, j.p))); cook(); } }, 4); }
  function noWorkers() { for (const w of pool.splice(0)) { if (w.job) queue.push(w.job); try { w.terminate(); } catch { /* gone */ } } if (!disposed) cook(); }
  try {
    const url = URL.createObjectURL(new Blob([`const D=(${makeDsp.toString()})();onmessage=(e)=>{const[i,n,p,s]=e.data;let o=null,f=null;try{o=D.render(n,p,s)}catch(x){f=n+': '+x.message}o=o||[new Float32Array(1)];postMessage([i,o,f],o.map(b=>b.buffer))}`], { type: 'text/javascript' }));
    // three: the first is kept free for short sounds
    for (let i = 0; i < 3; i++) { const w = new Worker(url); w.job = null; w.quick = i === 0; w.onmessage = (e) => { const [id, o, f] = e.data, j = waiting.get(id); if (f) fault('worker', f); waiting.delete(id); w.job = null; if (j && !disposed) j.ok(toBuffer(o)); cook(); }; w.onerror = (e) => { e.preventDefault?.(); noWorkers(); }; pool.push(w); }
  } catch { /* some browsers forbid workers in local files: compute here instead, a little at a time */ }
  const make = (name, p, due = clock(), quick = false) => new Promise((ok) => { queue.push({ id: ++jobId, name, p, due, ok, quick }); cook(); });
  const pending = new Set(), track = (pr) => { pending.add(pr); pr.finally(() => pending.delete(pr)); return pr; };
  const shelf = new Map(); let shelfBytes = 0;                    // finished short sounds, oldest thrown out first
  function stock(key, name, p, due) { let s = shelf.get(key); if (s) { shelf.delete(key); shelf.set(key, s); return s; } s = { buf: null }; s.pr = track(make(name, p, due, true).then((b) => { s.buf ||= b; shelfBytes += b.length * 8; for (const [k, v] of shelf) { if (shelfBytes < 88e6) break; if (v !== s && v.buf && !v.keep) { shelfBytes -= v.buf.length * 8; shelf.delete(k); } } return s.buf; })); shelf.set(key, s); return s; }
  track(make('ir', ROOM_IR, -9).then((b) => { room.buffer = b; })); track(make('ir', HALL_IR, -8).then((b) => { hall.buffer = b; }));

  // ---- music
  const cues = new Set(); let cur = null, wantMusic = null;
  const feels = { fear: 0, anger: 0, pity: 0 }; let rhythm = null;
  function startCue(name, o) {
    const c = { name, key: name, trim: TRIM[name] ?? 1, out: gain(0, music_), hall: gain(0, mHold), room: gain(0, mHoldR), st: { era, level: o.level, left: o.left, hand: rhythm, f: feels, r: rand(1 + Math.floor(rnd() * 1e6)) }, next: null, src: new Set(), dead: false };
    c.in = c.out; c.it = CUES[name](c.st); if (warm && warm.key === name) { const h = warm; c.st = Object.assign(h.st, { level: o.level, left: o.left, hand: rhythm }); c.it = (function* () { yield* h.done; yield* h.it; })(); warm = null; }
    cues.add(c); setCue(c, o.level, 0.6);
    if (offline) { c.next = clock() + 0.05; write(c); return c; }
    const first = section(c); if (first) Promise.race([Promise.all(first.ev.map((e) => e.buf)), new Promise((ok) => setTimeout(ok, 1500))]).then(() => { if (c.dead) return; c.next = clock() + 0.09; place(c, first); write(c); });
    return c;
  }
  const setCue = (c, level, secs) => { c.st.level = level; const g = level * c.trim; glide(c.out.gain, g, secs); glide(c.hall.gain, g, secs); glide(c.room.gain, g, secs); };
  function endCue(c, secs = 2) { if (c.dead) return; c.dead = true; secs = soon(secs); for (const g of [c.out, c.hall, c.room]) glide(g.gain, 0, secs); const T = clock() + secs * 2.4; if (offline) { for (const s of c.src) try { s.stop(T); } catch { /* not started */ } cues.delete(c); return; } setTimeout(() => { for (const s of c.src) try { s.stop(); } catch { /* not started */ } for (const g of [c.in, c.out, c.hall, c.room]) g.disconnect(); cues.delete(c); }, secs * 2400 + 200); }
  function section(c) { let s; try { s = c.it.next(); } catch (e) { fault('cue ' + c.name, e); s = { done: true }; } if (s.done) { c.over = true; return null; } s.value.len = Math.max(0.25, +s.value.len || 4); for (const e of s.value.ev) e.buf ||= track(make(e.i, e.p, (c.next ?? clock()) + e.t)); return s.value; }
  function place(c, s) { const t0 = c.next; for (const e of s.ev) track(e.buf.then((b) => { if (!c.dead) play(b, t0 + e.t, c, e); }).catch((x) => fault(`cue ${c.name} ${e.i}`, x))); c.next += s.len; }
  function play(b, t, c, e) { const now = clock(), s = ctx.createBufferSource(), v = e.g * (LEVEL[e.i] ?? 1), g = gain(v); s.buffer = b; let off = 0, at = t; if (t < now + 0.005) { off = now + 0.03 - t; at = now + 0.03; if (off >= b.duration) return; if (off > 0.05) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.12); } } s.connect(g); g.connect(c.in); let h, r; if (e.h) { h = gain(e.h, c.hall); g.connect(h); } if (e.r) { r = gain(e.r, c.room); g.connect(r); } c.src.add(s); s.onended = () => { c.src.delete(s); g.disconnect(); h?.disconnect(); r?.disconnect(); }; s.start(Math.max(0, at), Math.max(0, off)); e.buf = null; }
  const write = (c) => { while (!c.dead && !c.over && c.next !== null && c.next < clock() + LOOK) { const s = section(c); if (s) place(c, s); } };
  const writeSafe = safely('write', write), eventsSafe = safely('events', () => events());
  let warm = null;                                               // the first bars of a cue that is about to be needed, computed while nobody is waiting for them
  function preheat(name) { const st = { era, level: 0.5, f: feels, hand: rhythm, r: rand(1 + Math.floor(rnd() * 1e6)) }, it = CUES[name](st), done = [it.next().value, it.next().value]; done.forEach((q) => q.ev.forEach((e) => { e.buf = track(make(e.i, e.p, clock() + 30)); })); warm = { key: name, st, it, done }; }
  function music(name, o) {
    const level = Number.isFinite(o?.level) ? clamp(o.level, 0, 1.2) : 0.4;
    if (!Object.hasOwn(CUES, name) || disposed) { if (!name) stopMusic(2.5); return; } wantMusic = level > 0 ? [name, { ...o, level }] : null; if (!live) return;
    if (level <= 0) { if (cur && cur.name === name) { endCue(cur, 2.2); cur = null; } return; }
    if (cur && cur.key === name && !cur.over) { if (o?.left != null) cur.st.left = o.left; setCue(cur, level, Number.isFinite(o?.secs) ? Math.max(0.1, o.secs) : 2.6); return; }
    const old = cur; if (old) endCue(old, 2.6); cur = startCue(name, { level, left: o?.left });
  }
  function stopMusic(secs = 2) { wantMusic = null; if (cur) { endCue(cur, secs); cur = null; } }

  // ---- rooms, the body and the feelings: loops at slowly changing levels, and a heart
  const beds = new Map(), ambWant = new Map(), owners = new Map(); let have = new Set(LAYERS), holes = false; // layer key -> { out, mv, lp, src, spec } ; owner -> its layers
  const SLOW = 3, rateOf = (spec) => 1 + (spec.bend || 0) * (0.012 * feels.fear - 0.006 * feels.pity);
  function layer(key, spec, secs = SLOW) { let l = beds.get(key); if (!spec || spec.g <= 0.0004) { if (l && !l.dying) { l.dying = true; const q = soon(secs); glide(l.out.gain, 0, q); if (!offline) setTimeout(() => { if (!l.dying) return; try { l.src?.stop(); } catch { /* never started */ } for (const n of [l.lp, l.mv, l.out, l.rs]) n?.disconnect(); beds.delete(key); }, q * 2300 + 300); } return; }
    if (!l) { l = { out: gain(0, aVol), src: null }; l.mv = gain(1, l.out); l.lp = filt('lowpass', spec.lp || 9000, 0.5, null, l.mv); if (spec.room) { l.rs = gain(spec.room, aRoom); l.out.connect(l.rs); } beds.set(key, l); const L = l; track(make(spec.i, spec.p, clock() + 0.5)).then((b) => { if (beds.get(key) !== L || disposed) return; const q = ctx.createBufferSource(); q.buffer = b; q.loop = true; q.playbackRate.value = rateOf(L.spec); q.connect(L.lp); q.start(clock() + 0.02, rnd() * b.duration * 0.9); L.src = q; if (!L.dying) glide(L.out.gain, L.spec.g, secs); }).catch((x) => fault('layer ' + key, x)); }
    l.spec = spec; l.dying = false; if (l.src || offline) glide(l.out.gain, spec.g, secs); glide(l.lp.frequency, spec.lp || 9000, secs); if (l.src) glide(l.src.playbackRate, rateOf(spec), 8); }
  function setLayers(owner, want, secs) { const old = owners.get(owner) || {}; for (const k in old) if (!want[k]) layer(owner + ':' + k, null, secs); for (const k in want) layer(owner + ':' + k, want[k], secs); owners.set(owner, want); }
  // how much of a world there is: 0 when every room is silent
  const present = () => Math.min(1, Math.max(ambWant.get('void') || 0, ambWant.get('room') || 0, ambWant.get('fans') || 0) / 0.3);
  // on the level where it is switched off, the rooms themselves go with it
  const putRoom = (k, secs) => setLayers(k, weather(k, (ambWant.get(k) || 0) * (era === 7 ? 0.2 + 0.8 * have.size / 7 : 1), era), secs);
  function rooms(secs) { const k = present(); if (k === 0 && era === 7 && !holes && have.size < 7) { holes = true; have = new Set(LAYERS.filter((x) => x !== 'words' && x !== 'listen')); } setLayers('body', k > 0 ? body(era, have, k * (ambWant.get('body') ?? 1)) : {}, secs); setLayers('feel', k > 0 ? moods(feels, k) : {}, secs); }
  function amb(name, level = 1, o) { level = Number.isFinite(+level) ? clamp(+level, 0, 1.2) : 0; const secs = Number.isFinite(o?.secs) ? clamp(o.secs, 0.05, 30) : era === 7 && level === 0 ? 1.6 : SLOW; if (name === '*') { for (const k of [...ambWant.keys()]) if (k !== 'body') set(k); } else set(name); if (live && !disposed) rooms(secs);
    function set(k) { ambWant.set(k, level); if (live && !disposed && k !== 'body' && k !== 'pulse') putRoom(k, secs); if (k === 'pulse' && level > 0 && !(beat.next > clock() - 1)) beat.next = clock() + 0.4; } }
  // the levels wander, a little and very slowly, so that no loop is ever heard to come round
  let moveT = 0; function drift() { if (clock() < moveT) return; moveT = clock() + 5; for (const l of beds.values()) if (l.spec.move && !l.dying) glide(l.mv.gain, 1 - l.spec.move * rnd(), 5); }
  let feelT = 0; function feel(f) { let moved = 0; for (const k in feels) if (Number.isFinite(f?.[k])) { moved = Math.max(moved, Math.abs(feels[k] - f[k])); feels[k] = clamp(f[k]); } if (moved < 0.01 || !live || disposed) return; const go = () => { feelT = 0; rooms(7); for (const l of beds.values()) if (l.src && l.spec.bend) glide(l.src.playbackRate, rateOf(l.spec), 8); }; if (offline) go(); else feelT ||= setTimeout(safely('feel', go), 120); }
  // the machine stops, one thing at a time, the newest first
  function strip(n, secs = 1.2) { n = clamp(Math.round(+n || 0), 0, 7); have = new Set(LAYERS.slice(0, n)); if (live && !disposed) { rooms(secs); for (const k of ['void', 'room', 'fans']) if (ambWant.get(k) > 0) putRoom(k, secs); } }
  // one more of them, unless there are only `floor` left or one went less than `gap` seconds ago
  let lostT = -99; function lose(floor = 0, gap = 0) { if (have.size <= floor || clock() < lostT + gap) return; lostT = clock(); strip(Math.max(...[...have].map((x) => LAYERS.indexOf(x) + 1)) - 1, 1.2); }
  // the whole room holds still for a moment
  function breath(secs) { const t = clock(); for (const g of [aHold.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0.12, t, 0.06); g.setTargetAtTime(1, t + secs, 0.7); g.setValueAtTime(1, t + secs + 5); } }
  // a heart. It follows fear, it breathes, and every so often it is late
  const beat = { next: 0, n: 0, bpm: 54, set: null }, pulse = (b) => { beat.set = b == null || !Number.isFinite(+b) ? null : clamp(+b, 30, 190); };
  const pBus = gain(1, aVol), pRoom = gain(0.12, aRoom); pBus.connect(pRoom);
  function events() { drift(); const L = ambWant.get('pulse') || 0; if (L > 0) while (beat.next < clock() + 0.6) { const t = Math.max(beat.next, clock() + 0.02), want = beat.set ?? 50 + 74 * feels.fear; beat.bpm += (want - beat.bpm) * 0.09; const T = 60 / beat.bpm, v = L * (0.55 + 0.45 * Math.min(1, beat.bpm / 120)) * (0.9 + 0.2 * rnd()), late = rnd() < 0.045; for (const [k, dt, g] of [['lub', 0, 1], ['dub', 0.17 + 0.16 * T, 0.85]]) stock('heart/' + k, 'heart', { dub: k === 'dub', seed: 3 }, clock()).pr.then((b) => { if (clock() > t + dt + 0.1 || disposed) return; const a = ctx.createBufferSource(), q = gain(v * g * 0.55); a.buffer = b; a.playbackRate.value = 0.97 + 0.06 * rnd(); a.connect(q); q.connect(pBus); a.onended = () => q.disconnect(); a.start(t + dt); }).catch((x) => fault('heart', x)); beat.n++; beat.next = t + T * (1 + 0.035 * Math.sin(beat.n * 0.9) + 0.03 * (rnd() - 0.5) + (late ? 0.42 : 0)); } }

  // ---- effects
  let variant = 0; const flying = new Set();
  function sfx(name, o) {
    o = tidy(o); if (o.when) o.when = moment(+o.when);
    if (!live || disposed) return { stop() {} }; const d = resolveSfx(name, o, era); if (!d) return { stop() {} };
    const n = d.n || 1, k = n > 1 ? (variant = (variant + 1 + Math.floor(rnd() * (n - 1))) % n) : 0, key = d.key + '#' + k, s = stock(key, d.i, { ...d.p, seed: (d.p?.seed || 1) + k * 31 }, clock() - 100); let node = null, stopped = false;
    if (d.music) d.music(desk, o);
    const go = (b) => { if (stopped || disposed) return; const a = ctx.createBufferSource(), g = gain((d.g ?? 1) * (o.vol ?? 1) * (d.velo ? 0.35 + 0.75 * (o.vel ?? 0.8) : 1)), p = ctx.createStereoPanner(); a.buffer = b; a.playbackRate.value = (d.fix ? 1 : o.rate ?? o.pitch ?? 1) * Math.pow(2, (o.semi ?? 0) / 12) * (d.wob ? 1 + (rnd() - 0.5) * d.wob : 1); p.pan.value = clamp(o.pan ?? d.pan ?? 0, -1, 1); a.connect(g); g.connect(p); p.connect(sVol); const x = []; if (d.room) { const q = gain(d.room, sRoom); p.connect(q); x.push(q); } if (d.hall) { const q = gain(d.hall, sHall); p.connect(q); x.push(q); } a.onended = () => { p.disconnect(); x.forEach((q) => q.disconnect()); node?.done?.(); }; const at = Math.max(clock(), (o.when ?? 0) - (d.lead || 0)) + (o.delay || 0); if (d.fade) g.gain.setTargetAtTime(0, at + d.fade, 0.16); a.start(at); node = { a, g }; };
    if (s.buf) go(s.buf); else if (CHEAP.has(d.i) && !offline && !(o.when > clock() + 0.12)) { s.buf = toBuffer(bake(d.i, { ...d.p, seed: (d.p?.seed || 1) + k * 31 })); go(s.buf); } else { const asked = clock(); s.pr.then((b) => { if (d.slow || clock() - asked < 0.3 || o.when > clock() - 0.1) go(b); }).catch((x) => fault('sfx ' + name, x)); }
    const handle = { name, stop(secs = 0.08) { stopped = true; flying.delete(handle); if (node) { glide(node.g.gain, 0, secs); try { node.a.stop(clock() + secs * 2.5); } catch { /* ended */ } } } }; flying.add(handle); if (node) node.done = () => flying.delete(handle); else s.pr.then(() => { if (node) node.done = () => flying.delete(handle); else flying.delete(handle); });
    return handle;
  }
  // some games play the tune themselves: the score steps back while they do, and returns when they have been quiet for a while
  let held = 1, holdT = 0; const holdMusic = (k, secs) => { if (k !== held) { held = k; for (const g of [music_, mHold, mHoldR]) glide(g.gain, k, 0.8); if (cur) cur.st.calm = k < 1; } clearTimeout(holdT); if (!offline) holdT = setTimeout(() => { held = 1; for (const g of [music_, mHold, mHoldR]) glide(g.gain, 1, 4); if (cur) cur.st.calm = false; }, secs * 1000); };
  // everything stops: sounds in flight are cut, the score too, and the rooms are emptied so that no echo outlives them
  let hushT = -9; const soon = (secs) => (clock() < hushT + 1 ? Math.min(secs, 0.6) : secs);
  function hush() {
    hushT = clock(); wantMusic = null; for (const h of [...flying]) h.stop(0.12); for (const c of cues) { c.dead = false; endCue(c, 0.25); } cur = null; clearTimeout(holdT); held = 1; for (const g of [music_, mHold, mHoldR]) glide(g.gain, 1, 0.1, clock() + 1);
    for (const g of [wetR, wetH]) glide(g.gain, 0, 0.3); if (offline) return;
    setTimeout(() => { if (disposed) return; for (const c of [room, hall]) { const b = c.buffer; if (b) { c.buffer = null; c.buffer = b; } } for (const g of [wetR, wetH]) glide(g.gain, 1, 0.3); }, 900);
  }
  // let the echoes of the last few sounds go as well, then open the rooms again
  function dryOut(secs, until) { for (const g of [wetR, wetH]) glide(g.gain, 0, secs); if (!offline) setTimeout(() => { if (!disposed) for (const g of [wetR, wetH]) glide(g.gain, 1, 1); }, until * 1000); }
  const desk = { hold: holdMusic, hush, dryOut, strip, music, amb: (n, l, secs) => amb(n, l, { secs }), kill: (n, secs) => { for (const h of [...flying]) if (h.name === n) h.stop(secs); }, lose, breath, fadeMusic: (secs) => stopMusic(secs), dimMusic: (k, secs) => { if (cur) { cur.st.calm = true; setCue(cur, cur.st.level * k, secs); } } };
  function tone({ freq = 440, dur, type = 'sine', vol = 0.2, attack = 0.012, release = 0.08, pan = 0, when = 0, room: rm = 0.12, hall: hl = 0, glide: gl } = {}) {
    if (!live || disposed || !(freq > 0) || !Number.isFinite(vol + attack + release + pan + when)) return { stop() {}, set() {} }; const t = Math.max(clock(), moment(when)), o = ctx.createOscillator(), g = gain(0), p = ctx.createStereoPanner(), l = filt('lowpass', type === 'sine' ? 9000 : Math.min(5200, freq * 6 + 900), 0.5, null, g); o.type = type; o.frequency.value = freq; p.pan.value = clamp(pan, -1, 1); o.connect(l); g.connect(p); p.connect(sVol); const q = rm ? gain(rm, sRoom) : null, h = hl ? gain(hl, sHall) : null; if (q) p.connect(q); if (h) p.connect(h);
    const k = type === 'square' || type === 'sawtooth' ? 0.42 : 1, rel = Math.max(0.004, release / 3), full = t + attack; let done = false, end = Infinity; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(vol * k, t, Math.max(0.002, attack / 3)); o.start(t); o.onended = () => { p.disconnect(); q?.disconnect(); h?.disconnect(); };
    const stop = (at = clock()) => { if (done) return; const e = Math.max(at, t + 0.01); end = e; if (e <= clock() + 0.02) { done = true; g.gain.cancelScheduledValues(e); } g.gain.setTargetAtTime(0, e, rel); o.stop(e + release * 2 + 0.05); }; if (Number.isFinite(dur)) stop(t + Math.max(0, dur));
    return { stop: safely('tone.stop', () => stop()), set: safely('tone.set', ({ freq: f, vol: v, pan: x } = {}) => { const n = clock(); if (done || n > end) return; if (f > 0 && Number.isFinite(f)) glide(o.frequency, f, gl ?? 0.05); if (Number.isFinite(x)) glide(p.pan, clamp(x, -1, 1), 0.05); if (Number.isFinite(v)) { glide(g.gain, v * k, Math.max(0.05, full - n)); if (end < Infinity) { g.gain.cancelScheduledValues(end); g.gain.setTargetAtTime(0, end, rel); } } }) };
  }

  // ---- everything that depends on whether we are allowed to make a sound
  function setVolume(v) { for (const k in v) if (Number.isFinite(v[k])) vol[k] = clamp(v[k], 0, 1.5); glide(mVol.gain, vol.music, 0.15); glide(mHall.gain, vol.music * (1 - 0.6 * ducked), 0.15); glide(mRoom.gain, vol.music * (1 - 0.6 * ducked), 0.15); const a = vol.amb ?? vol.sfx; glide(aVol.gain, a, 0.15); glide(aRoom.gain, a, 0.15); glide(sVol.gain, vol.sfx, 0.1); glide(sRoom.gain, vol.sfx, 0.1); glide(sHall.gain, vol.sfx, 0.1); glide(vVol.gain, vol.voice, 0.1); }
  function duck(x) { x = clamp(+x || 0); if (Math.abs(x - ducked) < 0.01) return; const s = x > ducked ? 0.35 : 1.4; ducked = x; glide(mDuck.gain, 1 - 0.6 * x, s); glide(mHall.gain, vol.music * (1 - 0.6 * x), s); glide(mRoom.gain, vol.music * (1 - 0.6 * x), s); glide(mDip.gain, -6 * x, s); glide(aDuck.gain, 1 - 0.5 * x, s); glide(aDip.gain, -5 * x, s); }
  const setMuted = (b) => { muted = !!b; glide(mute.gain, muted || hidden ? 0 : 1, 0.12); };
  const wake = safely('wake', () => { if (live || disposed) return; live = true; for (const [n, l] of [...ambWant]) if (l > 0) amb(n, l); if (wantMusic) music(...wantMusic); preload(); tick(); });
  function unlock() { if (disposed || offline) return Promise.resolve(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not iOS */ } if (ctx.state === 'running') { wake(); return Promise.resolve(); } const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, sr); s.connect(ctx.destination); s.start(0); return Promise.resolve(ctx.resume()).then(() => { if (ctx.state === 'running') wake(); }).catch(() => {}); }
  let hidden = false, sleepT = 0, timer = 0, heatT = 0;
  function preload() { let k = 0; for (const [name, o] of preloadFor(era)) { const d = resolveSfx(name, o || {}, era); if (d) for (let i = 0; i < Math.min(d.n || 1, 6); i++) stock(d.key + '#' + i, d.i, { ...d.p, seed: (d.p?.seed || 1) + i * 31 }, clock() + 8 + 0.01 * k++); } clearTimeout(heatT); if (!offline) heatT = setTimeout(() => { if (!disposed && live && era === 8 && warm?.key !== 'lullaby' && cur?.name !== 'lullaby') safely('preheat', preheat)('lullaby'); }, 5000); }
  function setEra(e) { e = clamp(Math.round(+e || 0), 0, 10); if (e !== 7 || era !== 7) { have = new Set(LAYERS); holes = false; } if (e === era) return; era = e; if (live) { preload(); rooms(SLOW); } }
  function tick() { if (!live || disposed) return; if (cur && cur.over && !cur.src.size && cur.next < clock() - 6) { endCue(cur, 0.5); cur = null; } for (const c of cues) writeSafe(c); eventsSafe(); }
  const gesture = () => { if (ctx.state !== 'running' && !hidden) unlock(); };
  const onVis = () => { hidden = document.hidden; clearTimeout(sleepT); if (hidden) { glide(mute.gain, 0, 0.15); sleepT = setTimeout(() => ctx.state === 'running' && ctx.suspend(), 260); } else { if (live) Promise.resolve(ctx.resume()).catch(() => {}); glide(mute.gain, muted ? 0 : 1, 0.5); } };
  if (!offline) { timer = setInterval(tick, 180); for (const k of ['pointerdown', 'pointerup', 'touchend', 'keydown']) document.addEventListener(k, gesture, { capture: true, passive: true }); document.addEventListener('visibilitychange', onVis); }
  function dispose() { disposed = true; clearInterval(timer); clearTimeout(heatT); clearTimeout(sleepT); for (const w of pool.splice(0)) w.terminate(); for (const k of ['pointerdown', 'pointerup', 'touchend', 'keydown']) document.removeEventListener(k, gesture, { capture: true }); document.removeEventListener('visibilitychange', onVis); if (!offline) ctx.close?.(); }

  const none = () => ({ stop() {}, set() {} }), ok = {}; for (const [k, f] of Object.entries({ setMuted, setVolume, setEra, music, stopMusic, amb, duck, feel, strip, pulse, hand: (h) => { rhythm = Array.isArray(h) && h.length >= 3 ? h.filter(Number.isFinite) : null; } })) ok[k] = safely(k, f); ok.sfx = safely('sfx', sfx, none); ok.tone = safely('tone', tone, none);
  const api = { ctx, voiceBus, unlock, get muted() { return muted; }, get running() { return ctx.state === 'running'; }, get era() { return era; }, now: clock, dispose, faults, ...ok };
  // for dev/audio-page.js only: write everything up to time t, wait for it, then move the clock there
  if (offline) { const settle = async () => { while (pending.size) await Promise.all([...pending]); }; api.advance = async (t) => { await settle(); while (vt < t) { for (const c of cues) write(c); events(); await settle(); vt = Math.min(t, vt + 0.5); } }; }
  return api;
}
// No audio device at all: the game must still run, on the ordinary clock.
function silent() { const t0 = performance.now(), no = () => {}, h = () => ({ stop: no, set: no }); let m = true; return { ctx: null, voiceBus: null, unlock: () => Promise.resolve(), setMuted: (b) => { m = !!b; }, get muted() { return m; }, running: false, setVolume: no, setEra: no, era: 0, music: no, stopMusic: no, amb: no, feel: no, strip: no, pulse: no, hand: no, sfx: h, tone: h, now: () => (performance.now() - t0) / 1000, duck: no, dispose: no, faults: [] }; }
export { SFX };
