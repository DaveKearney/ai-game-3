// HOLD, part 'marks'. Under the line it is dark and very big. Somebody has scratched the same few beats, over and over. They are store.hand, exactly: one stroke for each tap, as long as the wait after it, and a short one for the last.
// Slots are numbered from the run you are (empty, at the top) down to 1. The wall is drawn by one shader, so it can be as large as it likes.
import * as THREE from 'three'; import { gaps, tap } from '../rhythm.js'; import { calm } from '../calm.js'; import { createSky, shapes, clamp, mix, smooth, rnd, swimX, swimY } from './hold-sky.js';
const ACTS = 5, vec = (c) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const FRAG = `precision highp float; uniform vec2 uRes, uSlot, uHand, uCam; uniform float uDpr, uZoom, uTop, uCols, uOff, uCount, uLight, uRad, uLine, uT, uSeep, uFade; uniform vec4 uAct[${ACTS}]; uniform vec4 uChor; uniform vec2 uBeat[8]; uniform int uN; uniform vec3 uInk, uAcc, uHi;
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); } float h2(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float ns(float x, float s) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i + s), h1(i + 1. + s), f); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr; vec2 p = (px - uRes * .5) / uZoom + uCam; float below = p.y - uLine; vec3 col = vec3(0.);
    vec2 hd = (p - uHand) * uZoom; float near = uLight * exp(-dot(hd, hd) / (uRad * uRad));
    if (below > 0.) {
      vec2 q = vec2(p.x + uSlot.x * uCols * .5 - uRes.x * .5, p.y - uTop) / uSlot; vec2 cell = floor(q), f = q - cell; float id = cell.y * uCols + cell.x - uOff;
      if (cell.y >= 0. && cell.x >= 0. && cell.x < uCols && id > .5 && id < uCount) {
        float depth = id / uCount, a = h1(id), b = h1(id + 77.7); float u = (f.x - .1 - (a - .5) * .05) / .8, y = (f.y - .5) * uSlot.y - (b - .5) * 9. - (u - .5) * (a - .5) * 9.;
        float lit = 0., mark = 0.; for (int i = 0; i < 8; i++) { if (i >= uN) break; vec2 s = uBeat[i]; float fi = float(i), yy = y - (h1(id * 3.1 + fi) - .5) * 5. - (ns(u * 13., id + fi) - .5) * 2.6, dx = max(s.x - u, u - s.y) * uSlot.x * .8;
          float hw = mix(1.05, .6, depth) * (.6 + .7 * ns(u * 40., id * 2. + fi)), w = max(hw, .5 / uZoom), aa = .75 / uZoom, gain = min(1., hw / w * 1.25) * mix(1.7, 1., clamp((uZoom - .3) / .5, 0., 1.));
          float m = (1. - smoothstep(w - aa * .5, w + aa, abs(yy))) * (1. - smoothstep(-1., 1.5, dx)) * gain; float yy2 = yy - 2.6 - 1.6 * sin(u * 9. + id); m += .4 * (1. - smoothstep(.3, .3 + aa, abs(yy2))) * (1. - smoothstep(-8., -2., dx)) * step(.35, h1(id * 7. + fi)) * step(.5, uZoom);
          float grain = mix(1., .45 + .75 * h2(floor(p * 1.4) + id), .5 + .4 * depth); m *= grain; mark += m; float on = 0.;
          for (int k = 0; k < ${ACTS}; k++) { float hit = step(abs(uAct[k].x - id), .4), dt = uAct[k].y - s.x; on = max(on, hit * uAct[k].z * step(0., dt) * exp(-max(0., dt) * uAct[k].w)); }
          float cd = length((p - uCam) * vec2(uZoom)); float cr = uChor.y * smoothstep(uChor.z, uChor.z * .55, cd), dc = uChor.x - s.x; on = max(on, cr * (.34 + .9 * step(0., dc) * exp(-max(0., dc) * uChor.w)) * mix(.75, .35, depth));
          float soft = exp(-max(0., abs(yy)) / 7.) * (1. - smoothstep(-2., 9., dx)); lit += on * (m * 1.25 + soft * .3 * step(.5, uZoom)); }
        float see = near * mix(.85, .4, depth) + uSeep * exp(-below / 120.) * .5; col += mix(uAcc, uInk, .25 + .55 * depth) * mark * see + mix(uHi, uAcc, smoothstep(.0, .6, depth)) * lit;
      }
      col += uInk * near * (.05 + .13 * step(.985, h2(floor(p * .7)))) * step(.5, uZoom); }
    float ln = exp(-abs(below) * uZoom * 1.1); col += uAcc * ln * (.34 + .5 * near) * (.75 + .25 * ns(p.x * .02, uT * .3)) * smoothstep(0., .12, px.x / uRes.x) * smoothstep(1., .88, px.x / uRes.x);
    col += uAcc * uSeep * .16 * exp(-abs(below) / 26.) * step(0., below);
    gl_FragColor = vec4(col * uFade, 1.); }`;
export default function marks(api) {
  const { store, look, audio } = api, hand = gaps(store), TAPS = hand.length + 1, tail = 0.4 * Math.min(...hand, 600), sum = hand.reduce((a, b) => a + b, tail), COUNT = store.run || 4117, sky = createSky(api, 2600), quick = api.speed || 1;
  let done, over = false, t = 0, cam = 0, vel = 0, seen = 0, own = 0, light = 0, G = null, under = false, chorus = -1, cbeat = 99, cround = 0, cwait = 0, fade = 0, drag = null, moved = false, hot = -1, dwell = 0, seepBeat = -1, seepWait = 2.4, seep = 0, lastPlay = -9, played = 0, drone = null, adrift = false;
  const H = { x: api.w / 2 + 60, y: api.h * 0.55, on: false, touch: false, key: false, vx: 0 }, acts = [], ids = new Set(), stars = [], starts = []; let at = 0, zoomTo = 0.3; [...hand, tail].forEach((ms) => { starts.push(at / sum); at += ms; });
  const u = { uRes: { value: new THREE.Vector2() }, uSlot: { value: new THREE.Vector2(200, 54) }, uHand: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uZoom: { value: 1 }, uTop: { value: 0 }, uCols: { value: 1 }, uOff: { value: 0 }, uCount: { value: COUNT }, uLight: { value: 0 }, uRad: { value: 130 }, uLine: { value: 0 }, uT: { value: 0 }, uSeep: { value: 0 }, uFade: { value: 0 },
    uAct: { value: Array.from({ length: ACTS }, () => new THREE.Vector4(-9, 0, 0, 1)) }, uChor: { value: new THREE.Vector4(0, 0, 1, 3) }, uBeat: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector2(starts[i] ?? 0, (starts[i] ?? 0) + (hand[i] * 0.7 || tail) / sum)) }, uN: { value: TAPS }, uInk: { value: vec(look.ink) }, uAcc: { value: vec(look.accent) }, uHi: { value: vec(look.hi) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; quad.renderOrder = -1; sky.scene.add(quad);
  // what is left of the first part, still lit above the line
  const S = shapes(store), kept = (store.results['hold:keep'] || store.results.hold)?.kept || ['my initials', 'the first light', 'the word Good'];
  function layout() {
    const w = api.w, h = api.h, vis = Math.max(2, Math.floor(w / 212)), cw = w / vis, rh = api.small ? 50 : 54, cols = Math.round(Math.sqrt(COUNT * rh / cw * w / h) / 2) * 2 + 1 + (vis % 2 ? 0 : 1); // the middle of the wall falls between slots or on one, to suit the screen
    const mid = Math.floor(cols / 2) - (vis % 2 ? 0 : 1), line = h * 0.74; G = { w, h, cw, rh, cols, off: mid, line, top: line + (api.small ? 44 : 50), rows: Math.ceil((COUNT + mid) / cols) }; G.max = G.top + G.rows * rh - h * 0.6;
    u.uSlot.value.set(cw, rh); u.uCols.value = cols; u.uOff.value = mid; u.uTop.value = G.top; u.uLine.value = line; u.uRad.value = api.small ? 105 : clamp(h * 0.17, 115, 170);
    stars.length = 0; const P = Math.min(w / 62, h / 40, 15) * (api.small ? 1.3 : 1); kept.forEach((id, k) => { const s = S[id]; if (!s) return; for (const [c, r, big, group] of s.cells) stars.push({ x: w * (k + 1) / (kept.length + 1) + c * P, y: h * (0.4 + (k % 2) * 0.08) + r * P, r: P * 0.2 * Math.max(0.7, big), a: s.dull ? 0.4 : 0.8, rhythm: id === 'my initials', group, big }); });
    for (let i = 0; i < 260; i++) stars.push({ x: rnd(i, 1) * w, y: h * (0.15 + rnd(i, 2) * 0.55), r: 1.3, a: 0.16 + rnd(i, 3) * 0.2, big: 0 });
  }
  // slot under a point of the wall: its number (COUNT = the empty one, yours), or 0
  function slot(x, y) { const c = Math.floor((x + G.cw * G.cols / 2 - G.w / 2) / G.cw), qy = (y - G.top) / G.rh, r = Math.floor(qy); if (r < 0 || c < 0 || c >= G.cols) return -1; const id = r * G.cols + c - G.off; return id >= 0 && id < COUNT ? id : -1; }
  function play(id, x) {
    if (id === 0) { acts.push({ id, t: 0, beat: 99, s: 1, x, quiet: true }); audio.tone({ freq: 55, dur: 0.1, vol: 0.05, release: 0.8, hall: 0.5 }); if (acts.length > ACTS) acts.shift(); return; }
    const old = acts.findIndex((a) => a.id === id); if (old >= 0) { if (acts[old].t < sum) return; acts.splice(old, 1); } if (acts.length >= ACTS) acts.shift(); for (const a of acts) a.duck = Math.min(a.duck ?? 1, 0.35);
    acts.push({ id, t: 0, beat: 0, s: 1, x, pan: clamp(x / G.w * 2 - 1, -0.7, 0.7), depth: id / COUNT }); ids.add(id); played++; lastPlay = t;
  }
  const press = (e) => { H.x = e.x; H.y = e.y; H.on = true; H.key = false; H.touch = !!e.touch; };
  api.on('down', (e) => { if (chorus >= 0) return; press(e); drag = { y: e.y, y0: e.y, t }; vel = 0; dwell = 1; }); api.on('move', (e) => { if (e.touch && !drag) return; press(e); if (drag && chorus < 0) { const dy = drag.y - e.y; if (Math.abs(e.y - drag.y0) > 5) moved = true; cam += dy; vel = mix(vel, dy * 60, 0.35); drag.y = e.y; if (Math.abs(dy) > 0.5) own = 3; } }); api.on('up', (e) => { drag = null; if (e.touch || e.lost) H.on = false; });
  const wheel = (e) => { if (chorus < 0) { vel += clamp(e.deltaY, -160, 160) * 4.2; own = 3; } }; addEventListener('wheel', wheel, { passive: true });
  api.on('key', (e) => { if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', ' ', 's', 'w', 'a', 'd'].includes(e.key) && !H.key) { H.key = true; H.on = true; H.touch = false; if (!moved) H.x = api.w / 2; } if (e.key === ' ') { hot = -1; dwell = 1; } });
  const has = (...k) => k.some((x) => api.held.has(x));
  function finish() { if (over) return; over = true; done({ fx: {}, touched: ids.size, deepest: COUNT - Math.max(0, ...ids) }); }
  function sing(dt) { // all of them
    chorus += dt; const dark = 1.4, rounds = sum > 3200 ? 2 : 3, span = (sum / 1000 + 0.55) * (rounds - 0.75), zt = smooth(dark, dark + span, chorus); u.uZoom.value = mix(1, zoomTo, zt); if (chorus < dark) return; const all = u.uChor.value; all.z = mix(80, Math.hypot(G.w, G.h) * 0.62, smooth(dark, dark + span * 0.9, chorus)); cwait -= dt; const fast = Math.min(...hand) < 340; all.w = fast ? 1.2 : 3.4;
    if (cround <= rounds && cwait <= 0) { cbeat++; if (cbeat >= TAPS || cbeat < 0) { cbeat = -1; cround++; cwait = 0.55; } if (cbeat < 0 && cround === 1 && all.y === 0) { cbeat = 0; cwait = 0; }
      if (cbeat >= 0 && cround <= rounds) { const lastOne = cround === rounds && cbeat === TAPS - 1; if (lastOne) { cround = 9; all.y = Math.min(all.y, 0.999); cwait = 99; } else { cwait = Math.max(cwait, -0.05) + (hand[cbeat] ?? tail) / 1000; all.x = starts[cbeat]; all.y = Math.max(all.y, 0.5 + 0.17 * (cround + 3 - rounds)); const v = 0.35 + 0.25 * cround; for (let i = 0; i < 3 + cround; i++) tap(api, { dull: i ? 0.25 + rnd(i, 4) * 0.7 : 0.2, vol: v * 0.55, pan: (rnd(i, 9) - 0.5) * 1.5, when: i ? rnd(i, 6 + cbeat) * 0.05 : 0 }); } } }
    if (all.y > 0) all.x += dt * 1000 / sum; if (cround === 9) { all.y *= Math.exp(-dt * 5); if (all.y < 0.004) all.y = 0; over || (cwait -= dt) < 97.2 && finish(); }   // the last beat never comes
  }
  return {
    start: () => new Promise((r) => { done = r; layout(); api.setView(sky); audio.amb?.('void', 0.4); }),
    solve() { finish(); }, resize() { layout(); }, peek: () => ({ t, cam, played, chorus, cround, max: G.max, cols: G.cols, rows: G.rows, acts: acts.map((a) => COUNT - a.id) }),
    destroy() { over = true; removeEventListener('wheel', wheel); drone?.stop?.(); api.setView(null); quad.geometry.dispose(); mat.dispose(); sky.dispose(); },
    update(dt) {
      if (over || !G) return; t += dt; fade = Math.min(1, fade + dt / 1.4); const singing = chorus >= 0;
      if (!singing) {
        let push = 0; if (H.key) { push = (has('ArrowDown', 's') ? 1 : 0) - (has('ArrowUp', 'w') ? 1 : 0); const sx = (has('ArrowRight', 'd') ? 1 : 0) - (has('ArrowLeft', 'a') ? 1 : 0); H.vx = mix(H.vx, sx * 620, 1 - Math.exp(-dt * 12)); H.x = clamp(H.x + H.vx * dt, 10, G.w - 10); const want = under ? G.h * 0.52 : G.h * 0.66; H.y += (want - H.y) * (1 - Math.exp(-dt * 4)); }
        else if (H.on && !H.touch && !drag) { push = smooth(G.h * 0.8, G.h * 0.98, H.y) - (cam > 0 ? smooth(G.h * 0.16, G.h * 0.03, H.y) : 0); push *= 0.7; }
        if (push) own = 1.5; own = Math.max(0, own - dt); if (!drag) { const base = push * 560; vel += (base - vel) * (1 - Math.exp(-dt * (push ? 5 : 2.6))); const lazy = own <= 0 && (cam < G.top - G.h * 0.35 ? smooth(8, 13, t) * 34 : (adrift ? 34 : smooth(9, 14, t - lastPlay) * 30)); cam += (vel + lazy) * dt; }   // if you will not go down, it comes up to meet you
        if (cam < 0) { cam *= Math.exp(-dt * 10); if (vel < 0) vel = 0; } if (cam > G.max) { cam = G.max; vel = Math.min(vel, 0); }
        const y = H.y + cam; if (!under && cam > G.h * 0.16) { under = true; audio.sfx('hold:under', { vol: 1.4 }); drone = audio.tone({ freq: 55, vol: 0.035, attack: 4, release: 3, hall: 0.4 }); }
        adrift = !H.on && own <= 0 && (played ? t - lastPlay > 1 : t > 13) ? true : adrift && !H.on && own <= 0; const id = H.on || adrift ? slot(H.x, y) : -1; if (id !== hot) { hot = id; dwell = 0; } else dwell += dt; if (hot >= 0 && dwell > 0.09 && dwell < 9 && Math.abs(vel) < 900 && y > G.line) { if (played === 0 || t - lastPlay > 0.16) { dwell = 10; play(hot, H.x); } }
        const deep = cam > G.h * 1.6; if ((played >= 9 && deep && t > 38 && t - lastPlay > sum / 1000 * 0.9) || (cam > G.max - 2 && t > 16 && t - lastPlay > sum / 1000 + 2.4) /* the bottom of it: there is no more to find */ || (t > 60 && played >= 3) || t > 80) { zoomTo = calm(api) ? 0.6 : 0.3; chorus = 0; cbeat = 98; cround = 0; cwait = 0; drone?.stop?.(); }
      } else { sing(dt); if (over) return; }
      light += ((singing ? 0 : H.on || adrift || !under ? 1 : 0.35) - light) * (1 - Math.exp(-dt * (singing ? 5 : 4)));
      for (let i = acts.length - 1; i >= 0; i--) { const a = acts[i]; a.t += dt * 1000; if (!a.quiet) while (a.beat < TAPS && a.t >= starts[a.beat] * sum) { if (!singing) tap(api, { dull: a.depth, vol: a.duck ?? 1, pan: a.pan }); a.beat++; } if (a.t > sum + 900) a.s -= dt * 1.1; if (singing) a.s -= dt * 2.5; if (a.s <= 0) acts.splice(i, 1); }
      // before you go down, something keeps time under the line
      seep = Math.max(0, seep - dt * 2.4); if (!under && !singing) { seepWait -= dt; if (seepWait <= 0) { seepBeat++; if (seepBeat >= TAPS) { seepBeat = -1; seepWait = 2.6; } else { seepWait = Math.max(seepWait, -0.05) + (hand[seepBeat] ?? tail) / 1000; seep = 1; tap(api, { dull: 0.8, vol: 0.4 * smooth(1, 6, t) }); } } }
    },
    draw(ctx, w, h) {
      if (!G) return; u.uRes.value.set(w, h); u.uDpr.value = api.stage.dpr; u.uCam.value.set(w / 2, cam + h / 2); u.uHand.value.set(H.x, H.y + cam); u.uLight.value = light; u.uT.value = t; u.uSeep.value = seep * smooth(1, 6, t); u.uFade.value = fade;
      for (let i = 0; i < ACTS; i++) { const a = acts[i], v = u.uAct.value[i]; if (a && !a.quiet) v.set(a.id, a.t / sum, clamp(a.s) * (a.t < sum ? 1 : clamp(1 - (a.t - sum) / 900)), sum / 520); else v.set(-9, 0, 0, 1); }
      sky.begin(); if (cam < h && chorus < 0) for (const s of stars) { const x = s.x + swimX(s.x, s.y, t), y = s.y + swimY(s.x, s.y, t) - cam; if (y > -40) sky.put(x, y, s.r, s.a * fade * smooth(h * 0.9, h * 0.3, cam) * (s.big ? 0.85 : 0.8 + 0.2 * Math.sin(t + s.x)), s.big ? 1.3 : 0.2, s.big ? 0.55 : 0); }
      if (H.on && chorus < 0) sky.put(H.x, H.y, 2.6, 0.75 * fade, 1.4, 0.5); sky.end();
      ctx.font = `400 ${api.small ? 11 : 12}px "Epoch Mono", monospace`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = look.accent;
      if (chorus < 0) for (const a of acts) { const r = Math.floor((a.id + G.off) / G.cols), c = (a.id + G.off) % G.cols, x = (c - G.cols / 2) * G.cw + G.w / 2 + G.cw * 0.1, y = G.top + (r + 0.5) * G.rh - cam - 17; ctx.globalAlpha = clamp(a.quiet ? Math.min(a.t / 400, a.s) : a.s) * mix(0.8, 0.45, a.id / COUNT) * smooth(0, 200, a.t); ctx.fillText(String(COUNT - a.id).padStart(4, '0'), x, y); }
      if (chorus < 0 && cam < h * 0.3) { const y = h - (api.small ? 52 : 44) + 5 * seep, a = smooth(2.5, 5, t) * (1 - smooth(h * 0.05, h * 0.25, cam)) * (0.45 + 0.5 * seep), s = 9; ctx.strokeStyle = look.accent; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; for (let i = 0; i < 2; i++) { ctx.globalAlpha = a * (i ? 0.45 : 1); ctx.beginPath(); ctx.moveTo(w / 2 - s, y + i * 9); ctx.lineTo(w / 2, y + s * 0.7 + i * 9); ctx.lineTo(w / 2 + s, y + i * 9); ctx.stroke(); } }   // there is more, further down
      ctx.globalAlpha = 1;
    },
  };
}
