// One renderer, one loop, three layers: #gl (3D), #g2 (2D canvas for mini games), #ui (DOM), and a black sheet for fades. Owned by the lead.
// A View is { scene, camera, update?(dt, t), render?(renderer, dt), ascii?: true, shot?(name,{secs}), set?(key,val,{secs}), dispose?() }.
// Drawing: view.ascii -> through the character renderer (ONLY the head view may do this full screen); view.render -> the view draws itself (own post effects); otherwise a plain render.
import * as THREE from 'three'; import { createAscii } from './ascii.js'; import { fontsReady } from './fonts.js'; import { ERAS } from './config.js';
export async function createStage({ dpr } = {}) {
  await fontsReady.catch(() => {});
  const mk = (id, tag) => { const e = document.createElement(tag); e.id = id; e.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block'; document.body.appendChild(e); return e; };
  const gl = mk('gl', 'canvas'), g2 = mk('g2', 'canvas'), sheet = mk('sheet', 'div'), ui = mk('ui', 'div'); g2.style.pointerEvents = sheet.style.pointerEvents = ui.style.pointerEvents = 'none'; sheet.style.background = '#000'; sheet.style.opacity = 0;
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(0, 1);
  const ascii = createAscii(renderer), ctx = g2.getContext('2d'), black = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(40, 1, 0.1, 10), key: 'black' };
  let fade = 0, ft = null; const setFade = (v) => { fade = v; sheet.style.opacity = v; };
  const S = { renderer, ascii, gl, g2, ui, ctx, w: 1, h: 1, dpr: 1, era: 0, t: 0, view: black, updaters: new Set(), paused: false, get faded() { return fade; },
    setEra(e) { S.era = e; ascii.set(ERAS[e]); const r = document.documentElement.style; r.setProperty('--ui', ERAS[e].ui); r.setProperty('--accent', ERAS[e].accent); r.setProperty('--bg', ERAS[e].bg); r.setProperty('--ink', ERAS[e].ink); },
    setView(v) { S.view = v || black; },
    fade(to, secs = 0.5) { return new Promise((r) => { ft?.r(); if (secs <= 0.02) { ft = null; setFade(to); r(); } else ft = { a: fade, b: to, t: 0, s: secs, r }; }); },   // 1 = black
    onUpdate(f) { S.updaters.add(f); return () => S.updaters.delete(f); },
    frame(dt) {
      S.t += dt; if (ft) { ft.t += dt; const k = Math.min(1, ft.t / ft.s); setFade(ft.a + (ft.b - ft.a) * k); if (k === 1) { const f = ft; ft = null; f.r(); } }
      const v = S.view; v.update?.(dt, S.t); for (const f of [...S.updaters]) f(dt, S.t); if (fade >= 0.999 && !v.always) return;
      if (v.ascii) ascii.render(v.scene, v.camera, dt); else if (v.render) v.render(renderer, dt); else { renderer.setRenderTarget(null); if (v.camera.isPerspectiveCamera && v.camera.aspect !== S.w / S.h) { v.camera.aspect = S.w / S.h; v.camera.updateProjectionMatrix(); } renderer.render(v.scene, v.camera); }
    } };
  const resize = () => { S.w = innerWidth; S.h = innerHeight; S.dpr = Math.min(dpr || devicePixelRatio || 1, 2); renderer.setPixelRatio(S.dpr); renderer.setSize(S.w, S.h, false); g2.width = S.w * S.dpr; g2.height = S.h * S.dpr; ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ascii.resize(S.w, S.h, S.dpr); S.onResize?.(S.w, S.h); };
  addEventListener('resize', resize); resize(); let last = performance.now();
  const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!S.paused) S.frame(dt); }; requestAnimationFrame(loop);
  return S;
}
