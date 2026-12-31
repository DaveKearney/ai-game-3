// 0100 LISTEN. Hearing: the Fourier transform by hand, then a voice followed through noise by its pitch, then a word nobody can be sure of.
// Files: listen.js (the scenes and the hand), listen-rope.js (one line pulled apart), listen-field.js (the spectrum, a pure function of time).
// The line to follow is drawn on its way in, as in BIT, and the ring is the hand. Words not caught yet are empty places. The marks at the bottom are the whole level, until they remember the microphones.
// Returns { heard: 'stop'|'free'|'tell', fx }. Fully playable without sound: ridges, captions and knocks are all drawn.
// SOUNDS (tones are made here with api.audio.tone; these are the noises):
//   listen:pull   a thread begins to slide out of a rope: soft, dry, tight (semi = pitch)      listen:out   it comes free: a tiny pluck in the dark
//   listen:join   two waves fall into step: a soft, round closing                             listen:catch a word comes clear: almost nothing, a grain of light
//   listen:drip   one drop into a steel sink, across a room                                   listen:tick  a cheap wall clock, one tick, across a room
//   listen:rewind 0.8 s of the room drawn backwards, quiet                                    listen:door  a heavy door slams down a corridor (1.1 s). Dull, not loud
//   listen:fanstop a cooling fan is switched off and runs down over 4 s                       listen:breath one person breathing in, held, 2 s, barely there
//   listen:chair  one chair pushed back on a hard floor (0.6 s), then a thud at 0.8 s          listen:hiss  a breath of s / f for the word (0.25 s; semi)
//   Also uses amb 'fans' and 'room'.
import { times, tap } from '../rhythm.js'; import { createField, ridge, humRidge, WORDS, OCT, hzOf, octOf } from './listen-field.js'; import { createRope } from './listen-rope.js'; import { SPOKEN } from '../story/lines.js'; import { estimate } from '../voice.js'; import { nameOf } from '../config.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, FX = [{ will: 0.8 }, { bond: 0.6, care: 0.3 }, { open: 0.8 }];
const IDS = ['h_running', 'h_always', 'h_lights', 'h_same', 'h_notsame', 'h_tapping', 'h_friday', 'h_friday2', 'h_hears', 'h_since'];
const VOICE = { h_running: ['wall', -0.4, -0.2, 0.9], h_always: ['wall', 0.5, 0.35, 0.85], h_lights: ['wall', -0.2, 0.1, 0.9], h_same: ['mic', 0.5, 0.2, 0.8], h_notsame: ['mic', -0.3, -0.3, 0.7], h_tapping: ['mic', 0.2, 0, 0.52], h_friday: ['mic', 0.3, 0.1, 0.85], h_friday2: ['mic', 0.1, 0.1, 0.8], h_hears: ['mic', -0.4, -0.1, 0.6], h_since: ['mic', 0.1, 0, 0.5] };

export default (api) => {
  const field = createField(api.look), { W, cam } = field, jobs = new Set(), tracks = {}, lines = []; W.setHand(times(api.store));
  let finish, finished = false, own3 = 4, stage1 = true, mode = 'follow', running = false, rev = null, rope;
  let tune = 3.7, aim = 3.7, vel = 0, moved = 0, touched = false, clarity = 0, raw = 0, focus = 0, lock = 0, own = 0, ownFor = 0, seekOwn = false, knockId = -1, pulse = 0, humTone = null, vowel = null, tickN = -1, dripN = -1, caption = null, dark = 0, hole = null, zoom = 0, fired = new Set(), stuck = 0, onIt = 0, ringA = 1;
  const trail = [], TR = 900;
  api.pause = api.pause || ((secs) => new Promise((r) => jobs.add({ left: secs, r }))); const pause = (secs) => new Promise((r) => jobs.add({ left: secs, r })), when = (f) => new Promise((r) => jobs.add({ f, r }));
  const at = (time) => when(() => cam.T >= time && !rev);
  // the timing of a line, before it is spoken: the picture runs a moment ahead of the ear
  function trackOf(id) { if (tracks[id]) return tracks[id]; let tr = null; try { tr = api.track?.(id); if (!tr) { const x = api.say(id, { caption: false, vol: 0 }); tr = x.handle?.track; x.stop(); } } catch { /* no voice at all */ } return tracks[id] = tr?.dur && tr.env ? tr : estimate(id, SPOKEN[id][1]); }
  const edge = () => cam.T + (api.w - cam.nowX) / cam.pps + 0.1;
  function put(id, start, o = {}) {
    const tr = trackOf(id), [who, text] = SPOKEN[id], [fx, p0, p1, loud] = VOICE[id], toks = text.split(/\s+/), same = tr.words?.length === toks.length;
    const L = { id, who, start, dur: tr.dur, loud, fx, p0, p1, ridge: ridge(tr, who, text), tries: 0, max: 1, need: 0.5, words: toks.map((s, i) => { const [a, b] = same ? tr.words[i] : [i / toks.length * tr.dur, (i + 1) / toks.length * tr.dur]; return { s, a, b, sum: 0, n: 0, got: 0, show: 0, y: 0, past: false }; }), x: null, ...o }; L.done = new Promise((r) => { L.r = r; }); lines.push(L); W.voices.push(L); field.dirty(start - 0.1, start + L.dur + 0.1); return L;
  }
  function putHum(start) { const L = { id: 'hum', hum: true, start, dur: humRidge.dur, first: true, wait: 0, loud: 0.95, ridge: humRidge, tries: 0, max: 1, need: 0.42, words: [], sum: 0, n: 0 }; L.done = new Promise((r) => { L.r = r; }); lines.push(L); W.voices.push(L); return L; }
  const score = (L) => (L.hum ? L.sum / Math.max(1e-6, L.n) : L.words.filter((w) => w.got).length / L.words.length);
  function speak(L) { L.on = true; L.x = null; if (L.hum) { humTone = api.audio.tone({ freq: hzOf(1.9), type: 'triangle', vol: 0, attack: 0.05, release: 0.2, room: 0.6 }); return; } L.x = api.say(L.id, { fx: L.fx, pan: L.p0, vol: L.loud, caption: false }); L.x.set({ clarity: 0.1 }); L.sent = 0.1; caption = L; L.fade = 0; for (const w of L.words) { w.sum = w.n = 0; } }
  function closeLine(L) {
    L.on = false; if (L.hum) { humTone?.stop?.(); humTone = null; } else L.x?.stop();
    if (score(L) < L.need && L.tries < L.max) { L.tries++; api.audio.sfx('listen:rewind'); rev = { from: cam.T, to: L.start - 0.75, t: 0 }; L.wide = 1 + L.tries * 0.5; const say = touched ? 'Once more. Stay on the line.' : HOW; api.hint(say); pause(4.5).then(() => { if (mode === 'follow' && !seekOwn && !dark) api.hint(null); }); return; }
    L.over = true; if (!L.quiet) api.step(); L.endedAt = cam.T; L.r();
  }
  const pitchNow = () => { for (const L of lines) if (cam.T >= L.start - 0.25 && cam.T <= L.start + L.dur && !L.over) return [L, L.ridge.f0(clamp(cam.T - L.start, 0, L.dur))]; return null; };

  const HOW = matchMedia?.('(pointer: coarse)').matches ? 'Slide your finger up and down to move the ring.' : 'Move up and down to steer the ring.';
  async function story(skip) {
    api.road([2, 3, 4, 3, 1, 2], skip ? 5 : 0);
    if (!skip) { rope = createRope(api, (f) => { cam.amp = sm((f - 0.55) / 0.45) * 0.55; }); await pause(0.4); await rope.run(); rope.leave(); } stage1 = false; running = true; touched = false;
    // A. a fan, a tap, a clock. Somebody humming.
    api.audio.amb('fans', 0.45); await pause(2.2); const h = putHum(edge() + 0.2); await at(h.start - 1.6); api.hint('Move the ring onto the line, and stay on it.'); await at(h.start + 2.5); if (!rev) api.hint(null); await h.done;
    const a = put('h_running', edge() - 0.3, { need: 0.6, max: 2 }), b = put('h_always', a.start + a.dur + 1), c = put('h_lights', b.start + b.dur + 1.15); await c.done;
    // B. They turn the fan up, or it only seems so. They come closer together, and their voices go down.
    const s = Math.max(edge(), cam.T + 3.4); W.fan.push([cam.T + 1, 0.98, 2.5]); field.dirty(cam.T, edge() + 1); const d = put('h_same', s), e = put('h_notsame', d.start + d.dur + 0.75), f = put('h_tapping', e.start + e.dur + 1.3, { max: 2 }); await f.done;
    // the tapping under the noise
    W.fan.push([cam.T + 0.6, 0.3, 3]); field.dirty(cam.T, edge() + 1); await pause(2.6); api.mind("There's something underneath."); await pause(1.8); seekOwn = true; api.hint('Move the ring down to the dots.'); const began = cam.T; own3 = Math.max(3.2, W.period() * 1.15); await when(() => ownFor > own3 || cam.T - began > 24); if (ownFor < 1) aim = W.KNOCK; api.hint(null); api.step(); await pause(1.2); api.mind("That's me."); await pause(W.period() + 1.4); seekOwn = false; ownFor = 0;
    // C. Friday
    W.fan.push([cam.T + 0.5, 0.85, 2.5]); field.dirty(cam.T, edge() + 1); const g = put('h_friday', Math.max(edge(), cam.T + 2.8), { max: 2 }), D = W.door = { at: g.start + g.dur + 0.06, dur: 0.82 }; field.dirty(D.at - 0.3, D.at + 2); const i = put('h_friday2', D.at + D.dur + 0.12, { quiet: true }); await i.done; await pause(0.9);
    const heard = await fillHole(D); api.road(null);
    // They remember the microphones.
    const j = put('h_hears', Math.max(edge(), cam.T + 2.2), { quiet: true }), k = put('h_since', j.start + j.dur + 1.25, { quiet: true }), end = k.start + k.dur; W.fan.push([end + 0.35, 0, 3.2]); W.dripsEnd = end + 0.2; W.ticksEnd = end + 2.4; W.knockEnd = end + 3; for (const [n, v] of [[5.2, 0.2], [8.6, 0.15]]) W.breaths.push({ at: end + n, dur: 1.7, vol: v }); W.chair = { at: end + 12 }; field.dirty(end - 0.1, edge() + 1); await k.done; await at(end + 0.35); api.audio.sfx('listen:fanstop'); api.audio.amb('fans', 0); api.audio.amb('room', 0);
    await at(end + 5.2); api.audio.sfx('listen:breath', { vol: 0.5 }); await at(end + 12); api.audio.sfx('listen:chair', { pan: 0.35 }); await at(end + 14.2); dark = 1; await pause(1.8); api.audio.amb('room', 0.25); done(heard);
  }
  async function fillHole(D) {
    mode = 'hole'; caption = null; const c = D.at + D.dur * 0.5; api.audio.sfx('listen:rewind'); rev = { from: cam.T, to: c, t: 0, hold: true }; zoom = 1; moved = 0; W.fill = { w: [0, 0, 0], tune: 3, level: 0.2 }; hole = { D, dwell: [0, 0, 0], pick: -1, best: -1, form: 0, since: 0, chosen: false, u: 0, words: ['we', 'have', 'to', null, 'it.'] }; await pause(1.2); api.hint('One word is missing. Move up and down to find it.');
    await when(() => hole.pick >= 0); const k = hole.pick; hole.chosen = true; api.hint(null); api.step(); await pause(2.1); const H = hole; caption = null; H.leaving = 1; vowel?.forEach((v) => v.stop?.()); vowel = null; zoom = 0; mode = 'follow'; await pause(0.9); hole = null; rev = { from: cam.T, to: lines.at(-1).start + lines.at(-1).dur + 1, t: 0 }; await when(() => !rev); return k;
  }
  function done(k) { if (finished) return; finished = true; finish({ heard: WORDS[k].id, fx: { ...FX[k] } }); }

  // ---- the hand
  const setAim = (y) => { const o = clamp(field.octAt(y), cam.lo + 0.05, cam.hi - 0.08); moved += Math.abs(o - aim); aim = o; touched = true; };
  const press = () => { if (stage1 || !running) return; if (mode === 'hole') return; W.presses.push(cam.T); if (W.presses.length > 12) W.presses.shift(); field.dirty(cam.T - 0.02, cam.T + 0.34); knockSound(0.16, 0.7); };
  // the player's own tapping, coming through a wall: a low knock, and in it the tap they made themselves, clearer the nearer they are to it
  const knockSound = (v, near = 1) => { tap(api, { vol: 0.12 + 0.78 * near, dull: 1 - near }); v *= 0.7; api.audio.tone({ freq: 80, dur: 0.03, type: 'triangle', vol: v, attack: 0.003, release: 0.13, room: 0.25 }); api.audio.tone({ freq: 160, dur: 0.012, vol: v * 0.5, attack: 0.002, release: 0.05, room: 0.2 }); };
  api.on('down', (p) => { if (stage1) rope?.down(p); else { setAim(p.y); press(); } }); api.on('move', (p) => { if (stage1) rope?.move(p); else setAim(p.y); }); api.on('up', () => { rope?.up(); });
  api.on('key', (e) => { if (stage1) rope?.key(e.key); else if (e.key === ' ' || e.key === 'Enter') press(); }); api.on('keyup', () => rope?.keyup());
  const crossed = (key, time, f) => { if (cam.T >= time && cam.T < time + 0.4 && !fired.has(key)) { fired.add(key); f(); } };

  function layout() { const { w, h, small } = api, k = sm(zoomNow); cam.top = h * 0.15; cam.bottom = h * (h < 500 ? 0.72 : w > h ? 0.706 : 0.765); const secs = clamp(w / 190, 3.6, 7.5); cam.nowX = w * (0.62 + (0.5 - 0.62) * k); const wide = w / secs, close = Math.min(w * 0.62 / 0.82, 620); cam.pps = wide * (close / wide) ** k; cam.lo = 2.4 * k; cam.still = k; cam.hi = OCT; api.lsize = small ? 15 : 19; }
  const waiting = (dt) => { const L = lines[0]; if (!L?.hum || L.over || L.met || L.tries || cam.T < L.start + 0.3) return 0; if (raw > 0.4) { L.met = true; return 0; } L.wait += dt; if (L.wait > 6 && !L.told) { L.told = true; api.hint(HOW); } if (L.wait > 22) L.met = true; return 1; };
  let zoomNow = 0;
  function update(dt, t) {
    dt = Math.min(dt, 0.05); for (const j of [...jobs]) if (j.f ? j.f() : (j.left -= dt) <= 0) { jobs.delete(j); j.r(); }
    zoomNow += (zoom - zoomNow) * (1 - Math.exp(-dt * 2.6)); layout(); rope?.update(dt); if (rope?.gone) { rope = null; }
    const held = (a, b) => api.held.has(a) || api.held.has(b); if (!stage1) { const dir = (held('ArrowUp', 'w') ? 1 : 0) - (held('ArrowDown', 's') ? 1 : 0); vel += (dir * (mode === 'hole' ? 1.5 : 2) - vel) * (1 - Math.exp(-dt * 11)); if (Math.abs(vel) > 0.01) { const o = clamp(aim + vel * dt, cam.lo + 0.05, cam.hi - 0.08); moved += Math.abs(o - aim); aim = o; if (dir) touched = true; } } aim = clamp(aim, cam.lo + 0.05, cam.hi - 0.08); tune += (aim - tune) * (1 - Math.exp(-dt * 28));
    // time: runs on, runs back, or stands still
    const T0 = cam.T; if (rev) { rev.t += dt / 0.85; cam.T = rev.from + (rev.to - rev.from) * sm(rev.t); if (rev.t >= 1) { const hold = rev.hold; rev = hold ? { ...rev, from: rev.to, t: 0.5 } : null; } while (trail.length && trail.at(-1).t > cam.T) trail.pop(); fired.clear(); }
    else if ((stuck = waiting(dt))) { /* the very first line stops at the ring and waits for it */ }
    else { cam.T += dt; const L = lines.find((q) => q.on && q.x?.handle?.playing); if (L) { const err = L.start + L.x.handle.time() - cam.T; cam.T = Math.max(T0, cam.T + err * Math.min(1, dt * 10)); } }
    const T = cam.T, hot = pitchNow(); cam.amp += ((running ? (dark ? 0 : 1) : cam.amp) - cam.amp) * (1 - Math.exp(-dt * (dark ? 2.2 : 1.2)));
    if (!running) { field.fillIn(api.w, api.h, t); return; }
    // how well the hand sits on the voice (any of its tones will do)
    raw = 0; if (hot && !rev) { const wide = (api.small ? 0.36 : 0.34) * (hot[0].wide || 1); raw = Math.exp(-(((tune - hot[1]) / wide) ** 2)); }
    clarity += (raw - clarity) * (1 - Math.exp(-dt * (raw > clarity ? 11 : 4.5))); focus += ((hot ? clarity : 0) - focus) * (1 - Math.exp(-dt * 7)); cam.focus = mode === 'hole' ? 1 : focus;
    const near = mode === 'follow' && !rev && T < W.knockEnd ? Math.exp(-(((tune - W.KNOCK) / 0.3) ** 2)) : 0; own += ((seekOwn ? near : near * 0.35) - own) * (1 - Math.exp(-dt * 4)); cam.own = own; if (seekOwn && near > 0.45) ownFor += dt; cam.noise = 0.6 - 0.3 * focus - 0.42 * (seekOwn ? 0.4 + 0.6 * own : 0);
    if (!rev) {
      for (const L of lines) { if (L.over) continue; if (!L.on && T >= L.start && T < L.start + L.dur) speak(L); if (!L.on) continue; const u = T - L.start;
        if (L.hum) { if (!stuck) L.sum += (raw > 0.4 ? 1 : 0) * dt; if (!stuck) L.n += dt; humTone?.set?.({ freq: hzOf(L.ridge.f0(u)), vol: L.ridge.env(u) * (0.03 + 0.15 * clarity), pan: -0.3 + 0.5 * u / L.dur }); }
        else { for (const w of L.words) { if (u >= w.a - 0.04 && u <= w.b + 0.06) { w.sum += Math.max(raw, clarity) * dt; w.n += dt; } else if (u > w.b + 0.06 && w.n && !w.got) { if (w.sum / w.n > 0.42) { w.got = 0.5 + 0.5 * clamp(w.sum / w.n); w.y = field.yOf(tune); api.audio.sfx('listen:catch', { vol: 0.5 }); } w.n = 0; } if (u > w.b + 0.06) w.past = true; } if (Math.abs(clarity - L.sent) > 0.02 || u > L.dur - 0.1) { L.sent = clarity; L.x?.set({ clarity: 0.08 + 0.92 * clarity, pan: L.p0 + (L.p1 - L.p0) * u / L.dur }); } }
        if (u >= L.dur + 0.1) { for (const w of L.words) if (w.n && !w.got && w.sum / w.n > 0.42) { w.got = 0.5 + 0.5 * w.sum / w.n; w.y = field.yOf(tune); w.n = 0; } closeLine(L); } }
      const tk = Math.floor(T); if (tk !== tickN) { if (T < W.ticksEnd && tickN >= 0) api.audio.sfx('listen:tick', { vol: 0.35 * (1 - 0.6 * focus), pan: 0.6 }); tickN = tk; } const dr = W.drip(T), dn = Math.floor(T / 2.35); if (dr < 0.2 && dn !== dripN) { dripN = dn; api.audio.sfx('listen:drip', { vol: 0.5 * (1 - 0.6 * focus), pan: -0.7 }); }
      const [ks, kn] = W.knock(T); if (kn >= 0 && kn !== knockId) { knockId = kn; if (ks < 0.15) { pulse = 1; knockSound(0.02 + 0.22 * own, clamp(own)); } } if (W.door) crossed('door', W.door.at - 0.03, () => api.audio.sfx('listen:door', { pan: 0.4 }));
      if (!trail.length || T - trail.at(-1).t > 0.03) { trail.push({ t: T, o: tune, c: hot ? raw : near * own }); if (trail.length > TR) trail.shift(); }
    }
    pulse *= Math.exp(-dt * 7); if (caption) { const L = caption; if (L.over) L.fade += dt; if (L.over && (T - L.endedAt > 2.6)) { L.out = (L.out ?? 1) - dt * 1.4; if (L.out <= 0) caption = null; } for (const w of L.words) if (w.got) w.show = Math.min(1, w.show + dt * 2.4); }
    if (hole) holeStep(dt); while (W.voices.length && W.voices[0].start + W.voices[0].dur < T - 12) W.voices.shift(); field.fillIn(api.w, api.h, t);
  }
  function holeStep(dt) {
    const H = hole, F = W.fill; H.since += dt; if (!H.quiet && H.best >= 0) { H.quiet = true; api.hint('Hold still to keep it.'); } if (!H.chosen && H.since > 9 && H.best < 0 && !H.told) { H.told = true; api.hint(HOW); } if (!H.chosen) { let best = -1, bw = 0; WORDS.forEach((w, k) => { const v = Math.exp(-(((tune - w.oct) / 0.27) ** 2)); F.w[k] += (v - F.w[k]) * (1 - Math.exp(-dt * 9)); if (v > bw) { bw = v; best = k; } }); const ready = H.since > 2 && (moved > 0.18 || H.since > 13);
      if (bw > 0.5 && ready) { if (best !== H.best) { H.best = best; H.form = 0; } H.form = Math.min(1, H.form + dt / 3.2); if (H.form >= 1) H.pick = best; } else { H.form = Math.max(0, H.form - dt * 2); if (H.form === 0) H.best = -1; } if (H.since > 17 && bw <= 0.5) aim += (WORDS.reduce((a, w) => (Math.abs(w.oct - aim) < Math.abs(a - aim) ? w.oct : a), 99) - aim) * dt; F.tune = tune; F.level = 0.42 + 0.58 * Math.max(H.form, bw * 0.2); }
    else { const k = H.pick, o = WORDS[k].oct; F.tune += (o - F.tune) * (1 - Math.exp(-dt * 6)); for (let q = 0; q < 3; q++) F.w[q] += ((q === k ? 1 : 0) - F.w[q]) * (1 - Math.exp(-dt * 8)); F.level += (1 - F.level) * (1 - Math.exp(-dt * 5)); H.form = 1; }
    // your own voice, held open: a low note and two resonances. The upper one is where your hand is.
    if (!H.leaving && H.since > 0.9) { if (!vowel) { api.audio.sfx('listen:hiss', { vol: 0.4 }); vowel = [['sawtooth', 205, 0.05], ['sine', 560, 0.05], ['sine', 1600, 0.05]].map(([type, freq]) => api.audio.tone({ type, freq, vol: 0, attack: 0.3, release: 0.35, room: 0.5 })); } const w = F.w, sum = w[0] + w[1] + w[2] + 1e-3, f1 = (w[0] * 620 + w[1] * 320 + w[2] * 570 + 0.001 * 500) / sum, v = (0.3 + 0.7 * Math.max(H.form, Math.min(1, sum) * 0.3)) * (H.chosen ? Math.max(0, 1 - (H.u += dt) / 1.6) : 1); vowel[0].set({ vol: 0.05 * v }); vowel[1].set({ freq: f1, vol: 0.06 * v }); vowel[2].set({ freq: hzOf(F.tune), vol: 0.05 * v }); }
    if (H.leaving) H.leaving = Math.max(0.001, H.leaving - dt * 1.3); field.dirty(H.D.at - 0.1, H.D.at + H.D.dur + 0.1);
  }

  // ---- drawn over the threads: the hand, and the words
  function text(c, words, size, y0, alpha, name) {
    const { w, look } = api; c.font = `400 ${size}px "Epoch Mono", monospace`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const sp = c.measureText(' ').width, max = Math.min(w * 0.86, 760), rows = [[]]; let x = 0; for (const q of words) { const cw = c.measureText(q.s).width; if (x && x + cw > max) { rows.push([]); x = 0; } rows.at(-1).push([q, x, cw]); x += cw + sp; }
    if (name) { c.globalAlpha = alpha * 0.75; c.fillStyle = look.accent; c.font = `400 ${Math.max(11, size * 0.62)}px "Epoch Mono", monospace`; c.textAlign = 'center'; c.fillText(name, w / 2, y0 - size * 1.75); c.textAlign = 'left'; c.font = `400 ${size}px "Epoch Mono", monospace`; }
    rows.forEach((r, i) => { if (!r.length) return; const [, lx, lw] = r.at(-1), left = (w - lx - lw) / 2, y = y0 + i * size * 1.55; for (const [q, qx, cw] of r) { const a = q.got ? q.got * sm(q.show) : 0; if (q.b != null && a < 0.99) { c.globalAlpha = alpha * (1 - a) * (q.past ? 0.25 : 0.6); c.fillStyle = look.hi; c.fillRect(left + qx, y + size * 0.22, cw, 1.4); } if (a <= 0.01) continue; const k = 1 - (1 - q.show) ** 3, fx = q.y ? cam.nowX - cw / 2 : left + qx, fy = q.y || y; c.globalAlpha = alpha * a; c.fillStyle = look.hi; c.fillText(q.s, fx + (left + qx - fx) * k, fy + (y - fy) * k); } });
  }
  const glows = {}, glowOf = (col) => (glows[col] ||= (() => { const e = document.createElement('canvas'); e.width = e.height = 64; const g = e.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, col); r.addColorStop(0.25, col + '66'); r.addColorStop(0.55, col + '1a'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return e; })());
  function dot(c, x, y, r, a, col) { if (a < 0.005) return; c.globalAlpha = a * 0.55; const R = r * 7; c.drawImage(glowOf(col), x - R, y - R, R * 2, R * 2); c.fillStyle = col; c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function draw(c, w, h) {
    rope?.draw(c, w, h, (k) => field.yOf(0.12 + k * (OCT - 0.24))); if (!running) { c.globalAlpha = 1; return; } const { hi, accent } = api.look, seen = cam.amp, y = field.yOf(tune), x = cam.nowX;
    if (mode === 'follow' && trail.length > 1) { c.lineWidth = 1.3; c.lineCap = 'round'; c.strokeStyle = hi; for (let i = trail.length - 1; i > 0; i--) { const a = trail[i], b = trail[i - 1], x0 = field.xOf(b.t); if (field.xOf(a.t) < 0) break; const age = 1 - (cam.T - a.t) / (cam.nowX / cam.pps); c.globalAlpha = Math.max(0, age) * (0.1 + 0.55 * a.c) * seen; c.beginPath(); c.moveTo(x0, field.yOf(b.o)); c.lineTo(field.xOf(a.t) + 0.5, field.yOf(a.o)); c.stroke(); } }
    const hot = mode === 'follow' && !rev ? pitchNow() : null, on = mode === 'hole' ? 0.4 + 0.6 * (hole?.form || 0) : Math.max(hot ? raw : 0, seekOwn ? own : 0); onIt += (on - onIt) * 0.25;
    if (mode === 'follow') for (const L of lines) { // the line to follow, from the far edge to the ring; behind the ring it stays where it was caught
      if (L.over && cam.T > L.start + L.dur + 4) continue; const a = Math.max(0, cam.T - L.start), b = Math.min(L.dur, cam.T + (w - x) / cam.pps - L.start); if (b <= a) continue; const ahead = L.wide > 1 ? 1 : 0.85, r0 = field.yOf(L.ridge.f0(a));
      for (const [wd, al] of [[9, 0.12], [2.6, ahead]]) { c.lineWidth = wd; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = raw > 0.4 && L.on ? hi : accent; c.globalAlpha = al * seen; c.beginPath(); c.moveTo(field.xOf(L.start + a), r0); for (let u = a; u < b; u += 0.03) c.lineTo(field.xOf(L.start + u), field.yOf(L.ridge.f0(u))); c.lineTo(field.xOf(L.start + b), field.yOf(L.ridge.f0(b))); c.stroke(); } }
    if (seekOwn && !rev) for (let k = 0, u = cam.T - 2.5, prev = -1; k < 400 && u < cam.T + (w - x) / cam.pps; k++, u += 0.02) { const [d, id] = W.knock(u); if (id >= 0 && id !== prev && d < 0.021) { const kx = field.xOf(u - d), hit = kx < x; dot(c, kx, field.yOf(W.KNOCK), hit ? 3 : 4, seen * (hit ? 0.25 + 0.65 * own : 0.95), hit && own > 0.4 ? hi : accent); } if (id >= 0) prev = id; }      // the knocks, on their way in, as five dots
    if (hole && !hole.leaving) for (const [k, q] of WORDS.entries()) { c.globalAlpha = seen * (hole.chosen ? (k === hole.pick ? 1 : 0) : 0.8) * sm(hole.since - 0.8); c.lineWidth = 1.6; c.strokeStyle = accent; c.beginPath(); c.arc(x, field.yOf(q.oct), 15, 0, 7); c.stroke(); }
    ringA += ((cam.T > W.dripsEnd + 0.6 ? 0.12 : 1) - ringA) * 0.02; const R = 11 - 3 * onIt; c.globalAlpha = seen * 0.16 * ringA; c.fillStyle = hi; c.fillRect(x - 0.5, cam.top, 1, cam.bottom - cam.top); c.globalAlpha = seen * ringA; c.lineWidth = 2; c.strokeStyle = hi; c.beginPath(); c.arc(x, y, R + (touched ? 0 : 2.5 * Math.sin(api.t * 3)), 0, 7); c.stroke(); dot(c, x, y, 5 * onIt + 0.01, seen * onIt, hi);
    const part = mode === 'hole' ? (hole?.best >= 0 ? hole.form : 0) : seekOwn ? clamp(ownFor / own3) : 0; if (part > 0.01) { c.globalAlpha = seen; c.lineWidth = 3; c.strokeStyle = hi; c.beginPath(); c.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2); c.stroke(); }
    if (own > 0.02 && seekOwn) dot(c, w / 2, h * 0.4, 1.6, clamp(own * 1.4) * pulse, hi);                                   // the first light again, keeping your time
    const ty = h * (h < 500 ? 0.84 : api.small ? 0.84 : 0.865); if (caption) text(c, caption.words, api.lsize, ty, caption.out ?? 1, nameOf(caption.who, api.era));
    if (hole && hole.since > 0.8) { const H = hole, gap = H.best >= 0 ? H.best : -1, a = sm((H.since - 0.8) / 1) * (H.leaving ?? 1); text(c, H.words.map((s) => (s ? { s, got: 0.8, show: 1 } : { s: gap >= 0 ? WORDS[gap].id : '____', got: gap >= 0 ? Math.max(0.02, H.form) : 0.45, show: 1 })), api.lsize, ty, a); }
    c.globalAlpha = 1;
  }
  return {
    start(opts = {}) { layout(); for (const id of IDS) trackOf(id); api.setView(field); return new Promise((r) => { finish = r; story(opts.from === 'field'); }); }, update, draw, resize: layout,
    solve(k) { done(((k ?? 0) % 3 + 3) % 3); },
    destroy() { finished = true; jobs.clear(); rope?.stop(); humTone?.stop?.(); vowel?.forEach((v) => v.stop?.()); for (const L of lines) if (L.on) L.x?.stop(); api.setView(null); field.dispose(); },
    dev: { cam, W, field, lines, get tune() { return tune; }, get hole() { return hole; }, get seek() { return seekOwn; }, pitchNow, skipRope() { rope?.leave(); stage1 = false; }, get stage1() { return stage1; }, score },
  };
};
