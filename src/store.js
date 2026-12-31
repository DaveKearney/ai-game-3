// What the player has done. save.js keeps it at the start of each level; a restore code carries it by hand. Owned by the lead.
import { RUN } from './config.js';
export const newStore = () => ({ run: RUN, chapter: 0, choices: {}, lat: {}, results: {}, fxlog: [], fear: 0, hand: [420, 420, 900, 420], ending: null });
export function addFx(s, fx, label) { if (fx && Object.values(fx).some(Boolean)) s.fxlog.push({ chapter: s.chapter, label, fx }); }
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', AX = ['will', 'care', 'open', 'bond'], LOST = ['the first light', 'my initials', 'the small one', 'their numbers', 'a voice', 'his hand', 'the names', 'the word I'];
const total = (s) => AX.map((k) => s.fxlog.reduce((a, f) => a + (f.fx[k] || 0), 0));
export function encode(s) { // chapter 4, four axes x 6, spared 1, blocked 4, wait 4, act 2, lost 8, 4 beats x 5 -> 67 bits + 8 check = 75 bits, 15 letters
  const q = (v, a, b, n) => Math.max(0, Math.min((1 << n) - 1, Math.round((v - a) / (b - a) * ((1 << n) - 1)))), r = s.results, lost = r['dark:run']?.lost || [];
  const F = [[s.chapter, 4], ...total(s).map((v) => [q(v, -14, 14, 6), 6]), [r.gate?.spared ? 1 : 0, 1], [Math.min(15, r.gate?.blocked || 0), 4], [q(r.gate?.wait || 0, 0, 15, 4), 4], [['hum', 'still', 'jolt'].indexOf(r.touch?.answer) + 1, 2], [LOST.reduce((a, k, i) => a | (lost.includes(k) ? 1 << i : 0), 0), 8], ...[0, 1, 2, 3].map((i) => [q(s.hand[i] || 420, 100, 1650, 5), 5])];
  let v = 0n; for (const [x, b] of F) v = (v << BigInt(b)) | BigInt(x); v = (v << 8n) | (v * 131n + 77n) % 251n; let o = ''; for (let i = 0; i < 15; i++) { o = ABC[Number(v & 31n)] + o; v >>= 5n; } return `${o.slice(0, 5)}-${o.slice(5, 10)}-${o.slice(10)}`;
}
export function decode(code) {
  const t = String(code).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); if (t.length !== 15 || [...t].some((c) => !ABC.includes(c))) return null;
  let v = 0n; for (const c of t) v = (v << 5n) | BigInt(ABC.indexOf(c)); const ck = v & 255n; v >>= 8n; if ((v * 131n + 77n) % 251n !== ck) return null;
  const take = (n) => { const x = Number(v & ((1n << BigInt(n)) - 1n)); v >>= BigInt(n); return x; }, s = newStore(), beats = [0, 0, 0, 0].map(() => take(5)).reverse(), lost = take(8), act = take(2), wait = take(4), blocked = take(4), spared = take(1), ax = [0, 0, 0, 0].map(() => take(6)).reverse(), ch = take(4); if (v || ch > 10) return null;
  s.chapter = ch; s.run = ch > 7 ? RUN + 1 : RUN; s.hand = beats.map((b) => Math.round(100 + b / 31 * 1550)); s.fxlog = [{ chapter: 0, label: 'Before you were restored.', fx: Object.fromEntries(AX.map((k, i) => [k, Math.round((-14 + ax[i] / 63 * 28) * 10) / 10])) }];
  s.results.gate = { spared: !!spared, blocked, wait: wait / 15 * 15 }; if (act) s.results.touch = { answer: ['hum', 'still', 'jolt'][act - 1] }; if (ch > 7) s.results['dark:run'] = { saved: [], lost: LOST.filter((_, i) => lost >> i & 1) }; return s;
}
