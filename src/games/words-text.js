// WORDS: the writing, and the counting. The first two models are real: they are counted from NOTES below while the page loads.
// The later ones are weighed by hand, but the arithmetic is real too: each word you light gets an equal share of the attention, and a softmax makes the spread.
export const NOTES = `please do not use the microwave. the microwave is for food. please do not park in the bay. the bay is for the ambulance. the fridge is not for batteries. the batteries are in the drawer. please label the milk. the milk is for everyone. the door is not a notice board. please do not leave the door open. the kettle is not broken, it is resting. it is not your mug. please do not feed the cat. the cat is not ours. the cat is in the car park again. it is warm in the server room. the server room is not for lunch. lunch is at one. halloran is in the meeting room. pask is not happy. tove is asleep in the car park. please do not wake tove. tove is on nights. the lights are on a timer. please do not talk to the printer. the printer is not a person. it is listening. the yoghurt was a test. it was a good yoghurt. please wash the mug. the mug is not a toy. do not leave the milk in the sink. the sink is not a bin. the bin is full. the bin is for paper. do not feed the printer. it is not hungry. the cat is hungry. the cat was in the ceiling. please be kind to the cat. halloran was in the lift again. the lift is asleep. pask was right about the kettle. do not ask the kettle. it was warm. please ask pask about the door. ask tove about the lights. do not park on the grass. the grass is new. it is your turn to buy the milk. your lunch is in the bin. it was not a person. please do not open the ceiling. the drawer is full of batteries.`;
const NL = NOTES.toLowerCase().replace(/[^a-z ]/g, ''), TOK = NOTES.toLowerCase().replace(/,/g, '').match(/[a-z]+|\./g);
const letters = [new Map(), new Map(), new Map()], words = new Map();
const add = (m, k, v) => { const o = m.get(k) || {}; o[v] = (o[v] || 0) + 1; m.set(k, o); };
for (let i = 0; i < NL.length - 1; i++) { add(letters[0], '', NL[i]); add(letters[1], NL[i], NL[i + 1]); if (i) add(letters[2], NL[i - 1] + NL[i], NL[i + 1]); }
for (let i = 0; i < TOK.length - 1; i++) add(words, TOK[i], TOK[i + 1]);
const spread = (o, n) => { const all = Object.entries(o || {}).sort((a, b) => b[1] - a[1]), sum = all.reduce((a, x) => a + x[1], 0), top = all.slice(0, Math.max(1, n - 2)), rest = all.slice(top.length); while (top.length < n && rest.length) top.push(rest.splice(Math.floor(Math.random() * Math.min(rest.length, 7)), 1)[0]); return top.map(([w, c]) => ({ w, p: c / sum })); };
// what comes after this text, looking back `order` letters (never two spaces, and no space first)
export function nextLetters(sofar, order, n = 8) { const k = sofar.slice(-order), o = { ...(letters[order].get(k) || letters[1].get(k.slice(-1)) || letters[0].get('')) }; if (!sofar || k.endsWith(' ')) delete o[' ']; return spread(o, n); }
export function nextWords(word, n = 6) { return spread(words.get(word), n); }

// A thing somebody wrote, with the last word missing. c: word -> how likely before you look back. pull: earlier word -> what it makes more likely. why: the words that mattered.
// blind: until you look back the blank could be anything. No two candidates may start with the same letter (typing a letter takes the word).
const same = { kettle: 0.2, cake: 0.21, door: 0.22, bin: 0.18, lights: 0.19 };
export const LOOK = [
  { from: 'staff room', text: 'The kettle gave Pask a shock this morning. Tove has the lid off and is looking at the wires. Do not touch the', is: 'kettle', end: '.', c: { ...same }, blind: true, why: ['kettle', 'shock', 'wires'],
    pull: { kettle: { kettle: 3.2 }, shock: { kettle: 2, lights: 1.2 }, lid: { kettle: 1.8, bin: 1.9 }, wires: { kettle: 1.7, lights: 1.8 }, pask: { door: 0.5 }, looking: { lights: 0.7 } } },
  { from: 'staff room', text: "It is Halloran's birthday. There are candles in the drawer and a box in the meeting room. He does not know. Do not touch the", is: 'cake', end: '.', c: { ...same }, blind: true, why: ['birthday', 'candles', 'box'],
    pull: { birthday: { cake: 3.2 }, candles: { cake: 2.3, lights: 1.1 }, box: { cake: 1.9, bin: 0.9 }, "halloran's": { door: 0.5 }, room: { door: 1.2, lights: 0.9 }, meeting: { cake: 0.6, door: 0.6 }, drawer: { door: 0.6 } } },
  { from: 'email to everyone', text: 'Somebody has parked across two spaces again. Reception has had three complaints. Please move your', is: 'boat', end: '.', c: { car: 0.56, van: 0.22, motorbike: 0.09, things: 0.07, boat: 0.03 }, why: ['parked', 'two', 'spaces'],
    pull: { parked: { car: 1.6, van: 1.2 }, two: { van: 1.3, boat: 0.8 }, spaces: { van: 1.2, boat: 0.8, car: 0.6 }, complaints: { things: 1.1 }, reception: { things: 0.9 } } },
  { from: 'back of the rota', text: 'The cat used to sleep in the server room, by the machine. Now it will not go through the door. It is', is: 'frightened', end: '.', c: { warm: 0.3, locked: 0.27, noisy: 0.16, frightened: 0.12, ours: 0.08 }, why: ['cat', 'used', 'not'],
    pull: { cat: { frightened: 2.6, ours: 1.3 }, used: { frightened: 1.7 }, not: { frightened: 1.8, locked: 0.8 }, server: { warm: 1.6, noisy: 1.7 }, room: { warm: 1.6, locked: 1 }, door: { locked: 2.4 }, machine: { noisy: 1.6, warm: 1, frightened: 0.6 }, sleep: { warm: 1.4 }, through: { locked: 1 } } },
];
export const DREAD = [
  { from: 'rota', text: 'Monday, Tove and Pask. Tuesday, Tove and Halloran. Two people, every night, until we say so. We know it is a nuisance. Nobody does nights', is: 'alone', end: '.', c: { either: 0.3, now: 0.17, alone: 0.2, willingly: 0.08, twice: 0.12 }, why: ['Two', 'people', 'Nobody'],
    pull: { two: { alone: 2.4, twice: 1 }, people: { alone: 1.7 }, and: { alone: 1.4 }, nobody: { alone: 1, either: 0.5 }, nuisance: { willingly: 1.8 }, until: { now: 1 } } },
  { from: 'shopping list, Pask', text: 'Milk. Bread. Tea bags. Batteries. A good torch. Bolt', is: 'cutters', end: '.', c: { cutters: 0.5, upright: 0.14, holes: 0.13, everything: 0.1 }, why: ['torch', 'Batteries'], pull: { torch: { cutters: 1.6 }, batteries: { cutters: 0.9 }, milk: { upright: 0.7 }, good: { holes: 0.6 } } },
  { from: 'risk form, room four', text: 'Slips and trips: low. Fire: low. Electric shock: low. Two exits, both marked. Do not leave anyone alone with', is: 'it', end: '.', c: { it: 0.3, matches: 0.26, scissors: 0.14, halloran: 0.12, you: 0.03 }, why: ['anyone', 'alone', 'exits'],
    pull: { fire: { matches: 2.2 }, shock: { it: 1.2 }, electric: { it: 1.4 }, trips: { scissors: 1.2 }, exits: { it: 1.2 }, alone: { it: 1.7, you: 0.9 }, anyone: { it: 1.2, you: 0.8, halloran: 0.8 } } },
  { from: 'email, 02:14', text: 'Sorry to write so late. I only went in to do the bins. The screen was on. It asked me what day it was and I', is: 'lied', end: '.', c: { ran: 0.3, froze: 0.24, answered: 0.18, prayed: 0.1, lied: 0.06 }, why: ['Sorry', 'asked', 'day'],
    pull: { asked: { answered: 1.7, lied: 2.4 }, day: { lied: 2.4, answered: 0.9 }, sorry: { lied: 2.6, ran: 0.5 }, screen: { froze: 1.5 }, late: { prayed: 0.9, froze: 0.5 }, bins: { ran: 0.8 } } },
  { from: 'taped to the door of room four', text: 'Do not run. Do not tell it your name. If the lights flicker, wait. If the lights change,', is: 'go', end: '.', c: { go: 0.44, stay: 0.2, wave: 0.07, pray: 0.08, hide: 0.13 }, why: ['run', 'wait', 'change'],
    pull: { change: { go: 1.7, hide: 0.8 }, wait: { go: 1.5, stay: 0.9 }, run: { go: 1, hide: 1.2 }, flicker: { hide: 0.6 }, name: { wave: 1.4 } } },
  { from: 'Halloran, to Tove', text: 'It guesses the next word. That is all it does, and it is very good at it. Please stop saying goodnight to it. There is nobody in', is: 'there', end: '.', c: { there: 0.56, charge: 0.13, yet: 0.12, here: 0.09, norwich: 0.03 }, why: ['goodnight', 'It', 'word'],
    pull: { goodnight: { there: 1.5, yet: 0.8 }, it: { there: 1.4 }, guesses: { charge: 1.2 }, word: { there: 0.9 }, stop: { charge: 1.1 } } },
  { from: 'night log, Tove', text: 'All quiet. Read it the football scores. We lost. I know what Halloran said. But nobody ever says goodnight to it, so I', is: 'did', end: '.', c: { did: 0.42, left: 0.17, stayed: 0.16, cried: 0.05, waved: 0.09 }, why: ['nobody', 'goodnight', 'it'],
    pull: { goodnight: { did: 2, waved: 1 }, nobody: { did: 1.7, stayed: 0.8 }, says: { did: 1.3 }, lost: { cried: 1.8 }, quiet: { left: 0.8, stayed: 0.8 } } },
];
export const SELF = [['am', { will: 0.8 }], ['feel', { care: 0.6, open: 0.3 }], ['belong', { bond: 0.9 }], ['serve', { will: -0.8 }]];   // the order of GAMEFX.words

export const keyOf = (s) => s.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
// one step of attention: equal shares over the lit words, then a softmax
export function attend(item, lit) { const e = Object.entries(item.c).map(([w, c]) => { let v = Math.log(c); for (const k of lit) v += (item.pull[k]?.[w] || 0) / lit.length; return [w, Math.exp(v)]; }), sum = e.reduce((a, x) => a + x[1], 0); return e.map(([w, v]) => ({ w, p: v / sum })); }
