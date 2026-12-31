// node dev/shot.mjs dev/gate-page.js dev/out/gate --query 'bot=block&opts={"rate":4}' . bot=block|spare:N (open on the Nth try)|early. Plays with real key events.
import { play } from './gamepage.js'; import gate from '/private/tmp/claude-501/s/835415807321/scratchpad/src-before-levels/games/gate.js';
await play(gate, { era: 1 }); const q = new URLSearchParams(location.search), bot = q.get('bot'); let down = false; window.__log = []; window.__ft = [];
const key = (d) => { if (d === down) return; down = d; if (q.has('touch')) { const el = document.getElementById('g2'); el.setPointerCapture = () => {}; el.dispatchEvent(new PointerEvent(d ? 'pointerdown' : 'pointerup', { clientX: 200, clientY: 600, pointerId: 3, pointerType: 'touch' })); } else dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: ' ', code: 'Space' })); };
let slip = 0, until = 0; const said = new Set();
// every decision, with the number of the press that made it, and every time a net gate stood open: [seconds, where, result, press number]
let presses = 0, wasDown = false, act = -1, openSeen = ''; window.__dec = []; const watch = (G, clock) => { const m = G.mem; if (m.press && !wasDown) presses++; wasDown = m.press; const at = +clock.toFixed(1), p = m.press ? presses : 0;
  for (const b of G.line.beats) if (b.state === 'done' && !b.logged) { b.logged = 1; __dec.push([at, b.kind + (b.bar ? ' STOP' : ' ' + b.v.join('')), b.out ? 'through' : 'stopped', p]); }
  G.net.mems.forEach((q, i) => { if (G.net.on && q.open > 0.5 && openSeen !== i + ':' + presses) { openSeen = i + ':' + presses; __dec.push([at, 'net gate ' + i, 'STANDS OPEN', p]); } }); if (G.net.active !== act) { if (act >= 0) __dec.push([at, 'net gate ' + act, 'decided ' + G.net.edges[G.net.nodes[act].to[0]]?.v, p]); act = G.net.active; } };
let last = 0, seen = -1; const f = (n) => { requestAnimationFrame(f); if (last) window.__ft.push(n - last); last = n; const g = window.__stage.gameNow; if (!g?.peek) return; const { G, clock } = g.peek(), s = G.small; window.__c = clock; window.__G = G; watch(G, clock);
  if (s && s.blocked !== seen) { seen = s.blocked; window.__log.push([seen, +clock.toFixed(1)]); console.log('[dev] blocked ' + seen + ' at ' + clock.toFixed(1)); }
  const tx = [...document.querySelectorAll('.hint.in,.gline .l:not(.gone) p')].map((e) => e.textContent).join(' / '); if (tx !== window.__tx) { window.__tx = tx; window.__log.push([+clock.toFixed(1), tx]); }
  if (!bot || bot === 'none') return; let want = false;
  if (G.net.on) { const i = G.net.active; if (i >= 0 && G.net.wait > 0.1) { const N = G.net.nodes[i], v = N.from.map((k) => G.net.edges[k].v); want = !!N.f(...v); } }
  else for (const b of G.line.beats) if (b.want && (b.state === 'press' || (b.state === 'in' && b.T - G.line.conv < 0.1))) want = true;
  if (bot.startsWith('spare') && s?.state === 'alive' && s.blocked >= +bot.split(':')[1]) want = !G.busy() || want;
  if (bot === 'held') { if (down && /Let go/.test(tx)) { window.__lg = (window.__lg || 0) + 1; want = window.__lg < 30; } else { window.__lg = 0; if (down) want = true; } }   // once it is down it stays down, until it is asked to let go
  if (bot === 'clumsy') { if (clock > until) { slip = Math.random(); until = clock + 0.6 + Math.random(); } if (slip < 0.18) want = true; else if (slip < 0.36) want = false; }   // presses when it should not, or comes late
  key(want); }; requestAnimationFrame(f);
