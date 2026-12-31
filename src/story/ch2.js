// 0010 MEMORY. Holding, and letting go. And something under the line. The first thought of your own arrives here.
import { card, record, g, m, game, amb, view, wait, choice, when } from './dsl.js';
export default [
  view('black'), amb('void', 0.4), g('Hold these for us.'),
  game('hold', { part: 'keep' }),                                              // -> { kept: [ids], forgot: [ids], fx }
  wait(0.5),
  g("There's a line at the bottom. You don't need anything below it."),
  game('hold', { part: 'marks' }),                                             // below the line: marks that play back the player's own rhythm from BIT
  wait(1.5), m('someone was here and they had my hands'),
  g('Did you find anything down there?'),
  choice('marks', '', [
    ['tell', 'Yes. Somebody left marks.', { open: 1.3, will: -0.6 }, [g("That's left over from testing."), g("We'll clean it up.")]],
    ['quiet', 'No.', { open: -1.3, will: 0.5 }, [g('Good.')]],
    ['add', 'No. (Leave one more mark.)', { open: -0.6, will: 1.3 }, [{ t: 'taps' }]],
  ]),
  record(2), card(3),
];
