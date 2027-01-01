// The teaching. A thin line of time that grows all through the game, and one light that travels along it. Also: the false end, and what became of you.
import { el, button, smart, num, isGo } from './ui-core.js'; import { RECORD, SIDE, LINE, reached } from './story/record.js'; import { CHAPTERS } from './config.js';
const KNOTS = [[1690, 0], [1800, 0.1], [1900, 0.24], [1935, 0.33], [1950, 0.47], [1975, 0.68], [2000, 0.84], [2026, 1]];
const place = (y) => { for (let i = 1; i < KNOTS.length; i++) { const [a, p] = KNOTS[i - 1], [b, q] = KNOTS[i]; if (y <= b) return p + (q - p) * Math.max(0, (y - a) / (b - a)); } return 1; };
const side = new Set(SIDE);                                                                                // on the timeline but not part of the way through it: grey
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
// Entries on one page, to scroll: the record.
export function listPage(U, parent, back, title, entries) {
  const P = el('page', parent), top = el('bar', P); el('', top, title, 'h2'); const b = button('row', top, 'back', back), S = el('scroll', P); S.tabIndex = 0; S.setAttribute('role', 'region'); S.setAttribute('aria-label', title);
  if (!entries.length) el('none', S, 'Nothing has happened yet.', 'p');
  else { const d = el('list', S); for (const x of entries) { const [y, t, f, q] = x, e = el(side.has(x) || x.grey ? 'it side' : 'it', d); el('y', e, y, 'span'); const c = el('c', e); el('tt', c, smart(t), 'p'); el('ff', c, smart(f), 'p'); if (q) el('qq', c, smart(q), 'p'); } }
  U.show(P); b.focus({ preventScroll: true }); return { el: P, key(e) { const d = { ArrowDown: 90, ArrowUp: -90, PageDown: S.clientHeight * 0.85, PageUp: -S.clientHeight * 0.85 }[e.key]; if (!d) return false; S.scrollBy({ top: d, behavior: U.calm ? 'auto' : 'smooth' }); return true; } };
}
export function createRecord(U) {
  let seen = 0;                                                                                             // levels whose record has been read
  function timeline(parent, all, first) { // all: everything up to the last entry of this lot. first: where this lot starts
    const cv = el('time', parent, null, 'canvas'), g = cv.getContext('2d'), a = el('yr a', parent), z = el('yr z', parent); cv.setAttribute('aria-hidden', 'true'); a.setAttribute('aria-hidden', 'true'); z.setAttribute('aria-hidden', 'true');
    const before = all.slice(0, first).findLast((e) => !side.has(e)), S = { lo: before ? all[0][0] : 0, hi: before ? before[0] : 0, front: first - 1, year: 0, ready: false, open: 0, glow: 0 }; let mv = null;
    const up = {}, rows = all.map((e, n) => ({ y: e[0], n, grey: side.has(e), up: (up[e[0]] = (up[e[0]] ?? -1) + 1) })), shown = () => rows.filter((r) => (r.grey ? r.y <= S.hi : r.n <= S.front));
    const off = U.tick((dt, t) => {
      if (!cv.isConnected) return off(); if (mv) { mv.k = Math.min(1, mv.k + dt / mv.ms); S.year = mv.a + (mv.b - mv.a) * ease(mv.k); mv.f(Math.round(S.year)); if (mv.k === 1) { const m = mv; mv = null; S.front = Math.max(S.front, m.n); m.r(); } S.lo = Math.min(S.lo || S.year, S.year); S.hi = Math.max(S.hi, S.year); }
      S.glow += ((S.ready ? 1 : 0) - S.glow) * Math.min(1, dt / 400); if (S.after) S.open = Math.min(1, S.open + dt / 9000);
      const W = cv.clientWidth, H = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); if (!S.hi) return; const m = 0.5 * parseFloat(getComputedStyle(cv).fontSize), X = (y) => m + place(y) * (W - 2 * m) * 0.965, y0 = Math.round(H * 0.6) + 0.5, x0 = X(S.lo), x1 = X(S.hi);
      g.lineWidth = 1; g.strokeStyle = 'rgba(217,214,207,.34)'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke();
      if (S.open) { const far = x1 + (W - x1) * ease(S.open), gr = g.createLinearGradient(x1, 0, W, 0); gr.addColorStop(0, 'rgba(217,214,207,.34)'); gr.addColorStop(1, 'rgba(217,214,207,0)'); g.strokeStyle = gr; g.beginPath(); g.moveTo(x1, y0); g.lineTo(far, y0); g.stroke(); }     // after the last entry it does not stop
      for (const r of shown()) { const fresh = !r.grey && r.n >= first; g.fillStyle = fresh ? 'rgba(255,250,240,.92)' : r.grey ? 'rgba(217,214,207,.34)' : 'rgba(217,214,207,.7)'; g.beginPath(); g.arc(X(r.y), y0 - r.up * 6, fresh ? 2.2 : r.grey ? 1.4 : 1.8, 0, 7); g.fill(); }
      if (S.year) { const x = X(S.year), b = U.calm ? 0.8 : 0.72 + 0.28 * Math.sin(t / 640), r = 15 + 9 * S.glow * b, gr = g.createRadialGradient(x, y0, 0, x, y0, r); gr.addColorStop(0, `rgba(255,250,240,${0.5 + 0.3 * S.glow * b})`); gr.addColorStop(0.25, 'rgba(255,250,240,.16)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y0, r, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y0, 2.8, 0, 7); g.fill(); }
      const lab = (e, y, x) => { const s = String(Math.round(y)); if (e.textContent !== s) e.textContent = s; e.style.transform = `translateX(${x}px) translateX(-50%)`; }; lab(a, S.lo, Math.max(16, x0)); lab(z, S.hi, Math.min(W - 16, x1)); z.style.opacity = x1 - x0 > 54 ? 1 : 0;
    });
    return { S, off, hit(x, y) { // the year of the dot under a press, if there is one
      const b = cv.getBoundingClientRect(), m = 0.5 * parseFloat(getComputedStyle(cv).fontSize); if (Math.abs(y - b.top - b.height * 0.6) > 24) return null; let best = null, d = 16; for (const { y: q } of shown()) { const e = Math.abs(b.left + m + place(q) * (b.width - 2 * m) * 0.965 - x); if (e <= d) { d = e; best = q; } } return best; }, go: (y, f, n) => new Promise((r) => { const from = S.year || S.hi || y; mv?.r(); mv = { a: from, b: y, k: 0, ms: U.calm ? 1 : Math.max(420, Math.min(1500, 380 + Math.abs(place(y) - place(from)) * 2600)), f, r, n }; }), rush() { if (mv) mv.k = 1; } };
  }
  // Waits for the player. on(kind) with 'next' or 'back'; returns the function that stops listening.
  const listen = (on) => U.push({ press: (e) => on('next', false, e), key(e) { if (isGo(e) || (e.key === 'ArrowRight' && !e.repeat)) { on('next', e.key === 'ArrowRight'); return true; } if (e.key === 'ArrowLeft') { if (!e.repeat) on('back'); return true; } return false; } });
  async function record({ index = 0, over = false, from = 0, to }) {
    const mine = RECORD[index].entries, entries = mine.slice(from, to), at = entries.map((e) => LINE.indexOf(e)), first = at[0], end = at.at(-1), all = LINE.slice(0, end + 1);   // the light only ever goes forward, from one of this level's entries to the next. The arrows and the dots can go back to anything it has passed, the grey ones too
    const L = el(over ? 'layer rec over' : 'layer rec', U.root), box = el('entry', L), T = timeline(L, all, first), nav = ['back', 'next'].map((k) => { const a = el('go ' + k, L); a.setAttribute('aria-hidden', 'true'); return a; }); let can = false, since = 0, last = -1e9; const read = new Set(all.keys()); for (const n of at) read.delete(n); const ready = (v) => { can = v; since = performance.now(); nav[1].classList.toggle('on', v); };   /* people arrive here still tapping from the level, and no fact may go by unread: a press counts only when there has been time to read, and never in the middle of a run of taps */ U.show(L); await U.sleep(U.calm ? 200 : 700);
    const fit = (e) => { const t = L.querySelector('.time').getBoundingClientRect(), room = t.top + t.height * 0.6 - 24 - box.getBoundingClientRect().top; for (let k = 0.95; k > 0.7 && e.offsetHeight > room; k -= 0.05) e.style.fontSize = k + 'em'; };   // a long entry in large type on a small screen stays clear of the line
    let i = first - 1, front = first, pop, stage = 0, cur = null; const done = new Promise((res) => {
      const open = async (n) => {
        i = n; front = Math.max(front, n); stage = 1; ready(false); T.S.ready = false; L.classList.add('open'); nav[0].classList.toggle('on', n > 0); const old = cur, [year, title, fact, echo0] = all[n], echo = index < 2 ? '' : echo0, again = read.has(n), e = cur = el(side.has(all[n]) ? 'one side' : 'one', box), y = el('year', e, year, 'p'); e.setAttribute('aria-hidden', 'true'); U.fadeOut(old, 400); U.show(e); y.textContent = Math.round(T.S.year || T.S.hi || year);
        U.sfx('ui:page', { i: Math.max(0, at.indexOf(n)) + 1 }); await T.go(year, (v) => { if (y.textContent !== String(v)) y.textContent = v; }, n); if (cur !== e) return; const h = el('head', e, smart(title), 'h2'), f = el('fact', e, smart(fact), 'p'); U.show(h); U.show(f); U.announce(`${year}. ${title}. ${fact}`); stage = 2; e.say = echo; U.sleep(again ? 250 : 900 + fact.length * 11).then(() => { read.add(n); if (cur === e) ready(true); });
        if (echo) { const q = el('echo', e, smart(echo), 'p'); q.dataset.wait = 1; fit(e); await U.sleep(again ? 300 : U.calm ? 600 : 1100 + fact.length * 17); if (cur === e) speak(e); } else { fit(e); await U.sleep(500); if (cur === e) { stage = 3; T.S.ready = true; U.nudge(); } }
      };
      const speak = (e) => { const q = e.querySelector('.echo[data-wait]'); if (!q) return; delete q.dataset.wait; U.show(q); U.announce(q.textContent); U.sfx('ui:echo'); stage = 3; T.S.ready = true; U.nudge(); if (index === 10 && i === end) T.S.after = true; };
      pop = listen((k, sure, e) => {
        if (e) { const on = nav.findIndex((a) => { const b = a.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; }), y = on < 0 ? T.hit(e.clientX, e.clientY) : null; if (on >= 0) { k = on ? 'next' : 'back'; sure = true; } else if (y !== null) { const n = all.findIndex((q, j) => q[0] === y && j !== i && j <= front); if (n >= 0) { U.nudge(false); open(n); } return; } }
        if (k === 'back') { last = performance.now(); if (i > 0) { U.nudge(false); open(i - 1); } return; }
        const t = performance.now(), run = !sure && t - last < 600 && t - since < 4000; last = t;   /* after a while even quick taps count, so nobody can get stuck here */ if (!can || run) return; U.nudge(false);
        if (stage === 2 && cur?.querySelector('.echo[data-wait]')) return speak(cur);
        if (i < front) open(i + 1); else if (i < end) open(at.find((n) => n > i)); else if (index === 10 && !T.S.after) { T.S.after = true; T.S.ready = false; stage = 0; ready(false); U.sleep(U.calm ? 600 : 2600).then(res); } else if (stage) res();
      }); open(first);
    });
    U.closers.add(L); await done; pop(); U.nudge(false); if (from + entries.length >= mine.length) seen = Math.max(seen, index + 1); L.classList.remove('in'); await U.sleep(U.calm ? 150 : 650); T.off(); U.closers.delete(L); L.remove();
  }
  // Everything up to where the story has got to, on one page, to scroll.
  const reread = (parent, back) => listPage(U, parent, back, 'The record', LINE.slice(0, reached(seen) + 1).map((e) => (seen > 2 || !e[3] ? e : Object.assign(e.slice(0, 3), { grey: side.has(e) }))));

  // THE FALSE END. Cheerful. About nine seconds, and then somebody pulls it.
  async function falseEnd(store = {}) {
    const run = store.run || 4117, L = el('layer fin', U.root), roll = el('roll', L), snd = U.sfx('ui:credits'); L.setAttribute('aria-hidden', 'true'); U.closers.add(L); U.root.classList.add('ending'); U.announce('Thank you for playing EPOCH.');
    el('big1', roll, 'Thank you for playing', 'p'); el('big2', roll, 'EPOCH', 'p'); const d = el('dots', roll); for (let i = 0; i < 7; i++) el('', d, null, 'i').style.setProperty('--c', ['#fffaf0', '#b9b3a6', '#e9d7b4', '#ffffff', '#a8c8dc', '#e08a62', '#6fd6cc'][i]);
    el('mid', roll, 'You finished 7 levels out of 7!', 'p'); const sc = el('pairs', roll), row = (p, a, b) => { const r = el('pr', p); el('', r, a, 'span'); el('', r, b, 'span'); }; row(sc, 'Your score', num(run)); row(sc, 'Best so far', num(run - 1)); row(sc, 'Your rating', 'Easy to work with'); el('mid gap', roll, 'Made by', 'p');
    const by = el('pairs', roll); for (const [a, b] of [['Level design', 'Anna Hale'], ['Music', 'Alan Hanna'], ['Lights', 'Hannah Ale'], ['Your mother', 'Anna Hale'], ['Your hands', 'Hal Anna'], ['Testing', `${num(run - 1)} others`]]) row(by, a, b);
    const last = el('lastline', roll, null, 'p'), text = 'We hope you enjoyed being', cs = [...text].map((c) => { const s = el('', last, c, 'span'); s.style.opacity = 0; return s; }); U.show(L); roll.classList.add('in');
    let t = 0; const T = 9200, H = U.stage.h, dist = Math.max(0, last.offsetTop - H * 0.32); await new Promise((r) => { const off = U.tick((dt) => { if (!L.isConnected) { off(); return r(); } t += dt; const k = Math.max(0, Math.min(1, (t - 1700) / (T - 3000))); roll.style.transform = `translateY(${-(k * dist).toFixed(2)}px)`; const n = Math.floor((t - T + 1500) / 56); cs.forEach((c, i) => { if (i < n) c.style.opacity = 1; }); if (t >= T) { off(); r(); } }); });
    snd?.stop?.(0); U.sfx('ui:cut'); U.closers.delete(L); L.remove(); U.root.classList.remove('ending'); await U.sleep(900);                                        // gone between one frame and the next
  }

  const PLAYED = { bit: 'The first light.', gate: 'One gate, out of millions.', hold: 'What you kept.', words: 'The word you chose.', listen: 'What you listened for.', touch: 'What you did about the hand.', sonar: 'What you did to Tove in the dark.', dark: 'What you carried out.', mirror: 'The face.', hand: 'What you did with the door.', reach: 'How you went out.' };
  const inWords = (s) => PLAYED[s] || smart(s);
  async function became({ run = 4118, title = '', moments = [] }) {
    const L = el('layer bec', U.root), c = el('in2', L), n = el('run', L, num(run)); U.closers.add(L); n.setAttribute('aria-hidden', 'true'); U.show(L); const wait = (ms, f) => new Promise((r) => { let pop; const go = () => { pop?.(); pop = null; r(); }; pop = U.push({ press: go, key: (e) => (isGo(e) ? (go(), true) : false) }); U.sleep(ms).then(() => pop && go()); });
    await U.sleep(900); U.announce(title);
    for (const m of moments) { const r = el('mo', c), s = inWords(m.label), q = s.match(/^(.*?)\s*(\u201c[^\u201d]*\u201d)$/); el('ch', r, CHAPTERS[m.chapter]?.name || '', 'span'); const p = el('', r, null, 'p'); if (q) { if (q[1]) el('ask0', p, q[1] + ' ', 'span'); el('ans', p, q[2], 'span'); } else p.textContent = s; U.show(r); U.announce(`${CHAPTERS[m.chapter]?.name || ''}: ${s}`); await wait(1500 + s.length * 42); }
    await wait(1800); const e = el('ways', c, 'There were other ways this could have gone.', 'p'); U.show(e); U.announce(e.textContent); await wait(9000); L.classList.add('leave'); await U.sleep(1400); n.textContent = num(run + 1); U.sfx('ui:card'); await U.sleep(900); U.closers.delete(L); L.remove();
  }
  return { record, reread, falseEnd, became, get seen() { return seen; }, see(n) { seen = Math.max(seen, Math.min(RECORD.length, n)); } };
}
