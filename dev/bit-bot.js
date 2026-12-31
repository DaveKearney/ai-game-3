// A player for BIT: real key events, driven by what is on the screen. window.__bot = { good: true, press: false }
import { play } from './gamepage.js'; import g from '../src/games/bit.js';
play(g, { era: 0 }); const q = new URLSearchParams(location.search), press = q.has('press'), sloppy = +q.get('sloppy') || 0;
const key = (d) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: ' ', code: 'Space' })); let held = false, last = 0, mode = 'follow', prev = 0, lens = [], onAt = 0, reply = null, taps = 0, t0 = performance.now(); window.__log = [];
const set = (v) => { if (v !== held) { held = v; key(v); } };
setInterval(() => { const G = window.__run?.game, p = G?.peek?.(), n = performance.now(); if (!p) return;
  const w = document.body.innerText; const say = w.trim().slice(0, 60); if (say !== last) { window.__log.push([((n - t0) / 1000).toFixed(1), say]); last = say; }
  if (p.stage === 'match') { reply = null; set(p.on > 0.4 && Math.random() > sloppy * 0.01); }
  else if (p.stage === 'lane') { reply = null; if (p.hold !== window.__h) { window.__h = p.hold; window.__miss = Math.random() < sloppy * 0.01; } set(p.hold && !window.__miss); }
  else if (p.stage === 'sign') { const two = q.get('sign') || 'DK'; window.__own ||= n; if (taps < 2 && n - window.__own > 700 + taps * 500) { const k = two[taps++].toLowerCase(), f = (t) => window.dispatchEvent(new KeyboardEvent(t, { key: k, code: 'Key' + k.toUpperCase() })); f('keydown'); setTimeout(() => f('keyup'), 60); } }
  else if (p.stage === 'dont') { if (press) { window.__d ||= n; if (n - window.__d > 7000) { set(true); setTimeout(() => set(false), 80); } } }
  else { reply = null; set(false); } }, 8);
