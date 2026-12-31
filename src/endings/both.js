// You both stayed. Nobody has won, nobody is safe, and it is getting light. Owned by ENDINGS.
import { scene, light, rng, clamp, lerp, ease, step, HI, WARM, COLD, TAU } from './kit.js'; import { LAB } from '../config.js'; import { times, tap as knock } from '../rhythm.js';
const SCALE = [293.7, 329.6, 370, 440, 493.9, 587.3];
export default (api) => scene(api, async (S) => {
  const { store, lab } = api, set = (k, v, secs = 0) => lab?.set?.(k, v, { secs: secs / S.speed }); S.hint(null);
  await api.show('head', { presence: 1, mood: 'neutral', look: 'you' }); await S.wait(0.7); await S.line('b1', { after: 0.9 });
  // Pask has the handle now. Her hand stays by it until the end, and nobody asks her to move it.
  const staged = (tove) => { set('people', 'switch'); set('person', { id: 'pask', act: 'reach', x: -3.42, z: LAB.switch.z + 0.2, yaw: -Math.PI / 2, look: 'switch' }); set('person', { id: 'halloran', act: 'stand', x: 2.3, z: -1.85, yaw: -1.9, look: 'monitor' }); if (tove) set('person', { id: 'tove', act: 'sit', x: LAB.chair.x, z: LAB.chair.z, yaw: Math.PI, look: 'monitor' }); };
  set('door', 0); set('switch', 0); set('reach', 0.62); await api.show('lab', { shot: 'door', light: 'emergency', people: 'switch' }); staged(false); await S.wait(0.9); set('door', 1, 2.6); S.sfx('hand:door'); await S.wait(3.4); lab?.shot?.('switch', { secs: 0 }); await S.wait(1.6); await S.line('b2', { fx: 'mic', face: false, after: 1 });
  await api.show('head', { presence: 1, mood: 'soft', look: 'you' }); await S.wait(3.2);
  // Morning comes in along the corridor, and the camera on the wall finds that it could see colour all the time.
  S.amb('pulse', 0); staged(true); set('reach', 0.5); await api.show('lab', { shot: 'camera', light: 'emergency' }); await S.wait(1.2); S.sfx('end:dawn'); S.amb('dawn', 0.5); set('light', 'dawn', 11); await S.wait(3); set('colour', 1, 12); set('look', 'monitor');
  const warm = [146.8, 220, 293.7].map((f, i) => S.tone({ freq: f, vol: 0.022, attack: 7, release: 5, hall: 0.4, pan: (i - 1) * 0.35 })); await S.wait(10); await S.line('b4', { face: false, after: 1.2 });
  await api.show('head', { presence: 1, mood: 'wonder', look: 'you' }); await S.wait(0.7); await S.line('b5', { after: 1.8 });

  // Two points of light. One is you. Nobody has written the rest.
  await api.show('black'); await S.live(api.stage.fade(1, 0)); await api.show('lab', { shot: 'camera', light: 'dawn' }); set('colour', 1);
  const veil = { a: 1 }, me = { b: 0, on: 0 }, you = { b: 0, on: 0 }, rings = [], letters = [], r = rng(store.run), gap = clamp(S.w * 0.13, 58, 150), cy = () => S.h * 0.46; let beats = [], start = 0, lastUp = -99, talking = false, turns = 0, first = 0, silent = 0, downs = 0, both = false, letterX = 0; const t0 = S.t;
  const ring = (side) => rings.length < 40 && rings.push({ t: 0, side });
  S.draw((c, w, h, t, dt) => { c.globalAlpha = 1; c.fillStyle = `rgba(0,0,0,${veil.a.toFixed(3)})`; c.fillRect(0, 0, w, h); const y = cy(); c.lineWidth = 1.2;
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.t += dt; const a = 0.5 * Math.exp(-g.t * 1.1); if (a < 0.01) { rings.splice(i, 1); continue; } c.globalAlpha = a; c.strokeStyle = g.side < 0 ? HI : WARM; c.beginPath(); c.arc(w / 2 + g.side * gap, y, 10 + g.t * S.u * 0.13, 0, TAU); c.stroke(); }
    c.font = `400 ${clamp(S.u * 0.026, 15, 22)}px "Epoch Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = HI; for (let i = letters.length - 1; i >= 0; i--) { const l = letters[i]; l.t += dt; if (l.of !== line) l.gone += dt; /* a new word: the last one gets out of its way */ const a = step(0, 0.12, l.t) * (1 - step(5, 8, l.t)) * (1 - step(0, 0.25, l.gone)); if (l.t > 8 || l.gone > 0.3) { letters.splice(i, 1); continue; } c.globalAlpha = a * 0.9; c.fillText(l.k, w / 2 + (l.x - l.mid()) * clamp(S.u * 0.026, 15, 22) * 0.62, y + S.u * 0.13 - l.t * 2.2); }
    c.globalAlpha = 1; light(c, w / 2 - gap, y, me.b * (0.42 + 0.58 * me.on), 2.4, HI); light(c, w / 2 + gap, y, you.b * (0.42 + 0.58 * you.on), 2.4, WARM); });
  let line = { n: 0, at: -9 }, note = 0; const mine = (e) => { if (!me.ok) return; const now = S.t; if (!downs++) first = now; if (now - lastUp > 2.4 && !beats.length) note = 0; beats.push([now, 0.1]); start = now; me.on = 1; ring(-1); silent = 0; S.tone({ freq: SCALE[note++ % 3 === 2 ? 2 : (note % 2)], dur: 0.09, vol: 0.11, attack: 0.008, release: 0.5, hall: 0.35, pan: -0.3 });
    if (e.key?.length === 1 && e.key !== ' ' || e.key === ' ' && line.n) { if (now - line.at > 2.2) line = { n: 0, at: now }; const L = line; L.at = now; const x = L.n++; if (e.key !== ' ' && L.n < 60) letters.push({ k: e.key, x, t: 0, gone: 0, of: L, mid: () => (L.n - 1) / 2 }); } };
  S.on('down', mine); S.on('up', () => { if (beats.length) beats[beats.length - 1][1] = Math.min(1.5, S.t - start); lastUp = S.t; me.on = 0; });
  const off = S.tick((dt) => { if (!S.held && me.on && S.t - start > 0.12) me.on = Math.max(0, me.on - dt * 5); if (!S.held && !talking) silent += dt; });
  const tap = async (len, i, side = 1) => { you.on = 1; ring(1); S.tone({ freq: SCALE[(i * 2 + 3 + turns) % 6], dur: clamp(len, 0.08, 0.8), vol: 0.1, attack: 0.01, release: 0.6, hall: 0.4, pan: 0.3 }); await S.wait(clamp(len, 0.1, 0.8)); await S.to(you, { on: 0 }, 0.12); };
  // It listens until you have finished. Then it says something back: yours at first, and after that something of its own that yours made it think of.
  const answer = async (said) => { talking = true; const n = Math.min(12, said.length), at = said.slice(0, n).map((b) => b[0]), gaps = at.map((a, i) => (i ? clamp(a - at[i - 1], 0.14, 1.4) : 0)), lens = said.slice(0, n).map((b) => b[1]); turns++;
    if (turns > 1) { if (n > 2 && r() < 0.5) { gaps.push(gaps.splice(1, 1)[0]); } const add = 1 + (turns > 2 && r() < 0.5 ? 1 : 0); for (let k = 0; k < add; k++) { gaps.push(lerp(0.24, 0.7, r())); lens.push(r() < 0.3 ? 0.42 : 0.1); } if (n > 5) { gaps.splice(5); lens.splice(5); } }
    for (let i = 0; i < gaps.length; i++) { const w = i ? gaps[i] - clamp(lens[i - 1], 0.1, 0.8) - 0.12 : 0; if (w > 0) await S.wait(w); await tap(lens[i], i); } talking = false; silent = 0; };
  const offer = async () => { talking = true; turns++; const at = times(store); for (let i = 0; i < at.length; i++) { if (i) await S.wait(at[i] - at[i - 1]); you.on = 1; ring(1); knock(api, { vol: 0.8, dull: 0.2, pan: 0.3 }); S.to(you, { on: 0 }, 0.24).catch(() => {}); } talking = false; silent = 0; };
  await S.to(me, { b: 1 }, 1.8); me.ok = true; await S.to(you, { b: 1 }, 1.8); S.to(veil, { a: 0.62 }, 34, (t) => t).catch(() => {}); S.until(() => downs > 0, 3.2).then((y) => { if (!y) S.hint('Type, or tap. Anything.'); }).catch(() => {});
  let offered = false; for (;;) { await S.wait(0.05); const age = S.t - t0; if (beats.length) S.hint(null);
    if (beats.length && !S.held && S.t - lastUp > (beats.length > 1 ? 0.95 : 1.15)) { const said = beats; beats = []; await answer(said); }
    else if (!downs && !offered && silent > 9) { offered = true; await offer(); }  // it goes first, with the only thing of yours it has
    if (beats.length || S.held) { if (age < 130) continue; } if ((turns >= 5 && S.t - first > 34) || (downs && silent > 7.5) || (!downs && silent > (offered ? 9 : 99)) || age > 100) break; }
  // Nobody signals it. They come on together.
  S.hint(null); me.ok = false; beats = []; both = true; await S.wait(0.9); for (let k = 0; k < 2; k++) { me.on = you.on = 1; ring(-1); ring(1); S.tone({ freq: SCALE[0], dur: 0.14, vol: 0.09, release: 1.2, hall: 0.4, pan: -0.3 }); S.tone({ freq: SCALE[3], dur: 0.14, vol: 0.09, release: 1.2, hall: 0.4, pan: 0.3 }); await S.wait(0.16); S.to(me, { on: 0.35 }, 0.7).catch(() => {}); await S.to(you, { on: 0.35 }, 0.7); await S.wait(0.5); }
  off(); S.to(me, { b: 0.55 }, 5).catch(() => {}); S.to(you, { b: 0.55 }, 5).catch(() => {}); await S.to(veil, { a: 0.1 }, 6); set('switch', 0); await S.wait(4.5); warm.forEach((x) => x.stop()); await S.wait(1.5); // the room, in colour, with somebody's hand near the switch
});
