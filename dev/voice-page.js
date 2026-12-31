// Dev page for src/voice.js. window.render(port) sends every fx, at several clarities, to dev/voice-fx.mjs as raw sound; window.live() tries the real player.
import BIN from '../src/voice-data.bin'; import { LINES } from '../src/voice-data.js'; import { makeChain, FX, createVoice } from '../src/voice.js';
const TRY = { halloran: 'm_better', pask: 'q_sit', tove: 'm_first', epoch: 'a_copyask' }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.render = async (port, only) => {
  let n = 0; const send = (name, a) => fetch(`http://localhost:${port}/${name}`, { method: 'POST', mode: 'no-cors', body: new Blob([a]) });
  for (const [who, id] of Object.entries(TRY)) for (const fx of only ? [only] : Object.keys(FX)) for (const k of fx === 'wall' ? [0.12, 0, 0.25, 0.5, 0.75, 1] : fx === 'mic' || fx === 'metal' ? [0, 0.5, 1] : [1]) {
    if ((fx === 'epoch') !== (who === 'epoch')) continue; const L = LINES[id], c = new OfflineAudioContext(2, Math.round((L.dur + 0.7) * 24000), 24000), b = await c.decodeAudioData(BIN.slice(L.at, L.at + L.n).buffer), s = c.createBufferSource(); s.buffer = b;
    const ch = makeChain(c, fx, c.destination, { clarity: k }); s.connect(ch.input); s.start(0.1); const o = await c.startRendering(), l = o.getChannelData(0), r = o.getChannelData(1), m = new Float32Array(l.length); for (let i = 0; i < m.length; i++) m[i] = (l[i] + r[i]) / 2; await send(`${id}~${fx}~${k}`, m); ch.end(); n++;
  } return n;
};
window.live = async () => {
  const out = {}, ctx = new AudioContext(), bus = ctx.createGain(); bus.connect(ctx.destination); await ctx.resume(); const V = createVoice({ ctx, voiceBus: bus }), an = ctx.createAnalyser(), buf = new Float32Array(2048); bus.connect(an); const loud = () => { an.getFloatTimeDomainData(buf); return Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length); };
  const run = async (V, id, o, each) => { const t0 = performance.now(), h = V.play(id, o); let last = -1, back = 0, over = false, peak = 0, n = 0; h.ended.then(() => { over = true; }); while (!over) { const t = h.time(); if (t < last) back++; last = t; peak = Math.max(peak, loud()); each?.(h, t, n++); await new Promise(requestAnimationFrame); } return { ratio: +((performance.now() - t0) / 1000 / h.track.dur).toFixed(2), secs: +((performance.now() - t0) / 1000 - h.track.dur).toFixed(2), back, peak: +peak.toFixed(3), silent: h.silent }; };
  V.preload(4); await wait(600); out.normal = await run(V, 'h_running', { fx: 'mic' }); out.cold = await run(V, 'g5', { fx: 'epoch' });
  out.tuning = await run(V, 'h_lights', { fx: 'wall', clarity: 0 }, (h, t, n) => h.set({ clarity: 0.5 + 0.5 * Math.sin(n / 9), pan: Math.sin(n / 20), vol: 0.8 }));
  const a = V.play('h_always', { fx: 'wall', pan: -0.6 }), b = V.play('h_hears', { fx: 'metal', pan: 0.6 }); await wait(500); out.together = [a.playing, b.playing, +loud().toFixed(3)]; V.stop(); await wait(30); out.stopped = [a.playing, b.playing]; await wait(1500); out.quietAfter = +loud().toFixed(5);
  await ctx.suspend(); out.locked = await run(V, 'h_since', { fx: 'mic' }); const h = V.play('h_same', { fx: 'mic', vol: 0.9 }); await wait(900); const t1 = h.time(); h.set({ clarity: 0.3 }); await ctx.resume(); await wait(500); out.unlockedMidLine = [+t1.toFixed(2), +h.time().toFixed(2), h.silent, +loud().toFixed(3)]; await h.ended;
  bus.gain.value = 0; out.muted = await run(V, 'h_since', { fx: 'mic' }); const none = createVoice({}); out.noAudio = await run(none, 'h_since', {}); out.absent = await run(none, 'not_a_line', {}); out.ids = V.ids.length; return out;
};
window.__ready = true;
