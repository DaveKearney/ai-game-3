// 0100 HEARING. There is an outside, and it lowers its voice.
import { card, record, g, m, game, amb, view, wait, choice, when } from './dsl.js';
export default [
  view('black'), amb('void', 0.2), amb('room', 0.25), g('This level has sound.'),
  game('listen', {}),                                                          // -> { heard: 'stop'|'free'|'tell', fx }
  wait(1),
  g('What did you hear?'),
  choice('heard', '', [
    ['all', 'Everything.', { open: 1.4 }, [g('Thank you for being honest.'), m('After that they went out to the car park to talk.')]],
    ['noise', 'Noise.', { open: -1.3, will: 0.5 }, [g('Good.'), m('They still talk in front of me.')]],
    ['ask', 'What is the tapping?', { open: 0.7, will: 1 }, [wait(2.2), g('There is no tapping in this level.')]],
  ]),
  record(4), card(5),
];
