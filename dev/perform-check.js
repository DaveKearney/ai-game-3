// Checks the performer on every line she speaks, without a browser:  node dev/perform-check.js [id,id,...] [--no-cue]   (--no-cue: speak() without the lead-in of cue(); --nature care,anger: 0..1 each)
// For each p, b and m: do the lips really meet? And: cue anchors that no longer match the words, values out of range, the biggest step any shape makes in one frame.
// Lines not yet in voice-data.js use voice.js's estimated timing and are counted as "estimated". Exits 1 on a fault.
import esbuild from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { pathToFileURL } from 'url';
const dir = import.meta.dirname, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perform-')), out = path.join(tmp, 'm.mjs');
let m; try {
  await esbuild.build({ stdin: { contents: `export { createPerformer } from '../src/perform.js'; export { headData } from '../src/head-data.js'; export { createVoice } from '../src/voice.js'; export { LINES } from '../src/voice-data.js';`, resolveDir: dir, loader: 'js' }, bundle: true, format: 'esm', platform: 'node', target: 'es2022', outfile: out, logLevel: 'error', loader: { '.bin': 'binary' } });
  m = await import(pathToFileURL(out).href);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const args = process.argv.slice(2), noCue = args.includes('--no-cue'), [care, anger] = (args[args.indexOf('--nature') + 1] || '').split(',').map(Number).concat(0, 0), nature = args.includes('--nature') ? { care, anger, fear: 0 } : { care: 0, anger: 0, fear: 0 }, only = args.find((x) => /^[a-z]/.test(x))?.split(','), lines = JSON.parse(execFileSync('node', [path.join(dir, 'voice-build/lines.mjs')])).filter((l) => l.who === 'epoch' && (!only || only.includes(l.id)));
const names = [...Object.keys(m.headData().shapes), 'tongueOut', 'tongueUp'], voice = m.createVoice({}), faults = [], worst = {}; let closures = 0, blinks = 0, secs = 0, ms = 0, frames = 0;
// lip gap in cm, fitted to the real head
const gapOf = (r) => { const g = (n) => r[n] || 0, two = (n) => (g(n + 'Left') + g(n + 'Right')) / 2; return .08 + 3.27 * g('jawOpen') - 3.85 * g('mouthClose') + .67 * two('mouthLowerDown') + .71 * two('mouthUpperUp') + 1.4 * g('mouthFunnel') - .26 * two('mouthPress') - .38 * g('mouthRollLower') - .69 * g('mouthShrugLower'); };
for (const l of lines) {
  const track = voice.track(l.id, l.text), v = {}; let clock = 0, go = 0, h = null, was = {};
  const vec = () => ({ x: 0, y: 0, z: 0, set() {}, clone: vec, copy() {} }), node = () => ({ rotation: vec(), position: vec() });
  const head = { shapes: names, identities: ['epoch'], identity: { epoch: 1 }, nature, set(n, x) { v[n] = x; if (!(x >= 0 && x <= 1)) faults.push(`${l.id}: ${n} = ${x}`); }, eyes(x, y) { if (!Number.isFinite(x + y)) faults.push(l.id + ': eyes are not a number'); }, pupil() {}, setIdentity() {}, group: node(), pose: node() };
  const p = m.createPerformer(head, { seed: 11 }), rows = []; p.sleep(false); p.look('you', .4);
  for (let f = 0; f < (2.4 + track.dur + 2) * 60; f++) {
    clock += 1 / 60; if (!go && clock > 1.2) go = clock + (noCue ? 0 : p.cue(l.id, { mood: l.mood, track }));
    if (go && !h && clock >= go) { const t0 = clock; h = { id: l.id, track, time: () => Math.min(track.dur, clock - t0), get playing() { return clock - t0 < track.dur; }, ended: new Promise(() => {}) }; p.speak(h, { mood: l.mood }); go = t0; }
    const a = performance.now(); p.update(1 / 60, clock); ms += performance.now() - a; frames++;
    for (const n in v) { const d = Math.abs(v[n] - (was[n] ?? v[n])); if (!(worst[n]?.d >= d)) worst[n] = { d, at: `${l.id} ${(clock - go).toFixed(2)}` }; }
    if ((v.eyeBlinkLeft || 0) > .8 && !((was.eyeBlinkLeft || 0) > .8)) blinks++; was = { ...v }; if (h) rows.push([clock - go, gapOf(v)]);
  }
  secs += clock; for (const x of p.missing) faults.push(`${l.id}: cue anchor not found: ${x}`);
  for (const [a, b, s] of track.ph) { if (!/^[ˈˌ]?[pbm]$/.test(s)) continue; closures++; const seg = rows.filter((r) => r[0] >= a - .05 && r[0] <= b + .02), shut = seg.filter((r) => r[1] < .12).length; if (shut < 2) faults.push(`${l.id}: ${s} at ${a.toFixed(2)} s: lips do not meet (${Math.min(...seg.map((r) => r[1])).toFixed(2)} cm, ${shut} frames)`); }
}
const est = lines.filter((l) => !m.LINES[l.id]).map((l) => l.id);
console.log(`${lines.length} lines (${lines.length - est.length} measured, ${est.length} estimated), ${closures} closures, ${(blinks / secs * 60).toFixed(1)} blinks a minute, ${(ms / frames).toFixed(3)} ms a frame`);
if (est.length) console.log('estimated: ' + est.join(' '));
console.log('biggest steps in one frame: ' + Object.entries(worst).sort((a, b) => b[1].d - a[1].d).slice(0, 8).map(([n, w]) => `${n} ${w.d.toFixed(2)} (${w.at})`).join(', '));
console.log(faults.length ? faults.length + ' FAULTS\n' + faults.join('\n') : 'no faults'); process.exitCode = faults.length ? 1 : 0;
