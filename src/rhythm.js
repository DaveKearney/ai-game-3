// The player's own rhythm: what they tapped in BIT, kept in store.hand as the gaps between taps, in ms. It comes back all through the game, and the story only works if it is recognised.
// So there is one way to read it and one sound for it. n gaps are n + 1 taps: one at 0, and one after each gap. Never drop the last one, unless something is dying.
const SPARE = [420, 420, 900, 420];                                // for a store with no rhythm in it
export function gaps(store) { const h = (Array.isArray(store?.hand) ? store.hand : []).filter((x) => Number.isFinite(x) && x > 0).slice(0, 7); return h.length >= 3 ? h : SPARE.slice(); }
export const toTimes = (g) => g.reduce((a, x) => [...a, a[a.length - 1] + x / 1000], [0]);
export const times = (store) => toTimes(gaps(store));              // the taps, in seconds: [0, 0.42, 0.84, 1.74, 2.16]. 4 to 8 of them
export const span = (store) => gaps(store).reduce((a, x) => a + x, 0) / 1000;   // from the first tap to the last
// One tap, as the player heard it when they made it. vol and pan put it somewhere; dull (0 here .. 1 very far, behind walls or years) takes the top off and lets it ring. The pitch and the attack never change.
// when: seconds from now. low: give the same tap a body underneath, for places that need weight (0..1).
export function tap(api, { vol = 1, pan = 0, dull = 0, when = 0, low = 0 } = {}) {
  if (!(vol > 0)) return; const a = api.audio, d = Math.min(1, Math.max(0, dull)), n = +a.now?.(), at = { pan, ...(when > 0 ? { when: Number.isFinite(n) ? n + when : when } : {}) };
  a.sfx(d > 0.5 ? 'bit:far' : 'bit:tap', { vol: d > 0.5 ? vol * 0.7 : vol, ...at }); a.tone({ freq: 294, dur: 0.03, vol: 0.13 * vol, attack: 0.004, release: 0.5 + 0.4 * d, room: 0.15 * (1 - d), hall: 0.2 + 0.6 * d, ...at });
  if (d < 0.95) a.tone({ freq: 588, dur: 0.02, vol: 0.03 * vol * (1 - d), attack: 0.004, release: 0.25, ...at });
  if (low) a.tone({ freq: 73.5, dur: 0.05, vol: 0.2 * vol * low, attack: 0.004, release: 0.7, hall: 0.4, ...at });
}
