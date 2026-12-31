// Draws any three.js scene as text characters. (ASCII agent owns this file, ascii-glyphs.js and ascii-shaders.js)
//   const a = createAscii(renderer); a.resize(w, h, dpr); a.set({ cell, bg, ink, hi, mono, ... }); a.tween({ cell: 34 }, 7); a.render(scene, camera, dt)
// Order of work each frame: scene -> small HDR buffer -> tone-mapped sub-cells (4x8 per character) -> cell averages -> blur (local contrast)
//   -> choose glyphs (tone + shape + last frame's choice) -> colour the ink so ink x coverage = the brightness wanted -> glow -> full-size page.
// Good to know:
//   Brightness is exact, so a scene looks equally bright at any cell size. The tone curve (AgX, a little punchier) is the same for characters and for `real`.
//   `cell` is in CSS px at desktop size; phones get smaller characters and very large windows larger ones. Read cols, rows, cellW, cellH for the true grid. It starts at the top left corner.
//   textMix as a tween ripples out from `origin` (screen fractions, 0,0 = top left) over the whole tween; as a set() it is instant. Text is justified for reading at cell 34, a new line in `text` becomes " = ".
//   render(scene, camera, dt, target) draws into a render target instead of the page (linear light, for use as a texture).
//   Any colour or number can be tweened. set() on a key stops its tween. stats = { calls, triangles } of the last scene render.
import * as THREE from 'three';
import { ASPECT, PER_ROW, COUNT, buildAtlas, buildField, measure, blueNoise, layoutText } from './ascii-glyphs.js';
import * as G from './ascii-shaders.js';

let glyphs = null, blue = null;                            // measured once, shared by every renderer on the page
const COLOURS = ['bg', 'ink', 'hi'], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x) => x * x * (3 - 2 * x);
export function createAscii(renderer) {
  const params = { cell: 14, bg: '#000000', ink: '#888888', hi: '#ffffff', mono: 1, crt: 0, exposure: 1, gamma: 0.85, fade: 0, textMix: 0, real: 0, glitch: 0, text: 'TRAFFIC NIL GA ',
    contrast: 0.5, fine: -1, glow: 1, wrap: 0, origin: [0.28, 0.32] };   // extras: local contrast, light inside letters (-1 = by cell size), glow, text width (0 = automatic), where the text ripple starts
  const H = THREE.HalfFloatType, N = THREE.NearestFilter, L = THREE.LinearFilter, B = THREE.UnsignedByteType, sizes = new Map();
  const rt = (type, filter, o = {}) => { const r = new THREE.WebGLRenderTarget(4, 4, { type, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false, ...o }); sizes.set(r, [4, 4]); return r; };
  const data = (d, w, h, format, type, filter = N) => { const t = new THREE.DataTexture(d, w, h, format, type); t.minFilter = t.magFilter = filter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  // Buffers only grow (or shrink when far too big), so a changing cell size does not reallocate every frame; the used part is the viewport.
  const fit = (r, w, h, capW = w, capH = h) => { const s = sizes.get(r); if (s[0] < w || s[1] < h || s[0] * s[1] > 2.5 * capW * capH) { s[0] = Math.max(w, capW); s[1] = Math.max(h, capH); r.setSize(s[0], s[1]); } r.viewport.set(0, 0, w, h); return s; };

  const m = (glyphs ||= measure()), noise = (blue ||= blueNoise(64));
  const T = { shp: data(m.data, m.count, 9, THREE.RGBAFormat, THREE.FloatType), noise: data(noise, 64, 64, THREE.RedFormat, B), atlas: null, field: null, page: null, cover: null };
  const rScene = rt(H, L, { depthBuffer: true, samples: 4 }), rSub = rt(H, L), rAvg = rt(H, N), rTmp = rt(H, N), rBlur = rt(H, N), rPick = [rt(B, N), rt(B, N)], rInk = [rt(H, N, { count: 2 }), rt(H, N, { count: 2 })];
  rInk.forEach((r) => { r.textures[1].minFilter = r.textures[1].magFilter = L; }); const LEVELS = 4, rDown = [], rUp = []; for (let i = 0; i < LEVELS; i++) { rDown.push(rt(H, L)); rUp.push(rt(H, L)); }
  let rFull = null, rDump = null;

  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(geo), qs = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad); qs.matrixWorldAutoUpdate = false;
  const v2 = () => new THREE.Vector2(), mats = [];
  const mat = (fragmentShader, uniforms, defines) => { const u = {}; for (const k in uniforms) u[k] = { value: uniforms[k] }; const x = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.VERT, fragmentShader, uniforms: u, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false }); mats.push(x); return x; };
  const M = {
    crop: mat(G.CROP, { full: null, px: v2(), res: v2(), off: 0 }), sub: mat(G.SUB, { src: null, used: v2(), k: 1, gamma: 1, exposure: 1 }), avg: mat(G.AVG, { sub: null, subCap: v2(), gamma: 1 }),
    blurX: mat(G.BLUR, { tex: null, dir: v2().set(1, 0), lim: v2(), ch: 3 }), blurY: mat(G.BLUR, { tex: null, dir: v2().set(0, 1), lim: v2(), ch: 0 }),
    pick: mat(G.pick(m.count), { avg: null, blurT: null, contrast: 0, sub: null, shp: T.shp, noise: T.noise, prev: null, keep: 0, covMax: m.max, tune: new THREE.Vector4(0.06, 0.2, 1.6, 6.5) }),
    ink: mat(G.INK, { avg: null, blurT: null, contrast: 0, pick: null, before: null, page: null, ink: new THREE.Color(), hi: new THREE.Color(), grid: v2(), cs: v2(), res: v2(), origin: v2(), mono: 1, covMax: m.max, textMix: 0, textFloor: 0, glitch: 0, time: 0, decay: 0 }),
    down: mat(G.DOWN, { tex: null, size: v2(), use: v2(), r: 1 }), up: mat(G.UP, { tex: null, add: null, size: v2(), gain: 1 }),
    out: mat(G.out, { exposure: 1, full: null, glow: null, res: v2(), bg: new THREE.Color(), fade: 0, dpr: 1, time: 0, glowGain: 1, lin: 0, cells: null, atlas: null, field: null, sub: null, avg: null, cs: v2(), as: v2(), atlasSize: v2(), subCap: v2(), crt: 0, real: 0, fine: 0 }),
    plain: mat(G.out, { exposure: 1, full: null, glow: null, res: v2(), bg: new THREE.Color(), fade: 0, dpr: 1, time: 0, glowGain: 1, lin: 0 }, { PLAIN: 1 }), dump: null,
  };
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(qs, cam); };

  let w = 2, h = 2, dpr = 1, W = 2, HH = 2, cols = 8, rows = 8, cw = 8, ch = 14, time = 0, flip = 0, gridKey = '', lastScene = null, lastCam = null, keep = 0, veil = 0, idle = 0;
  let atlas = null, atlasAge = 0, tweens = []; const cache = new Map(), col = { bg: new THREE.Color(), ink: new THREE.Color(), hi: new THREE.Color() };
  // Phones get smaller characters in the early eras and very large windows larger ones, so the picture always has roughly 60-300 columns.
  const scale = (c) => { const s = Math.min(w, h); return s < 700 ? Math.min(c, 9) + Math.max(0, c - 9) * clamp((s - 250) / 450, 0.3, 1) : c * Math.max(1, s / 1080); };
  const snapH = (c) => Math.max(6, Math.round(scale(c) * dpr)), snapW = (H1) => Math.max(3, Math.round(H1 * ASPECT));
  const cellTween = () => tweens.find((t) => t.k === 'cell');

  function useAtlas(a) { atlas = a; T.atlas = a.tex; }
  function getAtlas(H1, W1, crisp) {
    const from = params.textMix >= 1 ? 190 : 0, key = `${W1}x${H1}${crisp ? 'c' : ''}${from}`; let a = cache.get(key);
    if (!a) { a = buildAtlas(W1, H1, crisp, from); a.tex = data(a.data, a.w, a.h, THREE.RedFormat, B, L); if (cache.size > 7) { const [k, old] = cache.entries().next().value; cache.delete(k); old.tex.dispose(); old.field?.dispose(); } }
    cache.delete(key); cache.set(key, a); return a;
  }
  function grid(dt) {
    const t = cellTween(), t0 = ch;
    if (t) { const h0 = snapH(t.a), h1 = snapH(t.b), e = t.e; ch = h0 + (h1 - h0) * e; cw = ch * (snapW(h0) / h0 * (1 - e) + snapW(h1) / h1 * e); } else { ch = snapH(params.cell); cw = snapW(ch); }
    cols = Math.ceil(W / cw - 1e-3); rows = Math.ceil(HH / ch - 1e-3); atlasAge += dt;
    if (t) { const r = ch / (atlas?.ch || 1); if (r > 1.09 || r < 0.93 || (atlas.from && params.textMix < 1)) { const H1 = Math.round(clamp(ch * (t.b > t.a ? 1.07 : 0.95), 6, Math.max(snapH(t.a), snapH(t.b)))); useAtlas(getAtlas(H1, Math.round(H1 * cw / ch), false)); atlasAge = 0; } }
    else if (!atlas || atlas.ch !== ch || atlas.cw !== cw || !atlas.crisp || (atlas.from && params.textMix < 1)) { const crisp = !atlas || atlasAge > 0.25 || t0 === ch; if (crisp || atlas.ch !== ch) { const a = getAtlas(ch, cw, crisp); a.crisp = crisp; useAtlas(a); atlasAge = 0; } }
    const key = `${cols}|${rows}|${cw}|${ch}`; if (key !== gridKey) { gridKey = key; keep = 0; }
  }
  let page = { text: null, width: 0, cols: 0, rows: 0 };
  function setPage() {
    const t = cellTween(), big = Math.max(34, params.cell, t ? t.b : 0), H1 = snapH(big), width = params.wrap || Math.max(12, Math.floor(W / snapW(H1)) + 1);
    if (page.text === params.text && page.width === width && page.cols >= cols && page.rows >= rows) return;
    page = { text: params.text, width, cols: Math.max(cols, page.width === width ? page.cols : 0), rows: Math.max(rows, page.width === width ? page.rows : 0) };
    const d = new Uint8Array(page.cols * page.rows); layoutText(params.text, width, page.cols, page.rows, d); T.page?.dispose(); T.page = data(d, page.cols, page.rows, THREE.RedFormat, B);
  }

  const P0 = new THREE.Matrix4(), P1 = new THREE.Matrix4(), C = new THREE.Matrix4(), stats = { calls: 0, triangles: 0 };
  function drawScene(target, scene, camera) { renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; }
  function drawFull(scene, camera) { const samples = scene.userData.flat ? 0 : 4; if (rFull && rFull.samples !== samples) { rFull.dispose(); sizes.delete(rFull); rFull = null; } if (!rFull) rFull = rt(H, L, { depthBuffer: true, samples }); const s = sizes.get(rFull); if (s[0] !== W || s[1] !== HH) { rFull.setSize(W, HH); s[0] = W; s[1] = HH; } drawScene(rFull, scene, camera); }
  function pyramid(tex, ux, uy, r) {
    let a = Math.max(8, Math.ceil(w / 6)), b = Math.max(8, Math.ceil(h / 6)), src = tex, d = M.down.uniforms, u = M.up.uniforms;
    for (let i = 0; i < LEVELS; i++) { const s = sizes.get(rDown[i]); if (s[0] !== a || s[1] !== b) { rDown[i].setSize(a, b); rUp[i].setSize(a, b); s[0] = a; s[1] = b; } d.tex.value = src; d.size.value.set(a, b); d.use.value.set(i ? 1 : ux, i ? 1 : uy); d.r.value = i ? 1 : r; pass(M.down, rDown[i]); src = rDown[i].texture; a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); }
    for (let i = LEVELS - 2; i >= 0; i--) { const s = sizes.get(rDown[i]); u.tex.value = src; u.add.value = rDown[i].texture; u.size.value.set(s[0], s[1]); u.gain.value = 0.8; pass(M.up, rUp[i]); src = rUp[i].texture; }
    return src;
  }
  // Everything from the scene to the coloured cells.
  function cells(scene, camera, dt, fromFull) {
    const k = rows * 8 < 520 ? 2 : 1, sw = cols * 4 * k, sh = rows * 8 * k, t = cellTween(), small = t ? Math.min(ch, snapH(t.a), snapH(t.b)) : ch, capC = Math.max(cols, Math.ceil(W / snapW(Math.round(small)))), capR = Math.max(rows, Math.ceil(HH / small)), u = (x) => M[x].uniforms;
    fit(rScene, sw, sh, Math.max(sw, capC * 4), Math.max(sh, capR * 8)); const Q = fit(rSub, cols * 4, rows * 8, capC * 4, capR * 8); for (const r of [rAvg, rTmp, rBlur, ...rPick, ...rInk]) fit(r, cols, rows, capC, capR);
    if (fromFull) { const c = u('crop'); c.full.value = rFull.texture; c.px.value.set(cols * cw / sw, rows * ch / sh); c.res.value.set(W, HH); c.off.value = HH - rows * ch; pass(M.crop, rScene); }
    else { // the grid overhangs the right and bottom edges, so widen the view by exactly that much without touching the camera's own settings
      const X = W / (cols * cw), Y = HH / (rows * ch); P0.copy(camera.projectionMatrix); P1.copy(camera.projectionMatrixInverse); C.set(X, 0, 0, X - 1, 0, Y, 0, 1 - Y, 0, 0, 1, 0, 0, 0, 0, 1);
      camera.projectionMatrix.premultiply(C); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); drawScene(rScene, scene, camera); camera.projectionMatrix.copy(P0); camera.projectionMatrixInverse.copy(P1); }
    renderer.info.autoReset = false; const g = params.gamma / 0.85 / 2.2;
    let a = u('sub'); a.src.value = rScene.texture; a.used.value.set(sw, sh); a.k.value = k; a.exposure.value = params.exposure; a.gamma.value = g; pass(M.sub, rSub);
    a = u('avg'); a.sub.value = rSub.texture; a.subCap.value.set(Q[0], Q[1]); a.gamma.value = g; pass(M.avg, rAvg);
    a = u('blurX'); a.tex.value = rAvg.texture; a.lim.value.set(cols - 1, rows - 1); pass(M.blurX, rTmp); a = u('blurY'); a.tex.value = rTmp.texture; a.lim.value.set(cols - 1, rows - 1); pass(M.blurY, rBlur);
    const now = rPick[flip], was = rPick[1 - flip], ink = rInk[flip];
    if (params.textMix < 1) { a = u('pick'); a.avg.value = rAvg.texture; a.blurT.value = rBlur.texture; a.contrast.value = params.contrast; a.sub.value = rSub.texture; a.prev.value = was.texture; a.keep.value = keep; pass(M.pick, now); }
    if (params.textMix > 0 || !T.page) setPage();
    a = u('ink'); a.avg.value = rAvg.texture; a.blurT.value = rBlur.texture; a.contrast.value = params.contrast; a.pick.value = now.texture; a.before.value = rInk[1 - flip].texture; a.page.value = T.page; a.ink.value.copy(col.ink); a.hi.value.copy(col.hi);
    a.grid.value.set(cols, rows); a.cs.value.set(cw, ch); a.res.value.set(W, HH); a.origin.value.fromArray(params.origin); a.mono.value = params.mono; a.textMix.value = params.textMix; a.textFloor.value = 0.018 + 0.062 * clamp((ch / dpr / (scale(34) || 34) - 0.55) / 0.35, 0, 1);
    a.glitch.value = params.glitch; a.time.value = time % 512; a.decay.value = params.crt > 0.3 && keep ? Math.exp(-dt / (0.075 * params.crt)) : 0; pass(M.ink, ink);
    keep = 1; flip = 1 - flip; return ink;
  }

  const api = {
    params, stats, get cols() { return cols; }, get rows() { return rows; }, get cellW() { return cw / dpr; }, get cellH() { return ch / dpr; },   // size of one character in CSS px
    resize(W0, H0, r = 1) { w = Math.max(1, W0); h = Math.max(1, H0); dpr = r; W = Math.max(1, Math.floor(w * dpr)); HH = Math.max(1, Math.floor(h * dpr)); grid(1); },
    set(p) { for (const k in p) { if (p[k] === undefined) continue; if (tweens.length) tweens = tweens.filter((t) => t.k !== k); params[k] = p[k]; if (COLOURS.includes(k)) col[k].set(p[k]); if (k === 'cell') grid(0); } },
    tween(p, secs = 1) {
      for (const k in p) { const isCol = COLOURS.includes(k); if (secs <= 0.02 || !(isCol || typeof p[k] === 'number') || typeof params[k] !== typeof p[k]) { api.set({ [k]: p[k] }); continue; }
        tweens = tweens.filter((t) => t.k !== k); tweens.push({ k, a: isCol ? col[k].clone() : params[k], b: isCol ? new THREE.Color(p[k]) : p[k], raw: p[k], t: 0, e: 0, d: secs, isCol }); }
    },
    render(scene, camera, dt = 0.016, target = null) {
      time += dt; let done = false; for (const t of tweens) { t.t += dt; const x = Math.min(1, t.t / t.d); t.e = t.k === 'real' || t.k === 'textMix' ? x : smooth(x); if (t.isCol) col[t.k].copy(t.a).lerp(t.b, t.e); else params[t.k] = t.a + (t.b - t.a) * t.e; if (x >= 1) { params[t.k] = t.raw; done = true; } }
      if (done) tweens = tweens.filter((t) => t.t < t.d); grid(dt);
      if (camera.isPerspectiveCamera && Math.abs(camera.aspect - w / h) > 1e-3) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (scene !== lastScene || camera !== lastCam) keep = 0; lastScene = scene; lastCam = camera;
      const tm = renderer.toneMapping, ar = renderer.info.autoReset; renderer.toneMapping = THREE.NoToneMapping; const real = params.real, u = (real >= 1 ? M.plain : M.out).uniforms;
      if (real > 0) { idle = 0; drawFull(scene, camera); renderer.info.autoReset = false; } else if (rFull && (idle += dt) > 1) { rFull.dispose(); sizes.delete(rFull); rFull = null; }
      if (real >= 1) { veil = Math.min(1, veil + dt / 4); u.glow.value = pyramid(rFull.texture, 1, 1, 1); u.glowGain.value = 0.03 * params.glow * smooth(veil); }
      else {
        veil = 0; const ink = cells(scene, camera, dt, real > 0), cap = sizes.get(ink); u.glow.value = pyramid(ink.textures[1], W / cw / cap[0], HH / ch / cap[1], Math.max(1, w / 6 / cols * 0.6));
        u.glowGain.value = params.glow * (0.13 + 0.09 * params.crt); u.cells.value = ink.textures[0]; u.atlas.value = T.atlas; u.sub.value = rSub.texture; u.avg.value = rAvg.texture; u.cs.value.set(cw, ch); u.as.value.set(atlas.cw, atlas.ch); u.atlasSize.value.set(atlas.w, atlas.h); u.subCap.value.fromArray(sizes.get(rSub));
        u.crt.value = params.crt; u.real.value = real; u.fine.value = params.fine >= 0 ? params.fine : 0.55 * clamp((15 - params.cell) / 5, 0, 1); if (real > 0) { atlas.field ||= data(buildField(atlas), atlas.w, atlas.h, THREE.RedFormat, B, L); } u.field.value = atlas.field || T.atlas;
      }
      u.full.value = rFull?.texture || null; u.exposure.value = params.exposure; u.res.value.set(W, HH); u.bg.value.copy(col.bg); u.fade.value = params.fade; u.dpr.value = dpr; u.time.value = time % 512;
      u.lin.value = target ? 1 : 0; pass(real >= 1 ? M.plain : M.out, target); if (target) renderer.setRenderTarget(null); renderer.toneMapping = tm; renderer.info.autoReset = ar;
    },
    // The picture as plain text. Reads back from the GPU, so call it on demand and not every frame.
    dumpText() {
      if (!lastScene) return ''; if (params.real >= 1) { const real = params.real; params.real = 0; const tm = renderer.toneMapping, ar = renderer.info.autoReset; renderer.toneMapping = THREE.NoToneMapping; keep = 0; cells(lastScene, lastCam, 0, false); params.real = real; renderer.toneMapping = tm; renderer.info.autoReset = ar; }
      rDump ||= rt(B, N); M.dump ||= mat(G.DUMP, { cells: null }); rDump.setSize(cols, rows); M.dump.uniforms.cells.value = rInk[1 - flip].textures[0]; pass(M.dump, rDump); renderer.setRenderTarget(null);
      const px = new Uint8Array(cols * rows * 4); renderer.readRenderTargetPixels(rDump, 0, 0, cols, rows, px); let s = '';
      for (let r = 0; r < rows; r++) { let l = ''; for (let c = 0; c < cols; c++) { const i = (r * cols + c) * 4; l += String.fromCharCode(32 + ((px[i] + px[i + 1] * 256) % 95)); } s += l.replace(/ +$/, '') + '\n'; } return s;
    },
    dispose() { for (const r of sizes.keys()) r.dispose(); for (const a of cache.values()) { a.tex.dispose(); a.field?.dispose(); } for (const k in T) T[k]?.dispose?.(); mats.forEach((x) => x.dispose()); geo.dispose(); },
  };
  api.set({ bg: params.bg, ink: params.ink, hi: params.hi }); return api;
}
