import { play } from './gamepage.js'; import g from '../src/games/hold.js';
// ?nogate=1 plays as if GATE never happened. Steps for shot.mjs come from dev/hold-steps.mjs
play((api) => { if (location.search.includes('nogate')) delete api.store.results.gate; const x = g(api); window.__g = x; return x; }, { era: 2 });
