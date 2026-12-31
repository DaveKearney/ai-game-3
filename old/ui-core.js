// The ground the interface stands on: one clock that stops when paused, one input stack, one hidden region for screen readers, settings, small DOM helpers.
import css from './ui.css'; import { ERAS } from './config.js';
export const el = (cls, parent, text, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
export const button = (cls, parent, text, fn) => { const b = el(cls, parent, text, 'button'); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), str = (c, a) => (a == null ? `rgb(${c})` : `rgba(${c},${a})`);
export function createCore({ stage, audio }) {
  if (!document.getElementById('ui-css')) { const s = el('', document.head, css, 'style'); s.id = 'ui-css'; }
  const root = el('e2', stage.ui), sr = el('sr', root), catcher = el('catch', root); sr.setAttribute('aria-live', 'polite'); sr.setAttribute('role', 'log');
  const calmQ = matchMedia('(prefers-reduced-motion: reduce)'), coarseQ = matchMedia('(pointer: coarse)');
  const settings = { sound: true, music: 0.8, sfx: 0.8, voice: 1, speed: 1, crt: true, calm: calmQ.matches, auto: false };
  const ticks = new Set(), stack = []; let t = 0, last = performance.now(), paused = false;
  const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(100, now - last); last = now; if (paused) return; t += dt; for (const f of ticks) f(dt, t); }; requestAnimationFrame(loop);
  const U = {
    root, stage, audio, settings, era: 0, ERAS, stack,
    get t() { return t; }, get paused() { return paused; }, get touch() { return coarseQ.matches; }, get calm() { return settings.calm; }, get em() { return parseFloat(getComputedStyle(root).fontSize); }, get phone() { return stage.w < 700; },
    setPaused(b) { paused = b; root.classList.toggle('paused', b); },
    tick(f) { ticks.add(f); return () => ticks.delete(f); },
    sleep: (ms) => new Promise((r) => { let left = ms; const off = U.tick((dt) => { if ((left -= dt) <= 0) { off(); r(); } }); }),
    sfx: (name, o) => { try { audio?.sfx?.(name, o); } catch {} },
    announce(text) { const p = el('', sr, text, 'p'); while (sr.children.length > 4) sr.firstChild.remove(); return p; },
    // Whoever is on top of the stack gets keys and presses: { key(e) -> true if used, press(e), typing: letters are text here, block: nobody below hears }
    push(h) { stack.push(h); sync(); return () => { const i = stack.indexOf(h); if (i >= 0) { stack.splice(i, 1); sync(); } }; },
    reset() { stack.length = 0; ticks.clear(); sync(); U.setPaused(false); },
    onPause: null,
    applyAudio() { audio?.setMuted?.(!settings.sound); audio?.setVolume?.({ music: settings.music, sfx: settings.sfx, voice: settings.voice }); },
    setEra(e) {
      U.era = e; const E = ERAS[e], s = root.style, bg = rgb(E.bg), hi = rgb(E.hi), ui = rgb(E.ui), ac = rgb(E.accent), lamp = mix(hi, [255, 250, 238], e === 3 ? 0.74 : 0.45);
      const paper = [226, 211, 178].map((v, i) => Math.round(v * lamp[i] / 255 * 0.9)); root.dataset.era = e;
      for (const [k, v] of Object.entries({ hi: E.hi, veil: str(bg, 0.86), veila: str(bg, 0.76), veilb: str(bg, 0.42), veil2: str(bg, 0.93), bgc: str(bg), dim: str(mix(ui, bg, 0.3)), faint: str(mix(ui, bg, 0.7)), glow: str(ac, 0.55), glow2: str(hi, 0.35), paper: str(paper), paper2: str(mix(paper, [20, 12, 6], 0.16)), print: str(mix(paper, [52, 26, 14], 0.72)), rule: str(mix(paper, [70, 74, 92], 0.36)), margin: str(mix(paper, [150, 34, 24], 0.55)) })) s.setProperty('--' + k, v);
    },
  };
  const sync = () => { const h = stack[stack.length - 1]; catcher.style.pointerEvents = h?.press ? 'auto' : 'none'; };
  catcher.addEventListener('pointerdown', (e) => { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); stack[stack.length - 1]?.press?.(e); });
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const h = stack[stack.length - 1]; root.classList.add('keys');
    if (e.key === 'Escape' && h?.esc) { h.esc(e); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!e.repeat && U.onPause && (e.key === 'Escape' || (/^p$/i.test(e.key) && !h?.typing && !stage.gameNow))) { U.onPause(); e.preventDefault(); return; }
    if (h?.key?.(e)) e.preventDefault(); if (h?.block) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointerdown', () => root.classList.remove('keys'), true);
  // Lengths shared by everything, in whole pixels, so columns line up whatever the size of the type in them.
  const layout = () => { const w = stage.w || innerWidth, h = stage.h || innerHeight, em = U.em, small = w < 700, s = root.style, px = (k, v) => s.setProperty(k, Math.round(v) + 'px'); px('--x', small ? em * 1.45 : Math.max(em * 9.4, w * 0.12)); px('--side', small ? em * 1.45 : Math.max(em * 2, w * 0.03)); s.setProperty('--b', `calc(${Math.round(small ? em * 2.5 : h < 480 ? em * 1.6 : Math.max(em * 3.2, h * 0.084))}px + env(safe-area-inset-bottom))`); };
  window.addEventListener('resize', () => requestAnimationFrame(layout)); layout();
  // Settings that reach into the picture work without the lead: no CRT, no glitch flashes.
  stage.onUpdate?.(() => { const p = stage.ascii?.params; if (!p) return; if (!settings.crt && p.crt) stage.ascii.set({ crt: 0 }); if (settings.calm && p.glitch) stage.ascii.set({ glitch: 0 }); });
  U.setEra(0); return U;
}
export const isGo = (e) => !e.repeat && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight');
