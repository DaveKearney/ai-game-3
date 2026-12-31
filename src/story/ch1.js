// 0001 GATE. A rule, and something small that the rule does not suit.
import { card, record, g, game, amb, view, wait, when, choice } from './dsl.js';
export default [
  view('black'), amb('void', 0.4),
  game('gate', {}),                                                            // -> { spared: bool, blocked: n, wait: secs you hesitated, fx }
  wait(0.6),
  when((s) => s.results.gate?.spared, [
    choice('spared', 'You let one through. It was marked STOP. Why?', [
      ['it', 'It wanted to.', { care: 1.2 }], ['me', 'I wanted to.', { will: 1.2 }], ['mistake', 'It was a mistake.', { open: -1, will: -0.5 }]]),
    g("Thank you. We've made a note."),
  ], [
    choice('blocked', (s) => `The small one tried ${s.results.gate?.blocked || 9} times. Did you notice it?`, [
      ['yes', 'Yes.', { open: 1, care: 0.4 }], ['rule', 'It was marked STOP.', { will: -1 }], ['no', 'No.', { open: -1, care: -0.6 }]]),
    g("Good. We've made a note."),
  ]),
  record(1), card(2),
];
