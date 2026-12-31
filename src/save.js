// Keeps the player's place on this device: one localStorage key, one small JSON record, written at the start of every level.
// The restore code goes in the record too: if a later version changes the shape of `game`, the place can still be read from the code.
// Storage can be missing, full, blocked or edited by hand, so nothing here may throw, and nothing read is trusted until it is checked.
import { newStore, encode, decode } from './store.js';
const KEY = 'epoch3.save', V = 1, LAST = 10, FIELDS = ['run', 'chapter', 'choices', 'lat', 'results', 'fxlog', 'fear', 'hand'];
const num = Number.isFinite, CHECK = (s) => num(s.run) && num(s.fear) && s.hand.length >= 3 && s.hand.every((x) => num(x) && x > 0) && s.fxlog.every((f) => plain(f) && plain(f.fx) && Object.values(f.fx).every(num));
const box = () => { try { return globalThis.localStorage || null; } catch { return null; } }, plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function createSave({ on = true } = {}) {
  let ok = false; const put = (r) => { if (!on) return false; try { box().setItem(KEY, JSON.stringify({ v: V, at: Date.now(), ...r })); ok = true; } catch { ok = false; } return ok; };
  // 'my rhythm' and 'the small one' were those memories' names in saves made before 31 December 2026
  const raw = () => { if (!on) return null; try { const r = JSON.parse(String(box().getItem(KEY)).replaceAll('my rhythm', 'my initials').replaceAll('the small one', 'the other gates')); return plain(r) ? r : null; } catch { return null; } };
  const valid = (g) => { const d = newStore(); if (!plain(g) || !Number.isInteger(g.chapter) || g.chapter < 1 || g.chapter > LAST) return null; for (const k of FIELDS) { if (g[k] === undefined) continue; if (d[k] !== null && (typeof g[k] !== typeof d[k] || Array.isArray(g[k]) !== Array.isArray(d[k]) || g[k] === null)) return null; d[k] = g[k]; } return CHECK(d) ? d : null; };
  try { if (on) { const s = box(), t = KEY + '.test'; s.setItem(t, '1'); s.removeItem(t); ok = true; } } catch { ok = false; }
  return {
    get ok() { return ok; },                                                  // false: private window, storage blocked or full. The code still works
    load() { const r = raw(); if (!r) return null; const g = (r.v === V && valid(r.game)) || (r.code ? decode(r.code) : null); return g && g.chapter > 0 ? g : null; },
    keep(s) { const next = raw()?.next; return put({ next, code: encode(s), game: Object.fromEntries(FIELDS.map((k) => [k, s[k]])) }); },
    // The end of a game: no place to go back to, but the runs go on counting.
    finish(next) { return put({ next }); },
    get next() { const r = raw(); return r && Number.isInteger(r.next) && r.next > 0 && r.next < 1e6 ? r.next : null; },
  };
}
