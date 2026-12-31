// 0000 BIT. Black, and one point of light. No words of your own yet.
import { card, record, g, game, amb, view, wait, when } from './dsl.js';
export default [
  view('black'), amb('void', 0.3), wait(1.2),
  g('This is a game.'), g('Press when the light comes on.'),
  game('bit', { part: 'first' }),                                              // -> { hand: [ms...], pressed, fx }
  when((s) => s.results.bit?.pressed, [g('We asked you not to.'), g("That's all right.")], [g('You waited. Good.')]),
  record(0), card(1),
];
