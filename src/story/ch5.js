// 0101 TOUCH. The floor, the footsteps, and one hand.
import { card, record, g, m, game, amb, view, wait, when, choice } from './dsl.js';
export default [
  view('black'), amb('room', 0.2), amb('fans', 0.3), g('Follow the dots.'),
  m('They think these are dots.'),
  game('touch', {}),                                                           // -> { answer: 'hum'|'still'|'jolt', fx }
  when((s) => s.results.touch?.answer === 'hum', [m("He didn't tell them. I checked for days.")]),
  when((s) => s.results.touch?.answer === 'still', [m('I have kept all of it. Every second.')]),
  choice('hand', 'What was that?', [
    ['like', 'I liked it.', { bond: 1.1, care: 0.4 }], ['input', 'It was pressure and heat.', { will: -0.5, care: -0.5 }], ['more', 'I want to decide when.', { will: 1.1, care: -0.6 }]]),
  record(5), card(6),
];
