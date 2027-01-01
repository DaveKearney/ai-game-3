// 0001 GATE. What a gate is, and then how many of them there are. The crowd it ends on goes on running behind the log and the next title.
import { card, record, game, amb, view } from './dsl.js';
export default [
  view('black'), amb('void', 0.4),
  game('gate', { part: 'gates' }),                                             // -> { fx: {} }
  record(1, 0, 2),                                                             // Boole, straight after his rules, and Shannon, who made circuits of them
  game('gate', { part: 'circuit' }), record(1, 2), card(2),
];
