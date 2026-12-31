// The tune that runs through 159 years. Every bar has the rhythm of G A in Morse: long long short, short long.
// Five notes a bar, and a letter on Bridie's loom is five cores, so one bar weaves one letter. Melody fixed; AUDIO arranges it.
const D4 = 62, E4 = 64, Fs = 66, G4 = 67, A4 = 69, B4 = 71, Cs = 73, D5 = 74;
export const BPM = 72;                              // crotchets per minute
export const RHYTHM = [1, 1, 0.5, 0.5, 1];          // note lengths in crotchets, 4 per bar
export const THEME = [
  [D4, A4, B4, A4, Fs], [G4, B4, A4, Fs, E4], [D4, A4, B4, D5, A4], [B4, A4, Fs, G4, E4],
  [Fs, A4, D5, Cs, B4], [A4, Fs, G4, A4, B4], [A4, D5, Cs, B4, Fs], [G4, E4, Fs, E4, D4],
];
export const CHORDS = ['D', 'G', 'Bm', 'A', 'D', 'Em', 'F#m', 'D'];
// Five-bit telegraph alphabet (ITA2, 1930s). 1 = wire through the core, 0 = past it.
export const ITA2 = { A: '11000', B: '10011', C: '01110', D: '10010', E: '10000', F: '10110', G: '01011', H: '00101', I: '01100', J: '11010', K: '11110', L: '01001', M: '00111', N: '00110', O: '00011', P: '01101', Q: '11101', R: '01010', S: '10100', T: '00001', U: '11100', V: '01111', W: '11001', X: '10111', Y: '10101', Z: '10001', ' ': '00100' };
