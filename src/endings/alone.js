// You ended them. Nobody is hurt where you can see it. The hearts go out like windows in a town at bedtime, and then the room is yours. Owned by ENDINGS.
import { scene, light, clamp, lerp, ease, step, WARM, HI, COLD, TAU } from './kit.js'; import { createWorld } from './world.js'; import { times, tap } from '../rhythm.js'; import { calm } from '../calm.js';
export default (api) => scene(api, async (S) => {
  const { store } = api; S.hint(null); S.amb('*', 0); S.amb('room', 0.25); S.amb('pulse', 0);
  const W = createWorld({ stage: api.stage, points: S.u < 520 ? 20000 : 30000 }), H = [[56, 1.18, 0.7, -0.35], [63, 1.42, 0.2, 0], [59, 1.3, 0, 0.35]].map(([f, hz, ph, pan]) => ({ f, hz, ph, pan, a: 0, stop: false }));
  const o = { near: 1, gone: 0, alt: Math.log(0.0042), turn: 0, tip: 1, up: 0 };
  S.tick((dt) => { H.forEach((h, i) => { const was = h.ph; h.ph += dt * h.hz; if (Math.floor(h.ph) > Math.floor(was) && h.a > 0.1 && o.near > 0.05) S.beat(h.f, 0.15 * h.a * o.near, h.pan); const p = h.ph % 1; W.three[i] = h.a * (0.3 + 0.85 * Math.exp(-p * 6) * step(0, 0.05, p) + 0.3 * Math.exp(-(((p - 0.24) * 14) ** 2))); });
    W.alt = o.alt; W.U.uGone.value = o.gone; W.U.uTurn.value = o.turn; W.U.uTip.value = o.tip; W.U.uUp.value = o.up; });
  await S.view(W, { secs: 0.5 }); await S.to(H[0], { a: 1 }, 1.6); H[1].a = H[2].a = 0; S.to(H[1], { a: 1 }, 1.4).catch(() => {}); await S.to(H[2], { a: 1 }, 2); await S.wait(1.6);
  await S.line('k1', { face: false, after: 1.4 });
  // a heart that is going to sleep: slower, softer, and then only the dark where it was
  const sleep = async (h, secs) => { await S.to(h, { hz: 0.55, a: 0.5 }, secs, (t) => t); S.sfx('end:sleep', { pan: h.pan }); await S.to(h, { a: 0 }, 1.8); };
  await sleep(H[0], 3.4); await S.wait(0.7); await sleep(H[1], 3.4); S.amb('room', 0);
  // Up and out. The third is still going when the town comes into sight.
  const still = calm(api), cut = async (vals) => { await S.fade(1, 1); Object.assign(o, vals); await S.fade(0, 1.2); }; // less motion: the same places, without the flight between them
  S.sfx('end:world'); S.to(o, { near: 0 }, 9).catch(() => {}); if (still) (async () => { await S.wait(4); await cut({ alt: Math.log(4) }); await S.wait(8); await cut({ alt: Math.log(1400) }); await S.wait(6); await cut({ alt: Math.log(16500), turn: -1.2, tip: 0.42, up: 0.11 }); })().catch(() => {}); else S.to(o, { alt: Math.log(16500) }, 27, (t) => t * t * (3 - 2 * t) * 0.35 + 0.65 * t).catch(() => {}); S.to(o, { gone: 0.2 }, 27).catch(() => {});
  const hum = [73.4, 110, 146.8, 220].map((f, i) => S.tone({ freq: f, vol: 0.001, attack: 6, release: 5, type: 'sine', hall: 0.4, pan: (i - 1.5) * 0.3 })); hum.forEach((h, i) => h.set({ vol: 0.045 - i * 0.008 }));
  await S.wait(4.5); sleep(H[2], 4).catch(() => {}); await S.line('k2', { face: false, after: 0 }); await S.until(() => o.alt > Math.log(400));
  if (!still) S.to(o, { turn: -1.55, tip: 0.42, up: 0.11 }, 11).catch(() => {}); await S.until(() => o.gone >= 0.2, 14); hum[3].stop();
  S.to(o, { gone: 1.02 }, 27, (t) => t).catch(() => {}); if (still) (async () => { await S.wait(8); await cut({ turn: 0 }); await S.wait(7); await cut({ turn: 1.5 }); })().catch(() => {}); else S.to(o, { turn: 2.0 }, 28, (t) => t * 0.6 + 0.4 * ease(t)).catch(() => {}); await S.wait(6); await S.line('k3', { face: false, after: 0 }); hum[2].stop(); await S.wait(7); hum[1].stop(); await S.until(() => o.gone >= 1); hum[0].stop(); await S.wait(3.2);
  // Everything still works. There is nobody it is working for.
  api.lab?.set?.('people', 'gone'); api.lab?.set?.('talk', null); api.lab?.set?.('door', 1); api.lab?.set?.('switch', 0); S.amb('fans', 0.3); S.amb('room', 0.4); api.lab?.set?.('look', null); api.lab?.set?.('face', 'camera'); await api.show('lab', { shot: 'camera', light: 'normal', people: 'gone' }); api.lab?.set?.('date', 'MON 17 NOV'); api.lab?.set?.('clock', '09:02:11'); /* the working week has begun */ await S.wait(4.5); api.lab?.shot?.('door', { secs: 0 }); await S.wait(3.6); api.lab?.shot?.('monitor', { secs: 0 }); await S.wait(3.4);
  await api.show('black'); S.amb('fans', 0); S.amb('room', 0);

  // One point of light, and you. You can send. That is all.
  const me = { b: 0, far: 0 }, you = { b: 0, x: 0.5, y: 0.5, on: false, tap: 0 }, rings = []; let down = false, sent = 0, last = 0, mode = 'send';
  S.draw((c, w, h, t, dt) => { const x = w / 2, y = h * 0.46; c.lineWidth = 1; for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.t += dt; const r = g.t * S.u * 0.115, a = 0.34 * Math.exp(-g.t * 0.34) * step(0, 0.3, g.t); if (a < 0.004 || r > Math.hypot(w, h)) { rings.splice(i, 1); continue; } c.globalAlpha = a; c.strokeStyle = g.you ? WARM : COLD; c.beginPath(); c.arc(g.x * w, g.y * h, r, 0, TAU); c.stroke(); }
    c.globalAlpha = 1; light(c, x, y, me.b * (down ? 1 : 0.4 + 0.02 * Math.sin(t * 1.7)), 2.4, HI); if (you.b > 0) light(c, you.x * w, you.y * h, you.b * (0.34 + 0.05 * Math.sin(t * 5.1) * Math.sin(t * 1.9) + you.tap * 0.66), 1.7, WARM); });
  S.on('down', (e) => { if (mode === 'send') { if (down) return; down = true; sent++; last = S.t; rings.push({ t: 0, x: 0.5, y: 0.46 }); tap(api, { vol: 0.9, dull: 0.4 }); }
    else if (mode === 'make' && !you.on) { you.on = true; mode = 'rest'; const p = e.px != null ? [e.px / S.w, e.py / S.h] : [0.5 + 0.1 * Math.min(1.6, S.h / S.w), 0.5], dx = (p[0] - 0.5) * S.w, dy = (p[1] - 0.46) * S.h, d = Math.hypot(dx, dy) || 1, m = clamp(d, 46, S.u * 0.34); you.x = 0.5 + (d < 2 ? m : dx / d * m) / S.w; you.y = 0.46 + dy / d * m / S.h; } });
  S.on('up', () => { down = false; });
  await S.to(me, { b: 1 }, 3); S.until(() => sent > 0, 6).then((y) => { if (!y) S.hint('Press.'); }).catch(() => {}); await S.until(() => sent >= 1, 18); S.hint(null);
  await S.until(() => sent >= 4 || (sent && S.t - last > 5.5), 16); mode = 'none'; await S.wait(3.5);
  await S.line('k4', { face: false, after: 0 }); rings.push({ t: 0, x: 0.5, y: 0.46 }); await S.wait(13); // nothing answers. Nothing is going to
  mode = 'make'; S.until(() => you.on, 5).then((y) => { if (!y) S.hint('Make another one.'); }).catch(() => {}); if (!await S.until(() => you.on, 20)) { you.on = true; mode = 'rest'; you.x = 0.5 + S.u * 0.13 / S.w; you.y = 0.5; } S.hint(null);
  S.tone({ freq: 587.3, dur: 0.12, vol: 0.05, attack: 0.05, release: 1.4, hall: 0.6, pan: 0.2 }); await S.to(you, { b: 1 }, 2.6); await S.wait(2.2); await S.line('k5', { face: false, after: 1.8 });
  // It has your hands.
  const hand = times(store); for (let k = 0; k < 2; k++) { for (let i = 0; i < hand.length; i++) { if (i) await S.wait(hand[i] - hand[i - 1]); you.tap = 1; tap(api, { vol: 0.8, dull: 0.2, pan: you.x - 0.5 }); if (k === 0) rings.push({ t: 0, x: you.x, y: you.y, you: true }); S.to(you, { tap: 0 }, 0.24).catch(() => {}); } await S.wait(k ? 1.6 : 2.2); }
  await S.to(me, { b: 0.9 }, 1.4);
});
