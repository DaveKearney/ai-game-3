// Unpacks src/head-data.bin (made by dev/head-build/bake.py) once and keeps it. Lengths in centimetres, +Y up, +Z out of the face, +X the head's own left.
import packed from './head-data.bin'; import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
let D = null, going = null;
// All at once (about 100 ms the first time) ...
export function headData() { if (!D) { const it = unpack(unzlibSync(packed)); while (!it.next().done); } return D; }
// ... or a few milliseconds at a time, with the inflating done by the browser off the main thread.
export function headDataAsync(pause) {
  return D ? Promise.resolve(D) : (going ||= (async () => {
    let raw; try { raw = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch { await pause(); raw = unzlibSync(packed); }
    const it = unpack(raw); let t = performance.now(); while (!D && !it.next().done) if (performance.now() - t > 5) { await pause(); t = performance.now(); } return D; })());
}
function* unpack(raw) {
  const dv = new DataView(raw.buffer, raw.byteOffset), ml = dv.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + ml))), base = 4 + ml;
  const arr = (name, scale = 0) => { const [kind, off, len, c] = meta.arr[name], o = base + off;
    if (kind === 'u8') return raw.slice(o, o + len); if (kind === 'i8') return new Int8Array(raw.slice(o, o + len).buffer); if (kind === 'f32') return new Float32Array(raw.slice(o, o + len * 4).buffer);
    const out = scale ? new Float32Array(len) : new Uint16Array(len), n = len / c; let p = 0;
    for (let k = 0; k < c; k++) { let a = 0; for (let i = 0; i < n; i++, p++) { const z = raw[o + p] | (raw[o + len + p] << 8); a += z & 1 ? -((z + 1) >> 1) : z >> 1; out[i * c + k] = scale ? a * scale : a; } } return out; };
  const S = meta.step, E = meta.estep, mir = arr('mir'), shapes = {};
  for (const [k, sided] of meta.shapes) { yield; const idx = arr('x:' + k), d = arr('d:' + k, E), a = arr('a:' + k), ao = new Float32Array(a.length); for (let i = 0; i < a.length; i++) ao[i] = a[i] / 127;
    if (!sided && k !== 'jawLeft' && k !== 'mouthLeft') { shapes[k] = { idx, d, ao, sx: 1 }; continue; }
    const other = new Uint16Array(idx.length); for (let i = 0; i < idx.length; i++) other[i] = mir[idx[i]];
    if (sided) { shapes[k + 'Left'] = { idx, d, ao, sx: 1 }; shapes[k + 'Right'] = { idx: other, d, ao, sx: -1 }; } else { shapes[k] = { idx, d, ao, sx: 1 }; shapes[k.replace('Left', 'Right')] = { idx: other, d, ao, sx: -1 }; } }
  const idAff = arr('idAff'), ids = {}; for (let i = 0; i < meta.ops.length; i++) { yield; const k = meta.ops[i]; ids[k] = { d: arr('i:' + k, E), ao: arr('o:' + k), aff: idAff.subarray(i * 32, i * 32 + 32), look: meta.params[k] || {} }; }
  yield; const a0 = arr('ao'), ao = new Float32Array(meta.n).fill(0.6); for (let i = 0; i < a0.length; i++) ao[i] = a0[i] / 255;
  const hair = { ns: meta.hair[0], seg: meta.hair[1], p: arr('hP', meta.hair[2]), n: arr('hN'), tone: arr('hT') }; yield;
  const pos = arr('pos', S), tri = arr('tri'); yield;
  D = { meta, n: meta.n, nSkin: meta.nSkin, nSoft: meta.nSoft, eye: meta.eye, pos, tri, lash: arr('lash'), lashUV: arr('lashUV'), ao, ns: arr('ns'), masks: arr('masks'), shapes, ids, jaw: arr('jaw'), hair,
    up: { pos: arr('upPos', S), tri: arr('upTri'), tag: arr('upTag') }, lo: { pos: arr('loPos', S), tri: arr('loTri'), tag: arr('loTag') } };
}
