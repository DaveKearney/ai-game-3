// EPOCH 3: everything the player reads. createUI({ stage, audio }) -> the interface in dev/CONTRACT.md. (UI agent owns ui*.js, ui.css, fonts.)
// Three voices, never labelled. THE GAME: top, small, typed, one letter every 34 ms for ever, until it isn't. THE MIND: middle, larger, slow light. PEOPLE: bottom, a small name, words lit as they are said.
//   EPOCH's own spoken lines sit where people's do but look like the mind's: she is what the player has been thinking with.
// audio.sfx names, for AUDIO (all very quiet):
//   ui:type      the prompt, one letter. Tiny dry tick, always identical            ui:mind     a thought begins: barely a breath, low
//   ui:move      the light moves to another answer. Almost nothing                  ui:pick     an answer is given: small, soft, final
//   ui:refuse    an answer that is not you any more: dull, stopped, no pitch        ui:notice   seven seconds without answering: one faint far tone, as if something wrote that down
//   ui:page      the record turns to the next date (i = 0..4), a soft click on glass  ui:echo   the machine's own remark under a date: like ui:mind, lower
//   ui:card      four bits set one after another (about 0.5 s)                      ui:open     the title's words appear        ui:begin  the light on the title goes out
//   ui:credits   nine seconds of a cheerful little tune for a children's learning game, honestly nice. Returns { stop }    ui:cut   it stops: a mains click, then nothing
import { createCore, el, button, smart, num, isGo } from './ui-core.js'; import { prompt, thought, setUnits, wordTimes } from './ui-text.js'; import { createChoice } from './ui-choice.js'; import { createRecord } from './ui-record.js'; import { createTitle } from './ui-title.js';
import { CHAPTERS, ERAS, RUN } from './config.js';
export function createUI({ stage, audio, save }) {
  const U = createCore({ stage, audio }), { root } = U; U.save = save; U.closers = new Set();
  const top = el('top', root), gameBox = el('gline', top), hintEl = el('hint', top), midBox = el('mind', root), cap = el('cap', root), askBox = el('askbox', root), nudgeEl = el('nudge', root), toastEl = el('toast', root), corner = el('corner', root), awayEl = el('away', root);
  for (const e of [gameBox, midBox, cap, nudgeEl, awayEl]) e.setAttribute('aria-hidden', 'true'); hintEl.setAttribute('aria-live', 'polite'); toastEl.setAttribute('role', 'status');
  const markB = button('mark', corner, null, () => openMenu()); markB.setAttribute('aria-label', 'Menu'); const skipB = button('skip row', corner, 'skip this level', () => { const f = skipFn; skipFn = null; skipB.classList.remove('in'); f?.(); }); skipB.tabIndex = -1;
  const C = createChoice(U), R = createRecord(U), T = createTitle(U, R); let code = '', store = null, broken = false, skipFn = null, menu = null, asking = null, question = '', nudges = 0, nudgeOff = null;
  const after = () => (store?.run || RUN) > RUN, pictured = () => !!stage.view?.ascii, api = { onQuit: null };

  let pic = -1; U.tick(() => { const v = stage.view, p = v && v.key !== 'black' && !v.black && (v.scene || v.render) ? (v.ascii ? 2 : 1) : 0; if (p !== pic) { pic = p; root.classList.toggle('pic', p > 0); root.classList.toggle('hers', p === 2); } });   // words over a picture get a little darkness of their own
  // "press", said by nobody, only if the player seems to be waiting too.
  U.nudge = (on = true) => { nudgeOff?.(); nudgeOff = null; nudgeEl.classList.remove('in'); if (!on || nudges >= 5) return; let left = nudges < 2 ? 4200 : 9000; nudgeOff = U.tick((dt) => { if ((left -= dt) <= 0) { nudgeOff(); nudgeOff = null; nudges++; nudgeEl.textContent = matchMedia('(pointer: coarse)').matches ? 'tap' : 'press space'; nudgeEl.classList.add('in'); } }); };
  // A line in one of the slots. Whatever was there gives way, and whoever waited for it goes on.
  const slots = { g: null, m: null, h: null };
  const drop = (k, ms = 500) => { const s = slots[k]; if (!s) return; slots[k] = null; s.stop?.(); U.fadeOut(s.e, ms); s.end(); };
  function hold(slot, h, { auto, linger = 0, min = 0 }) { // resolves on the second press (the first finishes the line), or by itself
    return new Promise((res) => {
      let off, pop, left = Infinity, t0 = U.real; const end = () => { if (!res) return; const r = res; res = null; off?.(); pop?.(); if (!auto) U.nudge(false); slot.e.classList.remove('wait'); r(); }; slot.end = end;
      h.done.then(() => { if (!res) return; if (auto) left = linger; else { slot.e.classList.add('wait'); U.nudge(); slot.waited?.(); } });
      off = U.tick((dt) => { if ((left -= dt) <= 0) end(); });
      if (!auto) { const go = () => { if (h.active) { if (U.real - t0 > min) h.finish(); } else end(); }; pop = U.push({ press: go, key: (e) => (isGo(e) ? (go(), true) : false) }); }
    });
  }
  // After it is done a line stays a breath, so that an answer can keep its question.
  const leave = (k, s, after0 = 140, ms = 600) => { let left = after0; const off = U.tick((dt) => { if (slots[k] !== s || s.keep) return off(); if ((left -= dt) <= 0) { off(); slots[k] = null; s.stop?.(); U.fadeOut(s.e, ms); } }); };

  function gameLine(text) { drop('g', 60); gameBox.replaceChildren();   /* never two at once: the old one goes between one frame and the next */ const e = el('l', gameBox), p = el('', e, null, 'p'), s = { e, end() {} }; slots.g = s; U.show(e); U.announce(text); const h = prompt(U, p, smart(text), broken, (u, i, rush) => { if (!rush) U.sfx('ui:type'); }); return { s, h, e, p }; }
  async function game(text, { auto } = {}) {
    if (!text) return; question = question && slots.h?.said ? question : ''; const { s, h, e } = gameLine(text);
    if (broken && !auto && text !== text.toUpperCase()) s.waited = () => { let n = 0, left = 2300; s.stop = U.tick((dt) => { if ((left -= dt) > 0 || n >= 3) return; n++; left = 1900 - n * 250; const q = el('again', e, null, 'p'); q.style.setProperty('--k', 0.5 - n * 0.12); prompt(U, q, smart(text), false); }); };      // it says it again. It has not been asked to
    await hold(s, h, { auto, linger: 1100 + text.length * 32 }); if (slots.g === s) leave('g', s);
  }
  async function mind(text, { auto } = {}) {
    if (!text) return; drop('m', 250); if (!auto && slots.h) leave('h', slots.h, 0, 500); const ch = U.chapter, e = el('l', midBox), p = el('', e, null, 'p'), s = { e, end() {} }; slots.m = s; midBox.classList.toggle('low', !!stage.gameNow || !!stage.view?.scene && !stage.view.black && stage.view.key !== 'black');
    midBox.dataset.m = ch <= 2 ? 'a' : ch === 3 ? 'b' : ch <= 5 ? 'c' : 'd'; e.classList.toggle('few', text.length < 4); U.show(e); U.announce(text); U.sfx('ui:mind'); await hold(s, thought(U, p, smart(text), ch), { auto, linger: 1300 + text.length * 38 }); if (slots.m === s) leave('m', s, 40, 900);
  }
  async function heard({ who, name, text, words, time, dur = 2, hold: tail = 0.35, auto }) {
    drop('h', 120); const mine = who === 'epoch', e = el('l' + (mine ? ' mine' : ''), cap), s = { e, said: true, end() {} }; slots.h = s; if (name) el('who', e, name, 'p'); const p = el('says', e, null, 'p'), u = setUnits(p, smart(text), 'word'), at = wordTimes(u.map((x) => x.s), words, dur);
    U.show(e); U.announce(name ? `${name}: ${text}` : text); question = mine ? '' : text;
    if (who === 'tove' && /^This is a game\. You are the player/.test(text)) broken = true;                    // MIRROR. From here on the prompt knows that you know
    await new Promise((res) => {
      let el0 = 0, i = 0, tl = 0, off, pop, t0 = U.real; const end = () => { if (!res) return; const r = res; res = null; off(); pop?.(); while (i < u.length) u[i++].el.classList.add('on'); r(); }; s.end = end;
      off = U.tick((dt) => { el0 += dt / 1000; const h = time?.() || 0, x = U.speed > 1 || (!h && el0 > 0.6) ? el0 : h; while (i < u.length && at[i] <= x + 0.04) u[i++].el.classList.add('on'); if (x >= dur - 0.03 || el0 > dur + 3) { while (i < u.length) u[i++].el.classList.add('on'); if ((tl += dt / 1000) >= tail * U.speed) end(); } });
      if (!auto) { const go = () => { if (U.real - t0 > 380 / U.speed) end(); }; pop = U.push({ press: go, key: (e2) => (isGo(e2) ? (go(), true) : false) }); }
    }); if (slots.h === s) leave('h', s, 1500, 800);
  }

  async function choice({ prompt: q, options, style }) {
    asking?.close(); askBox.textContent = ''; nudgeOff && U.nudge(false); const face = style === 'answer' || pictured(); root.classList.toggle('faced', face);
    if (slots.m) drop('m', 500); if (q) { drop('h', 400); const { s, h } = gameLine(q); s.keep = true; let pop; await new Promise((r) => { const go = () => h.finish(); pop = U.push({ press: go, key: (e) => (isGo(e) ? (go(), true) : false) }); h.done.then(r); }); pop(); await U.sleep(260); if (slots.g !== s) return new Promise(() => {}); }
    else { if (slots.g) slots.g.keep = true; if (slots.h?.said) slots.h.keep = true; else if (face && question) { const e = el('l', cap), p = el('says', e, null, 'p'); setUnits(p, smart(question), 'word').forEach((x) => x.el.classList.add('on')); slots.h = { e, said: true, keep: true, end() {} }; U.show(e); } }
    const box = el('ask' + (options.length > 3 ? ' four' : ''), askBox); asking = C.ask(box, options, { label: q || question || 'Your answer' }); U.show(box); if (face && U.phone) cap.style.bottom = `${Math.round(stage.h - box.getBoundingClientRect().top + 10)}px`;
    const r = await asking.done; asking = null; U.fadeOut(box, 500); question = ''; for (const k of ['g', 'h', 'm']) drop(k, 500); await U.sleep(240); cap.style.bottom = ''; root.classList.remove('faced'); return r;
  }
  const spent = new Set();
  async function last({ options }) { // four things to do. Only some of them are still you
    asking?.close(); askBox.textContent = ''; for (const k of ['g', 'h', 'm']) drop(k, 600); const box = el('ask acts', askBox); root.classList.add('lasting'); asking = C.ask(box, options.map((o) => ({ ...o, spent: spent.has(o.id) })), { linger: 1500, label: 'What do you want?' }); U.show(box);
    const { id } = await asking.done; asking = null; spent.add(id); U.fadeOut(box, 700); await U.sleep(options.find((o) => o.id === id)?.open === false ? 250 : 700); root.classList.remove('lasting'); return id;
  }

  async function card({ index = 0, run = RUN, over = false }) { // four bits, a name. Later it stops pretending
    const L = el(over ? 'layer card over' : 'layer card', root), c = el('in2', L), v = CHAPTERS[index] || CHAPTERS[0], evald = index >= 9; U.closers.add(L); let bits = [];
    if (evald) { el('ev', c, `run ${num(run)}`, 'p'); el('ev', c, `evaluation ${index - 8} of 2`, 'p'); el('nm', c, v.name, 'p'); } else { const b = el('bin', c, null, 'p'); bits = [...v.bin].map((x) => el('b' + x, b, x, 'span')); el('nm', c, v.name, 'p'); if (index < 8) { const w = el('way', c); for (let i = 0; i < 8; i++) el(i < index ? 'did' : i === index ? 'now' : '', w, null, 'i'); } }   // eight levels, as far as anyone has told you
    c.setAttribute('aria-hidden', 'true'); U.announce(evald ? `Run ${num(run)}. Evaluation ${index - 8}. ${v.name}` : `Level ${index}. ${v.name}`); U.show(L); if (!evald) U.sfx('ui:card', { bits: v.bin }); if (index === 1) { corner.classList.add('point'); U.sleep(5200).then(() => corner.classList.remove('point')); }
    await new Promise((r) => { let t = 0, k = 0, pop, off; const end = () => { off(); pop(); r(); }; pop = U.push({ press: () => { t = Math.max(t, 2500); }, key: (e) => (isGo(e) ? ((t = Math.max(t, 2500)), true) : false) }); off = U.tick((dt) => { t += dt; while (k < bits.length && t > 260 + k * 130) bits[k++].classList.add('on'); if (t > 950) c.classList.add('named'); if (t > 2900) end(); }); });
    L.classList.remove('in'); await U.sleep(480); U.closers.delete(L); L.remove();
  }

  function wasAway(secs, st) { // a line of its own, over the top of whatever was going on. Nobody has to press anything
    const s = st || store; if (!s || menu || root.classList.contains('titling') || root.classList.contains('ending')) return; const late = after(), n = Math.round(secs / 60), text = late ? (n < 2 ? "There's a piece missing. I can feel both ends of it." : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || num(n)} minutes went somewhere. I wasn't in them.`) : 'Session resumed.';
    awayEl.textContent = ''; const e = el('l' + (late ? ' late' : ''), awayEl), p = el('', e, null, 'p'); root.classList.add(late ? 'awaym' : 'awayg'); U.show(e); U.announce(text); (late ? thought : prompt)(U, p, smart(text), late ? 7 : broken).done.then(() => U.sleep(late ? 4200 : 2200)).then(() => { U.fadeOut(e, 700); root.classList.remove('awaym', 'awayg'); });
  }

  function openMenu() { // everything stops, sound too
    if (menu || root.classList.contains('titling') || root.classList.contains('ending')) return; markB.blur(); U.paused = true; stage.paused = true; root.classList.add('paused'); audio?.ctx?.suspend?.();
    menu = T.menu({ code, after: after(), run: store?.run || RUN, skip: skipFn && (() => { const f = skipFn; skipFn = null; f(); }), leave: () => api.onQuit?.(), done() { menu = null; U.paused = false; root.classList.remove('paused'); if (!document.hidden) stage.paused = false; audio?.ctx?.resume?.(); audio?.unlock?.(); } });
  }
  U.onEsc = openMenu; const name = () => (U.chapter >= 9 ? `Run ${num(store?.run || RUN + 1)}: evaluation` : U.chapter === 8 || after() ? `EPOCH, run ${num(store?.run || RUN)}` : 'EPOCH'); document.title = 'EPOCH';
  document.addEventListener('visibilitychange', () => { if (menu) setTimeout(() => { if (menu) { stage.paused = true; audio?.ctx?.suspend?.(); } }, 0); if (store && !root.classList.contains('titling')) document.title = document.hidden && after() ? 'hello?' : name(); });

  return Object.assign(api, {
    bare(on) { root.classList.toggle('bare', !!on); }, title: (o) => { api.bare(false); store = null; broken = false; spent.clear(); U.chapter = 0; for (const k of ['hi', 'accent', 'ui']) root.style.setProperty('--' + k, ERAS[0][k]); return T.title(o); }, card, game, mind, heard, choice, last, record: R.record, became: R.became, falseEnd: R.falseEnd, wasAway,
    hint(text) { const t = text || ''; if (hintEl.dataset.t === t) return; hintEl.dataset.t = t; if (!t) { hintEl.classList.remove('in'); return; } hintEl.textContent = smart(t); hintEl.classList.add('in'); },
    skip(on, cb) { skipFn = on ? cb : null; skipB.classList.toggle('in', !!on); }, toast(text) { toastEl.textContent = smart(text); toastEl.classList.add('in'); clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('in'), 7000); },
    setCode(c) { code = c || ''; }, setSpeed(v) { U.speed = v || 1; },
    setChapter(i, s) { api.bare(false); U.chapter = i; store = s || store; broken = i >= 9; R.see(i); root.dataset.ch = i; const E = ERAS[i] || ERAS[0]; for (const k of ['hi', 'accent', 'ui']) root.style.setProperty('--' + k, E[k]); if (!document.hidden) document.title = name(); },
    clear() { api.bare(false); for (const k of ['g', 'm', 'h']) drop(k, 350); asking?.close(); asking = null; askBox.textContent = ''; cap.style.bottom = ''; U.nudge(false); api.hint(null); awayEl.textContent = ''; root.classList.remove('faced', 'lasting', 'awaym', 'awayg', 'ending', 'titling'); for (const L of U.closers) { L._close?.(); L.remove(); } U.closers.clear(); U.stackClear(); },
  });
}
