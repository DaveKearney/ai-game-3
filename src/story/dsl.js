// The vocabulary the chapters are written in. The director performs the steps. Any text may be a function of the store.
export const card = (ch) => ({ t: 'card', ch });
export const g = (text, o = {}) => ({ t: 'g', text, ...o });                 // THE GAME talking to the player: friendly, plain, top of the screen. (It is the lab's prompt.)
export const m = (text, o = {}) => ({ t: 'm', text, ...o });                 // THE MIND: your own thought, middle of the screen, silent
export const p = (id, o = {}) => ({ t: 'p', id, ...o });                     // somebody speaks aloud (story/lines.js) with a caption. o.fx: 'wall' | 'mic' | 'metal' | 'clear'
export const e = p;                                                          // EPOCH's own lines are in the same list
export const choice = (id, prompt, options, o = {}) => ({ t: 'choice', id, prompt, options: options.map(([oid, text, fx = {}, then = []]) => ({ id: oid, text, fx, then })), ...o });
export const game = (name, opts = {}) => ({ t: 'game', name, opts });
export const view = (name, o = {}) => ({ t: 'view', name, ...o });           // 'black' | 'lab' | 'head'
export const shot = (name, o = {}) => ({ t: 'shot', name, ...o });
export const set = (key, val, o = {}) => ({ t: 'set', key, val, ...o });
export const head = (o) => ({ t: 'head', ...o });                            // presence, mood, look, secs
export const music = (name, o = {}) => ({ t: 'music', name, ...o });
export const amb = (name, level = 1) => ({ t: 'amb', name, level });
export const sfx = (name, o = {}) => ({ t: 'sfx', name, ...o });
export const wait = (secs) => ({ t: 'wait', secs });
export const when = (test, yes, no = []) => ({ t: 'when', test, yes, no });
export const call = (fn) => ({ t: 'call', fn });
export const clear = () => ({ t: 'clear' });
export const record = (ch, from = 0, to) => ({ t: 'record', ch, from, to });  // from, to: only some of the level's entries, when they come in two lots
//                         // the true history behind the level (story/record.js)
