// Dev page helper for one mini game:  import { play } from './gamepage.js'; import g from '../src/games/gate.js'; play(g, { era: 1 });
// ?opts={"part":"x"}&dpr=1&sound=1 (sound=1 uses the real audio and voice). window.__run, __result, __stage, __start() for tests.
import { createStage } from '../src/stage.js'; import { runGame } from '../src/games/kit.js'; import { newStore } from '../src/store.js'; import { createAudio } from '../src/audio.js'; import { createVoice } from '../src/voice.js'; import { createUI } from '../src/ui.js';
const quiet = new Proxy({}, { get: (_, k) => (k === 'ctx' || k === 'voiceBus' ? null : k === 'muted' ? true : k === 'tone' || k === 'music' || k === 'sfx' ? () => ({ stop() {}, set() {} }) : () => {}) });
export const demoStore = () => Object.assign(newStore(), { hand: [420, 210, 900, 420], results: { bit: { pressed: true }, gate: { spared: true, blocked: 9, wait: 4.2 }, touch: { answer: 'hum' }, 'dark:run': { saved: ['the first light', 'my initials'], lost: ['the small one', 'a voice'] } }, fxlog: [{ chapter: 1, label: 'Why? \u201cIt wanted to.\u201d', fx: { care: 1.2 } }] });
export async function play(factory, { era = 0 } = {}) {
  const q = new URLSearchParams(location.search), stage = await createStage({ dpr: +q.get('dpr') || undefined }); stage.setEra(era); const audio = q.has('sound') ? createAudio() : quiet; audio.setEra?.(era); const ui = createUI({ stage, audio }), voice = createVoice(q.has('sound') ? audio : {}); ui.setChapter?.(era, demoStore());
  const run = () => { const r = runGame(factory, { stage, audio, ui, voice, store: demoStore(), era, opts: JSON.parse(q.get('opts') || '{}') }); window.__run = r; window.__result = null; r.done.then((x) => { window.__result = x; console.log('[dev] result ' + JSON.stringify(x)); }); return r; };
  window.__stage = stage; window.__start = run; run(); setTimeout(() => { window.__ready = true; }, 300);
}
