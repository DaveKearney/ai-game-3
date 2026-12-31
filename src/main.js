// EPOCH 3. Boot, title, and the way in. Owned by the lead.
import { createStage } from './stage.js'; import { createAudio } from './audio.js'; import { createUI } from './ui.js'; import { createVoice } from './voice.js'; import { createDirector } from './director.js'; import { newStore, decode } from './store.js'; import { createSave } from './save.js'; import { CHAPTERS } from './config.js';
async function boot() {
  const q = new URLSearchParams(location.search), stage = await createStage(), audio = createAudio(), save = createSave({ on: !q.has('dev') || q.has('save') }), ui = createUI({ stage, audio, save }), voice = createVoice(audio), director = createDirector({ stage, ui, audio, voice, onLevel: save.keep });
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.unlock?.(), { capture: true });
  addEventListener('beforeunload', (e) => { if (director.store?.chapter > 0 && !director.store.ending && !save.ok && !q.has('dev')) { e.preventDefault(); e.returnValue = ''; } });
  // Nothing happens while the player is away. The game notices that they were.
  let away = 0; document.addEventListener('visibilitychange', () => { if (q.has('dev')) return; if (document.hidden) { away = Date.now(); stage.paused = true; audio.ctx?.suspend?.(); } else { stage.paused = false; audio.ctx?.resume?.(); const s = (Date.now() - away) / 1000; if (away && s > 20) ui.wasAway?.(s, director.store); } });
  ui.onQuit = () => director.stop(); if (q.has('dev')) { window.__epoch = { stage, audio, ui, voice, director }; if (+q.get('fast')) director.setSpeed(+q.get('fast')); if (q.get('skipto')) director.skipTo(q.get('skipto')); }
  const jump = q.has('dev') && q.has('chapter') ? +q.get('chapter') : null; let first = true, run = save.next || newStore().run; window.__ready = true;
  for (;;) {
    let store = newStore(), from = 0; if (first && jump != null) from = jump; else { stage.setEra(0); audio.setEra?.(0); const kept = save.load(), r = await ui.title({ run: kept ? Math.max(kept.run, run) : run, kept: kept && { chapter: kept.chapter, name: CHAPTERS[kept.chapter].name }, check: (c) => !!decode(c) }); if (r.carry) { store = kept; from = store.chapter; } else if (r.code) { store = decode(r.code) || store; from = store.chapter; } }
    first = false; store.run = Math.max(store.run, run); try { if (await director.play(store, from)) { run = store.run + 1; save.finish(run); window.__finished = true; } } catch (e) { console.error(e); ui.toast?.('Something went wrong. Your restore code is ' + director.code); await new Promise((r) => setTimeout(r, 4000)); } ui.clear?.();
  }
}
boot();
