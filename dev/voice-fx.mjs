// What do the walls and microphones do to the words?  node dev/voice-fx.mjs [fx]   Renders in Chrome (dev/voice-page.js), then Whisper listens (dev/voice-build/fx.py).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn, execFileSync } from 'child_process';
const root = path.resolve(import.meta.dirname, '..'), dir = path.join(root, 'dev/out/voice-fx'); fs.mkdirSync(dir, { recursive: true });
const s = http.createServer((q, r) => { const c = []; q.on('data', (d) => c.push(d)); q.on('end', () => { if (q.method === 'POST') fs.writeFileSync(path.join(dir, path.basename(decodeURIComponent(q.url)) + '.f32'), Buffer.concat(c)); r.end(); }); }).listen(0, 'localhost', () => {
  const only = process.argv[2] ? `,'${process.argv[2].replace(/\W/g, '')}'` : '', p = spawn('node', ['dev/shot.mjs', 'dev/voice-page.js', 'dev/out/voice-fx/x', '--timeout', '110000', '--steps', JSON.stringify([{ eval: `window.render(${s.address().port}${only})` }, ...(only ? [] : [{ eval: 'window.live()' }])])], { cwd: root, stdio: 'inherit' });
  p.on('close', () => { s.close(); if (!process.argv.includes('--deaf')) console.log(execFileSync(path.join(root, 'dev/cache/voice/venv/bin/python'), [path.join(root, 'dev/voice-build/fx.py'), dir, process.argv[2] || ''], { stdio: ['ignore', 'pipe', 'ignore'] }).toString()); });
});
