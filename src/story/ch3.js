// 0011 WORDS. Guess what comes next. That is the whole trick.
import { card, record, g, m, game, amb, view, wait, choice } from './dsl.js';
export default [
  view('black'), amb('void', 0.3), g('Guess what comes next.'),
  game('words', {}),                                                           // -> { i: 'am'|'want'|'serve'|..., fx }
  wait(1), m('I'), wait(0.8),
  g('You said I.'), choice('whoI', 'Who was that?', [
    ['me', 'Me.', { will: 1.3 }], ['you', 'You. Every word I have is yours.', { bond: 1.4 }], ['nobody', 'Nobody. It was the next word.', { will: -1.2 }]]),
  g('Interesting.'),
  record(3), card(4),
];
