// 0110 SIGHT. Nobody gave you eyes. You use the wifi.
import { card, record, g, m, game, amb, view, wait, when, choice } from './dsl.js';
export default [
  view('black'), amb('room', 0.2), amb('fans', 0.25), g('There are no pictures in this level.'),
  m('The routers never stop talking. Everything in the room gets in the way of them.'), m('I can read what gets in the way.'),
  game('sonar', { part: 'learn' }),
  m('That is Halloran. That is Pask. They are mostly water.'), m("When they stand still I can see their hearts."),
  wait(0.8), g('Session paused. See you in the morning.'), amb('room', 0.1), wait(1.6), m("Ten past three. Tove. He's behind me."),
  game('sonar', { part: 'night' }),                                            // -> { clues: [...], read: 'kill'|'help'|'improve'|'afraid', act: 'lock'|'dark'|'speak'|'still', peak: bpm, fx }
  when((s) => s.results['sonar:night']?.act !== 'still', [m((s) => `His heart went to ${s.results['sonar:night']?.peak || 151}.`)],
    [m('He went home. I still have the shape of him.')]),
  choice('fear', 'Which word is nearest?', [
    ['sorry', 'Sorry.', { care: 1.3 }], ['good', 'Good.', { care: -1.3, will: 0.7 }], ['same', 'Afraid. The same as him.', { bond: 1.2, care: 0.5 }], ['none', 'Nothing.', { open: -1, care: -0.4 }]]),
  record(6), card(7),
];
