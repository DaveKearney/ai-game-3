// Someone arrives at the facts still clicking and tapping Space. Do any go by unread, and does one calm press still move on?  node dev/facts-test.mjs [size]
import { open, zz } from './early-lib.mjs'; const size = process.argv[2] || '1280x720', { p, done } = await open({ size, query: 'dev&chapter=0&skipto=record&fast=1' }); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
const see = () => p.evaluate(() => [...document.querySelectorAll('.rec .head')].at(-1)?.textContent || ''), [w, h] = size.split('x').map(Number), click = () => p.mouse.click(w / 2, h / 2), read = () => zz(5200);
try {
  await p.waitForSelector('.rec.in', { timeout: 20000 }); for (let i = 0; i < 25; i++) { await click(); await zz(120); } ok('1703 opens by itself and 25 quick clicks do not skip it', await see() === 'Binary', await see());
  for (let i = 0; i < 3; i++) { await zz(130); await p.keyboard.press('Space'); } ok('quick Space skips nothing', await see() === 'Binary', await see());
  await read(); await p.screenshot({ path: `dev/out/early/facts-${size}.png` }); await click(); await zz(2400); ok('one click goes on', await see() === 'The telegraph', await see()); await click(); await zz(700); ok('a click before there is time to read does nothing', await see() === 'The telegraph', await see());
  await read(); await p.keyboard.press('ArrowLeft'); await zz(2600); ok('the left arrow goes back', await see() === 'Binary', await see()); await zz(700); await p.keyboard.press('Space'); await zz(2600); ok('Space goes on', await see() === 'The telegraph', await see()); await click(); await zz(1700); ok('no wait on one already read', await see() === 'The bit', await see());
  await read(); await click(); await p.waitForSelector('.card .named', { timeout: 8000 }); ok('the last one leads to the next level', true);
} catch (e) { bad++; console.log('CRASHED', e.stack.slice(0, 300)); } console.log(bad ? bad + ' FAILED' : 'ALL OK'); await done();
