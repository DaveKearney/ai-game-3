// The way in, and the quiet menu.
import { el, button, num, isGo } from './ui-core.js'; import { RUN, CHAPTERS } from './config.js'; import { bonusMenu } from './bonus/index.js';
export function createTitle(U, R) {
  const S = U.settings, flip = (k, b, text) => { S[k] = !S[k]; U.apply(); b.textContent = text(); U.sfx('ui:pick', {}); };
  const words = { sound: () => (S.sound ? 'sound on' : 'sound off'), calm: () => (S.calm ? 'less motion' : 'full motion'), big: () => (S.big ? 'larger text' : 'normal text') };
  const toggle = (p, k) => { const b = button('row', p, words[k](), () => flip(k, b, words[k])); return b; };
  const arrows = (box, e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return false; const l = [...box.querySelectorAll('button.row')].filter((b) => b.offsetParent), i = l.indexOf(document.activeElement); l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length]?.focus({ preventScroll: true }); return true; };
  // Black, and one light.
  function title({ run = 4117, check, kept } = {}) {
    document.title = 'EPOCH'; U.root.classList.add('titling'); const L = el('layer title', U.root), light = el('light', L), mid = el('mid', L), h = el('name', mid, null, 'h1'); h.setAttribute('aria-label', 'EPOCH'); for (const c of 'EPOCH') el('', h, c, 'span').setAttribute('aria-hidden', 'true');
    const main = el('main', mid), go = button('row begin', main, kept ? 'Continue' : 'Start'), num1 = el('run', L, num(run)); num1.setAttribute('aria-label', `Run ${num(run)}`); const foot = el('foot', L), warn = el('warn', foot, null, 'div'); el('', warn, 'Headphones, if you have them. In the dark, if you can.', 'p');
    const opts = el('opts', foot), codeB = button('row', opts, 'restore code'); if (kept) { el('where', go, `${CHAPTERS[kept.chapter].bin} ${kept.name.toLowerCase()}`, 'span'); R.see(kept.chapter); } else if (run > RUN) R.see(99);   // a finished game has read it all
    const againB = kept ? button('row', main, 'Start again') : null, recB = R.seen ? button('row', main, 'The record') : null; toggle(opts, 'sound'); toggle(opts, 'calm'); toggle(opts, 'big'); const bonusB = button('row', el('bonus', foot), 'Bonus'); el('light2', light); U.show(L);
    return new Promise((res) => {
      let shown = false, leaving = false, t0 = U.real, moved = 0, sub = null, pop; const reveal = () => { if (shown) return; shown = U.real || 1; L.classList.add('told'); U.sfx('ui:open'); };
      const off = U.tick(() => { if (!shown && U.real - t0 > 6500) reveal(); }), mm = (e) => { if (e.pointerType === 'touch') return; moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (moved > 24 && U.real - t0 > 700) reveal(); }; window.addEventListener('pointermove', mm);
      const end = async (r) => { if (leaving) return; leaving = true; U.sfx('ui:begin'); off(); window.removeEventListener('pointermove', mm); pop(); L.classList.add('leave'); document.activeElement?.blur?.(); await U.sleep(U.calm ? 500 : 1500); U.root.classList.remove('titling'); L.remove(); U.closers.delete(L); res(r); };
      const press = () => { if (U.real - t0 < 350) return; if (!shown) reveal(); };   // a press on empty black only brings the menu up. The buttons start the game
      const enter = () => { if (!shown) press(); else if (U.real - shown > 1100 / U.speed) end({ carry: !!kept }); };
      go.addEventListener('click', () => end({ carry: !!kept }));
      againB?.addEventListener('click', () => { if (againB.dataset.sure) return end({}); againB.dataset.sure = 1; againB.textContent = 'Start again and lose your place?'; }); againB?.addEventListener('blur', () => { delete againB.dataset.sure; againB.textContent = 'Start again'; });   // the old place goes when the new game reaches level 1
      const closeSub = () => { sub?.pop(); U.fadeOut(sub?.el, 300); const b = sub?.from; sub = null; L.classList.remove('under'); b?.focus({ preventScroll: true }); };
      recB?.addEventListener('click', () => { L.classList.add('under'); const r = R.reread(U.root, closeSub); sub = { el: r.el, from: recB, pop: U.push({ key: r.key, esc: closeSub }) }; });
      bonusB.addEventListener('click', () => { L.classList.add('under'); const r = bonusMenu(U, U.root, closeSub, arrows); sub = { el: r.el, from: bonusB, pop: U.push({ key: r.key, esc: closeSub }) }; });
      codeB.addEventListener('click', () => { L.classList.add('under'); const p = el('page code', U.root), f = el('', p, null, 'form'), lab = el('', f, 'Restore code', 'label'), i = el('', f, null, 'input'), say = el('say', f, '', 'p'), row = el('two', f), ok = el('row', row, 'carry on', 'button'); ok.type = 'submit'; button('row', row, 'back', closeSub);
        i.id = 'e3code'; lab.htmlFor = i.id; Object.assign(i, { autocomplete: 'off', spellcheck: false, maxLength: 24, placeholder: '00000-00000-00000' }); i.setAttribute('autocapitalize', 'characters'); i.setAttribute('autocorrect', 'off'); say.setAttribute('role', 'status');
        i.addEventListener('input', () => { const at = i.selectionStart === i.value.length, v = i.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15); if (at) i.value = v.replace(/(.{5})(?=.)/g, '$1-'); say.textContent = ''; });
        f.addEventListener('submit', (e) => { e.preventDefault(); const c = i.value.trim(); if (!c) return i.focus(); if (check && !check(c)) { say.textContent = 'We don\u2019t know that code.'; U.sfx('ui:refuse'); i.select(); return; } sub.pop(); U.fadeOut(p, 300); sub = null; end({ code: c }); }); U.show(p); i.focus(); sub = { el: p, from: codeB, pop: U.push({ key: () => false, esc: closeSub }) }; });
      pop = U.push({ press, key(e) { if (e.key === 'Tab') { reveal(); return false; } if (arrows(L, e)) { reveal(); return true; } if (isGo(e)) { const a = document.activeElement; if (a?.tagName === 'BUTTON' && L.contains(a)) { a.click(); return true; } enter(); return true; } return false; }, esc: () => {} }); U.closers.add(L); L._close = () => { off(); window.removeEventListener('pointermove', mm); U.root.classList.remove('titling'); };
    });
  }
  // The menu. ctx: { code, skip, after: run has been switched off once, run, leave, done }
  function menu(ctx) {
    const L = el('layer menu', U.root), box = el('box', L); L.setAttribute('role', 'dialog'); L.setAttribute('aria-modal', 'true'); L.setAttribute('aria-label', 'Paused'); let sub = null, pop, open = true;
    const close = () => { if (!open) return; open = false; pop(); U.fadeOut(sub?.el, 260); U.fadeOut(L, 260); ctx.done(); }, back = () => { if (!sub) return close(); U.fadeOut(sub.el, 260); sub = null; box.classList.remove('under'); box.querySelector('button')?.focus({ preventScroll: true }); };
    const first = button('row', box, 'continue', close); if (ctx.skip) button('row', box, 'skip this level', () => { close(); ctx.skip(); }); toggle(box, 'sound'); toggle(box, 'big'); toggle(box, 'calm');
    button('row', box, 'the record', () => { box.classList.add('under'); sub = R.reread(L, back); });
    if (ctx.code) { const c = el('codebox', box); el('lab', c, 'restore code', 'span'); const v = el('val', c, ctx.code, 'span'), b = button('row small', c, 'copy', async () => { let ok = false; try { await navigator.clipboard.writeText(ctx.code); ok = true; } catch { const r = document.createRange(); r.selectNodeContents(v); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch {} } b.textContent = ok ? 'copied' : 'write it down'; }); el('lab2', box, U.save?.ok ? 'This device keeps your place at the start of each level. The code brings you back on another one.' : 'It brings you back to the start of this level. Nothing else is kept.', 'p'); }
    const lv = button('row', box, 'leave', () => { if (U.save?.ok || lv.dataset.sure) { close(); ctx.leave(); return; } lv.dataset.sure = 1; lv.textContent = 'leave. Nothing is saved'; }); lv.addEventListener('blur', () => { delete lv.dataset.sure; lv.textContent = 'leave'; });   // your place is kept, so there is nothing to warn about. It only asks when this browser cannot save
    pop = U.push({ block: true, esc: back, key(e) { if (sub?.key?.(e)) return true; if (e.key === 'Tab') { const l = [...(sub?.el || box).querySelectorAll('button,[tabindex]')], i = l.indexOf(document.activeElement); l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length]?.focus(); return true; } if (!sub && arrows(box, e)) return true; if (isGo(e)) { document.activeElement?.closest?.('button')?.click(); return true; } return false; } });
    L.addEventListener('click', (e) => { if (e.target === L && !sub) close(); }); U.show(L); first.focus({ preventScroll: true }); return { close };
  }
  return { title, menu };
}
