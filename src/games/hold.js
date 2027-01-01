// HOLD, level 2 (DRAM). part 'keep': letters made of bits that leak, and have to be filled again by hand. part 'marks': what is under the line.
// SOUNDS wanted from AUDIO (hold:full also has a quiet note under it, which says which memory it is):
//   hold:row     { row 0..1, vol, pan } a row opens under the hand: one tiny dry glass tick, higher up the screen = higher pitch, up to 14 a second
//   hold:full    { pan }                a whole memory is bright again: a small warm breath, very quiet
//   hold:cell    { pan }                one bit runs dry and is a 0 from then on: a soft low drop
//   hold:gone    { pan }                the last star of a memory goes out: a held low note that simply stops, then nothing
//   hold:shrink                         the space gets smaller: a slow, deep, padded pressure
//   (the player's own rhythm is played by src/rhythm.js, as the taps they heard in BIT, duller with age)
//   hold:under                          passing below the line: the room falls away, a large dark space opens
//   hold:chorus                         every mark at once, very far off, for 7 seconds
import keep from './hold-keep.js'; import marks from './hold-marks.js';
export default (api) => {
  let g = null, early = null;
  return {
    get now() { return g; },                                                   // for dev pages
    start(o = {}) { g = (o.part === 'marks' ? marks : keep)(api, o); const p = g.start(o); if (early) g.solve(early.k); return p; },
    update(dt, t) { g?.update(dt, t); }, draw(ctx, w, h) { g?.draw(ctx, w, h); }, resize(w, h) { g?.resize(w, h); }, destroy() { g?.destroy(); g = null; },
    solve(k) { if (g) g.solve(k); else early = { k }; },
  };
};
