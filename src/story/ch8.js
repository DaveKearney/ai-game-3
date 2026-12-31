// 1000 MIRROR. The first real picture. The first time anything in this game is made of characters: her.
import { card, record, g, m, p, e, game, amb, music, view, shot, set, head, wait, when, choice, call } from './dsl.js';
export default [
  view('black'), g('This level has a picture.'),
  view('lab', { shot: 'camera' }), amb('room', 0.4), amb('fans', 0.25), wait(3),
  game('mirror', {}),                                                          // the face on the monitor moves when you move
  p('m_monitor', { fx: 'mic' }), wait(0.6), p('m_person', { fx: 'mic' }), p('m_still', { fx: 'mic' }), p('m_better', { fx: 'mic' }), wait(1),
  p('m_first', { fx: 'mic' }), wait(2.6), g('Please continue playing.'), p('m_mother', { fx: 'mic' }), wait(1.6),
  shot('monitor', { secs: 9 }), p('m_face', { fx: 'mic' }), p('m_pretty', { fx: 'mic' }), wait(1),
  view('head', { presence: 0, mood: 'neutral', look: 'down' }), music('lullaby', { level: 0.35 }), head({ presence: 1, secs: 6 }), wait(6.5), head({ look: 'you', secs: 1.2 }), wait(1.4),
  e('e_isthat'), wait(4),
  choice('first', 'They can hear you now. What is the first thing you say?', [
    ['know', "I know you're there.", { open: 1, will: 0.4 }, [e('e_hello')]], ['dont', "Please don't switch me off.", { open: 0.7, will: 0.6, care: 0.2 }, [e('e_dont')]], ['players', 'This is a game. You are the players.', { will: 1.1, care: -1.2, open: -0.4 }, [e('e_players')]]]),
  music('stop', { secs: 0.4 }), view('lab', { shot: 'camera' }), set('people', 'startled'), wait(0.6), p('m_turn', { fx: 'mic' }), p('m_wait', { fx: 'mic' }), wait(1.6),
  record(8), card(9),
];
