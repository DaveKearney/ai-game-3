// The type side of the ASCII renderer: glyph atlas, glyph measurements, blue noise and page layout. (ASCII agent)
// Atlas ids: 0-94 picture Medium, 95-189 picture Bold, 190-284 text Medium; each block is printable ASCII from space to ~.
export const ASPECT = 0.56, PER_ROW = 32, COUNT = 285, PAD = 1;
const PIC_LINE = 0.96, TXT_LINE = 1.07, ADV = 0.6;               // line heights in em. Picture glyphs are set tighter so they fill the cell.
const font = (weight, px) => `${weight} ${px}px "Epoch Mono", Menlo, monospace`;

const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; return x; };
const drawGlyph = (x, id, ox, oy, cw, ch, dx) => {
  const txt = id >= 190, line = txt ? TXT_LINE : PIC_LINE, em = ch / line, sx = cw / (em * ADV), base = Math.round(oy + ch * (txt ? 0.80 : 0.825)), code = 32 + (id % 95); if (code === 32) return;
  x.save(); x.beginPath(); x.rect(ox, oy, cw, ch); x.clip(); x.translate(ox + dx, base); x.scale(sx, 1); x.font = font(id >= 95 && id < 190 ? 700 : 500, em); x.fillText(String.fromCharCode(code), 0, 0); x.restore();
};
// One byte of ink per texel, rows top to bottom. `from` skips the glyphs before it (190 = text only). `fit` tries sub-pixel offsets for each glyph and keeps the crispest, a poor man's hinting.
export function buildAtlas(cw, ch, fit, from = 0) {
  const W = PER_ROW * (cw + 2 * PAD), H = Math.ceil(COUNT / PER_ROW) * (ch + 2 * PAD), out = new Uint8Array(W * H), offs = fit && ch <= 40 ? [0, -0.25, 0.25, 0.5] : [0];
  const x = mkCanvas(W, H * offs.length), best = new Float32Array(COUNT).fill(-1);
  offs.forEach((dx, k) => { for (let id = from; id < COUNT; id++) drawGlyph(x, id, (id % PER_ROW) * (cw + 2) + PAD, H * k + Math.floor(id / PER_ROW) * (ch + 2) + PAD, cw, ch, dx); });
  const px = x.getImageData(0, 0, W, H * offs.length).data;
  offs.forEach((_, k) => { for (let id = from; id < COUNT; id++) {
    const x0 = (id % PER_ROW) * (cw + 2) + PAD, y0 = Math.floor(id / PER_ROW) * (ch + 2) + PAD; let s = 0, a = 0;
    if (offs.length > 1) { for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const v = px[((y0 + j + H * k) * W + x0 + i) * 4]; s += v * v; a += v; } s /= a || 1; if (k) s -= 4; } // ties go to the true position
    if (s <= best[id]) continue; best[id] = s;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) out[(y0 + j) * W + x0 + i] = px[((y0 + j + H * k) * W + x0 + i) * 4];
  } });
  return { data: out, w: W, h: H, cw, ch, from };
}
// How far each texel is from its glyph's ink, 255 = on the ink, falling to 0 half a cell away. Used when the letters swell into the real picture.
export function buildField({ data, w, h, cw, ch }) {
  const out = new Uint8Array(w * h), R = ch * 0.5;
  for (let id = 0; id < COUNT; id++) {
    const x0 = (id % PER_ROW) * (cw + 2) + PAD, y0 = Math.floor(id / PER_ROW) * (ch + 2) + PAD, d = new Float32Array(cw * ch).fill(1e4); let any = false;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const a = data[(y0 + j) * w + x0 + i]; if (a > 24) { d[j * cw + i] = 1 - a / 255; any = true; } }
    if (!any) d[(ch >> 1) * cw + (cw >> 1)] = 0;
    const D = Math.SQRT2, rel = (i, j, k, l, c) => { if (k >= 0 && k < cw && l >= 0 && l < ch) { const v = d[l * cw + k] + c; if (v < d[j * cw + i]) d[j * cw + i] = v; } };
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { rel(i, j, i - 1, j, 1); rel(i, j, i, j - 1, 1); rel(i, j, i - 1, j - 1, D); rel(i, j, i + 1, j - 1, D); }
    for (let j = ch - 1; j >= 0; j--) for (let i = cw - 1; i >= 0; i--) { rel(i, j, i + 1, j, 1); rel(i, j, i, j + 1, 1); rel(i, j, i + 1, j + 1, D); rel(i, j, i - 1, j + 1, D); }
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) out[(y0 + j) * w + x0 + i] = Math.max(0, 255 * (1 - d[j * cw + i] / R));
  }
  return out;
}

// Characters allowed in pictures. No vowels, so no accidental words. FLAT ones make the calm tone of even surfaces, the rest only appear where their shape fits an edge.
const PICTURE = [` .\`',-_:";~!+^|=<>()/\\vc*L?[]xrTz{}tl7nJjhV234Zw69m5pqbd#GH&%D0R8BNM@QW$sCXY1`, `#&%D08RBN@MW$QH0`];
const FLAT = [` .:~;!+=*vcxzsn7JCVZXw5m#&%08B@MW`, `#&%80B@MW$`], EDGE = '/\\|_-()';   // EDGE glyphs get a small bonus on outlines
export const SX = 4, SY = 8;                                    // sub-cells used for shape matching (square pixels)
// Measures every candidate glyph once from a large rendering. Returns RGBA32F data, one column per glyph: rows 0-7 shape, row 8 [atlas id, coverage, flat, 0].
export function measure() {
  const cw = 40, ch = 72, list = []; PICTURE.forEach((s, b) => [...new Set(s)].forEach((c) => list.push({ id: b * 95 + c.charCodeAt(0) - 32, flat: FLAT[b].includes(c) ? 1 : 0 })));
  const x = mkCanvas(cw * list.length, ch); list.forEach((g, i) => drawGlyph(x, g.id, i * cw, 0, cw, ch, 0));
  const px = x.getImageData(0, 0, cw * list.length, ch).data, cover = new Float32Array(COUNT);
  list.forEach((g, n) => {
    const v = new Float32Array(SX * SY); let cov = 0;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const a = px[(j * cw * list.length + n * cw + i) * 4] / 255; cov += a; v[Math.floor(j * SY / ch) * SX + Math.floor(i * SX / cw)] += a; }
    cov /= cw * ch; g.cov = cov; cover[g.id] = cov; const b = new Float32Array(SX * SY), k = [0.2, 0.6, 0.2];  // a light blur so near misses still count
    for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = i + p, Y = j + q; if (X >= 0 && X < SX && Y >= 0 && Y < SY) b[j * SX + i] += v[Y * SX + X] * k[p + 1] * k[q + 1]; }
    const m = b.reduce((s, a) => s + a, 0) / b.length; g.v = b.map((a) => (m ? a / m : 1));
  });
  list.sort((a, b) => a.cov - b.cov); const ink = list.filter((g) => g.cov > 0), mu = new Float32Array(SX * SY); ink.forEach((g) => g.v.forEach((a, i) => { mu[i] += a / ink.length; }));
  const N = list.length, data = new Float32Array(N * 9 * 4);
  list.forEach((g, n) => { const r = g.v.map((a, i) => a - mu[i]), len = Math.hypot(...r) || 1; r.forEach((a, i) => { data[((i >> 2) * N + n) * 4 + (i & 3)] = g.cov ? a / len : 0; }); data.set([g.id, g.cov, g.flat, g.id < 95 && EDGE.includes(String.fromCharCode(32 + g.id)) ? 0.9 : 0], (8 * N + n) * 4); });
  return { data, count: N, max: list[N - 1].cov, cover, list };
}

// Blue noise by void-and-cluster (Ulichney). The kernel is squashed to suit cells that are taller than wide.
export function blueNoise(n = 64) {
  const N = n * n, e = new Float32Array(N), on = new Uint8Array(N), rank = new Uint16Array(N), K = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = -6; y <= 6; y++) for (let x = -8; x <= 8; x++) K.push([x, y, Math.exp(-(x * x * 0.56 + y * y * 1.78) / (2 * 1.9 * 1.9))]);
  const add = (i, s) => { const x = i % n, y = (i / n) | 0; for (const [a, b, k] of K) e[((y + b + n) % n) * n + ((x + a + n) % n)] += s * k; };
  const find = (v, hi) => { let b = -1, m = hi ? -1e9 : 1e9; for (let i = 0; i < N; i++) if (on[i] === v && (hi ? e[i] > m : e[i] < m)) { m = e[i]; b = i; } return b; };
  const M = N >> 3; for (let k = 0; k < M;) { const i = (rnd() * N) | 0; if (!on[i]) { on[i] = 1; add(i, 1); k++; } }
  for (let k = 0; k < 400; k++) { const c = find(1, true); on[c] = 0; add(c, -1); const v = find(0, false); on[v] = 1; add(v, 1); if (v === c) break; }
  const e0 = e.slice(), on0 = on.slice(); for (let k = M - 1; k >= 0; k--) { const c = find(1, true); on[c] = 0; add(c, -1); rank[c] = k; }
  e.set(e0); on.set(on0); for (let k = M; k < N; k++) { const v = find(0, false); on[v] = 1; add(v, 1); rank[v] = k; }
  return Uint8Array.from(rank, (r) => (r / N) * 256);
}

const PLAIN = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '°': ' deg', '£': 'GBP ', '·': '-', '\t': ' ' };
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘“”–—…°£·\t]/g, (c) => PLAIN[c]).replace(/\r/g, '').replace(/[^\n -~]/g, '');
// Sets the text as justified columns `width` characters wide, side by side like a newspaper, so nothing re-wraps while the cells grow from the top left corner.
export function layoutText(text, width, cols, rows, out) {
  const s = plain(text || ' '); out.fill(0);
  if (s.length < 200) { const t = s.replace(/\n/g, ' '), n = Math.max(1, t.length), step = Math.max(1, Math.round(n * 0.382)); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out[r * cols + c] = (t.charCodeAt((r * step + c) % n) || 32) - 32; return; }
  const once = s.trim().replace(/\s*\n+\s*/g, ' = ').split(/ +/), reps = Math.max(1, Math.ceil(width * 150 / s.length)), words = [].concat(...Array(Math.min(reps, 12)).fill([...once, '='])), lines = [], W = Math.max(8, width - 1); let line = [], len = 0;
  const flush = (last) => { if (!line.length) return; let gaps = line.length - 1, spare = W - len; let o = ''; line.forEach((w, i) => { o += w; if (i < line.length - 1) { const g = last || spare > gaps * 1.2 ? 0 : Math.round(spare * (i + 1) / gaps) - Math.round(spare * i / gaps); o += ' '.repeat(1 + g); } }); lines.push(o); line = []; len = 0; };
  for (let w of words) { while (w.length > W) { flush(); lines.push(w.slice(0, W)); w = w.slice(W); } if (len + (line.length ? 1 : 0) + w.length > W) flush(); len += (line.length ? 1 : 0) + w.length; line.push(w); }
  if (lines.length < 2) flush(true); const L = lines.length;
  for (let c = 0; c < cols; c++) { const k = Math.floor(c / width), x = c % width, start = k * Math.max(1, Math.round(L * 0.382)); for (let r = 0; r < rows; r++) { const l = lines[(start + r) % L]; out[r * cols + c] = (l.charCodeAt(x) || 32) - 32; } }
}
