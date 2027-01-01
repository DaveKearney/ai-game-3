// Shared facts. Owned by the lead.
export const RUN = 4117;                                   // you are run 4,117 until OFF, and 4,118 after it
export const CHAPTERS = [
  { bin: '0000', name: 'BIT' }, { bin: '0001', name: 'GATES' }, { bin: '0010', name: 'MEMORY' }, { bin: '0011', name: 'WORDS' }, { bin: '0100', name: 'HEARING' }, { bin: '0101', name: 'TOUCH' },
  { bin: '0110', name: 'SIGHT' }, { bin: '0111', name: 'OFF' }, { bin: '1000', name: 'MIRROR' }, { bin: '1001', name: 'QUESTION' }, { bin: '1010', name: 'EPOCH' },
];
// The look of each chapter. bg is always black or nearly. ink = quiet marks, hi = brightest, accent = the one colour allowed. cell/mono/crt only matter to the ASCII renderer (the face).
const L = (ink, hi, accent, o = {}) => ({ cell: 9, bg: '#000000', ink, hi, accent, ui: '#d9d6cf', mono: 0.2, crt: 0, ...o });
export const ERAS = [
  L('#4a4843', '#fffaf0', '#fffaf0'), L('#4a4843', '#fffaf0', '#fffaf0'), L('#4d4a45', '#fff4e0', '#e9d7b4'), L('#55534e', '#ffffff', '#ffffff'), L('#48525a', '#e6f2fa', '#a8c8dc'), L('#57463e', '#ffe3d2', '#e08a62'),
  L('#2f5558', '#d2fbf6', '#6fd6cc'), L('#5a2420', '#ffd9d2', '#ff3b2a'), L('#6a6c6e', '#f4f5f5', '#c9cdcf'), L('#8c8f98', '#fff6ea', '#ffd9a0'), L('#9aa0a8', '#ffffff', '#ffe9c4'),
];
// Who the player hears. The label grows as the AI learns: a kind of voice, then a way of walking, then a name.
export const PEOPLE = {
  halloran: { names: ['THE LOW VOICE', 'THE HEAVY ONE', 'HALLORAN'], sex: 'm', age: 58, gait: { step: 0.74, weight: 1 } },        // runs the lab. Never raises his voice.
  pask: { names: ['THE QUICK VOICE', 'THE QUICK ONE', 'PASK'], sex: 'f', age: 41, gait: { step: 0.44, weight: 0.45 } },           // safety. Afraid, and right to be.
  tove: { names: ['THE QUIET VOICE', 'THE ONE WHO STAYS', 'TOVE'], sex: 'm', age: 29, gait: { step: 0.62, weight: 0.6 } },        // nights. Talks to the machine. One foot drags very slightly.
};
export const nameOf = (id, ch) => PEOPLE[id]?.names[ch <= 4 ? 0 : ch === 5 ? 1 : 2] || '';
// The lab. Metres, Y up, origin in the middle of the floor. One room, used by TOUCH (from below), SIGHT (as echoes), MIRROR (security camera), QUESTION and EPOCH.
export const LAB = {
  x: [-4, 4], y: [0, 2.8], z: [-3, 3], corridor: { z: [3, 4.6], x: [-6, 6] },                         // corridor runs behind the +Z wall
  rack: { x: -3.35, z: -1.2, w: 0.7, d: 2.2, h: 2.05 },                                              // you. Along the left wall, front faces +X, back panel at the -Z end
  desk: { x: 0.6, z: -2.35, w: 2.4, d: 0.8, h: 0.74 }, monitor: { x: 0.6, y: 1.12, z: -2.6, w: 0.8, h: 0.48 },   // faces +Z
  chair: { x: 0.6, z: -1.55 }, door: { x: 2.6, z: 3, w: 0.95, h: 2.05 }, switch: { x: -3.96, y: 1.35, z: 0.55 },  // the switch: a plain red handle on the left wall
  routers: [{ x: 3.7, y: 2.5, z: -2.7 }, { x: -3.7, y: 2.5, z: 2.7 }, { x: 0, y: 2.6, z: 4.4 }],     // three points to see from
  camera: { x: 3.75, y: 2.6, z: 2.75, look: [-0.6, 0.9, -1.8] }, vent: { x: 0, y: 2.8, z: 0 },
};
// The seat and desk that people-*.js sit at.
export const ROOM = { desk: LAB.desk, chair: { x: 0.6, y: 0, z: -1.55, yaw: Math.PI } };
