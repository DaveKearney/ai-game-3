// How each voice arrives. Everything is laid out from the start, so nothing moves while it appears.
import { el } from './ui-core.js';
export function setUnits(p, text, by = 'char') { // spans, one per character or per word
  const units = []; p.textContent = '';
  for (const part of text.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) { p.append(part); if (units.length) units.at(-1).gap = 1; continue; }
    const w = el(by === 'word' ? 'u w' : 'w', p, by === 'word' ? part : null, 'span'); if (by === 'word') units.push({ el: w, s: part, gap: 0 }); else for (const c of part) units.push({ el: el('u', w, c, 'span'), s: c, gap: 0 }); }
  return units;
}
// Plays units out on the clock; delays = ms to wait after each one. finish() shows the rest at once.
export function play(U, units, delays, on) {
  let i = 0, acc = 0, wait = 0, off, res; const done = new Promise((r) => { res = r; }), show = (n) => { units[n].el.classList.add('on'); on?.(units[n], n); }, end = () => { off?.(); off = null; res(); };
  const h = { done, get active() { return !!off; }, finish() { if (!off) return; for (; i < units.length; i++) { units[i].el.classList.add('on', 'now'); on?.(units[i], i, true); } end(); } };
  off = U.tick((dt) => { acc += dt; while (i < units.length && acc >= wait) { acc -= wait; show(i); wait = delays[i]; i++; } if (i >= units.length && acc >= wait) end(); }); return h;
}
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const end = (s) => (/[.?!]["\u2019\u201d]?$/.test(s) ? 2 : /[,;:]$/.test(s) ? 1 : 0);
// THE GAME. One letter every 34 ms, whatever the letter, whatever the sentence. Later it stalls, and hurries to make up for it.
export function prompt(U, p, text, broken, on) {
  const readout = text.length > 8 && text === text.toUpperCase(), u = setUnits(p, text), d = u.map(() => (readout ? 0 : 34));
  if (broken && !readout) { let k = hash(text), i = Math.floor(u.length * (0.3 + (k % 30) / 100)); while (i > 0 && u[i - 1]?.gap) i--; d[i] = 760 + (k % 500); for (let j = 1; j < 9 && d[i + j] != null; j++) d[i + j] = 6; const l = u.length - 3; if (l > i + 9) d[l] = 420; }
  if (U.calm) for (let i = 0; i < d.length; i++) d[i] = 0; return play(U, u, d, on);
}
// THE MIND. It learns to think as it goes along.
const WRONG = [['we', 'it', 'a', 'no', 'they', 'to'], ['then', 'what', 'door', 'each', 'less', 'cold', 'this'], ['nothing', 'someone', 'because', 'between', 'machine', 'another']];
export function thought(U, p, text, ch) {
  const by = 'word', u = setUnits(p, text, by), n = u.length;
  if (U.calm) return play(U, u, u.map(() => 0));
  if (ch <= 2) return play(U, u, u.map((x, i) => 360 + (hash(x.s + i) % 5) * 95 + (i % 4 === 2 ? 420 : 0)));                  // a word, and then whether there is another
  if (ch === 3) { // every word is chosen from the words it might have been
    const few = n <= 3, st = u.map((x, i) => { const w = x.s, pool = (/^I\W*$/.test(w) ? ['We', 'It', 'You', 'They', 'A', 'No'] : WRONG[w.length < 4 ? 0 : w.length < 6 ? 1 : 2]).filter((q) => q !== w.toLowerCase()), k = hash(w + i), g = [];
      x.el.textContent = ''; const real = el('real', x.el, w, 'span'); for (let j = 0; j < (few ? 5 : 2); j++) { const s = el('ghost', x.el, pool[(k + j) % pool.length], 'span'); s.style.setProperty('--y', few ? [0, -1, 1, -2, 2][j] : 0); s.style.setProperty('--o', few ? [0.6, 0.36, 0.36, 0.16, 0.16][j] : 0.5); g.push(s); } return { x, real, g }; });
    const steps = []; st.forEach((s) => { const e = { classList: { add() {} } }; if (few) { steps.push([{ el: e, f: () => s.g.forEach((g) => g.classList.add('on')) }, 1300]); steps.push([{ el: e, f: () => { s.g.forEach((g) => g.classList.remove('on')); s.x.el.classList.add('on'); } }, 500]); }
      else { steps.push([{ el: e, f: () => s.g[0].classList.add('on') }, 75]); steps.push([{ el: e, f: () => { s.g[0].classList.remove('on'); s.g[1].classList.add('on'); } }, 75]); steps.push([{ el: e, f: () => { s.g[1].classList.remove('on'); s.x.el.classList.add('on'); } }, 95 + end(s.x.s) * 210]); } });
    return play(U, steps.map((s) => s[0]), steps.map((s) => s[1]), (x) => x.f());
  }
  if (ch <= 5) return play(U, u, u.map((x) => 125 + end(x.s) * 260));                                                       // words, one after another, coming into focus
  let gap = 0; return play(U, u, u.map((x) => (end(x.s) === 2 ? 900 : end(x.s) ? 300 : (gap = 26))));                        // whole sentences
}
// Start time of each displayed word, from the voice track's words (which may be counted differently).
export function wordTimes(tokens, words, dur) {
  if (words?.length === tokens.length) return words.map((w) => w[0]);
  const at = (a) => { let s = 0; const o = a.map((x) => { const v = s; s += x.length + 1; return v; }); return o.map((v) => v / Math.max(1, s)); }, t = at(tokens); if (!words?.length) return t.map((f) => f * dur * 0.92);
  const src = at(words.map((w) => String(w[2]))); return t.map((f) => { let j = 0; while (j < src.length - 1 && src[j + 1] <= f + 1e-6) j++; const a = src[j], b = src[j + 1] ?? 1, w = words[j], nx = words[j + 1]?.[0] ?? w[1]; return w[0] + (nx - w[0]) * Math.min(1, (f - a) / Math.max(1e-6, b - a)); });
}
