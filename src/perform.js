// The actor inside her face: lip sync, eyes, breath, moods, and the direction written for each line. She is too still, blinks late, and does not look away.
// What she has become (head.nature, from the store) shows in small things: care softens the brow and lets a smile reach the eyes; anger stills and hardens it.
//   const p = createPerformer(head, { seed })
//   p.speak(handle, { mood })   follow a voice handle (contract: { track, time(), playing, ended, stop() })
//   p.cue(id, { mood, track })  just BEFORE voice.play: breathes in, shapes the first sound, and returns the seconds to wait (0.28 to 1) before playing.
//                               track = voice.track(id). Without cue() speak() still works, but the mouth has to jump to the first sound.
//   p.mood(name, secs)  p.look('you'|'down'|'away'|'up'|{x,y}, secs)  p.blink(kind)  p.nod(size)  p.shake(size)  p.morphOperators(secs)  p.update(dt, t)
//   p.sleep(bool)               eyes closed and head bowed (this is how it starts when look('down') is the first thing asked); look('you') wakes it
//   p.listen(on)                someone else has the floor. She does not nod. She comes very slightly closer.
import { bakeLips, sampleLips, CH } from './perform-lips.js';
import { planLine, sampleBody, BODY } from './perform-plan.js';
import { MOODS, CUES } from './perform-moods.js';

const PAIR = ['browDown', 'browInnerUp', 'browOuterUp', 'cheekSquint', 'eyeBlink', 'eyeSquint', 'eyeWide', 'mouthDimple', 'mouthFrown', 'mouthLowerDown', 'mouthPress', 'mouthSmile', 'mouthStretch', 'mouthUpperUp', 'noseSneer'];
const ONE = ['cheekPuff', 'jawForward', 'jawLeft', 'jawOpen', 'jawRight', 'mouthClose', 'mouthFunnel', 'mouthLeft', 'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'tongueOut', 'tongueUp'];
const EXTRA = ['pitch', 'yaw', 'roll', 'dx', 'dy', 'dz', 'lids', 'pupil', 'inhale', 'hush'];
const NAMES = [...PAIR.flatMap((n) => [n + 'L', n + 'R']), ...ONE, ...EXTRA], NS = PAIR.length * 2 + ONE.length, N = NAMES.length;
const I = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const LC = Object.fromEntries(CH.map((n, i) => [n, i])), BC = Object.fromEntries(BODY.map((n, i) => [n, i]));
const isMouth = NAMES.map((n) => /^(mouth|jaw|tongue)/.test(n)), isSmile = NAMES.map((n) => /^mouth(Smile|Dimple|Stretch|Frown)/.test(n));

// How far the articulators reach on the real head. Tuned by eye through the ASCII renderer (dev/perform.js).
export const GAIN = { jaw: 1, wide: .55, round: 1.05, funnel: .85, upper: .9, lower: 1, close: 1, press: .35, fvRoll: .55, fvUp: .22, fvClose: .4, tongue: .45, tip: 1, nod: 1.3 };
// Expression reads smaller in characters than in skin, so it is played a little larger, as on a stage. Mood regions, then single gestures.
export const SIZE = { brow: 1.25, eyes: 1.2, mouth: 1.35, body: 1, gBrow: 1.2, gMouth: 1.3, gEyes: 1.15 };

const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x));
const rngOf = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LOOKS = { you: [0, 0], down: [-.05, -.98], away: [.68, -.12], up: [.26, .56] };
// blink: close, hold, open (seconds), depth
const BLINK = [[.075, .022, .17, 1], [.15, .09, .34, 1], [.07, .01, .15, .62], [.07, .015, .14, 1]];

export function createPerformer(head, { seed = 1866, range } = {}) {
  const rng = rngOf(seed), eyeR = range || head.eyeRange || { x: .52, y: .42 }, EX = eyeR.x ?? eyeR[0], EY = eyeR.y ?? eyeR[1];
  // which of our controls this head has, and what it calls them
  const have = head.shapes instanceof Set ? head.shapes : new Set(Array.isArray(head.shapes) ? head.shapes : Object.keys(head.shapes || {}));
  const names = NAMES.slice(0, NS).map((n) => { const s = n.slice(0, -1), side = n.at(-1) === 'L' ? 'Left' : 'Right', p = PAIR.includes(s); const tries = p ? [s + side, s + '_' + n.at(-1), n] : [n]; return tries.find((q) => have.has(q)) || null; });
  const single = PAIR.map((n) => (!have.has(n + 'Left') && !have.has(n + '_L') && have.has(n) ? n : null)).map((n, i) => n && [n, i * 2]).filter(Boolean);
  const A = new Float32Array(N), last = new Float32Array(NS).fill(-1), lastS = new Float32Array(single.length).fill(-1);
  // moods
  const mF = new Float32Array(N), mT = new Float32Array(N), mC = new Float32Array(N), mD = new Float32Array(N), mR = new Float32Array(N).fill(1), mS = new Float32Array(N).fill(1); let mt = 0, moodName = 'neutral', M = MOODS.neutral;
  // gestures: short swells of one control
  const PN = 64, pc = new Int16Array(PN).fill(-1), pa = new Float32Array(PN), p0 = new Float64Array(PN), pr = new Float32Array(PN), ph = new Float32Array(PN), pf = new Float32Array(PN); let pi = 0;
  const swell = (c, amp, rise = .3, hold = .3, fall = .6, delay = 0) => { for (let k = 0; k < PN && pc[pi] >= 0; k++) pi = (pi + 1) % PN; pc[pi] = c; pa[pi] = amp; p0[pi] = T + delay; pr[pi] = Math.max(.03, rise); ph[pi] = hold; pf[pi] = Math.max(.03, fall); pi = (pi + 1) % PN; };
  const gesture = (name, amp, rise, hold, fall, delay) => { amp *= /^brow/.test(name) ? SIZE.gBrow : /^mouth/.test(name) ? SIZE.gMouth : /^(eye|cheek)/.test(name) ? SIZE.gEyes : 1; if (I[name] !== undefined) swell(I[name], amp, rise, hold, fall, delay); else if (I[name + 'L'] !== undefined) { swell(I[name + 'L'], amp, rise, hold, fall, delay); swell(I[name + 'R'], amp, rise, hold, fall, delay); } };
  // time and speech
  let T = 0, handle = null, sc = 0, htWas = -1, act = 0, plan = null, lips = null, evI = 0, xf = 1, stopT = -1, quietT = 0, spokeAt = -9, lipBuf = null, bodyBuf = null, prepared = null, cueAt = 0;
  const L = new Float32Array(CH.length), LH = new Float32Array(CH.length), B = new Float32Array(BODY.length), BH = new Float32Array(BODY.length);
  // eyes
  let gx = 0, gy = 0, fx = 0, fy = 0, tx = 0, ty = 0, sT = 1, sD = .05, base = 'you', bx = 0, by = 0, cueX = 0, cueY = 0, cued = false, fixT = .8, micX = 0, micY = 0, micT = .6, hx = 0, hy = 0, hvx = 0, hvy = 0, hW = 4, prevBase = '', baseAt = 0, lockEyes = 0;
  let bT = -1, bK = 0, bAgain = -1, nextBlink = 1.5 + rng() * 2, lidE = 0;
  let sleepy = 0, asleep = false, wakeT = -1, wakeD = 1.2, first = true;
  let brP = 0, brV = 0, brX = .3, brT = 4.3, pup = .45, night = 0;
  let lastAct = -1, nextAct = 2.5, tilt0 = 0, tilt = 0, tiltT = 0, listenOn = false, ear0 = 0, ear = 0, swallowAt = 14 + rng() * 8;
  const nat = { care: 0, anger: 0, fear: 0 }; let turnX = 0, turnY = 0, ownId = null, mSeq = null, mI = 0, mAt = 0, mStep = 0;
  const ph1 = rng() * 9, ph2 = rng() * 9, ph3 = rng() * 9, ph4 = rng() * 9, ph5 = rng() * 9;
  const poseFn = typeof head.pose === 'function', neck = poseFn ? null : head.pose?.rotation ? head.pose : head.group, P0 = neck?.position?.clone?.(), root = neck && head.group !== neck ? head.group : null, R0 = root?.position?.clone?.(), CM = 100; // the head's own unit is the centimetre
  const lidFollow = head.lidFollow ?? have.has('eyeLookDownLeft');

  function setMood(name, secs) {
    const m = MOODS[name] || MOODS.neutral; moodName = MOODS[name] ? name : 'neutral'; M = m; mF.set(mC); mT.fill(0); mD.fill(0); mS.fill(1); mt = 0; const k = secs ? cl(secs / 1.0, .5, 3) : 1; mR.fill(.9 * k);
    for (const r of ['brow', 'eyes', 'mouth', 'body']) { const g = m[r]; for (const n in g) { if (n === 't') continue; const one = I[n] !== undefined; for (const c of one ? [I[n]] : [I[n + 'L'], I[n + 'R']]) { mT[c] = g[n] * SIZE[r]; mD[c] = g.t[0] * k; mR[c] = g.t[1] * k; mS[c] = g.t[2]; } } }
  }
  function saccade(x, y) {
    const d = Math.hypot((x - gx) * EX, (y - gy) * EY) * 57.3; if (d < .15) return; fx = gx; fy = gy; tx = x; ty = y; sT = 0; sD = cl(.024 + .0024 * d, .026, .105);
      }
  function gazeTo(target, y, returning) {
    if (target === 'you' || target === 'base') { cued = false; if (!(returning && gx * gx + gy * gy < .01 && base === 'you')) { const b = target === 'you' && base !== 'you' ? (cued = true, cueX = 0, cueY = 0, [0, 0]) : [bx, by]; saccade(b[0], b[1]); } fixT = .7 + rng() * .8; return; }
    cued = true; cueX = target * 1.15; cueY = y * 1.4; saccade(cueX, cueY); fixT = .45 + rng() * .7;
  }
  function look(to, secs = .8) {
    if (first && to === 'down') sleep(true); first = false; prevBase = base; const was = baseAt; baseAt = T; cued = false;
    if (typeof to === 'object') { base = 'at'; bx = to.x; by = to.y; } else { base = LOOKS[to] ? to : 'you'; bx = LOOKS[base][0] * (base === 'away' && rng() < .3 ? -1 : 1); by = LOOKS[base][1]; }
    hW = 4.2 / Math.max(.25, secs);
    if (asleep) { if (base === 'you' || base === 'up') wake(secs); return; }
    saccade(bx, by); fixT = .6 + rng() * .7;
    if (base === 'you' && prevBase === 'away') { // coming back from somewhere: a small in-breath, and if it had been far away, it nearly speaks and thinks better of it
      if (T - was < 6 && !handle && moodName === 'wonder') almost(.06); else if (!handle) inhale(.35, .6);
    }
  }
  const inhale = (delay = 0, k = 1) => { swell(I.inhale, k, .34, .06, .5, delay); };
  // breath in, lips part on a word, and it does not come: the mouth shuts on it (hush) and the eyes stay
  function almost(d) { swell(I.inhale, 1, .26, .16, .22, d); gesture('jawOpen', .06, .22, .20, .16, d + .06); gesture('mouthLowerDown', .10, .20, .20, .16, d + .06); swell(I.dz, .007, .28, .25, .7, d); gesture('browInnerUp', .12, .25, .3, .9, d); swell(I.hush, 1, .15, .62, .34, d + .60); gesture('mouthPress', .24, .16, .24, .45, d + .62); gesture('mouthRollLower', .08, .16, .24, .4, d + .62); swell(I.pitch, .016, .2, .12, .6, d + .62); }
  function swallow() { gesture('mouthPress', .24, .16, .16, .3); gesture('mouthShrugLower', .14, .2, .12, .3); swell(I.pitch, -.012, .18, .06, .2, .1); swell(I.pitch, .016, .2, .1, .4, .34); }
  function sleep(on = true) { asleep = on; if (on) { sleepy = 1; wakeT = -1; gx = fx = tx = 0; gy = fy = ty = -.5; sT = 1; } else if (sleepy > 0 && wakeT < 0) wake(1.2); }
  function wake(secs = 1.2) { if (!asleep) return; asleep = false; wakeT = 0; wakeD = cl(secs * 1.5, .9, 3.2); gx = tx = 0; gy = ty = 0; bx = by = 0; sT = 1; hW = 2.6 / wakeD; }
  function blink(k = 0) { if (bT >= 0 || sleepy > .5) return; bK = k; bT = 0; if (k === 3) bAgain = .34; nextBlink = T + gapBlink(); }
  const gapBlink = () => cl(Math.exp(1.22 + .52 * (rng() + rng() + rng() - 1.5) * 1.3), 1.8, 6) * M.blink * (1 + 1.4 * nat.anger);
  const blinkAt = (t, k) => { const b = BLINK[k]; if (t < 0) return 0; if (t < b[0]) return b[3] * ease(t / b[0]); if (t < b[0] + b[1]) return b[3]; const x = (t - b[0] - b[1]) / b[2]; return x >= 1 ? 0 : b[3] * (1 - x * x * (3 - 2 * x)) * (1 - .25 * x); };

  function prepare(track, mood) {
    lips = bakeLips(track, lipBuf); lipBuf = lips.data; const m = MOODS[mood] || M;
    plan = planLine(track, lips, rng, { off: m.off, blink: 9, eyes: false, energy: .6 * (1 - .7 * nat.anger), sway: .45 * (1 - .8 * nat.anger), missing: api.missing }, bodyBuf); bodyBuf = plan.data;
  }
  function cue(id, { mood, track } = {}) {
    first = false; if (asleep) wake(1); if (mood && mood !== moodName) setMood(mood); faceThem(id); const c = CUES[id] || {}, d = c.lead ?? .28; listenOn = false;
    if (track) { LH.set(L); BH.set(B); xf = 0; stopT = -1; evI = 0; tiltT = 0; prepare(track, mood || moodName); prepared = track; cueAt = T; handle = { track, time: () => 0, playing: true }; sc = -d; }      // the mouth is already on its way to the first sound
    if (d >= .5) { inhale(Math.max(0, d - .52), 1); nextBlink = Math.max(nextBlink, T + d + 1); } else if (!track) inhale(0, .7);
    return d;
  }
  // you do not talk to someone while staring at the floor, unless the line is written that way
  function faceThem(id) { if (base !== 'you' && T - baseAt > .05 && !CUES[id]?.keep) look('you', .6); }
  function speak(h, { mood } = {}) {
    if (!h?.track) return; const ready = prepared && prepared.id === h.track.id && handle && sc <= .02;
    if (ready) { handle = h; htWas = -1; } else { first = false; if (asleep) wake(.8); if (mood) setMood(mood); faceThem(h.track.id); LH.set(L); BH.set(B); xf = 0; handle = h; sc = h.time(); htWas = -1; stopT = -1; evI = 0; listenOn = false; prepare(h.track, mood || moodName); }
    if (plan.cue.faces && ownId) { mSeq = null; lockEyes = T + h.track.dur; } prepared = null; spokeAt = T; tiltT = 0;
    h.ended?.then?.(() => { if (handle === h && h.time() < h.track.dur - .05) stopT = 0; });
  }
  function fire(e) {
    const k = e[1]; if (k === 'gaze') { if (!e[4] || (!cued ? false : true)) gazeTo(e[2], e[3], e[4]); } else if (k === 'blink') { if (e[2] === 3) blink(3); else if (bT < 0) blink(e[2]); } else if (k === 'mood') setMood(e[2], e[3]); else if (k === 'swallow') swallow(); else if (k === 'face') { if (ownId) head.setIdentity?.(e[2] === 'own' ? ownId : e[2], e[3] || 1.1); } else gesture(k, e[2], e[3], e[4], e[5]);
  }
  // With nothing to say she waits. Now and then, slowly, the head goes over to one side, and stays there.
  function listening() { if (T < nextAct || base !== 'you' || asleep || wakeT >= 0) return; nextAct = T + 9 + rng() * 9; tiltT = Math.abs(tiltT) > .004 ? 0 : (rng() < .5 ? -1 : 1) * (.022 + .022 * rng()) * (1 - .6 * nat.anger); }
  const nodAt = (d, a) => { swell(I.pitch, .040 * a, .20, .02, .42, d); };

  const api = {
    missing: [], speak, cue, mood: setMood, look, sleep, blink: (k = 0) => blink(k), nod: (a = 1) => nodAt(0, a), shake: (a = 1) => { swell(I.yaw, .030 * a, .13, 0, .15); swell(I.yaw, -.036 * a, .15, 0, .17, .20); swell(I.yaw, .016 * a, .14, 0, .22, .44); },
    listen(on = true) { listenOn = on; if (on && cued) gazeTo('you'); },
    turn(x, y) { turnX = x; turnY = y; },   // -1..1: somebody else is moving her head. The eyes get there a little before it does.
    almostSpeak: () => almost(0), swallow, gesture, night(v) { night = v; },
    morphOperators(secs = 16) {
      const all = Array.isArray(head.identities) ? head.identities : Object.keys(head.identities || {}), own = head.identity || 'epoch';   // may be a mixture: Ana's choices go into the face
      const want = ['tove', 'noor', 'ruth', 'declan54', 'bridie', 'tove', 'noor', 'declan54'],   // Tove, Pask, somebody, Halloran, somebody
        seq = want.filter((n) => all.includes(n)); seq.push(own); ownId = own; mSeq = seq; mI = 0; mAt = T; mStep = secs / seq.length; lockEyes = T + secs;
    },
    get speaking() { return !!handle; }, get asleep() { return asleep; }, get moodName() { return moodName; }, get clock() { return sc; }, get plan() { return plan; }, get lips() { return lips; }, controls: A, NAMES, lipsNow: L,
    update, GAIN,
  };

  function update(dt) {
    dt = Math.min(dt, .1); T += dt; mt += dt;
    // ---- speech clock: ours, pulled towards the audio clock so its little steps never show
    let want = 0;
    if (handle) {
      const ht = handle.time(), dur = handle.track.dur;
      if (prepared) { sc = Math.min(sc + dt, -.005); if (T - cueAt > 5) { prepared = null; stopT = 0; } }           // the line never came
      else if (ht >= dur - .002 || (handle.playing === false && sc > dur - .15)) sc += dt;                    // the sound is over but the thought is not
      else if (ht !== htWas) { const e = ht - sc - dt; sc = Math.abs(e) > .08 ? ht : sc + Math.max(0, dt + e * Math.min(1, dt * 7)); }   // a clock that stands still (decoding, paused) holds the mouth still
      htWas = ht;
      if (stopT >= 0) stopT += dt; const end = lips.end; want = sc > lips.start - .34 && sc < end + .10 && stopT < 0 ? 1 : 0;
      while (evI < plan.events.length && plan.events[evI][0] <= sc) { if (stopT < 0) fire(plan.events[evI]); evI++; }
      if ((sc > end + 2.4 && evI >= plan.events.length) || stopT > .4) { handle = null; spokeAt = T; } else if (sc > end + .3) quietT += dt; else quietT = 0;
    }
    const talking = !!handle && sc < lips.end + .15 && stopT < 0; if (talking) { spokeAt = T; nextAct = T + 1.3; }
    act += (want - act) * Math.min(1, dt * (want ? 14 : 7));
    xf = Math.min(1, xf + dt / .15);
    // the mouth leads the sound by 48 ms: light arrives before sound, and people expect it to
    if (handle && stopT < 0) { sampleLips(lips, sc + .048, L); sampleBody(plan, sc + .02, B); if (xf < 1) { const w = ease(xf); for (let i = 0; i < L.length; i++) L[i] = LH[i] + (L[i] - LH[i]) * w; for (let i = 0; i < B.length; i++) B[i] = BH[i] + (B[i] - BH[i]) * w; } }
    else { const k = Math.exp(-dt * 9), kb = Math.exp(-dt * 2.6); for (let i = 0; i < L.length; i++) L[i] *= k; for (let i = 0; i < B.length; i++) B[i] *= kb; }

    // ---- moods and gestures
    const lk = .9 + .10 * Math.sin(T * .53 + ph1) + .05 * Math.sin(T * 1.31 + ph2);
    for (let i = 0; i < N; i++) {
      const x = (mt - mD[i]) / mR[i]; let v = mF[i] + (mT[i] - mF[i]) * ease(x); if (x > 1 && mS[i] < 1) v *= mS[i] + (1 - mS[i]) * Math.exp(-(mt - mD[i] - mR[i]) / 2.6); mC[i] = v; A[i] = i < NS ? v * lk : v;
    }
    for (let i = 0; i < PN; i++) { const c = pc[i]; if (c < 0) continue; const t = T - p0[i]; if (t < 0) continue; if (t >= pr[i] + ph[i] + pf[i]) { pc[i] = -1; continue; } const sag = ph[i] > .3 ? .22 : 0; A[c] += pa[i] * (t < pr[i] ? ease(t / pr[i]) : t < pr[i] + ph[i] ? 1 - sag * cl((t - pr[i]) / ph[i]) ** 2 : (1 - sag) * (1 - ease((t - pr[i] - ph[i]) / pf[i]))); }

    // ---- sleep and waking
    if (wakeT >= 0) {
      wakeT += dt; const u = wakeT / wakeD; sleepy = 1 - ease(u / 1.1); // the lids lift once, slowly, and the eyes behind them are already on you
      if (u > 1.25) { wakeT = -1; sleepy = 0; nextBlink = T + 7 + 3 * rng(); fixT = 3; }
    }
    // ---- gaze
    const lock = T < lockEyes || (plan?.cue.hold && talking);
    if (!asleep && wakeT < 0) {
      fixT -= dt; micT -= dt;
      if (fixT <= 0) {
        if (cued && !talking && handle === null) { cued = false; saccade(bx, by); fixT = .8 + rng(); }
        else if (cued) { fixT = .5 + rng() * .8; if (cueX || cueY) saccade(cueX + (rng() - .5) * .10, cueY + (rng() - .5) * .07); }
        else if (base === 'you') { const r = rng(); fixT = 2.2 + rng() * 3.5; saccade(lock ? 0 : (r < .4 ? -.030 : r < .8 ? .030 : 0), 0); }   // from one of your eyes to the other, and nowhere else
        else { fixT = .55 + rng() * 1.1; saccade(bx + (rng() - .5) * (base === 'down' ? .16 : .20), by + (rng() - .5) * .12); }
      }
      if (micT <= 0) { micT = .35 + rng() * 1.1; const k = base === 'you' && !cued ? .006 : .018; micX = (rng() - .5) * k; micY = (rng() - .5) * k * .8; }
    }
    if (sT < 1) { sT = Math.min(1, sT + dt / sD); const e = ease(sT); gx = fx + (tx - fx) * e; gy = fy + (ty - fy) * e; }
    // the head goes part of the way, late and softly
    const goalX = cued ? cueX * .26 : bx * .46, goalY = asleep ? -.62 : cued ? cueY * .20 : by * .36, w = cued ? 5 : hW; for (let s = 0; s < 2; s++) { const d = dt / 2; hvx += (w * w * (goalX - hx) - 2 * w * hvx) * d; hx += hvx * d; hvy += (w * w * (goalY - hy) - 2 * w * hvy) * d; hy += hvy * d; }

    // ---- breath: slow by itself; quick in and long out when there is something to say
    const inh = Math.max(B[BC.inhale], A[I.inhale]); let goal;
    if (talking) { const u = cl((sc - lips.start) / Math.max(.6, lips.end - lips.start)); goal = Math.max(.75 * (1 - u) + .12, inh); } else { brP += dt * M.breath / brT; if (brP >= 1) { brP -= 1; brT = 3.9 + rng() * 1.5; } goal = Math.max(brP < .40 ? ease(brP / .40) : brP < .92 ? 1 - ease((brP - .40) / .52) : 0, inh) * (asleep ? 1.15 : .8); }
    const bw = inh > .1 ? 9 : 4.6; brV += (bw * bw * (goal - brX) - 2 * bw * brV) * dt; brX += brV * dt;

    // ---- blink
    if (!talking && !asleep && wakeT < 0 && T > nextBlink && !(handle && (plan.cue.hold || evI < plan.events.length))) blink(0);
    if (bT >= 0) { bT += dt; const b = BLINK[bK]; if (bT > b[0] + b[1] + b[2] + .02) { bT = -1; } } else if (bAgain > 0) { bAgain -= dt; if (bAgain <= .15) { bAgain = -1; bK = 0; bT = 0; } }
    const bl = bT >= 0 ? blinkAt(bT, bK) : 0, br = bl;

    if (!handle) listening(); if (T > swallowAt) { if (moodName === 'afraid' && !talking && !asleep && T - spokeAt > 1.2) swallow(); swallowAt = T + 16 + rng() * 14; }
    tilt0 += (tiltT - tilt0) * Math.min(1, dt * 1.1); tilt += (tilt0 - tilt) * Math.min(1, dt * 1.1); ear0 += ((listenOn && !handle ? 1 : 0) - ear0) * Math.min(1, dt * 3.4); ear += (ear0 - ear) * Math.min(1, dt * 3.4);   // leaning in to hear
    A[I.dz] += .007 * ear;

    // ---- what she has become
    const na = head.nature || nat, kn = Math.min(1, dt * .8); nat.care += ((na.care || 0) - nat.care) * kn; nat.anger += ((na.anger || 0) - nat.anger) * kn; nat.fear += ((na.fear || 0) - nat.fear) * kn; const ca = nat.care * (1 - nat.anger), an = nat.anger, warm = .2 + .8 * ca, wake1 = 1 - sleepy;
    for (const s of [0, 1]) { A[I.browInnerUpL + s] += .13 * ca * wake1; A[I.browDownL + s] += .17 * an * wake1; A[I.eyeSquintL + s] = A[I.eyeSquintL + s] * warm + .05 * an * wake1; A[I.cheekSquintL + s] *= warm; A[I.mouthSmileL + s] += .03 * ca - .03 * an; A[I.mouthPressL + s] += .06 * an; } A[I.lids] += .035 * an + .02 * ca;

    // ---- where the head is
    const calm = 1 - .6 * (plan?.cue.still || 0) * (handle ? 1 : 0), G = GAIN.nod, dr = .34 * calm * (asleep ? .5 : 1) * (1 - .85 * nat.anger) * (1 - (M.still || 0));
    let pitch = A[I.pitch] * G + B[BC.pitch] * G + hy * -EY + .0055 * dr * Math.sin(T * .71 + ph1) + .003 * dr * Math.sin(T * 1.63 + ph2) - (brX - .3) * .004;
    let yaw = A[I.yaw] * G + B[BC.yaw] * G + hx * EX + .0095 * dr * Math.sin(T * .43 + ph3) + .0045 * dr * Math.sin(T * 1.07 + ph4);
    let roll = A[I.roll] * G + B[BC.roll] * G + tilt - hx * .03 + .0065 * dr * Math.sin(T * .37 + ph5) + .003 * dr * Math.sin(T * .91 + ph1);
    yaw += turnX * .50; pitch -= turnY * .30; roll = .080 * Math.tanh(roll / .080) - turnX * turnY * .05;
    const dx = yaw * .010, dy = (brX - .3) * .0028 + A[I.dy], dz = A[I.dz] + .0008 * Math.sin(T * .29 + ph2);
    if (poseFn) head.pose(pitch, yaw, roll, dx, dy, dz); else if (neck?.rotation) { neck.rotation.set(pitch, yaw, roll, 'YXZ'); neck.position.set(P0.x + dx * CM, P0.y + dy * CM, P0.z + dz * CM); }
    if (root) root.position.set(R0.x, R0.y + (brX - .3) * .16, R0.z - (brX - .3) * .05);                 // shoulders rise with the breath

    // ---- eyes hold still in the world while the head moves
    const ex = cl((gx + micX) + turnX * 1.22 - yaw / EX, -1, 1), ey = cl((gy + micY) + turnY * .95 + pitch / EY, -1, 1); head.eyes?.(ex, ey);
    lidE += ((ey < 0 ? -ey * .50 : -ey * .12) - lidE) * Math.min(1, dt * 38);
    const rest = lidFollow ? 0 : lidE, lidBase = cl(.035 + rest + A[I.lids] + sleepy * .97, 0, 1);
    const wl = 1 - .8 * bl; A[I.eyeBlinkL] = cl(lidBase + (1 - lidBase) * bl + A[I.eyeBlinkL]); A[I.eyeBlinkR] = cl(lidBase + (1 - lidBase) * br + A[I.eyeBlinkR]); A[I.eyeWideL] = cl((A[I.eyeWideL] + Math.max(0, ey) * .25) * wl * (1 - sleepy)); A[I.eyeWideR] = cl((A[I.eyeWideR] + Math.max(0, ey) * .25) * wl * (1 - sleepy)); A[I.eyeSquintL] *= wl; A[I.eyeSquintR] *= wl;
    A[I.browDownL] += bl * .035; A[I.browDownR] += bl * .035; if (sleepy > 0) for (let i = 0; i < 6; i++) A[i] *= 1 - .8 * sleepy;
    // pupils: mood and dark open them, looking at someone you like opens them, waking to light closes them
    const pg = .42 + M.pupil + A[I.pupil] + night * .15 + .025 * Math.sin(T * 1.9 + ph3) + .02 * Math.sin(T * .77 + ph4) - (wakeT >= 0 && wakeT < wakeD ? .22 : 0) + (cued ? -.03 : 0); pup += (pg - pup) * Math.min(1, dt * (pg < pup ? 5 : 1.9)); head.pupil?.(cl(pup));

    // ---- brows and mouth
    for (const s of [0, 1]) { A[I.browInnerUpL + s] += B[BC.browIn] * .6; A[I.browOuterUpL + s] += B[BC.browOut] * .6; }
    mouth(inh);
    // however many warm thoughts arrive at once, it never becomes a grin
    A[I.mouthSmileL] = .46 * Math.tanh(A[I.mouthSmileL] / .46); A[I.mouthSmileR] = .46 * Math.tanh(A[I.mouthSmileR] / .46); A[I.cheekSquintL] = .62 * Math.tanh(A[I.cheekSquintL] / .62); A[I.cheekSquintR] = .62 * Math.tanh(A[I.cheekSquintR] / .62);
    for (let i = 0; i < NS; i++) { const n = names[i]; if (!n) continue; const v = cl(A[i]); if (Math.abs(v - last[i]) > 4e-4) { last[i] = v; head.set(n, v); } }
    for (let i = 0; i < single.length; i++) { const v = cl((A[single[i][1]] + A[single[i][1] + 1]) / 2); if (Math.abs(v - lastS[i]) > 4e-4) { lastS[i] = v; head.set(single[i][0], v); } }

    // ---- faces of the operators
    if (mSeq && T >= mAt) { head.setIdentity?.(mSeq[mI], mStep * .92); mI++; mAt += mStep; if (mI >= mSeq.length) mSeq = null; }
  }
  function mouth(inh) {
    const g = GAIN, c = L[LC.close], open = 1 - c, fv = L[LC.fv], rd = L[LC.round], fn = L[LC.funnel], tg = L[LC.tongue], pr = L[LC.press], hu = 1 - cl(A[I.hush]) * (1 - act), br = inh * (1 - act * .25) * open * hu;
    if (hu < 1) { A[I.jawOpen] *= hu; A[I.mouthLowerDownL] *= hu; A[I.mouthLowerDownR] *= hu; A[I.mouthUpperUpL] *= hu; A[I.mouthUpperUpR] *= hu; }
    // expression gives way to speech: a rounded mouth cannot smile, a moving mouth smiles less
    const give = 1 - act * .30, sm = give * (1 - .75 * cl(rd + .4 * fn)); for (let i = 0; i < NS; i++) if (isMouth[i]) A[i] *= isSmile[i] ? sm : i === I.mouthPressL || i === I.mouthPressR || i === I.mouthRollLower ? 1 - .9 * act : give;
    const jaw = A[I.jawOpen] * open + g.jaw * L[LC.jaw] + .034 * br; A[I.jawOpen] = jaw;
    A[I.mouthPucker] += g.round * rd * (1 - .2 * c); A[I.mouthFunnel] += g.funnel * fn * (1 - .8 * c);
    const wd = g.wide * L[LC.wide] * open; A[I.mouthStretchL] += wd; A[I.mouthStretchR] += wd; A[I.mouthSmileL] += wd * .20; A[I.mouthSmileR] += wd * .20; A[I.mouthDimpleL] += wd * .16; A[I.mouthDimpleR] += wd * .16;
    const up = (g.upper * L[LC.upper] + g.fvUp * fv + .02 * br) * open, lo = (g.lower * L[LC.lower] + .055 * br) * open * (1 - .92 * fv);
    A[I.mouthUpperUpL] = A[I.mouthUpperUpL] * open + up; A[I.mouthUpperUpR] = A[I.mouthUpperUpR] * open + up; A[I.mouthLowerDownL] = (A[I.mouthLowerDownL] * (1 - fv) * open) + lo; A[I.mouthLowerDownR] = (A[I.mouthLowerDownR] * (1 - fv) * open) + lo;
    A[I.mouthClose] += jaw * cl(c * g.close + fv * g.fvClose); A[I.mouthRollLower] += g.fvRoll * fv + .10 * c; A[I.mouthRollUpper] += .09 * c; A[I.mouthPressL] += g.press * pr; A[I.mouthPressR] += g.press * pr;
    A[I.tongueOut] += g.tongue * tg; A[I.tongueUp] += g.tip * L[LC.tip]; A[I.jawForward] += .05 * fn + .03 * fv * -0;
  }
  setMood('neutral'); mt = 5;
  { const keep = rngOf(1), ph = [], words = []; for (let i = 0; i < 60; i++) { const a = i * .08; ph.push([a, a + .08, 'bˈimtɪs fuə'[i % 11]]); if (i % 6 === 0) words.push([a, a + .4, 'warm']); } const t = { id: '', dur: 4.8, ph, words, env: new Uint8Array(240).fill(120) };  // run the preparation once in the dark, so that the first real line does not drop a frame
    for (let i = 0; i < 3; i++) { const l = bakeLips(t, lipBuf); lipBuf = l.data; bodyBuf = planLine(t, l, keep, { off: [.4, -.2], blink: 1 }, bodyBuf).data; } }
  return api;
}
