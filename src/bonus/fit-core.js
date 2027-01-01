// The rules of Compression, with no drawing in them. A memory is a row of things: 0, 1, or a mark (2, 3, ...) that stands for a part stored once.
// state: { row: [..], parts: { mark: [..] } }. What it needs = the row + everything stored.
export const size = (s) => s.row.length + Object.values(s.parts).reduce((a, p) => a + p.length, 0);
const same = (a, i, p) => p.every((v, k) => a[i + k] === v);
// Every copy of row[a..b], never overlapping, and always counting the one that was picked.
export function copies(s, a, b) {
  const p = s.row.slice(a, b + 1), n = p.length, row = [a], parts = {}; let i;
  for (i = a + n; i + n <= s.row.length;) if (same(s.row, i, p)) { row.push(i); i += n; } else i++;
  for (i = a - n; i >= 0;) if (same(s.row, i, p)) { row.push(i); i -= n; } else i--;
  let k = row.length; for (const [m, q] of Object.entries(s.parts)) { if (q.length <= n) continue; const l = []; for (i = 0; i + n <= q.length;) if (same(q, i, p)) { l.push(i); i += n; } else i++; if (l.length) { parts[m] = l; k += l.length; } }
  return { p, row: row.sort((x, y) => x - y), parts, n: k };
}
const swap = (a, at, n, m) => { const out = []; for (let i = 0; i < a.length;) if (at.includes(i)) { out.push(m); i += n; } else out.push(a[i++]); return out; };
export function fold(s, a, b) {
  const c = copies(s, a, b), n = c.p.length; if (n < 2 || c.n < 2) return null; let m = 2; while (s.parts[m]) m++;
  const parts = {}; for (const [k, q] of Object.entries(s.parts)) parts[k] = c.parts[k] ? swap(q, c.parts[k], n, m) : q; parts[m] = c.p; return { row: swap(s.row, c.row, n, m), parts, made: m };
}
export const spread = (s, list = s.row) => list.flatMap((v) => (v < 2 ? [v] : spread(s, s.parts[v])));         // back to the bits it came from
// The shortest list of folds that makes it fit, or null. Used for the hint and for checking the rounds.
export function solve(s, room, most = 3) {
  const seen = new Set(); let layer = [{ s, way: [] }];
  for (let d = 0; d <= most; d++) { const next = []; for (const x of layer) { if (size(x.s) <= room) return x.way; if (d === most) continue;
    for (let a = 0; a < x.s.row.length; a++) for (let b = a + 1; b < x.s.row.length; b++) { const f = fold(x.s, a, b); if (!f) break; const k = f.row + '|' + Object.values(f.parts).join('/'); if (!seen.has(k)) { seen.add(k); next.push({ s: f, way: [...x.way, [a, b]] }); } } }
    layer = next; }
  return null;
}
