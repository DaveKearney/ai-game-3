// Typesetting and timing: how each kind of voice arrives.
import { MORSE } from './config.js'; import { el } from './ui-core.js';
export const smart = (s) => String(s).replace(/(^|[\s(\["])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/(^|[\s(\[])"/g, '$1\u201c').replace(/"/g, '\u201d');
// Sets text as spans, one per character or per word. Everything is laid out from the start, so nothing moves while it appears.
export function setUnits(parent, text, by = 'char') {
  const units = []; parent.textContent = '';
  for (const part of text.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) { parent.appendChild(document.createTextNode(part)); if (units.length) units[units.length - 1].gap = part; continue; }
    const w = el(by === 'word' ? 'u w' : 'w', parent, by === 'word' ? part : null, 'span'); if (by === 'word') units.push({ el: w, s: part, gap: '' }); else for (const c of part) units.push({ el: el('u', w, c, 'span'), s: c, gap: '' }); }
  return units;
}
const stop = (s) => (/[.?!][\u2019\u201d"']?$/.test(s) ? 2 : /[,;:]$/.test(s) ? 1 : 0);
export const SPEEDS = [1.7, 1, 0.5, 0]; export const SPEED_NAMES = ['slow', 'natural', 'fast', 'at once'];
// Milliseconds to wait AFTER each unit.
export const rhythm = {
  // The machine: even, quick, breathes at punctuation.
  n: (u) => u.map((x) => 19 + (x.gap ? 12 : 0) + (x.gap || x === u[u.length - 1] ? [0, 150, 340][stop(x.s)] : 0)),
  // A person: whole words, as fast as they would be said.
  say: (u) => u.map((x) => 62 + 27 * x.s.length + [0, 190, 430][stop(x.s)]),
  // The cable in 1866: every letter takes as long as its dots and dashes take.
  cable: (u) => u.map((x) => { const m = MORSE[x.s.toUpperCase()] || '--..--'; let d = 14; for (const c of m) d += c === '-' ? 30 : 15; return d * 1.05 + (x.gap ? 80 : 0) + (stop(x.s) === 2 ? 520 : 0); }),
  // A teleprinter: a motor, one letter after another, never faster, never slower.
  tape: (u) => u.map((x) => 98 + (x.gap ? 98 : 0) + (stop(x.s) === 2 ? 420 : 0)),
  // Somebody at a keyboard.
  typed: (u) => u.map((x, i) => 78 + ((i * 7919) % 97) + (x.gap ? 70 : 0)),
  // A machine printing on a screen.
  out: (u) => u.map((x) => 24 + (/\n/.test(x.gap) ? 170 : 0)),
};
// Plays units out on the clock. finish() shows the rest at once.
export function play(U, units, delays, { on, scale = 1 } = {}) {
  let i = 0, acc = 0, wait = 0, off, res; const done = new Promise((r) => { res = r; }), k = scale * SPEEDS[U.settings.speed];
  const show = (n) => { units[n].el.classList.add('on'); on?.(units[n], n); }, end = () => { if (!off) return; off(); off = null; res(); };
  const h = { done, get active() { return !!off; }, finish() { if (!off) return; for (; i < units.length; i++) units[i].el.classList.add('on', 'now'); on?.(null, units.length); end(); } };
  off = U.tick((dt) => { acc += dt; let n = 0; while (i < units.length && acc >= wait) { acc -= wait; show(i); wait = delays[i] * k; i++; if (++n > 40 && k) break; } if (i >= units.length && acc >= Math.min(wait, 160)) end(); });
  if (!k) h.finish(); return h;
}
// Start time of each displayed word, from the voice track's words (which may be spelled or counted differently).
export function wordTimes(tokens, words, dur) {
  if (words?.length === tokens.length) return words.map((w) => w[0]);
  const len = (a) => { let s = 0; const o = a.map((x) => { const v = s; s += x.length + 1; return v; }); return o.map((v) => v / Math.max(1, s)); }, at = len(tokens);
  if (!words?.length) return at.map((f) => f * dur * 0.92);
  const src = len(words.map((w) => String(w[2]))); return at.map((f) => { let j = 0; while (j < src.length - 1 && src[j + 1] <= f + 1e-6) j++; const a = src[j], b = src[j + 1] ?? 1, w = words[j], next = words[j + 1]?.[0] ?? w[1]; return w[0] + (next - w[0]) * Math.min(1, (f - a) / Math.max(1e-6, b - a)); });
}
