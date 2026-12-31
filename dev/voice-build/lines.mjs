// Prints every line spoken aloud, straight from src/story/lines.js, as JSON:  node dev/voice-build/lines.mjs
// [{ id, who, text, say, mood, how, ch }]. ch = the chapter that needs it. The prefix decides; where a chapter script names the id itself, the two must agree.
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const dir = path.resolve(import.meta.dirname, '../../src/story'), { SPOKEN } = await import(pathToFileURL(path.join(dir, 'lines.js')).href);
const CH = { h: 4, t: 5, s: 6, o: 7, m: 8, e: 8, q: 9, a: 9, n: 9 }, out = [], used = {};
for (let c = 0; c <= 10; c++) { const src = fs.readFileSync(path.join(dir, `ch${c}.js`), 'utf8'); for (const m of src.matchAll(/\b(?:p|e|ask)\((?:'\w+', )?'(\w+)'/g)) (used[m[1]] ||= new Set()).add(c); }
for (const [id, [who, text, o = {}]] of Object.entries(SPOKEN)) {
  const ch = CH[id.match(/^([a-z])_/)?.[1]] ?? 10; if (used[id] && !used[id].has(ch)) throw new Error(`${id} is filed under chapter ${ch} but spoken in ${[...used[id]]}`);
  out.push({ id, who, text, say: o.say || text, mood: o.mood || 'neutral', how: o.how || '', ch });
}
process.stdout.write(JSON.stringify(out, null, 1));
