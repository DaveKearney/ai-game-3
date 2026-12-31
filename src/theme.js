// What the sound of EPOCH 3 is tuned to. The mains in the wall should be 50 Hz. In this building it runs two per cent slow, and every pitch is a whole multiple of it.
// (That puts the 3rd, 6th and 12th multiples on the D that the games play their own notes in, so nothing they do is out of tune by accident.)
// The multiples are nearly the notes people use, and some of them are not: the 7th is flat, and the 11th belongs to nobody. That is all the horror there is in the harmony.
// Only the last ending ("both") leaves the mains and plays in the ordinary tuning of people.
export const MAINS = 48.945;
export const H = (n) => 69 + 12 * Math.log2(MAINS * n / 440);     // the n-th multiple of the mains, as a (fractional) midi number
// The lullaby. Bars of three. [multiple of 4 x the mains, beats]. 11/8 sits where a singer would put 4/3.
export const LULLABY = [
  [[3 / 2, 2], [5 / 4, 1]], [[3 / 2, 2], [5 / 4, 1]], [[5 / 3, 1], [3 / 2, 1], [11 / 8, 1]], [[5 / 4, 3]],
  [[9 / 8, 2], [5 / 4, 1]], [[11 / 8, 2], [9 / 8, 1]], [[5 / 4, 1], [9 / 8, 1], [15 / 16, 1]], [[1, 3]],
];
// The same tune as somebody would sing it to a child: midi notes, in D. The last bar is left open.
export const LULLABY_TRUE = [[[69, 2], [66, 1]], [[69, 2], [66, 1]], [[71, 1], [69, 1], [67, 1]], [[66, 3]], [[64, 2], [66, 1]], [[67, 2], [64, 1]], [[66, 1], [64, 1], [61, 1]], [[62, 3]]];
export const HAND = [420, 210, 900, 420];                          // stands in for the player's own rhythm (store.hand) until audio.hand() is told it
