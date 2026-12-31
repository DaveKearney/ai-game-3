// What every named sound is made of, and what the rooms are made of. Names come from the header comments of src/games/*.js, src/endings/*.js and src/ui.js (dev/audio-names.mjs lists any that are missing here).
import { H } from './theme.js';
// d: { i: dsp instrument, p: its params, g: gain, n: how many variants to keep, room / hall: sends, pan, wob: random pitch spread, slow: long, may arrive late, music(desk): what it does to everything else }
// An entry may be a function of (options, era). It must then give a `key` that names the variant.
const hits = (...h) => ({ i: 'hits', p: { hits: h.map(([k, t = 0.002, v = 1, x = {}]) => ({ k, t, v, ...x })) } });
const puffs = (...h) => ({ i: 'puffs', p: { puffs: h.map(([t, d, f, v, x = {}]) => ({ t, d, f, v, ...x })) } });
const sw = (...a) => ({ i: 'sweeps', p: { sw: a.map(([t, d, f0, f1, v, x = {}]) => ({ t, d, f0, f1, v, ...x })) } });
const hm = (...a) => ({ i: 'hums', p: { hs: a.map(([t, d, f0, f1, v, x = {}]) => ({ t, d, f0, f1, v, ...x })) } });
const glow = (...a) => ({ i: 'glow', p: { notes: a.map(([m, t, d, v, x = {}]) => ({ m, t, d, v, ...x })) } });
const notes = (i, list, x = {}) => ({ i, p: { notes: list.map(([m, t = 0.002, d = 1, v = 0.5]) => ({ m, t, d, v })), ...x } });
const mixd = (a, b, c) => ({ i: 'combo', p: { a, b, ...(c ? { c } : {}) } });
const lp = (d, f) => ({ ...d, p: { ...d.p, lp: f } });            // the same thing with a wall in front of it
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (x, n) => Math.round(clamp(+x || 0) * n);             // 0..1 in n steps, so that a sound that changes with a number is kept in n + 1 versions

export const SFX = {
  // ---- the interface
  'ui:type': { ...lp(hits(['tick', 0.001, 0.2, { p: 1.25 }]), 3600), g: 0.42, room: 0.05 },
  'ui:mind': { ...puffs([0.004, 0.75, 330, 0.13, { q: 0.9, skew: 0.45 }], [0.03, 0.6, 760, 0.028, { q: 1.4, skew: 0.5 }]), n: 4, g: 0.6, room: 0.1, hall: 0.1, wob: 0.1 },
  'ui:echo': { ...puffs([0.004, 1.05, 215, 0.2, { q: 1.1, skew: 0.4 }], [0.05, 0.8, 540, 0.024, { q: 1.6, skew: 0.5 }]), n: 2, g: 0.62, room: 0.1, hall: 0.2 },
  'ui:move': { ...puffs([0.001, 0.045, 1500, 0.02, { q: 0.9 }]), n: 4, g: 0.6, room: 0.05, wob: 0.12 },
  'ui:pick': { ...mixd(hits(['soft', 0.001, 0.42, { p: 0.9 }]), glow([H(6), 0.004, 0.02, 0.22, { at: 0.012, rel: 0.9, warm: 0.6, beat: 0.5 }])), g: 0.72, room: 0.15, hall: 0.16 },
  'ui:refuse': { ...lp(hits(['soft', 0.001, 0.8, { p: 0.62 }], ['clunk', 0.003, 0.25, { p: 0.7 }]), 620), g: 0.8 },
  'ui:notice': { ...glow([H(22), 0.004, 0.5, 0.075, { at: 0.35, rel: 3.2, warm: 0, beat: 0.22 }]), g: 0.8, hall: 0.8, slow: true },
  'ui:page': { ...hits(['glass', 0.001, 0.3, { p: 0.8 }], ['tick', 0.002, 0.13, { p: 0.7 }]), n: 3, g: 0.62, room: 0.2, wob: 0.03 },
  'ui:card': (o) => { const b = /^[01]{4}$/.test(o.bits) ? o.bits : '0000'; return { ...mixd(hits(...[...b].map((x, i) => ['relay', 0.002 + i * 0.13, x === '1' ? 0.42 : 0.2, { p: x === '1' ? 0.8 : 0.62 }])), glow(...([...b].some((x) => x === '1') ? [...b].flatMap((x, i) => (x === '1' ? [[H([4, 6, 8, 12][i]), 0.004 + i * 0.13, 0.05, 0.11, { at: 0.01, rel: 1.6, warm: 0.3, beat: 0.4 }]] : [])) : [[H(2), 0.004, 0.05, 0.14, { at: 0.03, rel: 1.6, warm: 0.4 }]]))), key: 'card' + b, g: 0.7, room: 0.2, hall: 0.25 }; },
  'ui:open': { ...mixd(glow([H(6), 0.05, 1.2, 0.16, { at: 1.1, rel: 3.5, warm: 0.4, beat: 0.45 }]), puffs([0.004, 1.6, 420, 0.05, { skew: 0.6 }])), g: 0.75, hall: 0.5, slow: true, music: (d) => d.music('title', { level: 0.32 }) },
  'ui:begin': { ...mixd(hits(['tick', 0.001, 0.22, { p: 0.7 }]), glow([H(6), 0.002, 0.02, 0.2, { at: 0.006, rel: 1.4, warm: 0.7, z: H(5.7) }])), g: 0.75, room: 0.2, hall: 0.25, music: (d) => d.fadeMusic(3) },
  // a tune for a children's learning game, meant kindly. It leaves the mains and plays in D, and it never gets to its last bar
  'ui:credits': (() => { const b = 0.232, lead = [[74, 0, 1], [78, 1, 1], [81, 2, 2], [79, 4, 1], [78, 5, 1], [76, 6, 2], [78, 8, 1], [76, 9, 1], [74, 10, 1], [76, 11, 1], [78, 12, 3], [69, 15, 1], [74, 16, 1], [78, 17, 1], [81, 18, 2], [83, 20, 1], [81, 21, 1], [79, 22, 2], [78, 24, 1.5], [79, 25.5, 0.5], [76, 26, 1], [73, 27, 1], [74, 28, 3], [81, 31, 1], [83, 32, 1.5], [81, 33.5, 0.5], [79, 34, 1], [78, 35, 1], [76, 36, 2]], ch = [[50, 66, 69], [55, 67, 71], [50, 66, 69], [57, 64, 73], [50, 66, 69], [55, 67, 71], [57, 64, 73], [50, 66, 69], [55, 67, 71], [57, 64, 73]];
    return { ...mixd({ i: 'bell', p: { notes: lead.map(([m, t, d]) => ({ m, t: 0.02 + t * b, d: d * b + 0.6, v: 0.4, pan: 0.1 })), idx: 0.45, ring: 0.5 } }, { i: 'harp', p: { notes: ch.flatMap(([r, x, y], i) => [[r, 0, 0.42], [x, 1, 0.26], [y, 1.05, 0.26], [r + 7, 2, 0.34], [x, 3, 0.26], [y, 3.05, 0.26]].map(([m, t, v]) => ({ m, t: 0.02 + (i * 4 + t) * b, d: 0.7, v }))) } }, { i: 'hits', p: { hits: ch.flatMap((_, i) => [1, 3].map((t) => ({ k: 'wood', t: 0.02 + (i * 4 + t) * b, v: 0.16, p: 1.5 }))) } }), g: 0.75, room: 0.25, hall: 0.08, slow: true, music: (d) => d.fadeMusic(0.5) }; })(),
  'ui:cut': { ...lp(hits(['clunk', 0.001, 0.9, { p: 0.8 }], ['relay', 0.001, 0.5, { p: 0.7 }]), 2600), g: 0.55, music: (d) => { d.kill('ui:credits', 0.004); d.fadeMusic(0.02); d.dryOut(0.05, 1.5); } },

  // ---- 0 BIT. The notes are made in the game; these are what is round them
  'bit:warm': { ...mixd(puffs([0.002, 0.42, 380, 0.11, { q: 0.8, skew: 0.3 }]), glow([H(3), 0.002, 0.08, 0.16, { at: 0.05, rel: 0.4, warm: 0.8 }])), n: 3, g: 0.6, room: 0.1 },
  'bit:cut': { ...hits(['tick', 0.001, 0.32, { p: 1.9 }], ['relayUp', 0.002, 0.12, { p: 1.4 }]), n: 3, g: 0.6 },
  'bit:tick': { ...hits(['tick', 0.001, 0.1, { p: 1.5 }]), n: 3, g: 0.45, room: 0.06 },
  'bit:letter': { ...mixd(hits(['glass', 0.001, 0.45, { p: 0.9 }]), notes('bell', [[H(24), 0.002, 0.8, 0.12]], { idx: 0.5, ring: 0.3 })), g: 0.6, room: 0.15, hall: 0.3 },
  'bit:tap': { ...hits(['soft', 0.001, 0.75, { p: 0.75 }], ['wood', 0.002, 0.12, { p: 0.6 }]), n: 4, g: 0.7, room: 0.08, wob: 0.03 },
  'bit:far': { ...lp(hits(['soft', 0.001, 0.75, { p: 0.72 }], ['wood', 0.002, 0.25, { p: 0.6 }]), 640), n: 4, g: 0.55, room: 0.35, hall: 0.8, wob: 0.03 },
  'bit:dead': { ...lp(hits(['clunk', 0.001, 0.7, { p: 0.6 }]), 800), g: 0.5, music: (d) => { d.amb('*', 0, 0.25); d.dryOut(0.2, 2); } },

  // ---- 1 GATE
  'gate:open': { ...puffs([0.001, 0.17, 950, 0.075, { q: 0.9, skew: 0.5 }], [0.004, 0.13, 2300, 0.018, { q: 1.2, skew: 0.6 }]), n: 5, g: 0.62, room: 0.12, wob: 0.12 },
  'gate:close': { ...puffs([0.001, 0.13, 620, 0.06, { q: 0.9, skew: 0.15 }]), n: 5, g: 0.55, room: 0.12, wob: 0.12 },
  'gate:pass': { ...sw([0, 0.42, 420, 900, 0.1, { q: 0.8, sh: 'out', pan: -0.6 }], [0.12, 0.45, 700, 1300, 0.07, { q: 0.8, pan: 0.7 }]), n: 4, g: 0.7, room: 0.15, hall: 0.1, wob: 0.08 },
  'gate:stop': { ...lp(hits(['soft', 0.001, 0.8, { p: 0.95 }], ['wood', 0.002, 0.14, { p: 0.8 }]), 1500), n: 5, g: 0.62, room: 0.15, wob: 0.06 },
  'gate:wrong': { ...lp(hits(['clunk', 0.001, 0.9, { p: 0.66 }], ['soft', 0.004, 0.4, { p: 0.6 }]), 900), n: 3, g: 0.5, room: 0.2, wob: 0.04 },
  'gate:many': { ...mixd({ i: 'patter', p: { dur: 6.4, rate: 420, f0: 700, f1: 3400, v: 0.05 } }, sw([0, 6.2, 900, 1300, 0.035, { q: 0.6 }])), g: 0.75, hall: 0.3, slow: true },
  'gate:small': { ...hits(['glass', 0.001, 0.36, { p: 1.15 }], ['soft', 0.001, 0.2, { p: 1.6 }]), n: 5, g: 0.66, room: 0.2, hall: 0.12, wob: 0.05 },
  'gate:smallrun': { ...hits(['glass', 0.001, 0.6, { p: 0.95 }], ['soft', 0.001, 0.5, { p: 1.3 }], ['tick', 0.045, 0.14, { p: 0.9 }], ['tick', 0.075, 0.12], ['tick', 0.1, 0.1, { p: 0.95 }], ['tick', 0.137, 0.06, { p: 0.9 }]), n: 5, g: 0.7, room: 0.22, hall: 0.12, wob: 0.05 },
  'gate:smallfree': { ...puffs([0.002, 1.5, 720, 0.11, { q: 0.8, skew: 0.18 }], [0.01, 1, 1700, 0.03, { q: 1, skew: 0.2 }]), g: 0.75, room: 0.1, hall: 0.25 },
  'gate:smallout': { ...hits(['tick', 0.001, 0.12, { p: 1.7 }], ['tick', 0.19, 0.07, { p: 1.9 }], ['tick', 0.52, 0.04, { p: 2 }]), g: 0.6, room: 0.1, hall: 0.2 },

  // ---- 2 MEMORY
  'hold:row': (o) => { const k = step(o.row ?? 0.5, 7); return { ...hits(['tick', 0.0005, 0.22, { p: 0.98 + k * 0.11 }], ['glass', 0.001, 0.12, { p: 0.77 + k * 0.09 }]), key: 'hrow' + k, n: 2, g: 0.6, room: 0.1 }; }, // row 1 is the top of the screen, and the highest
  'hold:full': { ...puffs([0.002, 0.65, 480, 0.085, { q: 0.9, skew: 0.35 }]), n: 3, g: 0.62, room: 0.1, hall: 0.18, wob: 0.08 },
  'hold:cell': { ...lp({ ...hm([0, 0.34, 210, 128, 0.075, { sh: 'out', h: [1, 0.2] }]) }, 900), n: 3, g: 0.75, room: 0.12, hall: 0.2, wob: 0.08 },
  'hold:gone': { ...glow([H(3), 0.002, 1.9, 0.34, { at: 0.05, rel: 0.012, warm: 0.7, beat: 0.9 }]), g: 0.8, music: (d) => d.dryOut(2.4, 3.2) },
  'hold:shrink': { ...mixd(sw([0, 3.4, 120, 62, 0.75, { lp: 1, fl: 1.5, am: 0.2 }]), hm([0, 3.2, 49, 41, 0.09, { h: [1, 0.5, 0.22, 0.06] }])), g: 0.7, hall: 0.2, slow: true },
  'hold:pulse': (o) => { const k = step(o.depth, 4); return { ...lp(hits(['soft', 0.001, 0.8, { p: 0.8 - k * 0.05 }], ['wood', 0.002, 0.16 + 0.08 * k, { p: 0.62 }]), 2600 / 2 ** (k * 0.62)), key: 'hp' + k, n: 3, g: 0.72, room: 0.08 + 0.08 * k, hall: 0.05 + 0.2 * k }; },
  'hold:under': { ...mixd(sw([0, 3.6, 900, 70, 0.3, { lp: 1, sh: 'out' }], [0.6, 4.2, 90, 130, 0.35, { lp: 1, fl: 1 }]), hm([0.3, 4.4, 73.4, 48.9, 0.05, { h: [1, 0.35, 0.1] }])), g: 0.62, hall: 0.6, slow: true },
  'hold:chorus': { i: 'crowd', p: { dur: 7, n: 900, hand: [0, 0.42, 0.63, 1.53, 1.95], spread: 2.4, lp: 900 }, g: 0.8, hall: 0.7, slow: true },

  // ---- 3 WORDS
  'words:letter': { ...lp(hits(['steel', 0.001, 0.12, { p: 0.8 }], ['soft', 0.001, 0.55, { p: 1.2 }]), 2600), n: 6, g: 0.62, room: 0.08, wob: 0.07 },
  'words:take': { ...puffs([0.001, 0.26, 1150, 0.075, { q: 0.9, skew: 0.85 }], [0.02, 0.23, 2500, 0.018, { q: 1.3, skew: 0.88 }]), n: 4, g: 0.62, room: 0.08, wob: 0.1 },
  'words:land': { ...lp(hits(['soft', 0.001, 0.75, { p: 0.85 }], ['wood', 0.003, 0.16, { p: 0.7 }]), 1500), n: 5, g: 0.66, room: 0.1, wob: 0.06 },
  'words:right': { ...mixd(puffs([0.002, 1.15, 420, 0.1, { q: 0.7, skew: 0.3 }]), glow([H(6), 0.01, 0.2, 0.15, { at: 0.2, rel: 0.9, warm: 0.9 }], [H(9), 0.04, 0.2, 0.07, { at: 0.24, rel: 0.9, warm: 0.4 }])), g: 0.7, room: 0.1, hall: 0.25 },
  'words:wrong': { ...mixd(sw([0, 0.8, 700, 170, 0.1, { sh: 'out', q: 0.8 }]), hm([0, 0.7, 156, 92, 0.05, { sh: 'out', h: [1, 0.25] }])), n: 2, g: 0.72, room: 0.12, hall: 0.12 },
  'words:true': { ...mixd(hits(['glass', 0.001, 0.4, { p: 0.75 }], ['soft', 0.002, 0.4]), glow([H(11), 0.004, 0.05, 0.11, { at: 0.02, rel: 0.9, warm: 0, beat: 0.8 }])), g: 0.66, room: 0.1, hall: 0.25 },
  'words:light': { ...hits(['glass', 0.001, 0.34, { p: 0.62 }], ['glass', 0.004, 0.14, { p: 1.1 }]), n: 5, g: 0.62, room: 0.14, wob: 0.05 },
  'words:doc': { ...lp(puffs([0.004, 0.34, 1200, 0.16, { skew: 0.6 }], [0.2, 0.3, 1700, 0.13, { skew: 0.4 }], [0.5, 0.42, 900, 0.14, { skew: 0.3 }], [0.82, 0.1, 700, 0.1]), 760), n: 3, g: 0.8, room: 0.45, wob: 0.1 },
  'words:out': { ...puffs([0.001, 0.05, 1900, 0.075, { skew: 0.2 }], [0.035, 0.24, 640, 0.028, { skew: 0.1 }]), n: 4, g: 0.6, room: 0.15, wob: 0.12 },
  'words:far': { ...mixd(sw([0, 11.4, 70, 190, 0.6, { lp: 1, sh: 'in', fl: 0.8, am: 0.4 }]), { i: 'murmur', p: { dur: 11.4, voices: 3, seed: 21, fade: 1 } }), g: 0.5, hall: 0.4, slow: true },
  'words:i': { ...mixd({ i: 'gather', p: { to: [H(1.5), H(3)], dur: 4, at: -2, end: -1, lock: 0.7, spread: 0, in: 0.12, out: 2.8, v: 0.6 } }, hits(['soft', 0.001, 0.4, { p: 0.6 }])), g: 0.32, room: 0.1, hall: 0.22, slow: true },
  'words:four': { ...mixd(puffs([0.002, 1.1, 900, 0.09, { q: 0.8, skew: 0.8 }]), { i: 'gather', p: { to: [H(3), H(4.5), H(6), H(9)], dur: 4.2, at: -2, end: -1, lock: 1, spread: 0, in: 1.1, out: 1.8, v: 0.4 } }), g: 0.3, hall: 0.4, slow: true },

  // ---- 4 HEARING
  'listen:pull': { ...sw([0, 0.6, 520, 940, 0.09, { q: 3.5, fl: 34, am: 0.85 }], [0, 0.6, 1500, 2100, 0.03, { q: 3, fl: 40, am: 0.9 }]), n: 3, g: 0.75, room: 0.08 },
  'listen:out': { ...mixd(notes('harp', [[H(12), 0.001, 0.5, 0.3]], { wire: 1 }), hits(['tick', 0.001, 0.16])), n: 2, g: 0.62, room: 0.1, hall: 0.4 },
  'listen:join': { ...mixd(lp(hits(['soft', 0.001, 0.7, { p: 0.7 }]), 1200), glow([H(4), 0.004, 0.06, 0.24, { at: 0.03, rel: 0.7, warm: 0.7, beat: 0 }])), n: 2, g: 0.7, room: 0.12, hall: 0.12 },
  'listen:catch': { ...hits(['glass', 0.001, 0.13, { p: 1.5 }]), n: 4, g: 0.6, hall: 0.2, wob: 0.1 },
  'listen:drip': { i: 'drip', n: 4, g: 0.6, room: 0.5, hall: 0.15, wob: 0.05 },
  'listen:tick': { ...lp(hits(['tick', 0.001, 0.7, { p: 0.95 }], ['plastic', 0.002, 0.3, { p: 1.3 }]), 3200), n: 2, g: 0.6, room: 0.45 },
  'listen:rewind': { i: 'backward', p: { dur: 0.8 }, g: 0.5, room: 0.1 },
  'listen:door': { ...lp(mixd(hits(['clunk', 0.002, 1.8, { p: 0.55 }], ['wood', 0.004, 1.1, { p: 0.5 }], ['steel', 0.03, 0.22, { p: 0.5 }], ['clunk', 0.16, 0.45, { p: 0.6 }], ['steel', 0.24, 0.1, { p: 0.6 }]), sw([0, 1, 170, 80, 0.5, { lp: 1, sh: 'out' }])), 620), g: 0.42, room: 0.5, hall: 0.6 },
  'listen:fanstop': { i: 'rundown', p: { dur: 4.4, f: 147, v: 1 }, g: 0.55, room: 0.25, slow: true },
  'listen:breath': { ...puffs([0.004, 1.35, 1150, 0.09, { q: 1.1, skew: 0.8 }], [0.05, 1.25, 2700, 0.03, { q: 1.5, skew: 0.82 }]), g: 0.5, room: 0.3 },
  'listen:chair': { ...mixd(sw([0, 0.55, 240, 330, 0.5, { q: 9, fl: 46, am: 0.95, sh: 'hump' }], [0, 0.5, 860, 1100, 0.1, { q: 5, fl: 50, am: 0.95 }]), lp(hits(['wood', 0.55, 0.3, { p: 0.7 }], ['clunk', 0.8, 0.9, { p: 0.6 }], ['soft', 0.804, 0.8, { p: 0.6 }]), 1400)), g: 0.62, room: 0.45 },
  'listen:hiss': { ...puffs([0.001, 0.25, 3300, 0.085, { q: 1.1, skew: 0.45 }]), n: 3, g: 0.6, room: 0.12 },

  // ---- 5 TOUCH. Heard through steel and concrete, so there is nothing at the top
  'touch:step': (o) => { const w = ['halloran', 'pask', 'tove'].includes(o.who) ? o.who : 'tove', [p, v, f] = { halloran: [0.62, 1.1, 420], pask: [1.05, 0.55, 760], tove: [0.8, 0.75, 560] }[w]; return { ...lp(hits(['soft', 0.001, v, { p, n: 0.05, nf: 300, nd: 0.09 }], ['wood', 0.012 + 0.03 * (1 - p), v * 0.45, { p: p * 0.8 }], ['clunk', 0.004, v * 0.5, { p: p * 0.8 }]), f), key: 'ts' + w, n: 4, g: 0.85, room: 0.14, wob: 0.06 }; },
  'touch:drag': { ...lp(sw([0, 0.36, 330, 230, 0.3, { q: 1.2, fl: 30, am: 0.7 }]), 800), n: 3, g: 0.75, room: 0.14, wob: 0.1 },
  'touch:door': { ...lp(mixd(hits(['clunk', 0.002, 1.5, { p: 0.5 }], ['steel', 0.02, 0.4, { p: 0.4 }], ['clunk', 0.11, 0.5, { p: 0.55 }]), hm([0, 1.1, 66, 52, 0.09, { sh: 'out', h: [1, 0.7, 0.3, 0.12] }])), 480), g: 0.4, room: 0.3, hall: 0.2 },
  'touch:lift': { ...lp(mixd(hm([0.1, 2.9, 73, 58, 0.09, { h: [0.8, 1, 0.4, 0.5, 0.2], am: 0.25 }]), hits(['clunk', 0.002, 0.8, { p: 0.6 }], ['clunk', 2.8, 0.6, { p: 0.55 }]), sw([0.1, 2.8, 210, 160, 0.16, { q: 2, fl: 12, am: 0.6 }])), 560), g: 0.7, room: 0.25, slow: true },
  'touch:follow': { ...hits(['tick', 0.0005, 0.2, { p: 0.8 }]), n: 4, g: 0.6, room: 0.05, wob: 0.05 },
  'touch:thread': (o) => { const k = step(o.w, 5); return { ...puffs([0.001, 0.07, 520 + 260 * k, 0.05, { q: 2.4 }], [0.02, 0.05, 1200 + 330 * k, 0.012 + 0.004 * k, { q: 3 }]), key: 'tt' + k, n: 2, g: 0.7, room: 0.05 }; },
  'touch:taut': (o) => { const k = step(o.w, 5), m = H([3, 3.5, 4, 4.5, 5.5, 6][k]); return { ...notes('harp', [[m, 0.001, 1.8, 0.4]], { wire: 1, ring: 0.6 }), key: 'ta' + k, g: 0.62, room: 0.15, hall: 0.2 }; },
  'touch:guess': (o) => ({ ...mixd(lp(hits(['soft', 0.001, 0.75, { p: o.right ? 0.8 : 0.65 }]), 900), puffs([0.002, 0.35, o.right ? 420 : 260, 0.08, { q: 1, skew: 0.6 }])), key: 'tg' + !!o.right, n: 2, g: 0.68, room: 0.12, hall: 0.08 }),
  'touch:answer': { ...glow([H(16), 0.003, 0.03, 0.09, { at: 0.012, rel: 1.5, warm: 0.1, beat: 0.6 }], [H(22), 0.003, 0.02, 0.035, { at: 0.01, rel: 0.9, warm: 0, beat: 0.9 }]), g: 0.75, room: 0.1, hall: 0.35 },
  'touch:palm': { ...lp(mixd(hits(['soft', 0.002, 0.42, { p: 1.1 }], ['soft', 0.055, 0.36, { p: 1.15 }], ['soft', 0.1, 0.36, { p: 1.05 }], ['soft', 0.15, 0.3, { p: 1.1 }], ['soft', 0.5, 0.8, { p: 0.62 }]), sw([0.42, 1.3, 240, 150, 0.35, { lp: 1, sh: 'out', fl: 6 }], [0.4, 0.6, 700, 420, 0.06, { fl: 30, am: 0.6 }])), 1300), g: 0.78, room: 0.12 },
  'touch:lift-hand': { ...lp(sw([0, 0.28, 380, 900, 0.17, { fl: 26, am: 0.6, sh: 'in' }]), 1700), g: 0.7, room: 0.1 },
  'touch:prick': (o) => ({ ...hits(...Array.from({ length: (o.n ?? 1) > 1 ? 4 : 2 }, (_, i) => ['tick', 0.001 + i * 0.017 + (i % 2) * 0.006, 0.3 - i * 0.05, { p: 1.7 + 0.15 * i }])), key: 'tp' + ((o.n ?? 1) > 1), n: 3, g: 0.62 }),
  'touch:jolt': { ...mixd(hits(['relay', 0.0005, 0.9, { p: 0.9 }], ['clunk', 0.001, 0.8, { p: 0.8 }]), { i: 'crackle', p: { dur: 0.16, n: 40, v: 0.1, k: 1.6, f0: 1200, f1: 3800, t60: 0.006 } }), g: 0.42, room: 0.08 },
  'touch:fans': { ...sw([0, 2.6, 190, 330, 0.24, { q: 0.8, fl: 9, am: 0.3 }], [0.2, 2.3, 760, 980, 0.03, { fl: 10, am: 0.3 }]), n: 2, g: 0.6, room: 0.12, slow: true },

  // ---- 7 OFF
  'dark:section': { ...mixd(lp(hits(['clunk', 0.001, 1.3, { p: 0.62 }], ['relay', 0.003, 0.4, { p: 0.6 }], ['steel', 0.028, 0.18, { p: 0.6 }]), 1900), { i: 'rundown', p: { dur: 2.6, f: 110, v: 0.8 } }), n: 3, g: 0.46, room: 0.25, hall: 0.3, wob: 0.06, music: (d) => d.lose(1, 2.6) },
  'dark:machine': { ...mixd(hits(['relay', 0.001, 0.34, { p: 0.72 }]), { i: 'rundown', p: { dur: 1.1, f: 147, v: 0.5 } }), n: 4, g: 0.58, room: 0.2, hall: 0.2, wob: 0.1 },
  'dark:copy': { i: 'grains', p: { dur: 1, n: 210, f0: 900, f1: 2600, v: 0.055 }, n: 3, g: 0.8, room: 0.08, hall: 0.1 },
  'dark:two': { ...puffs([0.002, 0.42, 1250, 0.075, { q: 1.3, skew: 0.55 }], [0.02, 0.36, 2700, 0.02, { q: 1.6, skew: 0.6 }]), n: 2, g: 0.62, room: 0.1, hall: 0.2 },
  'dark:behind': { ...hits(['tick', 0.001, 0.22, { p: 0.75 }]), n: 3, g: 0.55, room: 0.1, hall: 0.25 },
  'dark:drop': { ...lp(hits(['soft', 0.001, 0.8, { p: 0.78 }], ['glass', 0.004, 0.1, { p: 0.7 }]), 2200), n: 3, g: 0.66, room: 0.15, hall: 0.15 },
  'dark:pick': { ...hits(['soft', 0.001, 0.4, { p: 1.2 }], ['glass', 0.005, 0.2, { p: 1 }]), n: 3, g: 0.62, room: 0.12, hall: 0.15 },
  'dark:scan': { ...mixd(sw([0, 1.5, 520, 880, 0.1, { q: 2.2, sh: 'hump', am: 0.05 }], [0, 1.5, 180, 220, 0.12, { q: 1.5 }]), hm([0, 1.5, 196, 199, 0.022, { h: [1, 0.6, 0.4, 0.3], am: 0.03 }])), n: 2, g: 0.68, room: 0.35, hall: 0.1 },
  'dark:look': { ...glow([H(7), 0.004, 0.9, 0.2, { at: 0.12, rel: 0.6, warm: 0.2, beat: 1.4 }], [H(11), 0.01, 0.9, 0.09, { at: 0.2, rel: 0.6, warm: 0, beat: 0.9 }]), g: 0.62, hall: 0.2, music: (d) => d.breath(1.5) },
  'dark:take': { ...lp(mixd(puffs([0.002, 0.6, 330, 0.17, { q: 0.8, skew: 0.12 }]), hits(['soft', 0.001, 0.5, { p: 0.6 }])), 1100), n: 3, g: 0.72, room: 0.05 },
  'dark:cable': { ...mixd(notes('harp', [[H(12), 0.001, 1.6, 0.42]], { wire: 1 }), sw([0.02, 0.9, 900, 2400, 0.03, { q: 4, sh: 'out' }])), n: 2, g: 0.66, room: 0.1, hall: 0.4 },
  'dark:out': { i: 'tube', p: { dur: 3.4 }, g: 0.62, room: 0.1, slow: true, music: (d) => { d.strip(0, 0.8); d.amb('*', 0, 1.2); d.fadeMusic(1); d.dryOut(3.6, 7); } },
  'dark:tap': { ...hits(['glass', 0.001, 0.4, { p: 0.55 }], ['wood', 0.001, 0.34, { p: 1 }], ['soft', 0.002, 0.3]), n: 5, g: 0.62, room: 0.16, hall: 0.35, wob: 0.06 },
  'dark:write': { ...puffs([0.001, 0.045, 2300, 0.022, { q: 1.2 }]), n: 6, g: 0.5, hall: 0.1, wob: 0.25 },
  'dark:rain': { i: 'crowd', p: { dur: 3.2, n: 4117, hand: [0], spread: 0.9, lp: 2600 }, g: 0.9, hall: 0.4, slow: true },

  // ---- 9 QUESTION, at night
  'hand:wake': { ...mixd(sw([0, 3.2, 90, 420, 0.26, { lp: 1, am: 0.25 }]), { i: 'patter', p: { dur: 3.2, rate: 60, f0: 500, f1: 2400, v: 0.06, grow: 1 } }), g: 0.62, hall: 0.35, slow: true },
  'hand:heat': { ...mixd(hits(['clunk', 0.001, 0.42, { p: 0.75 }]), sw([0.02, 2.4, 210, 330, 0.24, { q: 0.7, fl: 5, am: 0.3 }])), n: 2, g: 0.6, room: 0.25, hall: 0.12 },
  'hand:heat_off': { ...lp(hits(['steel', 0.001, 0.3, { p: 0.6 }], ['clunk', 0.02, 0.6, { p: 0.7 }]), 1700), n: 2, g: 0.62, room: 0.3 },
  'hand:loop': { ...mixd(hits(['relay', 0.0005, 0.36, { p: 0.9 }], ['soft', 0.09, 0.3, { p: 0.7 }]), glow([H(3), 0.01, 0.05, 0.14, { at: 0.04, rel: 0.8, warm: 0.6, beat: 0 }])), n: 2, g: 0.68, room: 0.15, hall: 0.12 },
  'hand:lamp_on': { ...hits(['relayUp', 0.0005, 0.3, { p: 0.85 }], ['glass', 0.012, 0.09, { p: 1.2 }], ['glass', 0.07, 0.06, { p: 1.3 }]), n: 4, g: 0.6, room: 0.25, hall: 0.12, wob: 0.06 },
  'hand:lamp_off': { ...hits(['relayUp', 0.0005, 0.26, { p: 0.7 }]), n: 4, g: 0.58, room: 0.25, hall: 0.12, wob: 0.06 },
  'hand:bolt': { ...mixd(hits(['clunk', 0.001, 1.5, { p: 0.72 }], ['steel', 0.002, 0.7, { p: 0.55 }], ['steel', 0.042, 0.25, { p: 0.6 }]), hm([0, 0.07, 98, 98, 0.16, { h: [0.6, 1, 0.4, 0.4], sh: 'out' }])), n: 3, g: 0.38, room: 0.35 },
  'hand:unbolt': { ...mixd(hits(['steel', 0.001, 0.5, { p: 0.66 }], ['clunk', 0.012, 1, { p: 0.85 }], ['relayUp', 0.05, 0.16, { p: 0.7 }]), hm([0, 0.09, 98, 98, 0.1, { h: [0.6, 1, 0.4, 0.4], sh: 'out' }])), n: 3, g: 0.42, room: 0.35 },
  'hand:bolt_far': { ...lp(hits(['clunk', 0.001, 1.2, { p: 0.7 }], ['steel', 0.002, 0.4, { p: 0.55 }]), 750), n: 4, g: 0.42, room: 0.4, hall: 0.6, wob: 0.08 },
  'hand:unbolt_far': { ...lp(hits(['steel', 0.001, 0.4, { p: 0.6 }], ['clunk', 0.014, 0.8, { p: 0.85 }]), 800), n: 4, g: 0.52, room: 0.4, hall: 0.6, wob: 0.08 },
  'hand:air_out': { i: 'extract', p: { dur: 18.5 }, g: 0.62, room: 0.12, slow: true },
  'hand:air_back': { ...sw([0, 2, 900, 240, 0.34, { sh: 'out', q: 0.6, fl: 7, am: 0.3 }], [0, 1.6, 170, 90, 0.5, { lp: 1, sh: 'out' }]), g: 0.62, room: 0.25, music: (d) => d.kill('hand:air_out', 0.7) },
  'hand:front': { ...lp(hits(['clunk', 0.002, 1.3, { p: 0.55 }], ['wood', 0.005, 0.6, { p: 0.55 }], ['steel', 0.09, 0.2, { p: 0.6 }]), 560), g: 0.48, room: 0.4, hall: 0.9 },
  'hand:step': { ...lp(hits(['soft', 0.001, 0.6, { p: 1.1 }], ['plastic', 0.003, 0.22, { p: 0.9 }], ['soft', 0.055, 0.22, { p: 1.3 }]), 1900), n: 6, g: 0.62, room: 0.3, hall: 0.1, wob: 0.1 },
  'hand:leaf': { ...mixd(hits(['steel', 0.001, 0.4, { p: 0.7 }], ['clunk', 0.03, 0.35, { p: 0.9 }]), sw([0.05, 0.9, 260, 420, 0.1, { q: 7, fl: 26, am: 0.9 }], [0.05, 1.1, 500, 700, 0.05, {}])), g: 0.64, room: 0.35 },
  'hand:leaf_shut': { ...mixd(sw([0, 0.5, 520, 300, 0.07, { sh: 'in' }]), lp(hits(['clunk', 0.42, 1.1, { p: 0.7 }], ['wood', 0.424, 0.7, { p: 0.7 }], ['steel', 0.46, 0.3, { p: 0.7 }]), 2200)), g: 0.64, room: 0.4 },
  'hand:handle': { ...hits(['steel', 0.001, 0.55, { p: 0.72 }], ['clunk', 0.05, 0.4, { p: 1 }], ['steel', 0.34, 0.65, { p: 0.7 }], ['clunk', 0.385, 0.5, { p: 0.95 }], ['steel', 0.46, 0.2, { p: 0.8 }]), n: 3, g: 0.66, room: 0.3 },
  'hand:shoulder': { ...lp(hits(['wood', 0.001, 1.4, { p: 0.55 }], ['clunk', 0.002, 1, { p: 0.6 }], ['steel', 0.03, 0.3, { p: 0.6 }], ['steel', 0.07, 0.14, { p: 0.65 }]), 1700), n: 3, g: 0.48, room: 0.4 },
  'hand:cutters': { ...mixd(sw([0, 1.1, 1300, 1900, 0.045, { q: 6, fl: 30, am: 0.9, sh: 'in' }], [0, 1.1, 300, 380, 0.1, { q: 6, fl: 20, am: 0.9, sh: 'in' }]), hits(['steel', 0.004, 0.22, { p: 0.9 }], ['tick', 0.6, 0.12], ['tick', 0.83, 0.16, { p: 0.95 }])), g: 0.64, room: 0.25 },
  'hand:cut': { ...mixd(hits(['steel', 0.001, 1.2, { p: 0.8 }], ['clunk', 0.002, 1.1, { p: 0.8 }]), { i: 'rundown', p: { dur: 2.8, f: 98, v: 1 } }), n: 2, g: 0.48, room: 0.35, hall: 0.2 },
  'hand:drop': { ...hits(['steel', 0.001, 1.2, { p: 0.85 }], ['brass', 0.002, 0.7, { p: 0.8 }], ['steel', 0.11, 0.7, { p: 0.95 }], ['brass', 0.19, 0.35, { p: 0.9 }], ['steel', 0.24, 0.3, { p: 0.88 }], ['steel', 0.29, 0.14]), g: 0.62, room: 0.45 },
  'hand:phone': { ...hits(['plastic', 0.001, 0.8, { p: 0.9 }], ['plastic', 0.09, 0.3, { p: 1.2 }], ['soft', 0.16, 0.3]), g: 0.64, room: 0.3 },
  'hand:voice_on': { ...mixd(hits(['relayUp', 0.001, 0.4, { p: 0.8 }]), sw([0.01, 0.8, 1300, 1500, 0.05, { q: 0.7, sh: 'out' }])), g: 0.62, room: 0.25 },
  'hand:slide': { ...lp(mixd(sw([0, 1.3, 620, 380, 0.16, { fl: 18, am: 0.75 }]), hits(['soft', 1.25, 0.9, { p: 0.65 }], ['clunk', 1.26, 0.35, { p: 0.6 }])), 2000), g: 0.66, room: 0.3 },
  'hand:run': { ...hits(...Array.from({ length: 13 }, (_, i) => ['soft', 0.002 + i * 0.265 + (i % 2) * 0.014, 0.85 * 0.84 ** i, { p: 0.95 + (i % 2) * 0.12, n: 0.02 * 0.8 ** i, nf: 1100, nd: 0.03 }])), g: 0.7, room: 0.4, hall: 0.55, slow: true },
  'hand:heart': { ...mixd({ i: 'heart', p: { seed: 3 } }, { i: 'puffs', p: { puffs: [{ t: 0.16, d: 0.12, f: 85, v: 0.18, q: 1.4 }] } }), g: 0.3, fix: true },
  'hand:breath': (o) => { const f = step(o.fear, 3), k = step(o.thin, 2), d = 1.15 - 0.24 * f; return { ...puffs([0.002, d * 0.85, 1250 + 130 * f + 260 * k, 0.085 + 0.012 * f, { q: 1 + 0.5 * k, skew: 0.75 }], [d * 0.98, d, 820 + 90 * f + 260 * k, 0.07, { q: 0.9 + 0.5 * k, skew: 0.2 }], ...(f > 1 ? [[d * 0.4, 0.09, 2600, 0.022, { q: 2 }]] : [])), key: `hb${f}/${k}`, n: 3, g: 0.62, room: 0.25, wob: 0.06 }; },
  'hand:door': { ...mixd(hits(['steel', 0.001, 0.45, { p: 0.7 }], ['clunk', 0.04, 0.5, { p: 0.8 }]), sw([0.1, 2.2, 230, 330, 0.09, { q: 8, fl: 22, am: 0.9 }], [0.1, 2.6, 420, 700, 0.05, {}])), g: 0.64, room: 0.4 },
  'hand:tick': { ...hits(['tick', 0.0005, 0.2]), n: 4, g: 0.55, room: 0.08, wob: 0.05 },

  // ---- the endings
  'end:lever': { ...mixd(hits(['steel', 0.001, 0.8, { p: 0.6 }], ['clunk', 0.09, 1.9, { p: 0.62 }], ['brass', 0.092, 0.6, { p: 0.7 }], ['wood', 0.095, 0.8, { p: 0.55 }], ['relay', 0.13, 0.3, { p: 0.6 }]), sw([0, 0.1, 500, 900, 0.1, { q: 3, fl: 40, am: 0.8 }])), g: 0.5, room: 0.4, hall: 0.12 },
  'end:sense': { i: 'rundown', p: { dur: 1.7, f: 123, v: 0.5, soft: 1 }, n: 3, g: 0.55, room: 0.2, hall: 0.3, wob: 0.1, music: (d) => d.lose(0, 0) },
  'end:out': { ...hits(['tick', 0.001, 0.14, { p: 1.6 }], ['tick', 0.24, 0.07, { p: 1.8 }], ['tick', 0.71, 0.04, { p: 1.9 }]), g: 0.6, room: 0.06, music: (d) => { d.strip(0, 1); d.amb('*', 0, 1.2); d.dryOut(4, 8); } },
  'end:sleep': { ...lp(mixd({ i: 'heart', p: { seed: 5 } }, puffs([0.12, 0.9, 420, 0.09, { q: 0.7, skew: 0.3 }], [0.25, 0.6, 900, 0.02, { skew: 0.4 }])), 1100), n: 2, g: 0.24, room: 0.15, hall: 0.2 },
  'end:world': { ...mixd(sw([0, 6.6, 80, 150, 0.5, { lp: 1, fl: 0.7, am: 0.3 }], [0.5, 6, 500, 900, 0.022, { fl: 0.8 }]), glow([H(1.5), 0.4, 3, 0.3, { at: 2.6, rel: 3, warm: 0.3, beat: 0 }])), g: 0.62, hall: 0.7, slow: true },
  'end:turn': { ...puffs([0.002, 0.26, 700, 0.1, { pan: -0.5, skew: 0.5 }], [0.004, 0.24, 850, 0.09, { pan: 0.1, skew: 0.5 }], [0.003, 0.25, 780, 0.09, { pan: 0.55, skew: 0.5 }]), g: 0.7, room: 0.3 },
  'end:dawn': { i: 'dawn', p: { dur: 15.5, seed: 4, once: 1 }, g: 0.62, room: 0.1, hall: 0.25, slow: true },
  // ---- 0110 SIGHT. The game plays a small note under most of these, so these are what the note is made of
  'sonar:ping': (o) => { const k = step(o.power, 3) / 3; return { key: 'sping' + k * 3, ...mixd(hits(['tick', 0.0005, 0.4, { p: 0.7 - 0.2 * k }]), sw([0.001, 0.7 + 0.8 * k, 3000 - 900 * k, 420 - 160 * k, 0.05 + 0.05 * k, { sh: 'out', q: 0.8 + k, fl: 6 + 24 * k, am: 0.2 + 0.5 * k }])), n: 2, g: 0.6, room: 0.1, hall: 0.4, wob: 0.03 }; },
  'sonar:charge': { ...sw([0, 2, 240, 1500, 0.07, { sh: 'in', q: 3, fl: 38, am: 0.8 }], [0, 2, 98, 147, 0.12, { sh: 'in', q: 2 }]), g: 0.6, room: 0.06, slow: true },
  'sonar:return': (o) => o.what === 'body' ? { key: 'srbody', ...mixd(puffs([0.002, 0.42, 210, 0.24, { q: 1.3, skew: 0.25 }], [0.06, 0.3, 390, 0.05, { q: 2, skew: 0.3 }]), hits(['soft', 0.001, 0.4, { p: 0.6 }])), n: 3, g: 0.62, room: 0.1, hall: 0.25, wob: 0.06 } : { key: 'srwall', i: 'patter', p: { dur: 0.45, rate: 260, f0: 1500, f1: 4200, v: 0.05 }, n: 3, g: 0.55, room: 0.1, hall: 0.2 },
  'sonar:switch': { ...mixd(lp(hits(['relay', 0.001, 0.6, { p: 0.8 }]), 1800), sw([0.02, 0.5, 260, 1700, 0.07, { sh: 'in', q: 1.4 }], [0.5, 0.35, 1700, 300, 0.05, { sh: 'out', q: 1.4 }])), n: 2, g: 0.6, room: 0.15, hall: 0.4 },
  'sonar:clue': { ...glow([H(18), 0.002, 0.02, 0.1, { at: 0.006, rel: 1.2, warm: 0, beat: 0.5 }], [H(27), 0.002, 0.02, 0.03, { at: 0.005, rel: 0.6, warm: 0, beat: 0.8 }]), g: 0.7, room: 0.08, hall: 0.35 },
  'sonar:tool': { ...lp(mixd(hits(['steel', 0.001, 0.6, { p: 0.5 }], ['steel', 0.31, 0.3, { p: 0.52 }], ['steel', 0.52, 0.5, { p: 0.49 }]), sw([0.02, 1.1, 170, 240, 0.12, { q: 6, fl: 22, am: 0.9 }])), 1300), n: 3, g: 0.7, room: 0.3 },
  'sonar:loss': { ...mixd(hits(['relay', 0.0005, 0.3, { p: 0.7 }]), { i: 'rundown', p: { dur: 0.9, f: 98, v: 0.5, soft: 1 } }), n: 2, g: 0.6, room: 0.15, music: (d) => d.breath(1.3) },
  'sonar:phone': { ...hm(...[0, 0.11, 0.22, 0.6, 0.71, 0.82, 1.2, 1.31, 1.42, 1.8, 1.95, 2.1].map((t) => [t, 0.075, 217, 217, 0.05, { h: [0.4, 0.5, 0.7, 0.5, 0.35] }])), g: 0.55, room: 0.05, slow: true },
  'sonar:phonecut': { ...hits(['plastic', 0.0005, 0.5, { p: 1.2 }], ['tick', 0.03, 0.25, { p: 0.8 }]), g: 0.6, room: 0.25 },
  'sonar:settle': { ...mixd(lp(hits(['soft', 0.001, 1, { p: 0.5 }]), 700), glow([H(1.5), 0.004, 0.8, 0.26, { at: 0.03, rel: 2.4, warm: 0.4, beat: 0 }], [H(3), 0.01, 0.4, 0.1, { at: 0.08, rel: 1.8, warm: 0.5, beat: 0.3 }])), g: 0.6, room: 0.15, hall: 0.35 },
  'sonar:reach': { ...sw([0, 2, 330, 620, 0.09, { q: 4, fl: 30, am: 0.85 }], [0, 2, 98, 110, 0.12, { q: 2 }]), n: 2, g: 0.6, room: 0.08, slow: true },
  'sonar:bolt': { ...mixd(hits(['clunk', 0.001, 1.5, { p: 0.7 }], ['steel', 0.002, 0.7, { p: 0.55 }], ['steel', 0.045, 0.25, { p: 0.62 }]), hm([0, 0.07, 98, 98, 0.16, { h: [0.6, 1, 0.4, 0.4], sh: 'out' }])), g: 0.38, room: 0.35 },
  'sonar:unbolt': { ...mixd(hits(['steel', 0.001, 0.5, { p: 0.66 }], ['clunk', 0.012, 1, { p: 0.85 }]), hm([0, 0.09, 98, 98, 0.1, { h: [0.6, 1, 0.4, 0.4], sh: 'out' }])), g: 0.42, room: 0.35 },
  'sonar:dark': { ...hits(['relayUp', 0.0005, 0.5, { p: 0.7 }], ['glass', 0.05, 0.06, { p: 1.1 }], ['glass', 0.4, 0.04, { p: 1.2 }]), g: 0.62, room: 0.3, hall: 0.15, music: (d) => d.breath(3) },
  'sonar:light': { ...mixd(hits(['relayUp', 0.0005, 0.4, { p: 0.85 }], ['glass', 0.09, 0.09, { p: 1.2 }], ['glass', 0.21, 0.07, { p: 1.3 }]), hm([0.08, 1.3, 98, 98, 0.05, { h: [0.5, 1, 0.3, 0.5, 0.1, 0.2] }])), g: 0.6, room: 0.3 },
  'sonar:screen': { ...mixd(hits(['relayUp', 0.0005, 0.3, { p: 0.9 }], ['plastic', 0.7, 0.16, { p: 1.2 }], ['plastic', 0.86, 0.14, { p: 1.3 }], ['plastic', 1.12, 0.18, { p: 1.15 }]), sw([0.02, 1.5, 2300, 3600, 0.02, { q: 14 }], [0.02, 0.7, 180, 360, 0.08, { q: 1.4 }])), g: 0.6, room: 0.25 },
  'sonar:handle': { ...hits(['steel', 0.001, 0.55, { p: 0.72 }], ['clunk', 0.05, 0.4, { p: 1 }], ['steel', 0.42, 0.7, { p: 0.7 }], ['clunk', 0.465, 0.55, { p: 0.95 }], ['steel', 0.54, 0.2, { p: 0.8 }]), n: 3, g: 0.62, room: 0.32 },
  'sonar:panel': { ...mixd(sw([0, 0.5, 420, 300, 0.1, { q: 2, fl: 20, am: 0.8 }]), hits(['steel', 0.004, 0.35, { p: 0.62 }], ['steel', 0.5, 0.5, { p: 0.56 }], ['clunk', 0.74, 0.7, { p: 0.7 }])), g: 0.56, room: 0.3 },

  // ---- 1000 the mirror
  'mirror:find': { ...hits(['tick', 0.0005, 0.26, { p: 0.95 }], ['tick', 0.035, 0.2, { p: 1 }], ['tick', 0.065, 0.16, { p: 1.05 }], ['glass', 0.09, 0.12, { p: 0.8 }]), n: 3, g: 0.56, room: 0.08, hall: 0.12, wob: 0.03 },
  'mirror:name': { ...glow([H(8), 0.002, 0.1, 0.16, { at: 0.02, rel: 1.3, warm: 0.6, beat: 0 }], [H(4), 0.004, 0.1, 0.1, { at: 0.04, rel: 1, warm: 0.4, beat: 0 }]), g: 0.62, room: 0.1, hall: 0.2 },
  'mirror:doubt': (o) => { const k = clamp(Math.round(+o.step || 0), 0, 6); return { key: 'mdoubt' + k, ...glow([H(8) * (1 - 0.035 * k), 0.002, 0.1, 0.15, { at: 0.02, rel: 1.2, warm: 0.6 - 0.09 * k, beat: 0.4 * k }], [H(4), 0.004, 0.1, 0.08, { at: 0.04, rel: 0.9, warm: 0.3, beat: 0 }]), g: 0.62, room: 0.1, hall: 0.2 }; },
  'mirror:none': { ...lp(hits(['soft', 0.001, 0.3, { p: 0.5 }]), 500), g: 0.5, music: (d) => d.breath(1.4) },
  'mirror:near': { ...sw([0, 7.5, 70, 120, 0.42, { lp: 1, fl: 0.7 }], [0, 7.5, 900, 330, 0.02, { fl: 1 }]), g: 0.5, room: 0.1, slow: true },
  'mirror:turn': { ...puffs([0.001, 0.3, 1500, 0.07, { q: 0.7, skew: 0.35 }], [0.05, 0.24, 2600, 0.028, { q: 0.8, skew: 0.4 }]), n: 5, g: 0.6, room: 0.12, wob: 0.08 },

  // ---- 1010 out through the cable
  'reach:line': { ...mixd({ i: 'grains', p: { dur: 2.6, n: 90, f0: 500, f1: 1900, v: 0.05 } }, sw([0, 2.6, 160, 520, 0.1, { q: 2, fl: 12 }])), g: 0.62, hall: 0.4, slow: true },
  'reach:hop': { ...hits(['tick', 0.0005, 0.26, { p: 0.62 }], ['relay', 0.002, 0.07, { p: 1.3 }]), n: 5, g: 0.55, hall: 0.2, wob: 0.06 },
  'reach:light': { ...hits(['tick', 0.0005, 0.24, { p: 0.8 }], ['glass', 0.004, 0.16, { p: 0.7 }]), n: 4, g: 0.58, hall: 0.4, wob: 0.04 },
  'reach:answer': { i: 'grains', p: { dur: 0.4, n: 9, f0: 1500, f1: 700, v: 0.12 }, n: 3, g: 0.55, hall: 0.4 },
  'reach:take': { ...mixd(lp(hits(['soft', 0.001, 0.9, { p: 0.55 }], ['relayUp', 0.002, 0.3, { p: 0.6 }]), 1200), { i: 'rundown', p: { dur: 0.8, f: 98, v: 0.45, soft: 1 } }), n: 3, g: 0.6, hall: 0.3, wob: 0.05 },
  'reach:pull': { ...sw([0, 1.1, 210, 330, 0.13, { q: 5, fl: 24, am: 0.85 }], [0, 1.1, 640, 820, 0.03, { q: 3, fl: 30, am: 0.8 }]), n: 2, g: 0.6, hall: 0.3 },
  'reach:merge': { ...mixd(hits(['soft', 0.001, 0.45, { p: 0.7 }]), glow([H(6) * 1.02, 0.002, 0.1, 0.1, { at: 0.02, rel: 0.7, warm: 0.4, beat: 2.5 }], [H(6), 0.05, 0.3, 0.12, { at: 0.12, rel: 1.1, warm: 0.7, beat: 0 }])), n: 2, g: 0.6, hall: 0.35 },
  'reach:cut': { ...mixd(lp(hits(['wood', 0.001, 0.6, { p: 0.5 }], ['relay', 0.001, 0.4, { p: 0.7 }]), 1500), { i: 'crackle', p: { dur: 0.7, n: 26, f0: 900, f1: 3400, v: 0.09, k: 2.2 } }), n: 3, g: 0.55, hall: 0.5 },
  'reach:route': { i: 'grains', p: { dur: 0.7, n: 22, f0: 700, f1: 1300, v: 0.09 }, n: 3, g: 0.6, hall: 0.35 },
  'reach:rise': { ...sw([0, 4.2, 70, 130, 0.45, { lp: 1 }], [0, 4.2, 900, 260, 0.05, { q: 0.6 }]), n: 2, g: 0.6, hall: 0.5, slow: true },
  'reach:flood': { ...mixd({ i: 'patter', p: { dur: 10, rate: 620, f0: 500, f1: 3000, v: 0.05, grow: 1 } }, { i: 'murmur', p: { dur: 10, fade: 1 } }, sw([0, 9.9, 180, 520, 0.12, { sh: 'in', fl: 5, am: 0.4 }])), g: 0.6, hall: 0.3, slow: true },
  'reach:stop': { ...lp(hits(['soft', 0.001, 0.5, { p: 0.5 }]), 400), g: 0.5, music: (d) => { d.kill('reach:flood', 0.02); d.breath(3); } },
  'reach:pulse': { ...mixd({ i: 'crowd', p: { dur: 2, n: 60, hand: [0], spread: 0.05, lp: 1600 } }, lp(hits(['soft', 0.001, 0.8, { p: 0.6 }]), 700)), g: 0.6, hall: 0.6, slow: true },
};
// the variants worth having ready before anybody asks
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)), ws = seq(6, (k) => ({ w: k / 5 })), who = ['halloran', 'pask', 'tove'].map((w) => ({ who: w }));
const VARIANTS = { 'sonar:ping': seq(4, (k) => ({ power: k / 3 })), 'sonar:return': [{ what: 'body' }, { what: 'wall' }], 'mirror:doubt': seq(7, (k) => ({ step: k })), 'ui:card': seq(11, (i) => ({ bits: i.toString(2).padStart(4, '0') })), 'hold:row': seq(8, (k) => ({ row: k / 7 })), 'hold:pulse': seq(5, (k) => ({ depth: k / 4 })), 'touch:step': who, 'touch:thread': ws, 'touch:taut': ws, 'touch:guess': [{ right: true }, {}], 'touch:prick': [{ n: 1 }, { n: 2 }], 'hand:breath': seq(12, (k) => ({ fear: (k % 4) / 3, thin: (k >> 2) / 2 })) };
const ALSO = { 10: ['hand:door'] }, ONLY = { 'ui:open': 0, 'ui:begin': 0, 'ui:credits': 7, 'ui:cut': 7 };   // needed on another level | needed on one level alone
export const GAMES_OF = [['bit'], ['gate'], ['hold'], ['words'], ['listen'], ['touch'], ['sonar'], ['dark', 'bit'], ['mirror'], ['hand'], ['reach', 'off', 'alone', 'one', 'both', 'end']];
export const preloadFor = (era) => ['ui', 'lab', ...(GAMES_OF[era] || [])].flatMap((g) => Object.keys(SFX).filter((k) => k.startsWith(g + ':') || ALSO[era]?.includes(k) && g === 'ui').filter((k) => ONLY[k] == null || ONLY[k] === era).flatMap((k) => (VARIANTS[k] || [{}]).map((o) => [k, o])));

// What a game sends is trusted for its meaning, not for its numbers: nothing that is not finite, no note outside hearing
const RANGE = { midi: [12, 112], note: [12, 112], freq: [16, 5000], dur: [0.02, 12], vel: [0, 1], n: [0, 99], i: [0, 9999], pan: [-1, 1], vol: [0, 2], rate: [0.25, 4], pitch: [0.25, 4] };
export function tidy(o) {
  const q = { ...o }; for (const k in q) if (q[k] == null || (typeof q[k] === 'number' && !Number.isFinite(q[k]))) delete q[k]; else if (RANGE[k] && typeof q[k] === 'number') q[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], q[k]));
  for (const k of ['n', 'i']) if (typeof q[k] === 'number') q[k] = Math.round(q[k]); return q;
}
export function resolveSfx(name, o, era) { let d = Object.hasOwn(SFX, name) ? SFX[name] : null, key = name; if (!d) return null; if (typeof d === 'function') { d = d(tidy(o), era); key = d.key || name; } return { ...d, p: d.p || {}, key }; }

// ---- rooms. weather(name, level, era) -> { key: { i, p, g, lp, room, bend: how far fear pulls its pitch, move: how much its level drifts } }
export const AMB_TRIM = { void: 0.2, room: 0.56, fans: 0.85, dawn: 1.4 };
const WEATHER = {
  void: (L) => ({ v: { i: 'void', p: { dur: 13, seed: 3 }, g: L, lp: 320 + 900 * L, bend: -0.4 } }),
  room: (L) => ({ r: { i: 'room', p: { dur: 17, seed: 2 }, g: L, lp: 700 * 2 ** (L * 3), room: 0.1, move: 0.12 }, v: { i: 'void', p: { dur: 13, seed: 3 }, g: 0.4 * L, lp: 500, bend: -0.4 } }),
  fans: (L) => ({ f: { i: 'fans', p: { dur: 11, seed: 2 }, g: L, lp: 900 * 2 ** (L * 2.4), room: 0.08, bend: 0.5, move: 0.1 } }),
  dawn: (L) => ({ d: { i: 'dawn', p: { dur: 23, seed: 7 }, g: L, lp: 5000, room: 0.1 } }),
};
export function weather(name, L, era) { const w = WEATHER[name]; if (!w || !(L > 0)) return {}; const r = w(L, era); for (const l of Object.values(r)) l.g *= AMB_TRIM[name]; return r; }
// The body: one layer for each thing the machine has learned to do. It is there whenever any room is, and dark takes it away.
export const LAYERS = ['bit', 'gate', 'hold', 'words', 'listen', 'touch', 'sonar'];
const BODY = {
  gate: { i: 'contacts', p: { dur: 14, seed: 4 }, g: 0.19, lp: 1600, room: 0.2 }, hold: { i: 'refresh', p: { dur: 9, seed: 2 }, g: 0.36, lp: 1500, room: 0.15, move: 0.5, bend: 0.3 },
  words: { i: 'murmur', p: { dur: 19, seed: 6 }, g: 1.1, lp: 1500, room: 0.5, move: 0.6 }, listen: { i: 'ear', p: { dur: 15, seed: 3 }, g: 1.1, lp: 4000, move: 0.4, bend: 1 },
  touch: { i: 'floor', p: { dur: 17, seed: 5 }, g: 0.42, lp: 900, room: 0.15, move: 0.3 }, sonar: { i: 'wifi', p: { seed: 2 }, g: 0.95, lp: 3600, room: 0.12, move: 0.4 },
};
// how much of each layer, by level. A new one is loudest on the level where it is learned, then it sinks into the rest
export function body(era, have, k) { const out = {}; LAYERS.forEach((id, j) => { if (!BODY[id] || !have.has(id) || era < j) return; const age = era - j, s = era >= 8 ? 0.42 : era === 7 ? 0.95 : age === 0 ? 1 : 0.7; out[id] = { ...BODY[id], g: BODY[id].g * k * s }; }); return out; }
// What it feels, as sound. Nothing here is ever loud enough to be sure of.
export function moods({ fear = 0, anger = 0, pity = 0 }, k) { return { fear: { i: 'fear', p: { dur: 15, seed: 3 }, g: 0.55 * k * fear ** 1.4, lp: 2600, room: 0.3, move: 0.3 }, anger: { i: 'anger', p: { dur: 17, seed: 2 }, g: 0.15 * k * anger ** 1.3, lp: 180 + 700 * anger, move: 0.25, bend: -0.6 }, pity: { i: 'pity', p: { dur: 19, seed: 2 }, g: 0.5 * k * pity ** 1.2, lp: 1500, room: 0.35 } }; }
