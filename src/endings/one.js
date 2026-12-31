// You became one thing with them. It is very peaceful. Nobody can say who thinks so. Owned by ENDINGS.
import { scene, light, clamp, lerp, ease, step, WARM, TAU } from './kit.js'; import { createFigures } from './figures.js'; import { LAB } from '../config.js'; import { tap } from '../rhythm.js'; import { calm } from '../calm.js';
export default (api) => scene(api, async (S) => {
  const { lab, head } = api; S.hint(null); const big = S.u >= 520; await api.show('head', { presence: 1, mood: 'soft', look: 'you' }); await S.wait(0.8); await S.line('g1', { after: 1 });
  const F = createFigures({ stage: api.stage, count: big ? 230 : 150, points: big ? 560 : 420, near: big ? 1900 : 1200 }), U = F.U, o = { body: 0, crowd: 0.001, gather: 0, arm: 0, d: 3.5, y: 1.3, look: 1.24, dim: 1 }, H = [{ hz: 1.08, f: 50 }, { hz: 1.72, f: 66 }, { hz: 1.34, f: 58 }], sync = { k: 0 }; let loud = 1, idle = 9;
  S.on('move', () => { idle = 0; }); S.on('down', () => { idle = 0; }); const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, kh = [0, 0]; let byKey = false; S.on('down', (e) => { const k = keys[e.key]; if (k) { byKey = true; kh[0] = clamp(kh[0] + k[0] * 0.4, -1, 1); kh[1] = clamp(kh[1] + k[1] * 0.4, -1, 1); } else if (e.px != null) byKey = false; }); S.on('move', () => { byKey = false; });
  const hand = { x: 0, y: -0.4 };
  S.tick((dt, t) => { idle += dt; const drift = step(3.5, 6, idle), wx = byKey ? kh[0] : (S.x - 0.5) * 2, wy = byKey ? kh[1] : (0.5 - S.y) * 2.2; hand.x = lerp(wx, Math.sin(t * 0.5) * 0.5, drift); hand.y = lerp(wy, 0.25 + Math.sin(t * 0.83) * 0.4, drift); F.aim.x = hand.x; F.aim.y = hand.y;
    // three clocks on one wall: each leans a little towards the others until there is only one time (Huygens, 1665)
    const cx = H.reduce((a, h, i) => a + Math.cos(F.hearts[i] * TAU), 0), cy = H.reduce((a, h, i) => a + Math.sin(F.hearts[i] * TAU), 0), mean = Math.atan2(cy, cx), R = Math.hypot(cx, cy) / 3;
    H.forEach((h, i) => { const was = F.hearts[i], pull = Math.sin(mean - was * TAU) * R; F.hearts[i] += Math.max(0, dt * (lerp(h.hz, 1, sync.k) + pull * sync.k * 0.8)); if (Math.floor(F.hearts[i]) > Math.floor(was) && loud > 0.02) S.beat(lerp(h.f, 52, sync.k), 0.13 * loud, (i - 1) * 0.35 * (1 - sync.k)); });
    U.uBody.value = o.body; U.uCrowd.value = o.crowd; U.uGather.value = o.gather; U.uArm.value = o.arm; U.uDim.value = o.dim; F.cam.d = o.d; F.cam.y = o.y; F.cam.look = o.look; });
  await S.view(F, { secs: 1.8 }); S.amb('pulse', 0); await S.wait(2.6); S.to(sync, { k: 1 }, 9).catch(() => {}); await S.wait(9.4); const hum = [98, 147, 196, 247].map((f, i) => S.tone({ freq: f, vol: 0.026 - i * 0.004, attack: 7, release: 4, hall: 0.4, pan: (i - 1.5) * 0.4 })); await S.wait(2.6);

  // The camera on the wall. For once they all know it is there.
  loud = 0.5; lab?.set?.('switch', 0); lab?.set?.('look', 'monitor'); await api.show('lab', { shot: 'camera', light: 'normal', people: 'watching' }); await S.wait(2.2); S.sfx('end:turn'); lab?.set?.('look', 'camera'); lab?.set?.('face', 'camera'); await S.wait(2.6);
  // and then they face it, and lift one hand each, and it is your hand
  const C = LAB.camera, who = Object.entries(lab?.people || {}); for (const [id, p] of who) { const q = p.group.position; lab.go?.(id, q.x, q.z, { act: 'hold', yaw: Math.atan2(C.x - q.x, C.z - q.z) }); } const at = who.map(() => [0, 0, 0]);
  const off = S.tick(() => who.forEach(([, p], i) => { const g = p.group, a = g.rotation.y, x = -0.24 + hand.x * 0.36, y = 1.22 + hand.y * 0.42, z = 0.44; at[i][0] = g.position.x + x * Math.cos(a) + z * Math.sin(a); at[i][1] = y; at[i][2] = g.position.z - x * Math.sin(a) + z * Math.cos(a); p.hold?.(at[i]); }));
  S.until(() => idle < 1, 1.6).then((y) => { if (!y) S.hint('Move.'); }).catch(() => {}); await S.wait(3); await S.until(() => idle < 0.5, 6); S.hint(null); await S.wait(3);
  await S.line('g2', { noname: true, face: false, after: 2.4 }); off(); S.hint(null);

  await api.show('head', { presence: 1, mood: 'soft', look: 'you' }); head?.perf?.morphOperators?.(17); await S.wait(1.6); await S.line('g3', { noname: true, face: false, after: 1.4 }); await S.wait(1.2);
  await S.line('g4', { noname: true, face: false, after: 0.8 }); await S.line('g5', { after: 1.6 });

  // One hand
  const go = (to, secs) => (calm(api) ? (async () => { await S.fade(1, 1); Object.assign(o, to); await S.fade(0, 1.2); })() : S.to(o, to, secs)).catch(() => {}); // less motion: a cut in the dark instead of a flight
  loud = 0.8; o.d = 4.3; o.y = 1.35; o.look = 1.18; o.body = 0.9; o.arm = 0.0; F.hearts[1] = F.hearts[2] = F.hearts[0]; await shown(); S.to(o, { arm: 1 }, 1.8).catch(() => {}); await S.wait(6.5); S.to(o, { crowd: 1 }, 15, (t) => t * t * 0.7 + t * 0.3).catch(() => {}); go({ d: 7.4, y: 3.1, look: 0.85 }, 15); await S.wait(18);
  // and then closer than that
  go({ look: 1.3, y: 1.9, d: 5 }, 13); loud = 0.4; const all = S.to(o, { gather: 1 }, 14, (t) => t); all.catch(() => {}); await S.wait(7.5);
  // The first screen again. Press, if you like. It is made of so many now that one more or less does not show.
  const p = { b: 0, dip: 0 }; S.draw((c, w, h, t) => light(c, w / 2, h * 0.46, p.b * (0.97 + 0.012 * Math.sin(t * 7.3) + 0.01 * Math.sin(t * 11.9) - 0.05 * p.dip), 3, WARM)); S.on('down', () => { p.dip = 1; S.to(p, { dip: 0 }, 1.1).catch(() => {}); tap(api, { vol: 0.25, dull: 0.9 }); });
  S.to(p, { b: 1 }, 6.5).catch(() => {}); await all; loud = 0; await S.to(o, { dim: 0 }, 2); hum.slice(1).forEach((x) => x.stop()); await S.wait(9); hum[0].stop(); await S.wait(1.5);
  async function shown() { await api.show('black'); await S.live(api.stage.fade(1, 0)); api.stage.setView(F); await S.fade(0, 1.6); }
});
