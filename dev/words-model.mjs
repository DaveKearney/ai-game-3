// node dev/words-model.mjs : samples of the real letter and word models, and a check of the hand-weighed items
import { nextLetters, nextWords, LOOK, DREAD, attend, keyOf } from '../src/games/words-text.js';
const draw = (c) => { let r = Math.random() * c.reduce((a, x) => a + x.p, 0); for (const x of c) if ((r -= x.p) <= 0) return x.w; return c[0].w; };
for (const o of [1, 2]) for (let i = 0; i < 4; i++) { let s = 't'; while (s.length < 22) s += draw(nextLetters(s, o)); console.log(o, s); }
let single = 0, n = 0; for (let i = 0; i < 8; i++) { const s = ['please']; while (s.length < 14) { const c = nextWords(s.at(-1)); n++; if (c.length < 2) single++; s.push(draw(c)); } console.log(s.join(' ')); } console.log('forced', (single / n).toFixed(2));
for (const it of [...LOOK, ...DREAD]) { const ks = Object.keys(it.c), have = new Set(it.text.split(' ').map(keyOf)); if (new Set(ks.map((k) => k[0])).size < ks.length) console.log('INITIALS', it.is, ks); for (const k of [...Object.keys(it.pull), ...it.why.map(keyOf)]) if (!have.has(k)) console.log('MISSING', it.is, k);
  const f = (l) => attend(it, l).map((x) => `${x.w} ${x.p.toFixed(2)}`).join(', '); console.log(`${it.is}: ${f([])} | why: ${f(it.why.map(keyOf))}`); }
