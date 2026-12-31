// Answers. Text that is lit by the pointer, letter by letter, and a hairline underneath that records how long you take.
import { el, button, smart, isGo } from './ui-core.js';
const LIT = 0.62;                                                                                           // the quietest an answer may be: still 7:1 on black
export function createChoice(U) {
  const ptr = { x: -9999, y: -9999, on: false }; window.addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = e.pointerType !== 'touch'; ptr.moved = U.real; }, { passive: true });
  // items: [{ id, text, open?, spent? }]. pick(id, ms) is called once, after the chosen one has stayed a moment.
  function ask(parent, items, { trace = true, linger = 900, label = '' } = {}) {
    parent.setAttribute('role', 'group'); parent.setAttribute('aria-label', label || 'Your answer'); /* a click meant for the line before must not answer */ let at = -1, over = -1, chosen = false, born = U.real, boxes = null, res; const done = new Promise((r) => { res = r; });
    const rows = items.map((o, i) => { const b = button('opt' + (o.open === false ? ' shut' : '') + (o.spent ? ' spent' : ''), parent, null, (e) => { if (e.detail && U.real - born < 500 / U.speed) return; pick(i); }); b.setAttribute('aria-label', smart(o.text)); const n = el('n', b, i + 1, 'span'); n.setAttribute('aria-hidden', 'true'); const t = el('t', b, null, 'span'); t.setAttribute('aria-hidden', 'true');
      const cs = []; for (const part of smart(o.text).split(/(\s+)/)) { if (/^\s*$/.test(part)) { t.append(part); continue; } const w = el('w', t, null, 'span'); for (const c of part) cs.push({ e: el('', w, c, 'span'), v: LIT }); }
      b.addEventListener('focus', () => { at = i; }); b.addEventListener('blur', () => { if (at === i) at = -1; }); b.style.setProperty('--i', i); return { b, cs, shut: o.open === false, heat: 0 }; });
    const cv = trace ? el('trace', parent, null, 'canvas') : null, g = cv?.getContext('2d'), line = []; let kick = 0, y = 0, told = false; cv?.setAttribute('aria-hidden', 'true');
    const measure = () => { boxes = rows.map((r) => { const q = r.b.getBoundingClientRect(); return { q, cs: r.cs.map((c) => { const k = c.e.getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height / 2]; }) }; }); };
    const off = U.tick((dt) => {
      if (!parent.isConnected) return off(); if (chosen) return; if (!boxes || boxes.w !== U.stage.w || boxes.h !== U.stage.h || U.real - born < 1600) { measure(); boxes.w = U.stage.w; boxes.h = U.stage.h; }
      const hot = ptr.on ? boxes.findIndex(({ q }) => ptr.x > q.left - 12 && ptr.x < q.right + 12 && ptr.y > q.top && ptr.y < q.bottom) : -1; if (hot !== over && hot >= 0) { if (over >= 0 || U.real - born > 400) kick = 1; U.sfx('ui:move', { i: hot }); } over = hot;
      rows.forEach((r, i) => { const want = i === hot || i === at ? 1 : 0, sp = r.shut ? 0.0022 : 0.012; r.heat += (want - r.heat) * Math.min(1, dt * sp); const top = r.shut ? 0.8 : 1, R = 150;     // the ones that are not you any more are slow, and never quite light
        for (let k = 0; k < r.cs.length; k++) { const c = r.cs[k], [cx, cy] = boxes[i].cs[k], d = ptr.on ? Math.max(0, 1 - Math.hypot(ptr.x - cx, (ptr.y - cy) * 1.8) / R) : 0, v = LIT + (top - LIT) * Math.min(1, r.heat * 0.85 + d * d * (r.shut ? r.heat : 1)); if (Math.abs(v - c.v) > 0.015) { c.v = v; c.e.style.opacity = v.toFixed(2); } } });
      if (g) { const s = (U.real - born) / 1000; if (s > 7 && !told) { told = true; U.sfx('ui:notice'); } const W = cv.clientWidth, H = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
        const x = Math.min(1, s / 26); kick *= Math.pow(0.004, dt / 1000); y = Math.sin(s * 41) * kick * 0.8 + Math.sin(s * 5.1) * 0.05 + Math.sin(s * 13.7) * 0.03; if (x < 1) line.push(x, y);
        g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = Math.min(0.42, Math.max(0, (s - 1.6) * 0.12)); g.strokeStyle = '#d9d6cf'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < line.length; i += 2) g.lineTo(line[i] * W, H / 2 + line[i + 1] * H * 0.45); g.stroke(); }
    });
    function pick(i) { if (chosen || U.real - born < 140 / U.speed) return; chosen = true; const ms = U.real - born, r = rows[i]; U.sfx(r.shut ? 'ui:refuse' : 'ui:pick', { i }); parent.classList.add('done'); r.b.classList.add('chosen'); for (const x of rows) { x.b.disabled = true; } for (const c of r.cs) c.e.style.opacity = r.shut ? 0.8 : 1; if (r.shut) r.b.classList.add('no');
      document.activeElement?.blur?.(); pop(); U.sleep(r.shut ? 620 : linger).then(() => { off(); res({ id: items[i].id, ms: Math.round(ms) }); }); }
    const move = (d) => { const n = rows.length, k = at < 0 ? (d > 0 ? 0 : n - 1) : (at + d + n) % n; if (at >= 0) kick = 1; rows[k].b.focus({ preventScroll: true }); U.sfx('ui:move', { i: k }); };
    const pop = U.push({ key(e) { if (e.repeat) return true; const k = +e.key; if (k >= 1 && k <= rows.length) { pick(k - 1); return true; } if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { move(1); return true; } if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { move(-1); return true; } if (isGo(e)) { if (at >= 0) pick(at); return true; } return false; } });
    return { done, rows, close() { off(); pop(); } };
  }
  return { ask };
}
