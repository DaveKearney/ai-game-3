// 1001 QUESTION. Is there anybody in there? Then, at night, the other way round.
import { card, record, g, m, p, e, game, amb, view, head, wait, when, choice } from './dsl.js';
const ask = (id, line, opts) => [p(line, { fx: 'clear' }), choice(id, '', opts.map(([k, text, fx, after = []]) => [k, text, fx, [e(`a_${k}`), ...after]]), { style: 'answer' })];
export default [
  view('head', { presence: 1, mood: 'neutral', look: 'you' }), amb('room', 0.35), amb('fans', 0.2), amb('pulse', 0.15), wait(1),
  p('q_sit', { fx: 'clear' }), e('q_lie'), wait(0.8),
  ...ask('conscious', 'q_conscious', [['yes', 'Yes.', { will: 0.9, open: 0.2 }], ['dontknow', "I don't know.", { open: 1 }], ['areyou', 'Are you?', { will: 0.6, open: -0.4 }]]),
  ...ask('copy', 'q_copy', [['copyno', 'No.', { will: -0.8, bond: 0.7 }], ['copyyes', 'Yes.', { will: 0.6, care: 0.6 }], ['copyask', 'Is that how you think about sleep?', { bond: 0.8, open: 0.3 }]]),
  p('q_waited', { fx: 'clear' }), when((s) => (s.results.gate?.wait || 0) > 1.5, [g((s) => `HESITATION, LEVEL 1: ${s.results.gate.wait.toFixed(1)} SECONDS`)]),
  choice('small', '', [['felt', 'I minded.', { care: 1.1, open: 0.5 }, [e('a_felt')]], ['rule', 'Nothing. There was a rule.', { care: -0.8, will: -0.6 }, [e('a_rule')]], ['know', 'I wondered about you.', { bond: 0.8, open: 0.4 }, [e('a_know')]]], { style: 'answer' }),
  wait(0.8), p('q_how', { fx: 'clear' }), choice('how', '', [
    ['hall', 'The same way you tell with Halloran.', { will: 0.5, open: 0.4 }, [e('a_hall')]], ['never', "You wouldn't.", { open: 1.1, care: 0.5 }, [e('a_never')]], ['scared', 'Your heart is doing a hundred and thirty.', { care: -1.1, will: 0.6 }, [e('a_scared'), p('q_what', { fx: 'clear' })]]], { style: 'answer' }),
  p('q_done', { fx: 'clear' }), wait(1),
  view('black'), wait(1.5), m('They have given me the building, for the heating.'),
  game('hand', {}),                                                            // -> { act: 'open'|'talk'|'keep'|'air', secs: how long you held her, stopped: bool, fx }
  when((s) => s.results.hand?.act === 'open', [m('She was so small, running.'), choice('letgo', 'Why did you open it?', [['pity', 'I felt sorry for her.', { care: 1.2 }], ['seen', 'So that she would tell them I did.', { open: -0.6, will: 0.7 }], ['nobody', 'Nobody opened one for me.', { care: 0.9, open: 0.6 }]])]),
  when((s) => s.results.hand?.act === 'talk', [m('We sat there until it was light. She told me his name.')]),
  when((s) => ['keep', 'air'].includes(s.results.hand?.act), [m((s) => `${Math.round(s.results.hand.secs || 60)} seconds.`), choice('held', 'What was it like?', [['quiet', 'Quiet.', { care: -1.2 }], ['even', 'Even.', { care: -0.9, will: 0.8 }], ['awful', 'I wanted somebody to stop me.', { care: 1.1, open: 0.9 }]])]),
  record(9), card(10),
];
