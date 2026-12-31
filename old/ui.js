// Everything the player reads. createUI({ stage, audio }) -> the interface the director speaks through. (UI agent owns ui*.js, ui.css, fonts.)
// One idea runs through it: there is a single point of light. It is the cursor, the pointer, the thing that flips the digits, and it always blinks G A: I have stopped, your turn.
// audio.sfx names used here: type choice card card:flip page key pen beep
import { createCore, el, button, isGo } from './ui-core.js'; import { smart, setUnits, rhythm, play, wordTimes } from './ui-text.js';
import { card } from './ui-card.js'; import { createLog } from './ui-log.js'; import { createEnd } from './ui-end.js'; import { createTitle } from './ui-title.js';
export function createUI({ stage, audio }) {
  const U = createCore({ stage, audio }), { root, settings } = U;
  const col = el('col talk', root), veil = el('veil', col), kept = el('kept', col), now = el('now', col), cap = el('cap', root), capVeil = el('veil', cap), hintEl = el('hint', root), toastEl = el('toast', root), busyEl = el('busy', root), corner = el('corner', root);
  hintEl.setAttribute('aria-live', 'polite'); toastEl.setAttribute('role', 'status'); el('cur', busyEl);
  const skipBtn = button('skip', corner, 'leave it for now', () => skipFn?.()), pauseBtn = button('pausebtn', corner, null, () => requestPause()); pauseBtn.setAttribute('aria-label', 'Pause'); el('', pauseBtn, null, 'i'); el('', pauseBtn, null, 'i'); let menuOpen = false, skipFn = null, code = '', pending = null, veilT = 0, sessionAge = 0;
  const L = createLog(U), T = createTitle(U), E = createEnd(U, { hint });
  const placeVeil = () => { const h = col.offsetHeight, w = Math.max(...[...now.children, ...kept.children].filter((x) => !x.classList.contains('gone')).map((x) => x.dataset.w || 0), 0); if (!h || !w) return; veil.style.width = w + 'px'; veil.style.height = h + 'px'; veil.classList.add('on'); veilT = 0; };
  const veilTick = (dt) => { if (veil.classList.contains('on') && !now.children.length && !kept.children.length && (veilT += dt) > 260) veil.classList.remove('on'); }; U.tick(veilTick);
  const measure = (b) => { const r = document.createRange(); r.selectNodeContents(b); let x = 0; const l = b.getBoundingClientRect().left; for (const q of r.getClientRects()) x = Math.max(x, q.right - l); b.dataset.w = Math.ceil(x); };
  const leave = (b, ms = 0) => { if (!b?.isConnected || b.classList.contains('gone')) return; const go = () => { if (!b.isConnected) return; const y = b.offsetTop, w = b.offsetWidth; b.style.top = y + 'px'; b.style.width = w + 'px'; b.classList.add('gone'); setTimeout(() => b.remove(), 260); }; if (ms) U.sleep(ms).then(go); else go(); };
  // The screen of a terminal keeps what was printed on it, until the talk has moved on.
  const session = { open: false, trim() { const max = stage.h * (U.phone ? 0.26 : 0.4); let guard = 0; while (kept.offsetHeight > max && kept.children.length > 1 && guard++ < 12) { const b = [...kept.children].slice(0, -1).find((q) => !q.dataset.keep) || kept.firstChild, reply = b.nextSibling; b.remove(); if (b.classList.contains('typed') && reply !== kept.lastChild && reply?.classList.contains('out') && !reply.dataset.keep) reply.remove(); } }, end() { this.open = false; sessionAge = 0; for (const b of [...kept.children]) leave(b); } };
  function advance(ready, { hold, after = 0, key = true } = {}) {     // first press finishes, second goes on. ready = player handle
    return new Promise((res) => { let doneAt = 0, off, pop; const end = () => { if (!pop) return; off(); pop(); pop = null; pending = null; res(); }; pending = end;
      ready.done.then(() => { doneAt = U.t; }); const go = () => { if (!pop) return; if (ready.active) ready.finish(); else if (doneAt && U.t - doneAt > after) end(); };
      off = U.tick(() => { if (doneAt && hold != null && U.t - doneAt > hold * 1000) end(); }); pop = U.push({ key: (e) => (key && isGo(e) ? (go(), true) : false), press: go }); });
  }
  const readable = (s) => (settings.auto ? 1.1 + s.length * 0.052 : undefined);

  const atFace = () => col.classList.toggle('narrow', !!stage.view?.head || !!stage.view?.isFace);   // beside a face the words keep to their own side
  async function say(o) {
    const { kind = 'n', name, text, style, keep, hold } = o; if (kind === 'voice') return voice(o); atFace();
    const term = (kind === 'out' || style === 'typed') && U.era >= 3, tty = kind === 'out' && !term, by = kind === 'say' ? 'word' : 'char', body = kind === 'n' || kind === 'say' ? smart(text) : String(text);
    for (const b of [...now.children]) leave(b); if (!term && kept.children.length && ++sessionAge > 3) session.end(); if (term) { sessionAge = 0; if (!session.open) for (const b of [...kept.children]) leave(b); }
    const b = el(`line ${kind === 'line' ? 'wire' : kind}${term ? ' term' : ''}${tty ? ' tty' : ''}${style ? ' ' + style : ''}`, term ? kept : now); b.setAttribute('aria-hidden', 'true'); if (keep) b.dataset.keep = 1; if (term && (keep || style === 'typed')) session.open = true;
    if (name && !term) { const w = el('who', b, null, 'span'); w.textContent = name; } const p = el('words', b, null, 'p'), units = setUnits(p, body, by), cur = el('cur', null, null, 'span'); U.announce(name ? `${name}: ${text}` : text);
    for (const c of kept.querySelectorAll('.cur')) c.remove(); if (term) session.trim(); measure(p); b.dataset.w = p.dataset.w; placeVeil(); void b.offsetWidth; b.classList.add('in');
    const wire = kind === 'line' && !term, delays = kind === 'line' ? (term ? rhythm.typed(units) : U.era === 2 ? rhythm.tape(units) : rhythm.cable(units)) : kind === 'out' ? rhythm.out(units) : rhythm[kind](units);
    if (wire || term) { cur.classList.add('run'); p.insertBefore(cur, p.firstChild); }                                    // the light rides along with the letters
    const h = play(U, units, delays, { on: (u) => { if (!u) return; if (wire || term) { u.el.after(cur); if (wire && U.era !== 2) { cur.style.setProperty('--sway', /[TMOKNGDCYQWZJ]/i.test(u.s) ? 1 : -1); cur.classList.toggle('b'); } if (/\S/.test(u.s)) U.sfx('type', { era: U.era, kind, ch: u.s }); } } });
    const wait = advance(h, { hold: hold ?? readable(body), after: 90 }); h.done.then(() => { if (b.isConnected && !b.classList.contains('gone')) { cur.classList.remove('run', 'b'); p.appendChild(cur); cur.classList.add('turn'); } }); await wait;
    cur.classList.remove('turn'); if (term) { if (!session.open) leave(b, 120); else if (kind === 'line') cur.remove(); else cur.classList.add('idle'); } else leave(b, 60);
  }

  // EPOCH aloud: words arrive as they are spoken. Same letters as the narrator, on purpose.
  function voice({ text, words, time, dur = 2, hold = 0.5, over }) {
    for (const b of [...now.children]) leave(b); for (const b of cap.querySelectorAll('.said')) b.remove(); /* a caption still fading would show through this one */ if (kept.children.length && ++sessionAge > 3) session.end();
    const b = el('said', cap), units = setUnits(b, smart(text), 'word'), at = wordTimes(units.map((u) => u.s), words, dur); b.setAttribute('aria-hidden', 'true'); cap.classList.toggle('over', !!over); U.announce(text); capVeil.style.width = b.offsetWidth + 'px'; capVeil.style.height = b.offsetHeight + 'px'; void b.offsetWidth; b.classList.add('in'); cap.classList.add('on');
    return new Promise((res) => {
      let i = 0, ended = 0, own = 0, prev = -1, still = 0, over2 = false; const all = () => { for (; i < units.length; i++) units[i].el.classList.add('on'); };
      const end = () => { if (over2) return; over2 = true; off(); pop(); pending = null; b.classList.add('gone'); setTimeout(() => b.remove(), 420); U.sleep(200).then(() => { if (!cap.querySelector('.said:not(.gone)')) cap.classList.remove('on'); }); res(); }; pending = end;
      let asked = 0; const go = () => { if (ended || (asked && !over && U.t - asked > 250)) return end(); all(); asked ||= U.t; }, pop = U.push({ key: (e) => (isGo(e) ? (go(), true) : false), press: go });
      const off = U.tick((dt) => { let s = time ? +time() || 0 : own; own += dt / 1000; if (s === prev && !ended) { still += dt; if (still > 1500 && s < dur) s = still / 1000 - 1.5 + s; } else { still = 0; prev = s; } while (i < units.length && at[i] <= s + 0.05) units[i++].el.classList.add('on'); if (!ended && s >= dur - 0.03) { all(); ended = U.t; } if (ended && U.t - ended >= hold * 1000) end(); });
    });
  }

  const usedBy = new Map();
  function choice({ prompt = '', options, style = '', multi, done }) {
    const key = prompt + options.map((o) => o.id), known = options.some((o) => 'used' in o), used = known ? new Set(options.filter((o) => o.used).map((o) => o.id)) : usedBy.get(key) || new Set(), list = options.map((o) => ({ ...o, off: multi && used.has(o.id) })); if (multi && done) list.push({ id: 'done', text: done, end: true }); if (list.every((o) => o.off)) return Promise.resolve({ id: 'done', ms: 0 }); atFace();
    for (const b of [...now.children]) leave(b); if (style !== 'terminal' && kept.children.length && ++sessionAge > 3) session.end();
    const box = el('ask ' + style, now), p = el('prompt words', box, null, 'p'), units = setUnits(p, smart(prompt)), opts = el('opts', box), spot = el('spot', opts); opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', prompt); for (const c of kept.querySelectorAll('.cur')) c.remove();
    return new Promise((res) => {
      let at = -1, open = 0, over = false, typed = ''; const btns = list.map((o, i) => { const b = button(`opt${o.off ? ' used' : ''}${o.end ? ' end' : ''}`, opts, null, () => pick(i)); b.style.setProperty('--i', i); b.disabled = !!o.off; el('num', b, String(i + 1), 'i').setAttribute('aria-hidden', 'true'); if (style === 'cable') { const f = el('form', b, null, 'span'); f.setAttribute('aria-hidden', 'true'); el('', f, "To Heart's Content".replace("'", '\u2019'), 'span'); el('', f, `${o.text.split(/\s+/).length} words`, 'span'); } el('txt', b, style === 'cable' ? smart(o.text[0] + o.text.slice(1).toLowerCase()) : style === 'terminal' ? o.text : smart(o.text), 'span'); b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && open && mark(i)); b.addEventListener('focus', () => mark(i)); return b; });
      const mark = (i) => { at = i; btns.forEach((b, j) => b.classList.toggle('at', j === i)); spot.classList.toggle('on', i >= 0); if (i >= 0) { const t = btns[i].querySelector('.txt'), r = t.getClientRects()[0], o = opts.getBoundingClientRect(); if (r) spot.style.transform = `translateY(${r.top - o.top + r.height / 2}px)`; } };
      const step = (d) => { if (!open) return h.finish(); let i = at; for (let k = 0; k < btns.length; k++) { i = i < 0 ? (d > 0 ? 0 : btns.length - 1) : (i + d + btns.length) % btns.length; if (!list[i].off) break; } mark(i); btns[i].focus({ preventScroll: true }); };
      const pick = (i) => { if (over || !list[i] || list[i].off) return; if (!open) { h.finish(); open = U.t; } over = true; const ms = Math.max(0, Math.round(U.t - open)); used.add(list[i].id); if (multi && !known) usedBy.set(key, used); if (list[i].end) usedBy.delete(key); mark(i); btns[i].classList.add('picked'); box.classList.add('chosen'); btns[i].blur(); U.sfx('choice', { id: list[i].id }); U.announce(list[i].text); pop(); U.sleep(430).then(() => { pending = null; leave(box); res({ id: list[i].id, ms }); }); }; pending = () => { over = true; pop(); leave(box); };
      const pop = U.push({ typing: style === 'terminal', press: () => { if (!open) h.finish(); else mark(-1); }, key: (e) => {
        if (/^[1-9]$/.test(e.key)) { if (!e.repeat && list[+e.key - 1]) pick(+e.key - 1); return true; } if (e.key === 'ArrowDown' || (e.key === 'ArrowRight' && style === 'cable')) { step(1); return true; } if (e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && style === 'cable')) { step(-1); return true; }
        if (e.key === 'Enter' || (e.key === ' ' && !typed)) { if (e.repeat) return true; if (!open) h.finish(); else if (at < 0) step(1); else if (U.t - open > 200) pick(at); return true; }
        if (style === 'terminal' && open && e.key.length === 1) { const n = (typed + e.key).toUpperCase(), i = list.findIndex((o) => !o.off && o.text.startsWith(n)); if (i >= 0) { typed = n; mark(i); btns[i].querySelector('.txt').dataset.n = typed.length; btns.forEach((b, j) => { const s = b.querySelector('.txt'); s.innerHTML = ''; el('typedpart', s, j === i ? list[j].text.slice(0, typed.length) : '', 'span'); s.append(list[j].text.slice(j === i ? typed.length : 0)); }); U.sfx('type', { era: U.era }); if (typed === list[i].text) pick(i); } return true; } return false; } });
      measure(p); box.dataset.w = Math.max(+p.dataset.w, ...btns.map((b) => b.offsetLeft + b.offsetWidth)); placeVeil(); void box.offsetWidth; box.classList.add('in'); U.announce(`${prompt} ${list.filter((o) => !o.off).map((o, i) => `${i + 1}. ${o.text}`).join(' ')}`);
      const h = play(U, units, rhythm.n(units), { scale: 0.8 }); h.done.then(() => { box.classList.add('open'); U.sleep(60 + list.length * 90).then(() => { if (!open) open = U.t; }); if (settings.speed === 3) open = U.t; });
    });
  }

  let hintNow = null; function hint(text) { const s = text || null; if (s === hintNow) return; hintNow = s; if (!s) { hintEl.classList.remove('on'); return; } hintEl.textContent = ''; el('', hintEl, smart(s), 'span'); hintEl.classList.add('on'); }
  let toastOff = null; function toast(text, secs = 4.5) { toastOff?.(); toastEl.textContent = text; toastEl.classList.add('on'); let left = secs * 1000; const off = U.tick((dt) => { if ((left -= dt) < 0) { off(); toastOff = null; toastEl.classList.remove('on'); } }); toastOff = off; }
  function clear() { const p = pending; pending = null; p?.(); for (const b of [...now.children]) leave(b); session.end(); for (const b of cap.querySelectorAll('.said')) b.remove(); cap.classList.remove('on'); hint(null); }
  // Stops everything at once. Promises that were waiting never settle. Used when the player leaves the story.
  function reset() { menuOpen = false; U.reset(); for (const l of root.querySelectorAll('.layer')) l.remove(); pending = null; now.textContent = kept.textContent = ''; for (const b of cap.querySelectorAll('.said')) b.remove(); cap.classList.remove('on'); veil.classList.remove('on'); session.open = false; hint(null); skip(false); toastOff = null; toastEl.classList.remove('on'); for (const c of [...root.classList]) if (c.startsWith('m-')) root.classList.remove(c); U.tick(veilTick); }
  function skip(show, fn) { skipFn = show ? fn : null; skipBtn.classList.toggle('on', !!show); skipBtn.tabIndex = show ? 0 : -1; }
  async function pause(o = {}) {
    if (menuOpen) return 'resume'; menuOpen = true; const speaking = cap.classList.contains('on'), ctx = audio?.ctx, hush = () => { if (speaking && menuOpen) ctx?.suspend?.(); }; hush(); const again = ['pointerup', 'keyup']; again.forEach((k) => window.addEventListener(k, hush)); api.onPauseChange?.(true);
    const r = await T.pause({ code: code || undefined, ...o }); menuOpen = false; again.forEach((k) => window.removeEventListener(k, hush)); if (speaking) ctx?.resume?.(); api.onPauseChange?.(false); if (r === 'title') { reset(); (o.onQuit || api.onQuit)?.(); } return r;
  }
  const requestPause = () => { if (!menuOpen && !root.querySelector('.layer.title, .layer.sign')) pause(); }; U.onPause = requestPause;
  const mode = (name, f) => async (...a) => { root.classList.add('m-' + name); try { return await f(...a); } finally { root.classList.remove('m-' + name); } };
  const lineList = (lines) => (lines || []).map((x) => (typeof x === 'string' ? x : x.text));
  const api = {
    U, root, settings, onQuit: null, onPauseChange: null, setCode(c) { code = c || ''; }, setEra(e) { U.setEra(e); }, say, choice, clear, reset, hint, toast, skip, pause,
    card: mode('card', (c) => card(U, c)), log: mode('log', (o) => L.log(o)), pour: mode('pour', E.pour), final: mode('final', (o) => { L.mark(); return E.final(o); }), openWindow: E.openWindow, linger: E.linger, signInput: mode('title', T.signInput), credits: mode('credits', T.credits),
    title(o) { reset(); L.clear(); usedBy.clear(); return mode('title', T.title)(o); },
    async afterword({ lines } = {}) { for (const t of lineList(lines)) await say({ kind: 'n', text: t }); const r = await choice({ prompt: '', options: [{ id: 'back', text: 'Go back to the last question' }, { id: 'end', text: 'Leave it there' }] }); return r.id; },
    busy(b) { busyEl.classList.toggle('on', !!b); },
  };
  return api;
}
