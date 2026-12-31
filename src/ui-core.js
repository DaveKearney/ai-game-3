// The ground the interface stands on: one clock, one input stack, one hidden region for screen readers, a few DOM helpers.
import css from './ui.css';
export const el = (cls, parent, text, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.appendChild(e); return e; };
export const button = (cls, parent, text, fn) => { const b = el(cls, parent, text, 'button'); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
export const isGo = (e) => !e.repeat && (e.key === ' ' || e.key === 'Enter');
export const smart = (s) => String(s ?? '').replace(/(^|[\s(["\u201c])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/(^|[\s(\[])"/g, '$1\u201c').replace(/"/g, '\u201d');
export const num = (n) => Number(n).toLocaleString('en-GB');
export function createCore({ stage, audio }) {
  document.getElementById('ui-css') || Object.assign(el('', document.head, css, 'style'), { id: 'ui-css' });
  const root = el('e3', stage.ui), sr = el('sr', root), catcher = el('catch', root); sr.setAttribute('aria-live', 'polite'); sr.setAttribute('role', 'log');
  const calmQ = matchMedia('(prefers-reduced-motion: reduce)'), ticks = new Set(), stack = []; let last = performance.now();
  const loop = (now) => { requestAnimationFrame(loop); const ms = Math.min(100, now - last); last = now; if (U.paused) return; U.real += ms; U.t += ms * U.speed; for (const f of [...ticks]) f(ms * U.speed, U.t); };
  const sync = () => { catcher.style.pointerEvents = stack.at(-1)?.press ? 'auto' : 'none'; };
  const U = {
    root, stage, audio, speed: 1, t: 0, real: 0, paused: false, chapter: 0, settings: { sound: true, big: false, calm: calmQ.matches }, onEsc: null,
    get calm() { return U.settings.calm; }, get phone() { return stage.w < 700 || stage.w <= stage.h; },
    tick(f) { ticks.add(f); return () => ticks.delete(f); },                                             // f(ms, t): stops while the menu is open
    sleep: (ms) => new Promise((r) => { let left = ms; const off = U.tick((dt) => { if ((left -= dt) <= 0) { off(); r(); } }); }),
    sfx(name, o) { if (U.paused) return null; try { return audio?.sfx?.(name, o); } catch { return null; } },
    announce(text) { el('', sr, text, 'p'); while (sr.children.length > 5) sr.firstChild.remove(); },
    push(h) { stack.push(h); sync(); return () => { const i = stack.indexOf(h); if (i >= 0) { stack.splice(i, 1); sync(); } }; },   // { key(e) -> used?, press(e), esc(e), block: nobody else hears }
    stackClear() { const keep = stack.filter((h) => h.block); stack.length = 0; stack.push(...keep); sync(); },
    apply() { root.classList.toggle('calm', U.settings.calm); root.classList.toggle('big', U.settings.big); stage.calm = U.settings.calm; audio?.setMuted?.(!U.settings.sound); },
    fadeOut(e, ms = 500) { if (!e) return; e.classList.remove('in'); e.classList.add('gone'); setTimeout(() => e.remove(), ms); },
    show(e) { void e.offsetWidth; e.classList.add('in'); return e; },
  };
  calmQ.addEventListener?.('change', () => { U.settings.calm = calmQ.matches; U.apply(); });
  catcher.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); stack.at(-1)?.press?.(e); });
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; root.classList.add('keys'); const h = stack.at(-1);
    if (e.key === 'Escape') { if (e.repeat) return; const f = h?.esc || U.onEsc; if (f) { f(e); e.preventDefault(); } if (h?.block) e.stopImmediatePropagation(); return; }
    if (h?.key?.(e)) e.preventDefault(); if (h?.block) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointerdown', () => root.classList.remove('keys'), true);
  requestAnimationFrame(loop); root.classList.toggle('calm', U.settings.calm); stage.calm = U.settings.calm; return U;
}
