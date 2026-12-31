import { play } from './gamepage.js'; import g from '../src/games/dark.js';
// ?opts={"part":"run","seed":3}  __bot({ drop, react, idle }) plays with real pointer events; __ff(secs) runs the clock forward.
play((api) => { api.store.run = 4118; return g(api); }, { era: 7 });
const ev = (type, x, y) => document.getElementById('g2').dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
window.__peek = () => window.__run.game.peek();
window.__tap = (x, y) => { ev('pointerdown', x, y); ev('pointerup', x, y); };
window.__bot = ({ keep = 8, react = 0.5, side = 0 } = {}) => { let w = 0; window.__botStep = (dt) => { const p = window.__peek(); if (!p || !p.phase) return; w += dt; if (w < react) return; w = 0;
  if (p.phase === 'send' && p.labels.length) { const l = p.labels[p.labels.length - 1]; __tap(l.x, l.y); return; }
  if (p.light) return __tap(p.light.x, p.light.y);
  if (p.phase === 'play' && p.idle) { if (p.carried.length > keep && p.dist < 3) { const l = p.labels[0]; __tap(l.x, l.y); return; } const n = p.forward; if (n) __tap(n.x, n.y); } }; };
window.__drag = (x, y, X, Y) => { ev('pointerdown', x, y); for (let i = 1; i <= 8; i++) { ev('pointermove', x + (X - x) * i / 8, y + (Y - y) * i / 8); } ev('pointerup', X, Y); };
window.__ff = (secs) => { const s = window.__stage; s.paused = true; for (let t = 0; t < secs && window.__peek(); t += 1 / 30) { s.frame(1 / 30); window.__botStep?.(1 / 30); } s.paused = false; const p = window.__peek(); return p && JSON.stringify(p.sum); };
window.__log = () => window.__result;
