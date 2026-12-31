// Bundle an entry file and photograph it in a private headless Chrome.
//   node dev/shot.mjs <entry.js> <outPrefix> [--size 1280x720] [--query "a=1"] [--steps steps.json|'[...]'] [--wait ms] [--touch]
// The page must set window.__ready = true when it can be photographed.
// Each step: {"eval":"js", "wait":ms, "key":"ArrowUp","hold":ms, "click":[x,y], "shot":"name"}; without steps one shot is taken.
// Console errors and eval results are printed. At most three Chromes run at once (shared slots) because this Mac has 8GB. Default time limit is 60s.
import esbuild from 'esbuild'; import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import os from 'os'; import http from 'http';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const [entry, out] = a; const root = path.resolve(import.meta.dirname, '..');
const slots = [0, 1, 2].map(i => path.join(os.tmpdir(), 'epoch3-chrome-' + i)); let lock;
const isHtml = entry.endsWith('.html');
let html;
if (isHtml) html = fs.readFileSync(entry, 'utf8');
else {
  const r = await esbuild.build({ entryPoints: [path.resolve(entry)], bundle: true, write: false, format: 'esm', target: 'es2022', outfile: 'x.js', nodePaths: [path.join(root, 'node_modules')],
    loader: { '.glb': 'binary', '.png': 'dataurl', '.woff2': 'dataurl', '.bin': 'binary', '.json': 'json', '.m4a': 'dataurl', '.webp': 'dataurl', '.css': 'text', '.mp3': 'dataurl', '.html': 'text' }, logLevel: 'error' });
  html = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}canvas{display:block}</style><body><script type=module>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`;
}
const t0 = Date.now();
const free = (l) => { try { const pid = +fs.readFileSync(l + '/pid', 'utf8'); try { process.kill(pid, 0); } catch { fs.rmSync(l, { recursive: true, force: true }); } } catch {} };
wait: for (;;) { for (const l of slots) { try { fs.mkdirSync(l); fs.writeFileSync(l + '/pid', '' + process.pid); lock = l; break wait; } catch { free(l); } }
  if (Date.now() - t0 > 540000) { console.error('gave up waiting for a Chrome slot'); process.exit(2); } await new Promise(r => setTimeout(r, 250 + Math.random() * 200)); }
let browser, server;
const done = async (c) => { try { await browser?.close(); } catch {} server?.close(); fs.rmSync(lock, { recursive: true, force: true }); process.exit(c); };
process.on('SIGINT', () => done(1)); process.on('SIGTERM', () => done(1));
const kill = setTimeout(() => { console.error('TIMEOUT'); done(3); }, +opt('timeout', 60000));
try {
  server = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(html); }).listen(0);
  const [w, h] = opt('size', '1280x720').split('x').map(Number);
  browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run'] });
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: +opt('dpr', 1), hasTouch: a.includes('--touch'), isMobile: a.includes('--touch') });
  page.on('console', m => { const t = m.text(); if (['error', 'warn', 'warning'].includes(m.type()) || t.startsWith('[dev]')) console.log(m.type() + ': ' + t.slice(0, 600)); });
  page.on('pageerror', e => console.log('PAGE ERROR: ' + (e.stack || e).toString().slice(0, 900)));
  await page.goto(`http://localhost:${server.address().port}/?${opt('query', '')}`);
  await page.waitForFunction('window.__ready === true', { timeout: 45000 }).catch(() => console.log('!! window.__ready was never set'));
  await new Promise(r => setTimeout(r, +opt('wait', 300)));
  const ps = opt('steps', null); const steps = ps ? JSON.parse(ps.trim().startsWith('[') ? ps : fs.readFileSync(ps, 'utf8')) : [{ shot: '' }];
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  for (const st of steps) {
    if (st.eval) { const v = await page.evaluate(st.eval); if (v !== undefined) console.log('eval> ' + JSON.stringify(v)?.slice(0, 3000)); }
    if (st.click) await page.mouse.click(...st.click);
    if (st.key) { await page.keyboard.down(st.key); await new Promise(r => setTimeout(r, st.hold ?? 50)); if (!st.keep) await page.keyboard.up(st.key); }
    if (st.up) await page.keyboard.up(st.up);
    if (st.wait) await new Promise(r => setTimeout(r, st.wait));
    if ('shot' in st) { const f = `${out}${st.shot ? '-' + st.shot : ''}.png`; await page.screenshot({ path: f }); console.log('saved ' + path.resolve(f)); }
  }
} catch (e) { console.error(e); clearTimeout(kill); await done(1); }
clearTimeout(kill); await done(0);
