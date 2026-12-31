// Whole games end to end in one page, twice, with real key presses for everything except the mini games.  node dev/full-run.mjs <name> [--size 1280x720] [--games 2] [--secs 230]
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import os from 'os'; import path from 'path'; import http from 'http';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, zz = (ms) => new Promise((r) => setTimeout(r, ms)), games = +opt('games', 2), secs = +opt('secs', 230), html = fs.readFileSync('index.html'), slots = [0, 1, 2].map((i) => path.join(os.tmpdir(), 'epoch3-chrome-' + i)); let lock;
get: for (;;) { for (const l of slots) { try { fs.mkdirSync(l); fs.writeFileSync(l + '/pid', '' + process.pid); lock = l; break get; } catch {} } await zz(300); }
let b; const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(html); }).listen(0);
try {
  b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run'] });
  const p = await b.newPage(), [w, h] = opt('size', '1280x720').split('x').map(Number); await p.setViewport({ width: w, height: h }); let errs = 0, nets = 0; const cdp = await p.createCDPSession();
  p.on('pageerror', (e) => { if (errs++ < 5) console.log(a[0], 'PAGE ERROR', String(e.stack).slice(0, 500)); }); p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && errs++ < 5) console.log(a[0], m.type(), m.text().slice(0, 300)); }); p.on('request', (r) => { if (!/^(data|blob):|favicon/.test(r.url())) nets++; });
  await p.goto(`http://localhost:${srv.address().port}/?dev&fast=8`); await p.waitForFunction('window.__epoch', { timeout: 30000 });
  await p.evaluate(() => { window.__log = []; window.__epoch.director.onStep((s) => window.__log.push(s.t)); });
  const t0 = Date.now(); let n = 0, solved = -1, was = null, seenCh = [];
  while (Date.now() - t0 < secs * 1000 && n < games) {
    const s = await p.evaluate(() => { const E = window.__epoch, L = window.__log, st = E.director.store, can = E.director.view; return { n: L.length, last: L.at(-1), game: !!E.stage.gameNow, ch: st?.chapter, ending: st?.ending, run: st?.run, up: E.stage.updaters.size, now: !!document.querySelector('.title.in') }; });
    if (seenCh.at(-1) !== s.ch && s.ch != null) seenCh.push(s.ch);
    if (was && s.now) { await cdp.send('HeapProfiler.collectGarbage'); const m = await p.metrics(); console.log(`${a[0]} game ${++n}: run=${s.run} ending=${was} levels=${seenCh.join(',')} at ${Math.round((Date.now() - t0) / 1000)}s errors=${errs} requests=${nets} heap=${Math.round(m.JSHeapUsedSize / 1e6)}MB nodes=${m.Nodes} listeners=${m.JSEventListeners} updaters=${s.up}`); was = null; seenCh = []; solved = -1; if (n >= games) break; await p.keyboard.press('Space'); await zz(500); continue; }
    if (s.ending && !s.now) was = s.ending;
    if (s.game) { if (solved !== s.n) { solved = s.n; await zz(300); await p.evaluate(() => window.__epoch.stage.gameNow?.solve?.()); } await zz(120); }
    else if (['choice', 'last'].includes(s.last)) { await p.keyboard.press(String(1 + Math.floor(Math.random() * 4))); await zz(60); await p.keyboard.press('Space'); await zz(60); } else { await p.keyboard.press(s.last === 'record' ? 'ArrowRight' : 'Space'); await zz(60); }
  }
  if (n < games) { await p.screenshot({ path: `dev/out/full-${a[0]}-stuck.jpg`, type: 'jpeg' }); console.log(a[0], 'only', n, 'games; levels', seenCh.join(','), await p.evaluate(() => JSON.stringify(window.__log.slice(-6)) + document.body.innerText.slice(0, 200))); }
} catch (e) { console.log('CRASHED', e.stack.slice(0, 300)); process.exitCode = 1; } finally { await b?.close(); srv.close(); fs.rmSync(lock, { recursive: true, force: true }); process.exit(); }
