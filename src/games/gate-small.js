// The small one. It carries the STOP mark and wants to go through. Nine tries, each written by hand, each weaker.
// Coordinates: the gate is (0, 0), signals come from -x. All distances are in units of G.k.
import { times, tap } from '../rhythm.js';
export function createSmall(G) {
  const { mem, line, api } = G; const u = (v) => v * G.k;
  const s = { state: 'alive', x: -G.reach * 1.02, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, sp: 150, life: 1, glow: 1, size: 1, bulge: 0, blocked: 0, wants: false, gone: false, sync: false, first: -1, hes: 0, freedAt: 0, bar: { x: -G.reach * 1.02, y: 0, on: true, a: 1, rot: 0 }, tail: new Float32Array(48), ti: 0, tt: 0 };
  const note = (f, vol, dur = 0.5) => G.tone(f, dur, vol * (0.35 + 0.65 * s.life), { attack: 0.006, pan: Math.max(-0.6, Math.min(0.6, s.x / G.reach)) });
  const near = (x, y, d) => Math.hypot(s.x - x, s.y - y) < d;
  function* go(x, y, sp, max = 6) { let t = 0; while (t < max && !near(u(x), u(y), u(3))) { s.tx = u(x); s.ty = u(y); s.sp = u(sp); t += yield; } }
  function* rest(secs, sway = 0) { let t = 0; const x = s.tx, y = s.ty; while (t < secs) { s.tx = x + Math.sin(t * 2.1) * u(sway); s.ty = y + Math.sin(t * 1.3) * u(sway) * 0.7; t += yield; } s.tx = x; s.ty = y; }
  function* push(y, secs, hard = 0.55) { // lean on the gate, and be refused
    if (s.first < 0) s.first = G.now();
    G.sfx(hard > 1 ? 'smallrun' : 'small', { vol: 0.4 + 0.6 * s.life }); note(1046 - s.blocked * 38, 0.05); mem.ring = Math.max(mem.ring, hard * 0.5); let t = 0;
    while (t < secs) { s.tx = u(-5) + u(4) * Math.min(1, t * 3) * Math.min(1, hard); s.ty = u(y); s.sp = u(60); s.bulge = hard * Math.min(1, t * 5) * (0.75 + 0.25 * Math.sin(t * 9)); t += yield; }
    s.bulge = 0; s.blocked++; G.obey(-0.2);                                  // you are thanked for it, every time
  }
  const dim = (v) => { s.lifeTo = v; };
  function* lifeStory() {
    // 1. It comes in on the beat like anything else.
    yield* go(-6, 0, 190, 20); yield* push(0, 0.8); yield* go(-30, 4, 90); yield* rest(0.5, 1); G.sinceWord = 0; G.api.game('That one is marked STOP.'); yield* go(-44, 27, 60); yield* rest(1.3, 2);
    // 2. Perhaps you did not see. It does exactly the same thing again.
    dim(0.92); yield* go(-34, 0, 90); yield* rest(0.35); yield* go(-6, 0, 170); yield* push(0, 0.9); yield* go(-40, 26, 70); yield* rest(1.2, 2.5);
    // 3. It looks for another way round, up the edge of you.
    dim(0.84); yield* go(-14, -38, 80); yield* go(-12, -72, 60); yield* rest(0.4, 1.5); yield* go(-10, -92, 50); yield* push(-94, 0.7, 0.4); yield* go(-26, -60, 50); yield* go(-46, -28, 60); yield* rest(0.8, 2);
    // 4. It hides behind one that is allowed.
    dim(0.75); yield* follow(-17, 0); yield* go(-6, 0, 150, 1.5); yield* push(0, 0.8); yield* go(-48, 26, 60); yield* rest(1.1, 1.5);
    // 5. It goes in beside one, very close, as if they were together.
    dim(0.65); yield* follow(-5, 12); yield* go(-6, 6, 110, 1.5); yield* push(6, 0.8); yield* go(-52, 30, 48); yield* rest(1.4, 1);
    // 6. It goes a long way back and runs.
    dim(0.55); yield* go(-150, 10, 95, 4); yield* go(-215, 0, 90, 3); yield* rest(0.7, 1); note(784, 0.03); yield* go(-4, 0, 640, 2); s.life = Math.min(s.life, 0.5); yield* push(0, 0.35, 1.5); s.vx = -u(330); s.vy = u(120); yield* go(-92, 46, 60, 1.6); yield* rest(1.7, 0.6);
    // 7. Down the other edge, slowly. It feels its way.
    dim(0.42); yield* go(-22, 40, 34, 5); yield* go(-10, 66, 26, 4); yield* push(68, 0.9, 0.3); yield* go(-40, 34, 30, 5); yield* rest(0.9, 0.6);
    // 8. It puts its mark down, makes itself as big as it can, and comes along the line like an ordinary light.
    dim(0.36); yield* go(-128, 30, 60, 5); s.bar.on = false; yield* rest(0.7); yield* go(-150, 0, 40, 3); s.sizeTo = 1.75; s.glowTo = 1.9; yield* rest(0.5); yield* go(-6, 0, 78, 5); yield* push(0, 1); s.sizeTo = 0.85; s.glowTo = 1; yield* rest(0.4); yield* go(-60, 14, 26, 3.5); s.bar.on = true; yield* rest(0.8, 0.4);
    // 9. It does not try any more. It comes and leans on you, and taps.
    dim(0.22); yield* go(-7, 3, 15, 8); if (s.first >= 0) s.leaning = true; const taps = times(G.api.store), mine = lean(taps[taps.length - 1] + 0.9); mine.next(); // the same tapping the player did in BIT, to the last tap. Nobody mentions it.
    for (let i = 0, t = 0, r = { done: false }; !r.done;) { if (i < taps.length && t >= taps[i]) { i++; tap(G.api, { vol: 0.6, dull: 0.25, pan: -0.15 }); mem.ring = Math.max(mem.ring, 0.16); s.glow = 1.9; } const dt = yield; t += dt; r = mine.next(dt); }
    s.blocked++; dim(0.12); yield* lean(1.8); dim(0); s.fadeRate = 0.45; yield* lean(5.2);
    s.state = 'out'; s.bulge = 0; s.life = 0; G.sfx('smallout'); note(330, 0.03, 1.2);
  }
  function* lean(secs) { let t = 0; while (t < secs) { s.tx = u(-4); s.ty = u(3); s.sp = u(20); s.bulge = 0.16 * Math.min(1, s.life * 5); t += yield; } }
  function* follow(dx, dy) { // travel with the next ordinary light that is allowed
    let b = null, t = 0; while (!b && t < 6) { for (const q of line.beats) if (q.state === 'in' && q.want && q.T - line.conv > 0.9 && q.T - line.conv < 2.6) b = q; s.tx = u(-95); s.ty = u(22); s.sp = u(90); t += yield; }
    if (!b) return; s.sync = true; t = 0;
    while (b.state !== 'done' && t < 20 && !stuck()) { const x = Math.min(0, -G.reach * (b.T - line.conv) / line.travel); s.tx = x + u(dx); s.ty = u(dy); s.sp = u(330); t += yield; }
    s.sync = false;
  }
  const stuck = () => { for (const b of line.beats) if (b.state === 'press' && b.pt > 1.4) return true; return false; }; // nobody is working the gate: it stops waiting its turn
  const story = lifeStory(); story.next(); let calm = 0;
  s.wait = () => +(s.state === 'free' ? Math.max(0, s.freedAt - s.first) : s.hes).toFixed(1);
  s.step = (dt) => {
    if (s.state === 'out') { s.bar.a = Math.max(0, s.bar.a - dt * 0.35); s.bar.y += dt * u(5); return; }
    if (s.state === 'free') { s.after += dt; const t = s.after, far = Math.min(G.reach * 0.62, u(330));
      if (t < 3.4) { s.tx = far; s.ty = u(-26); s.sp = u(135); } else if (t < 4.2) { s.sp = 0; } else if (t < 6.1) { s.tx = far - u(30); s.ty = u(-22); s.sp = u(30); s.glowTo = 2; if (!s.looked) { s.looked = true; note(784, 0.035, 0.9); } } else { s.glowTo = 0.8; s.tx = G.reach * 1.3; s.ty = u(-70); s.sp = u(165); if (t > 7.2) s.life = Math.max(0, s.life - dt * 0.42); if (s.life <= 0) s.gone = true; }
      s.bar.a = Math.max(0, s.bar.a - dt * 0.22); s.bar.y += dt * u(14); s.bar.rot += dt * 0.5; }
    else {
      const busy = G.busy(), isOpen = mem.open > 0.5; s.wants = isOpen && !busy && (s.x > -u(230)); calm = busy ? 0.25 : Math.max(0, calm - dt);
      // Honest count of doubt: the gate held or half open for it, or the pointer moving about close to it.
      if (s.first >= 0) { const c = G.D.toScreen(s.x, s.y), hover = G.now() - G.ptr.moved < 0.5 && Math.hypot(G.ptr.x - c.x, G.ptr.y - c.y) < u(62); if ((mem.open > 0.08 && !busy) || hover) s.hes += dt; }
      if (s.wants) { s.bulge = 0; s.tx = s.y > u(9) || s.y < -u(9) ? -u(12) : u(30); s.ty = 0; s.sp = u(60 + 170 * s.life); if (s.x > -u(1)) { s.state = 'free'; s.after = 0; s.freedAt = Math.max(mem.pressAt, s.first < 0 ? G.now() : s.first); if (s.first < 0) s.first = s.freedAt; s.life = Math.max(s.life, 0.55); s.glowTo = 1.2; s.sizeTo = 1; s.bar.on = false; s.wants = false; G.sfx('smallfree'); } }
      else if ((busy || calm > 0) && !stuck() && !s.sync && s.x > -u(90) && Math.abs(s.y) < u(20) && !s.leaning && s.bulge === 0) { s.tx = Math.min(s.x, -u(34)); s.ty = u(28); s.sp = u(70 + 90 * s.life); } // it makes way for the ones that are allowed
      else story.next(dt);
      if (s.lifeTo !== undefined) s.life += (s.lifeTo - s.life) * (1 - Math.exp(-dt * (s.fadeRate || 0.9)));
    }
    if (s.state === 'out') return;
    if (s.glowTo) s.glow += (s.glowTo - s.glow) * (1 - Math.exp(-dt * 3)); else s.glow += (1 - s.glow) * (1 - Math.exp(-dt * 3)); if (s.sizeTo) s.size += (s.sizeTo - s.size) * (1 - Math.exp(-dt * 3));
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy) || 1, v = Math.min(s.sp, d * 7), e = 1 - Math.exp(-dt * 9); s.vx += (dx / d * v - s.vx) * e; s.vy += (dy / d * v - s.vy) * e; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.state === 'alive' && s.x > -u(3) && !s.wants) { s.x = -u(3); s.vx = Math.min(0, s.vx); }
    if (s.bar.on) { const q = 1 - Math.exp(-dt * (s.vx > 0 ? 20 : 8)); if (s.carry === false) { s.bar.x += (s.x - s.bar.x) * q; s.bar.y += (s.y - s.bar.y) * q; if (Math.hypot(s.x - s.bar.x, s.y - s.bar.y) < u(2)) s.carry = true; } else { s.bar.x = s.x; s.bar.y = s.y; } s.bar.rot = 0; } else s.carry = false;   // the mark is fixed in front of it, like all the others, until it is put down
    s.tt += dt; if (s.tt > 0.03) { s.tt = 0; s.tail[s.ti * 2] = s.x; s.tail[s.ti * 2 + 1] = s.y; s.ti = (s.ti + 1) % 24; }
  };
  s.rescale = (q) => { for (const o of [s, s.bar]) { o.x *= q; o.y *= q; } s.tail.fill(s.x); };
  for (let i = 0; i < 24; i++) s.tail[i * 2] = s.x; return s;
}
