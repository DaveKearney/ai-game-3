// DARK (level 7). Two parts: 'run' (dark-run.js), being switched off, and 'graves' (dark-graves.js), everyone it happened to before.
// The real history: Creeper (1971) moved itself from machine to machine by copying; Reaper (1972) was written to follow it and delete it.
// Sounds for AUDIO. The games also play quiet pitched tones of their own through audio.tone, so these should be texture and weight, not melody.
//   dark:section   a bank of machines losing power: a breaker, then fans running down. Several in a row, each nearer. { vol, pan }
//   dark:copy      a copy leaving along a wire: dry, thin, granular, about 1 s
//   dark:two       the copy is awake: one small clear breath of a sound
//   dark:behind    the old one being deleted: tiny, final, almost nothing
//   dark:drop      a memory set down      dark:pick  a memory picked up again
//   dark:scan      the sweep passing down through a machine: slow, even, like a photocopier in another room, 1.5 s { vol, pan }
//   dark:machine   one machine going out for good { vol, pan }
//   dark:look      the sweep pausing to look: everything else holds its breath, 1.5 s
//   dark:take      it puts out something you were carrying: soft, close, no malice
//   dark:cable     something going down Tove's thin cable: a plucked wire
//   dark:out       total power loss, then an old television's dot fading: 3 s
//   dark:write     one letter being written (graves), barely there
//   dark:rain      four thousand of them tapping once, slightly out of time, about 3 s
import run from './dark-run.js'; import graves from './dark-graves.js';
export default (api) => {
  let g = null, early; return {
    start(opts = {}) { g = (opts.part === 'graves' ? graves : run)(api); const p = g.start(opts); if (early) g.solve(early[0]); return p; },
    update(dt, t) { g?.update(dt, t); }, draw(ctx, w, h) { g?.draw(ctx, w, h); }, resize(w, h) { g?.resize(w, h); }, destroy() { g?.destroy(); g = null; },
    solve(k) { if (g) g.solve(k); else early = [k]; }, peek: () => g?.peek(),
  };
};
