// LISTEN, first part: one line is several waves at once. Pull it apart, hear each one, push it together again.
const HALO = [[17, 0.018], [13, 0.022], [9.5, 0.028], [6.5, 0.04], [4, 0.07], [2.4, 0.13]], TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export function createRope(api, reveal) {
  const P = 240, A3 = 55, xs = new Float32Array(P + 1), rope = new Float32Array(P + 1), was = new Float32Array(P + 1);        // 55 Hz a cycle: what you see and what you hear keep the same proportions
  let waves = [], ghost = null, ghostA = 0, phase = 'in', alpha = 0, amount = 0, t = 0, idle = 0, grab = null, key = 0, glow = 0, fan = 0, fanTo = 0, fanDone = false, wake = [], over = false, waiter = null, stepped = new Set(), cue = 0;
  const mk = (cyc, amp, ph, own = 0) => ({ cyc, amp, a: 0, ph, o: 0, d: 0, to: 0, out: false, px: 0.5, own, tone: null, vol: 0, near: 0 });
  const unit = () => Math.min(api.h * 0.105, api.w * 0.2), mid = () => api.h * 0.46, wave = (w, u) => w.amp * w.a * Math.sin(TAU * (w.cyc * (u - t * 0.045)) + w.ph);
  const until = (name) => new Promise((r) => { waiter = [name, r]; }), tell = (name) => { if (waiter?.[0] === name) { const r = waiter[1]; waiter = null; r(); } };
  const inside = () => waves.filter((w) => !w.out), outside = () => waves.filter((w) => w.out), limit = () => api.h * 0.11;
  function choose(dy) { const q = inside().sort((a, b) => a.cyc - b.cyc); return q.length > 1 ? (dy < 0 ? q[q.length - 1] : q[0]) : null; }
  function take(w, x) { w.px = x; w.hold = true; api.audio.sfx('listen:pull', { pan: x * 1.4 - 0.7, semi: Math.log2(w.cyc / 5) * 12 }); }
  function settle(w) {
    w.hold = false; const far = Math.abs(w.d) > limit() * 0.8;
    if (!w.out && far) { w.out = true; w.to = clamp(w.d, -mid() + api.h * 0.12, api.h * 0.27); const min = limit() * 1.25; if (Math.abs(w.to) < min) w.to = min * Math.sign(w.d); for (const v of outside()) if (v !== w && Math.abs(v.to - w.to) < limit()) w.to += (w.to > v.to ? 1 : -1) * limit() * 0.75; api.audio.sfx('listen:out', { pan: w.px * 1.4 - 0.7 }); idle = 0; if (!stepped.has(w)) { stepped.add(w); api.step(); } if (inside().length === 1) tell('apart'); }
    else if (w.out && !far) join(w); else if (w.out) w.to = clamp(w.d, -mid() + api.h * 0.12, api.h * 0.27); else w.to = 0;
  }
  function join(w) { w.out = false; w.hold = false; w.to = 0; idle = 0; api.audio.sfx('listen:join'); if (!outside().length) { glow = 1; tell('whole'); } if (grab?.w === w) grab = null; }
  const R = {
    down(p) { wake.push({ x: p.x, a: 1 }); if (over) return; if (phase === 'fan') { grab = { fan: true, y: p.y, f: fan }; return; } const y = p.y - mid(); let best = null, d = 74; for (const w of outside()) { const q = Math.abs(w.d - y); if (q < d) { d = q; best = w; } } if (!best && Math.abs(y) < unit() * 2.1 + 40 && phase === 'pull') { grab = { y: p.y, x: p.x / api.w }; return; } if (best) { grab = { w: best, y: p.y - best.d }; take(best, p.x / api.w); } },
    move(p) { for (const w of outside()) w.near = Math.abs(p.y - mid() - w.d) < 50 ? 1 : 0; if (!grab) return; if (grab.fan) { fanTo = clamp(grab.f + Math.abs(p.y - grab.y) / (api.h * 0.3)); return; } const dy = p.y - grab.y; if (!grab.w) { if (Math.abs(dy) < 5) return; const w = choose(dy); if (!w) return; grab.w = w; take(w, grab.x); } const w = grab.w; w.d = dy; w.px += (p.x / api.w - w.px) * 0.2; idle = 0; if (w.out && phase === 'join' && Math.abs(dy) < api.h * 0.03) join(w); },
    up() { if (grab?.w) settle(grab.w); grab = null; },
    key(k) { const dir = k === 'ArrowUp' || k === 'w' ? -1 : k === 'ArrowDown' || k === 's' ? 1 : k === ' ' || k === 'Enter' ? 2 : 0; if (!dir) return; key = dir; idle = 0; if (over) return; if (phase === 'pull') { const w = choose(dir === 2 ? -1 : dir); if (w) { grab = { w, keys: true, dir: dir === 2 ? -1 : dir }; take(w, 0.5); } } else if (phase === 'join') { const w = outside()[0]; if (w) { grab = { w, keys: true, dir: -Math.sign(w.d) }; take(w, 0.5); } } else grab = { fan: true, keys: true }; },
    keyup() { key = 0; if (grab?.keys) { if (grab.w) settle(grab.w); grab = null; } },
    async run() {
      waves = [mk(2, 0.85, 0.4), mk(9, 0.42, 1.1)]; await api.pause(2.6); phase = 'pull'; api.hint('Drag the line up or down, to pull a wave out of it.'); await until('apart');
      api.hint(null); ghost = waves.map((w) => ({ ...w, a: 1 })); await api.pause(2.4); phase = 'join'; idle = 0; api.hint('Now drag it back into the line.'); await until('whole'); api.hint(null); api.step(); stepped.clear(); phase = 'rest'; await api.pause(2.4); ghost = null;
      waves.push(mk(5, 0.55, 2.2)); waves[1].amp = 0.3; await api.pause(1.8); phase = 'pull'; idle = 0; api.hint('Three waves in this one. Pull two of them out.'); await until('apart'); api.hint(null); phase = 'rest'; await api.pause(2.6);
      for (const w of waves) { w.out = false; w.to = 0; } await api.pause(1.4); const n = 23; let k = 0; for (let i = 0; i < n; i++) { const own = i / (n - 1); const w = waves[k] && [2, 9, 15][k] === i ? waves[k++] : mk(1.3 + i * 0.83 + (i % 3) * 0.21, 0.5 / (1 + i * 0.13) * (0.55 + 0.45 * ((i * 7) % 5) / 4), i * 2.4); w.own = own; w.keep = true; if (!waves.includes(w)) waves.push(w); }
      waves.sort((a, b) => a.own - b.own); await api.pause(1.6); phase = 'fan'; idle = 0; api.hint('Drag up or down, to pull them all apart.'); await until('fan'); api.hint(null); api.step(); await api.pause(1.6);
    },
    update(dt) {
      t += dt; idle += dt; amount = Math.min(1, amount + dt / 2.4); alpha += ((over ? 0 : 1) - alpha) * (1 - Math.exp(-dt * (over ? 1.6 : 2))); glow *= Math.exp(-dt * 1.5); ghostA += ((ghost && phase === 'join' ? 1 : 0) - ghostA) * (1 - Math.exp(-dt * 3));
      if (grab?.keys && grab.w) { grab.w.d += grab.dir * dt * api.h * 0.42; if (!grab.w.out && Math.abs(grab.w.d) > api.h * 0.23) { settle(grab.w); grab = null; } else if (grab.w.out && Math.abs(grab.w.d) < api.h * 0.03) join(grab.w); }
      const lone = !grab && idle > 6 && phase === 'pull', tug = lone ? sm(Math.sin(((idle - 6) % 4.5) / 4.5 * Math.PI) * 1.2) : 0, helper = lone ? choose(-1) : null; if (helper && idle > 32) { helper.d = -limit() * 1.3; helper.px = 0.5; settle(helper); } if (phase === 'join' && !grab && idle > 26) { const w = outside()[0]; if (w) join(w); }
      for (const w of waves) { w.a += (1 - w.a) * (1 - Math.exp(-dt * 1.7)); if (!w.hold) { const to = w === helper ? -tug * limit() * 0.55 : w.to; w.d += (to - w.d) * (1 - Math.exp(-dt * 9)); if (w === helper) w.px = 0.5; } const o = w.out ? 1 : clamp(Math.abs(w.d) / limit()); w.o += (o - w.o) * (1 - Math.exp(-dt * 16));
        const many = waves.length > 4, solo = waves.some((v) => v.hold); w.vol = over || phase === 'in' && t < 1 ? 0 : many ? (0.05 / Math.sqrt(waves.length)) * w.amp * 2 * (1 - fan * 0.5) : w.hold || w.near && w.out ? 0.15 : solo ? 0.018 : 0.045; if (!w.tone && w.vol > 0) w.tone = api.audio.tone({ freq: A3 * w.cyc, vol: 0, attack: 0.3, release: 0.6, room: 0.3 }); w.tone?.set?.({ vol: w.vol * w.a / (1 + w.cyc * 0.05) }); }
      if (phase === 'fan' && !over) { if (grab?.keys) fanTo = Math.min(1, fanTo + dt * 0.75); if (!grab) { if (idle > 14) fanTo = 1; else if (fanTo < 0.6) fanTo = idle > 5 ? 0.09 * sm(Math.sin((idle - 5) * 1.6)) : fanTo * Math.exp(-dt * 4); } if (fanTo > 0.6) fanTo = Math.min(1, fanTo + dt * 0.9); const f0 = fan; fan += (fanTo - fan) * (1 - Math.exp(-dt * 10)); const n = waves.length; for (let i = 0; i < n; i++) { const at = 0.08 + 0.8 * i / n; if (f0 < at && fan >= at) api.audio.tone({ freq: A3 * waves[i].cyc, dur: 0.12, vol: 0.05, attack: 0.02, release: 0.7, room: 0.4 }); } reveal(fan); if (fan > 0.985 && !fanDone) { fanDone = true; tell('fan'); } }
      cue += (((phase === 'pull' && !outside().length || phase === 'fan' && fan < 0.3) && !grab && !over ? 1 : 0) - cue) * (1 - Math.exp(-dt * 5));
      for (const q of wake) q.a -= dt * 1.4; while (wake.length && wake[0].a <= 0) wake.shift();
    },
    leave() { over = true; for (const w of waves) { w.tone?.stop?.(); w.tone = null; w.vol = 0; } },
    stop() { R.leave(); }, get gone() { return over && alpha < 0.01; },
    draw(c, w, h, rowY) {
      if (alpha < 0.01) return; const { hi, accent, ink } = api.look, U = unit(), m = mid(), n = waves.length, many = n > 4, shown = sm(amount); c.lineJoin = c.lineCap = 'round';
      const line = (ys, col, a, wd) => { c.strokeStyle = col; c.beginPath(); for (let i = 0; i <= P; i++) c[i ? 'lineTo' : 'moveTo'](i / P * w, ys[i]); if (!many) for (const [k, q] of HALO) { c.globalAlpha = a * q; c.lineWidth = wd * k; c.stroke(); } c.globalAlpha = a; c.lineWidth = wd; c.stroke(); };
      const edge = (u) => sm(Math.min(u, 1 - u) * 7) * sm((shown * 1.5 - Math.abs(u - 0.5) * 2) * 2);
      if (ghost && ghostA > 0.01) { for (let i = 0; i <= P; i++) { let y = 0; for (const g of ghost) y += wave(g, i / P); was[i] = m + y * U * edge(i / P); } line(was, ink, ghostA * alpha * 0.8, 1.1); }
      const seps = (q, u) => { const o = q.o, g = Math.exp(-(((u - q.px) / (0.09 + 0.5 * o * o)) ** 2)); return o * (g + (1 - g) * o * o); };
      for (let i = 0; i <= P; i++) { const u = i / P; let y = 0; for (const q of waves) y += wave(q, u) * (many ? 1 : 1 - seps(q, u)); for (const k of wake) y += 0.35 * k.a * Math.sin((u * w - k.x) * 0.06 - (1 - k.a) * 18) * Math.exp(-(((u * w - k.x) / (40 + 260 * (1 - k.a))) ** 2)); rope[i] = m + y * U * edge(u); }
      if (many) { const f = sm(fan); for (const q of waves) { const y0 = rowY(q.own); for (let i = 0; i <= P; i++) { const u = i / P; xs[i] = rope[i] + (y0 + wave(q, u) * U * (1.1 - 0.95 * f) - rope[i]) * f; } line(xs, f > 0.3 ? accent : hi, alpha * (0.11 + 0.5 * f * q.amp + 0.12 * f), 1.5 - 0.4 * f); } arrows(c, w, m, U); if (f < 0.6) line(rope, hi, alpha * (1 - f / 0.6), 1.8); return; }
      arrows(c, w, m, U);
      line(rope, hi, alpha * shown * (0.9 + 0.1 * glow), 1.8 + glow * 1.6);
      for (const q of waves) if (q.o > 0.01) { for (let i = 0; i <= P; i++) { const u = i / P, s = seps(q, u); xs[i] = rope[i] + (m + q.d + wave(q, u) * U * edge(u) - rope[i]) * s; } line(xs, accent, alpha * sm(q.o * 5) * (q.hold || q.near ? 1 : 0.72), q.hold ? 2.2 : 1.6); }
    },
  };
  // which way to drag: two small arrows, moving away from the line
  function arrows(c, w, m, U) { if (cue < 0.02) return; const k = (t * 0.7) % 1; c.strokeStyle = api.look.hi; c.lineWidth = 2; c.globalAlpha = alpha * cue * Math.sin(k * Math.PI) * 0.9; for (const s of [-1, 1]) { const y = m + s * (U * 1.75 + 10 + k * 16); c.beginPath(); c.moveTo(w / 2 - 9, y - s * 7); c.lineTo(w / 2, y); c.lineTo(w / 2 + 9, y - s * 7); c.stroke(); } }
  return R;
}
