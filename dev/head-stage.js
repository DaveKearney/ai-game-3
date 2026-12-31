// A copy of stage.js reduced to what the face needs, so that the dev page can pick its own ASCII renderer.
import * as THREE from 'three'; import { fontsReady } from '../src/fonts.js'; import { ERAS } from '../src/config.js';
export async function miniStage(createAscii, dpr = 1) {
  await Promise.resolve(fontsReady).catch(() => {}); const gl = document.createElement('canvas'); gl.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block'; document.body.appendChild(gl);
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }), ascii = createAscii(renderer);
  const S = { renderer, ascii, gl, w: innerWidth, h: innerHeight, dpr, era: 0, t: 0, view: null, paused: false, setEra(e) { S.era = e; ascii.set(ERAS[e]); }, setView(v) { S.view = v; }, frame(dt) { S.t += dt; S.view.update?.(dt, S.t); ascii.render(S.view.scene, S.view.camera, dt); } };
  renderer.setPixelRatio(dpr); renderer.setSize(S.w, S.h, false); ascii.resize(S.w, S.h, dpr); let last = performance.now(); const loop = (n) => { requestAnimationFrame(loop); const d = Math.min(.05, (n - last) / 1000); last = n; if (!S.paused) S.frame(d); }; requestAnimationFrame(loop); return S;
}
