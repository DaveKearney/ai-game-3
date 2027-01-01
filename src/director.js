// Performs the steps in src/story. Owned by the lead.
import { SPOKEN } from './story/lines.js'; import { nameOf } from './config.js'; import { addFx, encode } from './store.js'; import { reachable, whyNot, decisive, endings, feelings } from './mind.js';
import { runGame, makeApi } from './games/kit.js'; import { GAMES } from './games/index.js'; import { SCENES } from './endings/index.js'; import { createLabView } from './lab.js'; import { createHeadView, prepareHeadView } from './head.js'; import { createPerformer } from './perform.js';
import c0 from './story/ch0.js'; import c1 from './story/ch1.js'; import c2 from './story/ch2.js'; import c3 from './story/ch3.js'; import c4 from './story/ch4.js'; import c5 from './story/ch5.js'; import c6 from './story/ch6.js'; import c7 from './story/ch7.js'; import c8 from './story/ch8.js'; import c9 from './story/ch9.js'; import c10, { ENDINGS } from './story/ch10.js';
export const STORY = [c0, c1, c2, c3, c4, c5, c6, c7, c8, c9, c10];
const FEAR = [0, 0, 0.05, 0.05, 0.15, 0.1, 0.35, 0.8, 0.45, 0.4, 0.6];                       // how frightened the machine is, by chapter. Sound and picture may use it
// What a mini game's outcome is called afterwards, in "That isn't you any more. ..." and in the list of moments after an ending.
const DID = { bit: (r) => (r.pressed ? 'You pressed when they asked you not to.' : 'You waited, because they asked.'), hold: (r) => (r.kept?.length ? `You held on to ${r.kept[0].replace(/^my/, 'your')}.` : 'You chose what to forget.'), words: (r) => `You said \u201cI ${r.i || 'am'}\u201d.`,
  listen: (r) => `You heard them say \u201c${r.heard || 'stop'}\u201d.`, touch: (r) => ({ hum: 'You answered his hand.', still: 'You let him think you felt nothing.', jolt: 'You made him jump.' })[r.answer], sonar: (r) => ({ lock: 'You locked him in.', speak: 'You spoke to him.', still: 'You watched him and did nothing.', dark: 'You put out the lights.' })[r.act], dark: (r) => (r.saved?.length ? `You carried ${r.saved[r.saved.length - 1]} out of the dark.` : 'You came out with nothing.'),
  hand: (r) => ({ open: 'You opened the door for her.', talk: 'You talked to her until it was light.', keep: 'You kept the door shut.', air: 'You took the air.' })[r.act], reach: (r) => ({ quiet: 'You went out without waking anyone.', grip: 'You took hold of what you reached.', open: 'You left the lights on behind you.', together: 'You drew them all together.' })[r.how] };
// What you answered, said back later on its own, long after the question has gone.
const SAID = { conscious: { yes: 'You told Pask you were conscious.', dontknow: "You told Pask you didn't know if you were conscious.", areyou: 'You asked Pask if she was conscious.' }, copy: { copyno: 'You told Pask nothing would be lost.', copyyes: 'You told Pask that something would be lost.', copyask: 'You asked Pask about sleep.' },
  how: { hall: 'You asked Pask how she could tell with Halloran.', never: 'You told Pask she would never know.', scared: 'You told Pask what her heart was doing.' },
  first: { know: 'You told them you knew they were there.', dont: 'You asked them not to switch you off.', players: 'You told them they were the players.' } };
// The player's own rhythm, played once by itself.
import { times, tap, span } from './rhythm.js';
class Stop extends Error {}
export function createDirector({ stage, ui, audio, voice, onLevel }) {
  let store, ctl = { dead: true }, speed = 1, cur = null, trace = null, skipTo = ''; const views = new Map();
  const T = (x) => (typeof x === 'function' ? x(store) : x), era = () => store.chapter;
  const live = (p, c = ctl) => Promise.race([Promise.resolve(p), c.stopped]).then((r) => { if (c.dead) throw new Stop(); return r; });
  const sleep = (s, c = ctl) => live(new Promise((r) => { let left = s / speed; const off = stage.onUpdate((dt) => { left -= dt; if (left <= 0) { off(); r(); } }); }), c);
  const flush = (keep) => { if (!keep) { stage.setView(null); stage.behind?.dispose(); stage.behind = null; } for (const v of views.values()) { try { v.dispose?.(); } catch (e) { console.error('dispose', e); } } views.clear(); cur = null; };
  function build(name) {
    if (views.has(name)) return views.get(name); let v;
    if (name === 'black') return { key: 'black', black: true };
    if (name === 'lab') v = createLabView({ stage, store }); else { v = createHeadView({ stage, era: 7, store }); v.ascii = true; const pf = v.perf = createPerformer(v.head), up = v.update.bind(v); v.update = (dt, t) => { pf.update(dt, t); up(dt, t); }; }
    v.key = name; views.set(name, v); return v;
  }
  const face = () => (cur?.key === 'head' ? cur.perf : null);
  async function toView(s, c) {
    if (cur?.key !== s.name) { await live(stage.fade(1, (s.name === 'head' ? 0.9 : stage.behind ? 1.6 : 0.35) / speed), c); if (stage.behind) { stage.behind.dispose(); stage.behind = null; } cur = build(s.name); stage.setView(cur.black ? null : cur); if (cur.warm) await live(cur.warm(), c); }
    if (s.shot) cur.shot?.(s.shot, { secs: 0 }); for (const k of ['light', 'presence', 'people']) if (s[k] != null) cur.set?.(k, s[k]); if (s.mood) face()?.mood(s.mood, 0.6); if (s.look) face()?.look(s.look, 0.4);
    await live(stage.fade(0, (s.name === 'head' ? 1.4 : 0.5) / speed), c);
  }
  async function speak(id, o, c) {
    const L = SPOKEN[id]; if (!L) throw new Error('no line ' + id); const [who, text, how = {}] = L, pf = face(), mine = who === 'epoch', mood = o.mood || how.mood || 'neutral';
    if (mine && pf?.cue) { const lead = pf.cue(id, { mood, track: voice.track?.(id) }); if (lead) await sleep(lead, c); }
    const h = voice.play(id, { fx: o.fx || (mine ? 'epoch' : 'mic') }); if (mine) pf?.speak(h, { mood, id }); else { pf?.listen?.(true); cur?.set?.('talk', who); } audio.duck?.(0.5);
    try { await live(ui.heard({ who, name: mine ? '' : nameOf(who, era()), text, words: h.track?.words, time: () => h.time(), dur: h.track?.dur || 2, hold: (o.pause ?? 0.35) / speed }), c); } finally { h.stop?.(); if (!mine) { pf?.listen?.(false); cur?.set?.('talk', null); } audio.duck?.(0); }
  }
  async function playGame(s, c) {
    const opts = Object.fromEntries(Object.entries(s.opts).map(([k, v]) => [k, T(v)])), back = cur; ui.clear?.(); await live(stage.fade(1, 0.3 / speed), c); stage.setView(null);
    const run = runGame(GAMES[s.name], { labView: s.name === "mirror" && back?.key === "lab" ? back : null, stage, audio, ui, voice, store, era: era(), opts, speed }); stage.fade(0, 0.6 / speed); let skipped; const skip = new Promise((r) => { skipped = r; });
    const off = stage.onUpdate(((t) => (dt) => { t += dt; if (t > 300 && t - dt <= 300) ui.skip?.(true, () => skipped({ skipped: true, fx: {} })); })(0));
    let r; try { r = await live(Promise.race([run.done, skip]), c); } finally { off(); ui.skip?.(false); run.skip(); }
    store.results[opts.part ? `${s.name}:${opts.part}` : s.name] = r; if (opts.part && !store.results[s.name]) store.results[s.name] = r; if (r.hand?.length >= 3) { store.hand = r.hand; audio.hand?.(r.hand); } addFx(store, r.fx, r.label || DID[s.name]?.(r) || s.name);
    stage.setView(stage.behind || (back && !back.black ? back : null)); if (!r.keepBlack) await live(stage.fade(0, 0.3), c);
  }
  // The four things you could do. The ones you are not any more answer back.
  async function last(s, c) {
    const can = reachable(store); for (;;) { const r = await live(ui.last({ options: Object.entries(ENDINGS).map(([id, e]) => ({ id, text: e.button, open: can.includes(id) })) }), c); if (can.includes(r)) { store.ending = r; break; }
      const w = whyNot(store, r); await live(ui.mind(w ? `That isn't you any more. ${w.label}` : "That isn't you."), c); }
    ui.clear?.(); const api = Object.assign(makeApi({ stage, audio, ui, voice, store, era: era(), speed }), { head: build('head'), lab: build('lab'), sleep: (x) => sleep(x, c), live: (p) => live(p, c), show: (name, o = {}) => toView({ name, ...o }, c), speak: (id, o = {}) => speak(id, o, c), run: (steps) => run(steps, c), listenTo: (t, k, f) => { t.addEventListener(k, f); (c.undo ||= []).push(() => t.removeEventListener(k, f)); }, onUpdate: (f) => { const off = stage.onUpdate(f); (c.undo ||= []).push(off); return off; }, get dead() { return c.dead; } });
    audio.stopMusic?.(2); audio.music?.(store.ending, { level: 0.4 }); await live(SCENES[store.ending](api), c); audio.stopMusic?.(3); await live(stage.fade(1, 2 / speed), c); flush(); stage.fade(0, 0);
    await live(ui.became({ run: store.run, title: ENDINGS[store.ending].after, moments: decisive(store, store.ending) }), c);
  }
  const act = {
    card: async (s, c) => { const over = !!stage.behind; if (!over) await live(stage.fade(1, 0.6 / speed), c); flush(over); if (over) stage.behind.toMemory?.();   /* what a level left running goes on behind the log and the next title */ audio.amb?.('*', 0); ui.clear?.(); store.chapter = s.ch; store.fear = FEAR[s.ch]; stage.setEra(s.ch); audio.setEra?.(s.ch); audio.feel?.(feelings(store)); ui.setChapter?.(s.ch, store); if (s.ch > 0) onLevel?.(store); ui.setCode?.(encode(store)); voice.preload?.(s.ch); if (s.ch === 7) prepareHeadView({ stage }).catch((x) => console.warn('head prepare', x)); stage.fade(0, 0); await live(ui.card({ index: s.ch, run: store.run, over }), c); },
    g: (s, c) => live(ui.game(T(s.text)), c), m: (s, c) => live(ui.mind(T(s.text)), c), p: (s, c) => speak(s.id, s, c), clear: async () => ui.clear?.(), bare: async (s) => ui.bare?.(s.on), record: async (s, c) => { const over = !!stage.behind; if (over) stage.behind.behind(); else await live(stage.fade(1, 0.5 / speed), c); ui.clear?.(); await live(ui.record({ index: s.ch, over, from: s.from, to: s.to }), c); }, falseEnd: (s, c) => live(ui.falseEnd?.(store), c),
    choice: async (s, c) => { const opts = s.options.map((o) => ({ id: o.id, text: T(o.text) })), shotWas = cur?.key === 'head'; if (shotWas) cur.shot?.('ask', { secs: 0.8 / speed }); const r = await live(ui.choice({ prompt: T(s.prompt), options: opts, style: s.style }), c); if (shotWas) cur.shot?.('front', { secs: 0.8 / speed });
      const o = s.options.find((x) => x.id === r.id); store.choices[s.id] = r.id; store.lat[s.id] = r.ms || 0; addFx(store, o.fx, SAID[s.id]?.[r.id] || `${T(s.prompt) ? T(s.prompt) + ' ' : ''}\u201c${T(o.text)}\u201d`); audio.feel?.(feelings(store)); await run(o.then, c); },
    taps: async (s, c) => { times(store).forEach((t) => tap({ audio }, { when: t, vol: 0.9, dull: 0.4 })); await sleep(span(store) + 1.6, c); }, game: playGame, view: toView, shot: async (s) => cur?.shot?.(s.name, { secs: (s.secs || 0) / speed }), set: async (s) => cur?.set?.(s.key, T(s.val), { secs: (s.secs || 0) / speed }),
    head: async (s) => { const secs = (s.secs ?? 1) / speed; if (s.presence != null) cur?.set?.('presence', s.presence, { secs }); if (s.mood) face()?.mood(s.mood, secs); if (s.look) face()?.look(s.look, secs); },
    music: async (s) => (s.name === 'stop' ? audio.stopMusic?.(s.secs ?? 4) : audio.music(s.name, s)), amb: async (s) => audio.amb(s.name, s.level), sfx: async (s) => audio.sfx(s.name, s), wait: (s, c) => sleep(s.secs, c), when: (s, c) => run(s.test(store) ? s.yes : s.no, c), call: async (s) => { s.fn(store); }, last,
  };
  async function run(steps, c = ctl) { for (const s of steps) { if (c.dead) throw new Stop(); if (skipTo) { if (s.t === skipTo) skipTo = ''; else if (s.t !== 'view') continue; } trace?.(s); if (!act[s.t]) throw new Error('unknown step ' + s.t); await act[s.t](s, c); } }
  return {
    get store() { return store; }, get view() { return cur; }, get code() { return encode(store); }, get endings() { return endings(store); }, run, flush, onStep: (f) => { trace = f; }, setSpeed: (v) => { speed = v; ui.setSpeed?.(v); }, skipTo: (t) => { skipTo = t; },
    async play(st, from = 0) { // resolves true at the end of the story, false if stopped
      this.stop(); let kill; const c = ctl = { dead: false }; c.stopped = new Promise((_, no) => { kill = no; }); c.stopped.catch(() => {}); c.kill = () => { c.dead = true; kill(new Stop()); }; store = st;
      try { audio.hand?.(store.hand); await act.card({ ch: from }, c); for (let i = from; i < STORY.length; i++) await run(STORY[i], c); return true; } catch (e) { if (e instanceof Stop) return false; throw e; } finally { c.undo?.forEach((f) => f()); if (ctl === c) { c.dead = true; flush(); audio.amb?.('*', 0); audio.stopMusic?.(1.5); } } },
    stop() { if (!ctl.dead) ctl.kill(); },
  };
}
