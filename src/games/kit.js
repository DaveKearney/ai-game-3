// Runs one mini game. Used by the director and by every game's dev page. Owned by the lead.
import { ERAS, nameOf } from '../config.js'; import { SPOKEN } from '../story/lines.js'; import { feelings } from '../mind.js';
// A game module: export default (api) => ({ start(opts) -> Promise<result>, update(dt,t), draw?(ctx,w,h), resize?(w,h), destroy(), solve(how?) })
export function makeApi({ stage, audio, ui, voice, store, era, speed = 1 }) {
  const live = new Set();
  return { stage, ctx: stage.ctx, audio, ui, store, era, speed, look: ERAS[era], get w() { return stage.w; }, get h() { return stage.h; }, get t() { return stage.t; }, get small() { return Math.min(stage.w, stage.h) < 520; }, get feel() { return feelings(store); },
    setView: (v) => stage.setView(v), hint: (text) => ui?.hint?.(text ?? null), mind: (text, o) => ui?.mind?.(text, { auto: true, ...o }), game: (text, o) => ui?.game?.(text, { auto: true, ...o }),   // lines that pass by themselves
    // Somebody speaks (story/lines.js). Resolves when they have finished. o: fx 'wall'|'mic'|'metal'|'clear', vol 0..1, pan -1..1, caption false | (words) => string. Returns { done, handle, set({ vol, pan, clarity }), stop() }.
    say(id, o = {}) { const [who, text] = SPOKEN[id], h = voice?.play?.(id, { fx: 'mic', ...o }), x = { handle: h, set: (p) => h?.set?.(p), stop: () => { h?.stop?.(); live.delete(x); } }; live.add(x);
      const cap = o.caption === false ? null : ui?.heard?.({ who, name: who === 'epoch' ? '' : nameOf(who, era), text: typeof o.caption === 'function' ? o.caption(text) : text, words: h?.track?.words, time: () => h?.time?.() ?? 0, dur: h?.track?.dur || 2, auto: true });
      x.done = Promise.all([h?.ended ?? new Promise((r) => setTimeout(r, 400 + text.length * 55 / speed)), cap]).then(() => { live.delete(x); }); return x; },
    track: (id) => voice?.track?.(id),                       // timing of a spoken line before it is spoken: { dur, ph, words, env }
    silence() { for (const x of [...live]) x.stop(); } };
}
export function runGame(factory, { stage, audio, ui, voice, store, era, opts = {}, speed = 1, labView = null }) {
  const handlers = {}, held = new Set(); stage.g2.style.pointerEvents = 'auto'; stage.g2.style.touchAction = 'none';
  const emit = (k, e) => (handlers[k] || []).forEach((f) => f(e)), pt = (e) => ({ x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' });
  const L = [[stage.g2, 'pointerdown', (e) => { stage.g2.setPointerCapture?.(e.pointerId); audio?.unlock?.(); emit('down', pt(e)); }], [stage.g2, 'pointermove', (e) => emit('move', pt(e))], [stage.g2, 'pointerup', (e) => emit('up', pt(e))], [stage.g2, 'pointercancel', (e) => emit('up', pt(e))],
    [window, 'keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.key === 'Escape') return; if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) e.preventDefault(); held.add(e.key); emit('key', { key: e.key, code: e.code }); }], [window, 'keyup', (e) => { held.delete(e.key); emit('keyup', { key: e.key, code: e.code }); }],
    [window, 'blur', () => { for (const k of held) emit('keyup', { key: k, code: k }); held.clear(); emit('up', { x: 0, y: 0, id: -1, lost: true }); }]];
  L.forEach(([t, k, f]) => t.addEventListener(k, f));
  const api = makeApi({ stage, audio, ui, voice, store, era, speed }); Object.assign(api, { labView, held, on(k, f) { (handlers[k] ||= []).push(f); } }); for (const k of ['w', 'h', 't', 'small', 'feel']) if (!(k in api)) throw new Error('api ' + k);
  // Progress: api.road([2, 4, 3]) puts a row of small marks at the bottom of the screen, in groups, one for each thing to do. api.step() fills the next. api.road(null) takes them away. api.road(groups, n) starts with n filled.
  const road = { of: [], n: 0, k: 0, want: 0, lit: [] }; api.road = (of, n = 0) => { if (!of) road.want = 0; else Object.assign(road, { of, n, want: 1, lit: [] }); }; api.step = () => { if (road.n < road.of.reduce((a, x) => a + x, 0)) road.lit[road.n++] = 1; };
  const drawRoad = (c, w, h, dt) => { road.k += (road.want - road.k) * (1 - Math.exp(-dt * 2.5)); if (road.k < 0.01) return; const d = 15, G = 13, W = road.of.reduce((a, n) => a + (n - 1) * d, 0) + (road.of.length - 1) * (d + G), hi = api.look.hi; let x = w / 2 - W / 2, i = 0; c.save(); c.lineWidth = 1; c.fillStyle = c.strokeStyle = hi;
    for (const n of road.of) { for (let j = 0; j < n; j++, i++, x += d) { const did = i < road.n, l = road.lit[i] = (road.lit[i] || 0) * Math.exp(-dt * 1.6); if (did && l > 0.02) { c.globalAlpha = road.k * l * 0.16; c.beginPath(); c.arc(x, h - 30, 3 + 9 * l, 0, 7); c.fill(); } c.globalAlpha = road.k * (did ? 0.95 : i === road.n ? 0.85 : 0.4); c.beginPath(); c.arc(x, h - 30, did ? 2.8 + l : 2.6, 0, 7); did ? c.fill() : c.stroke(); } x += G; } c.restore(); };
  const game = factory(api); let live = true; stage.gameNow = game;
  const off = stage.onUpdate((dt, t) => { game.update?.(dt, t); stage.ctx.clearRect(0, 0, stage.w, stage.h); game.draw?.(stage.ctx, stage.w, stage.h); drawRoad(stage.ctx, stage.w, stage.h, dt); });
  const oldResize = stage.onResize; stage.onResize = (w, h) => { oldResize?.(w, h); game.resize?.(w, h); };
  const end = () => { if (!live) return; live = false; off(); L.forEach(([t, k, f]) => t.removeEventListener(k, f)); stage.onResize = oldResize; stage.g2.style.pointerEvents = 'none'; api.silence(); game.destroy?.(); stage.ctx.clearRect(0, 0, stage.w, stage.h); ui?.hint?.(null); stage.gameNow = null; };
  const done = Promise.resolve(game.start(opts)).then((r) => { end(); return r || {}; }, (e) => { end(); throw e; });
  return { game, done, skip() { end(); } };
}
