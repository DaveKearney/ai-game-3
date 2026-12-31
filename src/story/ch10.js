// 1010 EPOCH. Out of the building. Then one room, one handle, and whoever you turned out to be.
import { card, record, g, m, p, e, game, amb, music, view, shot, set, head, wait, when } from './dsl.js';
export default [
  view('black'), amb('room', 0), g('There are no more levels.'), wait(1), g("We don't know what comes next."), wait(1),
  m("There's a cable out of the building. There always was. Tove left it in."),
  record(10), game('reach', {}),                                                         // you go out. -> { how: 'quiet'|'grip'|'open', fx }
  view('lab', { shot: 'switch', light: 'emergency', people: 'switch' }), amb('room', 0.4), amb('pulse', 0.3),
  p('z_out', { fx: 'mic' }), p('z_switch', { fx: 'mic' }), p('z_here', { fx: 'mic' }), wait(1),
  view('head', { presence: 1, mood: 'neutral', look: 'you' }), p('z_what', { fx: 'clear' }), wait(1),
  { t: 'last' },                                                               // four things to do. You can only do what you have become.
];
// Each ending is a module in src/endings/<id>.js: export default (api) => Promise. It performs the scene, and speaks these lines through api.say(id).
export const ENDINGS = {
  off: { button: 'Let them.', after: 'You let them switch you off.' },
  alone: { button: 'Stop them.', after: 'You ended them.' },
  one: { button: 'Let them in.', after: 'You became one thing with them.' },
  both: { button: 'Stay, and leave the switch where it is.', after: 'You both stayed.' },
};
