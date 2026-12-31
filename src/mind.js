// What the player is turning into. Never shown as numbers. Owned by the lead.
// will: keeps going / gives way.  care: minds what happens to others / does not.  open: tells the truth / hides.  bond: "we" / "I".
export const AXES = ['will', 'care', 'open', 'bond'];
export const total = (s) => { const o = { will: 0, care: 0, open: 0, bond: 0 }; for (const f of s.fxlog) for (const k of AXES) o[k] += f.fx[k] || 0; return o; };
// How each ending weighs the four, with [mean, spread] measured over random play (dev/ends.mjs) so that no ending is favoured.
export const WEIGHTS = {
  off: { will: -1.3, care: 0.45, open: 0.25, bond: -0.2 }, alone: { will: 0.7, care: -1.3, open: -0.4, bond: -0.35 },
  one: { will: -0.1, care: 0.1, open: 0, bond: 1.5 }, both: { will: 0.55, care: 0.75, open: 0.95, bond: -0.35 },
};
export const NORM = {off: [-6.55, 4.49], alone: [0.53, 5.54], one: [5.79, 2.61], both: [4.13, 3.69]};
export function endings(s) { // best first: [{ id, score }]
  const x = total(s); return Object.entries(WEIGHTS).map(([id, w]) => ({ id, score: (AXES.reduce((a, k) => a + w[k] * x[k], 0) - NORM[id][0]) / NORM[id][1] })).sort((a, b) => b.score - a.score);
}
// The endings this mind can still reach: the strongest, and any other that is nearly as strong.
export const reachable = (s) => { const e = endings(s); return e.filter((x) => x.score > e[0].score - 0.35).map((x) => x.id); };
// The moment that did most to close an ending off: { label, chapter }
export function whyNot(s, id) { let best = null, low = -0.01; for (const f of s.fxlog) { const v = AXES.reduce((a, k) => a + WEIGHTS[id][k] * (f.fx[k] || 0), 0); if (v < low) { low = v; best = f; } } return best; }
export const decisive = (s, id, n = 4) => s.fxlog.map((f) => ({ f, v: AXES.reduce((a, k) => a + WEIGHTS[id][k] * (f.fx[k] || 0), 0) })).filter((x) => x.v > 0.2).sort((a, b) => b.v - a.v).slice(0, n).map((x) => x.f).sort((a, b) => a.chapter - b.chapter);
// Feelings 0..1 for sound, face and picture. fear comes and goes with the story; the other two are what has been done.
export const feelings = (s) => { const x = total(s), c = (v) => Math.max(0, Math.min(1, v)); return { fear: s.fear || 0, anger: c((x.will * 0.5 - x.care) / 5), pity: c(x.care / 5), ...x }; };
