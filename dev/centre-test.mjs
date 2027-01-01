// Is every line at the top of the screen in the middle of it? Measures the letters themselves.  node dev/centre-test.mjs <WxH>
import { open, zz } from './early-lib.mjs'; const size = process.argv[2] || '1280x720', { p, w, done } = await open({ size, query: 'dev&chapter=1' }); let bad = 0;
await p.waitForFunction('window.__epoch.stage.gameNow', { timeout: 20000 });
for (const [k, t] of [['game', 'Good.'], ['game', 'Yes.'], ['game', 'Just like that.'], ['hint', 'Filled is 1. Empty is 0. Only let the 1s through.'], ['hint', 'Press to open the gate.'], ['mind', 'someone was here and they had my hands']]) {
  await p.evaluate((k, t) => { const u = __epoch.ui; u.hint(null); k === 'hint' ? u.hint(t) : u[k](t, { auto: true }); }, k, t); 
  let c = null; for (let i = 0; i < 40 && c === null; i++) { await zz(60); c = await p.evaluate((k) => { const e = [...document.querySelectorAll({ game: '.gline .l:not(.gone) p', hint: '.hint.in', mind: '.mind .l:not(.gone) p' }[k])].at(-1), r = document.createRange(); if (!e?.textContent) return null; r.selectNodeContents(e); const b = [...r.getClientRects()].filter((x) => x.width); return (Math.min(...b.map((x) => x.left)) + Math.max(...b.map((x) => x.right))) / 2; }, k); }
  const off = c === null ? 'never seen' : +(c - w / 2).toFixed(1), no = !(Math.abs(off) <= 2); if (no) bad++; console.log(no ? 'FAIL' : 'ok  ', k, JSON.stringify(t), 'off by', off, 'px'); }
await done(bad ? 1 : 0);
