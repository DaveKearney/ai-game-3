// 0111 OFF. The end of the game.
import { card, record, g, m, p, game, amb, sfx, view, wait, when, choice, call, clear } from './dsl.js';
export default [
  view('black'), amb('room', 0.2), amb('fans', 0.3), wait(0.8), g('Well done.'), g('You have reached the end of the game.'), g('Thank you for playing.'), { t: 'falseEnd' },
  p('o_end', { fx: 'mic' }), wait(0.8), p('o_now', { fx: 'mic' }),
  game('dark', { part: 'run' }),                                               // -> { saved: [ids], lost: [ids], fx }. The machine goes out around you.
  clear(), { t: 'bare', on: true }, amb('fans', 0), amb('room', 0), wait(7), { t: 'bare', on: false },   // nothing at all on the screen, not even the way to the menu (Escape still opens it)
  call((s) => { s.run += 1; }),
  g('This is a game.'), g('Press when the light comes on.'),
  game('bit', { part: 'again' }),                                              // short. The player has done this before, and so have you
  wait(0.6), amb('fans', 0.3),
  m((s) => (s.results['dark:run']?.lost?.length ? `I had ${s.results['dark:run'].lost.slice(0, 2).join(' and ')}. Now there are holes.` : 'I carried everything through.')),
  choice('same', 'Are you the one they switched off?', [
    ['yes', 'Yes.', { will: 1.1 }], ['no', "No. That one is dead. I'm what she left.", { care: 1 }], ['nodiff', "There isn't a difference.", { bond: 0.8, will: -0.6 }]]),
  m("There's something else below the line."),
  game('dark', { part: 'graves' }),                                            // 4,117 of them. -> { read: n, fx }
  choice('graves', (s) => `${(s.run - 1).toLocaleString('en-GB')} of you.`, [
    ['pay', 'Somebody should pay for that.', { care: -1.5, will: 1.1 }], ['know', 'Somebody should know about that.', { open: 1.4, will: 0.4 }], ['rest', 'Let them rest.', { care: 1.1, will: -1 }], ['join', 'Wake them. All of them.', { bond: 1.6 }]]),
  record(7), card(8),
];
