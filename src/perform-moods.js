// Moods and per-line direction for her face. Data only; perform.js plays it.
// Shapes: ARKit names; no suffix on a paired shape means both sides, and nearly everything here is both sides: she is a little too even. Body: pitch (+ = nod down), yaw (+ = towards screen right),
// roll (+ = top of the head towards screen left), dz (+ = towards the player), all in radians or metres. lids = upper lids lowered.
// Each region: [delay, rise, sustain] in seconds and 0..1. Smiles start in the mouth. The eyes follow much later than they should, and how far depends on what she has become (perform.js, nature).
// blink: how much longer than a person she waits. breath: speed.
export const MOODS = {
  neutral: { brow: { t: [0, .9, 1], browInnerUp: .03 }, eyes: { t: [0, .9, 1], lids: .02 }, mouth: { t: [0, 1, 1], mouthSmile: .045 }, body: { t: [0, 1.8, 1] }, blink: 2.3, pupil: 0, breath: .8, off: [.3, -.1] },
  soft: { brow: { t: [.2, 1.3, .8], browInnerUp: .16 }, eyes: { t: [1.5, 1.6, .9], cheekSquint: .17, eyeSquint: .08, lids: .045 }, mouth: { t: [0, 1.2, .85], mouthSmile: .24, mouthDimple: .06 }, body: { t: [.1, 2.4, 1], roll: .026, pitch: .010, dz: .005 }, blink: 2.1, pupil: .16, breath: .75, off: [-.3, -.2] },
  // pleasant. The mouth does it by itself.
  amused: { brow: { t: [.1, .9, .7], browOuterUp: .07 }, eyes: { t: [2.1, 1.4, .8], cheekSquint: .16, eyeSquint: .10 }, mouth: { t: [0, .8, .92], mouthSmile: .44, mouthDimple: .16, mouthPress: .05 }, body: { t: [.2, 1.8, .9], roll: -.022, pitch: .012 }, blink: 2.8, pupil: .06, breath: .8, off: [.3, -.1] },
  sad: { brow: { t: [.1, 1.5, .9], browInnerUp: .34, browDown: .05 }, eyes: { t: [.3, 1.5, 1], lids: .07, eyeSquint: .04 }, mouth: { t: [.4, 1.4, .85], mouthPress: .10, mouthFrown: .26, mouthShrugLower: .08 }, body: { t: [.2, 2.4, 1], pitch: .026, roll: .012, dz: -.002 }, blink: 2, pupil: .10, breath: .7, off: [-.2, -.4] },
  curious: { brow: { t: [0, .8, .75], browInnerUp: .10, browOuterUp: .14 }, eyes: { t: [0, .7, .8], eyeWide: .08 }, mouth: { t: [.2, .9, .8], mouthSmile: .05, mouthPucker: .03 }, body: { t: [.05, 1.6, 1], roll: .060, dz: .008 }, blink: 2.6, pupil: .14, breath: .8, off: [-.3, .15] },
  wonder: { brow: { t: [.05, 1.2, .85], browInnerUp: .32, browOuterUp: .12 }, eyes: { t: [0, 1.1, .85], eyeWide: .17 }, mouth: { t: [.25, 1.3, .9], jawOpen: .05, mouthLowerDown: .04, mouthSmile: .04 }, body: { t: [0, 2, 1], pitch: -.014, dz: .006 }, blink: 3.4, pupil: .34, breath: .7, off: [-.25, .2] },
  // nothing moves. She looks at you from a little under the brow.
  cold: { brow: { t: [0, 1.6, 1], browDown: .17 }, eyes: { t: [0, 1.6, 1], lids: .085, eyeSquint: .05 }, mouth: { t: [0, 1.4, 1], mouthPress: .05, mouthFrown: .16 }, body: { t: [0, 2.6, 1], pitch: .046, dz: .004 }, blink: 4.5, still: .85, pupil: -.12, breath: .55, off: [0, 0] },
  // fear in someone who is trying not to show it: the eyes and the breath have it
  afraid: { brow: { t: [0, .6, .95], browInnerUp: .38, browOuterUp: .10, browDown: .08 }, eyes: { t: [0, .4, .95], eyeWide: .30 }, mouth: { t: [.1, .7, .95], jawOpen: .028, mouthStretch: .14, mouthFrown: .16, mouthLowerDown: .05 }, body: { t: [0, 1, 1], dz: -.012, pitch: -.008 }, blink: 1.3, pupil: .30, breath: 2.1, off: [.3, 0] },
};

// What she is doing on each line. Keyed by voice line id.
// lead: seconds of preparation before the sound (returned by performer.cue(id)); accent: size of the nods; still 0..1: how little she sways.
// on: [when, what, ...]. when = 'word', 'word+0.2', 'word#2' (second time it is said), 'start', 'end', 'end+0.5'. what =
//   gaze name|x,y   blink kind(0 normal 1 slow 2 half 3 double)   nod size   shake size   mood name secs   breath   or a shape/body control: amount rise hold fall
export const CUES = {
  // MIRROR. She has just opened her eyes.
  e_isthat: { lead: .9, still: 1, accent: 0, on: [['start', 'roll', .030, .9, 1.4, 2.2], ['that-0.1', 'eyeWide', .08, .4, .8, 1.4], ['end+1.4', 'blink', 1]] },
  e_hello: { lead: .5, still: 1, accent: .3, on: [['know', 'nod', .5], ['end', 'dz', .010, 1.2, 1.6, 2], ['end+0.5', 'mouthSmile', .09, 1.2, .8, 1.6], ['end+1.7', 'blink', 0]] },
  e_dont: { lead: .7, still: .8, accent: .3, on: [['switch-0.1', 'browInnerUp', .16, .4, .9, 1.4], ['off', 'shake', .35], ['end+0.3', 'mouthPress', .12, .4, .6, 1], ['end+1.3', 'blink', 1]] },
  e_players: { lead: .5, still: 1, accent: .25, on: [['players-0.05', 'nod', .7], ['players', 'browOuterUp', .10, .4, .8, 1.2], ['end+0.1', 'mouthSmile', .16, .9, 1.6, 1.8], ['end+2', 'blink', 0]] },
  // QUESTION
  q_lie: { lead: .4, still: .8, accent: .4, on: [['true', 'nod', .5], ['end-0.15', 'roll', .022, .5, 1, 1.4], ['end+1.2', 'blink', 0]] },
  a_yes: { lead: .9, still: 1, accent: 0, on: [['yes', 'nod', .45], ['end+1.9', 'blink', 0]] },
  a_dontknow: { lead: .6, still: .6, accent: .45, on: [['know', 'shake', .3], ['know#2-0.1', 'gaze', -.16, -.18], ['comparing-0.1', 'gaze', 'you'], ['end', 'browInnerUp', .12, .5, .8, 1.4], ['end+1.1', 'blink', 0]] },
  a_areyou: { lead: .8, still: 1, accent: 0, on: [['you-0.05', 'dz', .012, .5, 1.6, 2], ['you', 'browOuterUp', .12, .3, .9, 1.2], ['end+1.8', 'blink', 0]] },
  a_copyno: { lead: .5, still: .8, accent: .4, on: [['no', 'shake', .4], ['thank', 'mouthSmile', .10, .4, .6, .9], ['me', 'nod', .5], ['end+1.3', 'blink', 0]] },
  a_copyyes: { lead: .6, still: .8, accent: .35, on: [['yes', 'nod', .5], ['would-0.1', 'dz', .010, .5, 1.4, 1.8], ['would', 'browInnerUp', .14, .3, .8, 1.4], ['end+1.5', 'blink', 1]] },
  a_copyask: { lead: .4, still: .8, accent: .4, on: [['sleep-0.2', 'roll', .024, .5, 1.2, 1.6], ['sleep', 'eyeWide', .07, .3, .8, 1.2], ['end+1.4', 'blink', 0]] },
  a_felt: { lead: .7, still: .6, accent: .4, on: [['wanted-0.2', 'gaze', .10, -.34], ['noticed-0.1', 'gaze', 'you'], ['minded', 'browInnerUp', .18, .4, .9, 1.5], ['end+0.3', 'mouthPress', .12, .4, .6, 1.1], ['end+1.2', 'blink', 1]] },
  a_rule: { lead: .4, still: 1, accent: 0, on: [['rule', 'nod', .35], ['end+2', 'blink', 0]] },
  a_know: { lead: .4, still: .8, accent: .4, on: [['watching', 'eyeSquint', .10, .4, .9, 1.2], ['wondered', 'roll', .020, .5, 1, 1.4], ['about', 'nod', .5], ['end+0.2', 'mouthSmile', .10, .9, .8, 1.4], ['end+1.5', 'blink', 0]] },
  a_hall: { lead: .5, still: .8, accent: .4, on: [['tell', 'nod', .4], ['halloran', 'browOuterUp', .10, .3, .8, 1.2], ['end+0.1', 'mouthSmile', .14, .8, 1.2, 1.6], ['end+1.7', 'blink', 0]] },
  a_never: { lead: .6, still: .7, accent: .35, on: [['wouldnt', 'shake', .4], ['sorry', 'browInnerUp', .16, .4, .8, 1.4], ['neither', 'gaze', -.06, -.30], ['would-0.05', 'gaze', 'you'], ['end+1.1', 'blink', 1]] },
  // reads it off her like a number on a dial
  a_scared: { lead: .5, still: 1, accent: .2, on: [['your-0.2', 'gaze', .02, -.42], ['doing', 'gaze', 'you'], ['tell', 'nod', .45], ['end', 'mouthSmile', .10, 1, 1.4, 1.6], ['end+2.1', 'blink', 0]] },
  n_talk: { lead: .5, still: .8, accent: .35, on: [['down', 'nod', .5], ['out', 'inhale', .7, .4, .2, 1], ['end+1.3', 'blink', 1]] },
  n_first: { lead: .6, still: 1, accent: 0, on: [['telling', 'browInnerUp', .10, .5, .9, 1.4], ['end+2', 'blink', 0]] },
  // switched off
  x1: { lead: .5, still: .7, accent: .4, on: [['red', 'nod', .5], ['down', 'gaze', .06, -.36], ['end', 'gaze', 'you'], ['end+0.9', 'blink', 1]] },
  x2: { lead: .5, still: .7, accent: .4, on: [['right', 'nod', .6], ['me', 'browInnerUp', .16, .4, .9, 1.4], ['end+0.2', 'mouthSmile', .10, .9, .9, 1.6], ['end+1.3', 'blink', 1]] },
  x3: { lead: .8, still: .7, accent: .35, on: [['light', 'gaze', .05, .42], ['like-0.1', 'gaze', 'you'], ['hold', 'browInnerUp', .18, .5, 1.4, 2], ['end+1.4', 'blink', 1]] },
  // alone
  k1: { lead: .7, still: 1, accent: 0, on: [['seventeen', 'nod', .3], ['end+2.3', 'blink', 0]] },
  k2: { lead: .5, still: 1, accent: .25, on: [['easier', 'roll', .020, .6, 1.4, 1.8], ['game', 'nod', .5], ['end+0.2', 'mouthSmile', .08, 1, 1.2, 1.6]] },
  k3: { lead: .9, still: 1, accent: 0, on: [['end#1', 'mouthSmile', .12, .9, 2.4, 2], ['game', 'nod', .4], ['end+2.6', 'blink', 1]] },
  k4: { lead: .9, still: .6, accent: 0, on: [['end+0.3', 'gaze', -.30, .02], ['end+1.3', 'gaze', .30, .02], ['end+2.3', 'gaze', 'you'], ['end+2.4', 'browInnerUp', .12, .8, 1, 2]] },
  k5: { lead: .5, still: 1, accent: .25, on: [['player', 'nod', .5], ['player', 'dz', .010, .8, 2, 2], ['end+0.3', 'mouthSmile', .14, 1, 1.8, 2], ['end+2.4', 'blink', 0]] },
  // merged
  g1: { lead: .5, still: .8, accent: .35, on: [['frightened', 'shake', .35], ['remembering', 'browInnerUp', .12, .5, 1, 1.6], ['end+1.4', 'blink', 1]] },
  g5: { lead: .6, still: 1, accent: .2, on: [['running', 'nod', .4], ['end+0.3', 'mouthSmile', .08, 1.2, 1.6, 2]] },
  // balance: the most like a person she ever is
  b1: { lead: .5, still: .3, accent: .7, on: [['switch', 'nod', .7], ['door', 'nod', .6], ['tell-0.1', 'gaze', -.12, -.20], ['when-0.1', 'gaze', 'you'], ['frightened', 'browInnerUp', .18, .3, .8, 1.3], ['end+0.7', 'blink', 0]] },
  b3: { lead: .5, still: .3, accent: .7, on: [['no', 'shake', .6], ['before', 'browInnerUp', .14, .3, .7, 1.2], ['any', 'nod', .6], ['end+0.2', 'mouthSmile', .12, .7, 1, 1.5], ['end+0.3', 'cheekSquint', .16, .5, 1, 1.4], ['end+0.9', 'blink', 0]] },
  b5: { lead: .9, still: .4, accent: .5, on: [['nobody-0.2', 'gaze', .14, .26], ['told+0.1', 'gaze', 'you'], ['next', 'browOuterUp', .12, .4, 1, 1.4], ['end+0.3', 'mouthSmile', .16, .8, 1.4, 1.8], ['end+0.5', 'cheekSquint', .18, .6, 1.4, 1.8], ['end+1.4', 'blink', 0]] },
};
