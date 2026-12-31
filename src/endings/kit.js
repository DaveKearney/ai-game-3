// What the four endings share: a clock, a picture, hands, and a way to let somebody speak. Owned by ENDINGS.
// Sounds made here use audio.tone. Names AUDIO may like to make (all are silent if missing):
//   end:lever   a heavy old switch pulled down by hand, once, close        end:sense   one of the senses stopping: a fan running down, 1.5 s, very soft
//   end:out     the last light going out: almost nothing, a filament       end:sleep   a heart stopping, as soft as somebody turning over in bed
//   end:world   a very large quiet, slow to arrive (6 s)                   end:turn    three people turning their heads at the same moment: cloth
//   end:dawn    first light: a far bird or two, a radiator (15 s)          amb 'dawn'  the same, going on
import { SPOKEN } from '../story/lines.js'; import { nameOf } from '../config.js';
export const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), step = (a, b, x) => ease(clamp((x - a) / (b - a)));
export const rng = (a = 7) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const HI = '#fffaf0', WARM = '#ffe9c4', COLD = '#c9dcea', INK = '#9aa0a8';
const sprites = new Map();
function sprite(col) { // a soft round glow, drawn once
  let c = sprites.get(col); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); x.fillStyle = col; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i <= 12; i++) { const r = i / 12; g.addColorStop(r, `rgba(0,0,0,${(Math.exp(-r * r * 7) * (1 - r * r)).toFixed(4)})`); } x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, 128, 128); sprites.set(col, c); return c;
}
export function glow(ctx, x, y, r, a, col = HI) { if (a <= 0.003) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(sprite(col), x - r, y - r, r * 2, r * 2); }
// The one point of light: the same light as the first screen (createPoint in games/bit.js), worked out once for the 2D canvas. b 0..1 how lit, s its radius (2.4 in BIT), col WARM = somebody else's
const stars = new Map(), D8 = Math.min(2, globalThis.devicePixelRatio || 1);
function star(s, warm) {
  const key = s + '|' + warm; let c = stars.get(key); if (c) return c; const R = 150, n = Math.round(R * 2 * D8), im = new ImageData(n, n), d = im.data, bone = [1, 0.975, 0.93], wm = [1, 0.72, 0.42], deep = [0.95, 0.44, 0.2], w = warm ? 0.75 : 0, halo = 1, S = 0.8;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / D8; if (r >= R) continue; const core = 1 - ease(clamp((r - s + S) / (2 * S))), q = Math.max(0, r - s * 0.6), near = Math.exp(-q / (s * 1.15)), mid = Math.exp(-q / (s * 4.2 + 7 * halo)), far = (1 + q / (s * 3 + 15 * halo)) ** -2, k = (1 - step(R * 0.35, R, r)) ** 2; let m = 0; const o = [0, 0, 0];
    for (let j = 0; j < 3; j++) { const v = bone[j] * (core * 1.7 + near * 0.75) + lerp(bone[j] * 0.9, wm[j], w) * mid * 0.34 + lerp(bone[j] * 0.75, deep[j], w) * far * 0.17; o[j] = (1 - Math.exp(-v * 1.25)) * k; m = Math.max(m, o[j]); } if (m < 0.002) continue; for (let j = 0; j < 3; j++) d[i + j] = o[j] / m * 255; d[i + 3] = m * 255 + Math.random(); }
  c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').putImageData(im, 0, 0); stars.set(key, c); return c;
}
export function light(ctx, x, y, b, s = 2.4, col = HI) { if (b <= 0.003) return; const o = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, b); ctx.drawImage(star(s, col === WARM), x - 150, y - 150, 300, 300); ctx.globalAlpha = 1; ctx.globalCompositeOperation = o; }

const SKIP = new Set(['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);
export async function scene(api, body) {
  const { stage, audio, ui } = api, speed = api.speed || 1, g2 = stage.g2, offs = [], draws = new Set(), ticks = new Set(), tones = new Set(), held = new Set(), owner = new WeakMap(), subs = { down: new Set(), up: new Set(), move: new Set() }, live = (p) => api.live(p); let over = false, mine = null;
  const S = {
    api, speed, t: 0, x: 0.5, y: 0.5, touched: -99, get w() { return stage.w; }, get h() { return stage.h; }, get u() { return Math.min(stage.w, stage.h); }, get held() { return held.size > 0; }, live,
    wait: (s) => api.sleep(s),
    draw(f) { draws.add(f); return () => draws.delete(f); }, tick(f) { ticks.add(f); return () => ticks.delete(f); }, on(k, f) { subs[k].add(f); return () => subs[k].delete(f); },
    // carry numbers in o to new values. A later call takes a number over from an earlier one
    to(o, vals, secs = 1, curve = ease) { const from = {}, me = {}; let own = owner.get(o); if (!own) owner.set(o, own = {}); for (const k in vals) { from[k] = o[k]; own[k] = me; } let t = 0; return live(new Promise((r) => { const off = S.tick((dt) => { t += dt; const k = secs > 0 ? clamp(t / secs) : 1; for (const n in vals) if (own[n] === me) o[n] = lerp(from[n], vals[n], curve(k)); if (k >= 1) { off(); r(); } }); })); },
    until(test, secs = 1e9) { let t = 0; return live(new Promise((r) => { const off = S.tick((dt) => { t += dt; const y = test(); if (y || t >= secs) { off(); r(!!y); } }); })); },
    // a view of our own. The director is told 'black' first so that it finds its own views again afterwards
    async view(v, { secs = 1.4 } = {}) { await api.show('black'); await live(stage.fade(1, 0)); mine = v; stage.setView(v); await live(stage.fade(0, secs / speed)); },
    fade: (v, secs) => live(stage.fade(v, secs / speed)),
    // Somebody speaks, and it passes by itself. o: fx, noname, vol, pan, after (seconds)
    async line(id, { fx, noname, after = 0.5, face = true, ...o } = {}) {
      const [who, text, how = {}] = SPOKEN[id], her = who === 'epoch', pf = face ? api.head?.perf : null, mood = how.mood || 'neutral';
      if (her && pf?.cue) { const lead = pf.cue(id, { mood }); if (lead) await S.wait(lead); }
      const x = api.say(id, { fx: fx || (her ? 'epoch' : 'mic'), ...o, caption: false }), h = x.handle, dur = h?.track?.dur || 1 + text.length * 0.06; audio.duck?.(0.5);
      if (h && pf) { if (her) pf.speak?.(h, { mood, id }); else pf.listen?.(true); } if (!her) api.lab?.set?.('talk', who);
      try { await live(Promise.all([Promise.race([h?.ended ?? api.sleep(dur), api.sleep(dur + 1.2)]), ui.heard({ who, name: her || noname ? '' : nameOf(who, api.era), text, words: h?.track?.words, time: () => h?.time?.() ?? 0, dur, auto: true })])); }
      finally { x.stop(); audio.duck?.(0); if (!her) { pf?.listen?.(false); api.lab?.set?.('talk', null); } }
      if (after) await S.wait(after);
    },
    game: (text) => live(ui.game(text, { auto: true })), hint: (t) => ui.hint?.(t ?? null),
    sfx: (n, o) => audio.sfx?.(n, o || {}), amb: (n, l) => audio.amb?.(n, l),
    tone(o) { const x = audio.tone?.(o) || { stop() {}, set() {} }; if (!o.dur) tones.add(x); return x; },
    // one soft heartbeat, felt more than heard
    beat(f = 52, vol = 0.16, pan = 0) { audio.tone?.({ freq: f, dur: 0.07, vol, attack: 0.012, release: 0.12, pan, room: 0.05 }); audio.tone?.({ freq: f * 0.86, dur: 0.06, vol: vol * 0.6, attack: 0.012, release: 0.14, pan, when: 0.17, room: 0.05 }); },
    get over() { return over; },
  };
  const add = (t, k, f, o) => { t.addEventListener(k, f, o); offs.push(() => t.removeEventListener(k, f, o)); };
  const emit = (k, e) => { S.touched = S.t; for (const f of [...subs[k]]) f(e); };
  const at = (e) => { S.x = e.clientX / stage.w; S.y = e.clientY / stage.h; }, letGo = (id) => { if (held.delete(id) && !held.size) emit('up', {}); };
  const pe = g2.style.pointerEvents, ta = g2.style.touchAction, us = g2.style.userSelect; g2.style.pointerEvents = 'auto'; g2.style.touchAction = 'none'; g2.style.userSelect = g2.style.webkitUserSelect = 'none'; offs.push(() => { g2.style.pointerEvents = pe; g2.style.touchAction = ta; g2.style.userSelect = g2.style.webkitUserSelect = us; });
  add(g2, 'pointerdown', (e) => { if (e.button > 0) return; g2.setPointerCapture?.(e.pointerId); at(e); held.add('p' + e.pointerId); emit('down', { px: e.clientX, py: e.clientY }); }); add(g2, 'pointermove', (e) => { at(e); emit('move', {}); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) add(g2, k, (e) => letGo('p' + e.pointerId)); add(g2, 'contextmenu', (e) => e.preventDefault());
  add(window, 'keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || SKIP.has(e.key) || /^F\d/.test(e.key) || /^(INPUT|TEXTAREA|BUTTON)$/.test(e.target?.tagName || '')) return; if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); held.add('k' + e.code); emit('down', { key: e.key }); });
  add(window, 'keyup', (e) => letGo('k' + e.code)); add(window, 'blur', () => { if (held.size) { held.clear(); emit('up', {}); } });
  offs.push(stage.onUpdate((dt0) => { const dt = dt0 * speed, c = stage.ctx; S.t += dt; for (const f of [...ticks]) f(dt, S.t); c.clearRect(0, 0, stage.w, stage.h); for (const f of draws) { c.save(); f(c, stage.w, stage.h, S.t, dt); c.restore(); } }));
  try { await body(S); await live(stage.fade(1, 1.6 / speed)); } // black before the picture is taken away
  finally { over = true; for (const f of offs) f(); stage.ctx.clearRect(0, 0, stage.w, stage.h); for (const x of tones) x.stop?.(); api.silence?.(); ui.hint?.(null); if (mine) { if (stage.view === mine) stage.setView(null); mine.dispose?.(); } S.dispose?.(); }
}
