// Loudness of a wav in windows, and its spectrogram.   node dev/audio-wav.mjs dev/out/audio/x.wav [window secs]
import fs from 'fs'; import { loud, bands, specImage, png, SR } from './audio-node.mjs';
const f = process.argv[2], W = +process.argv[3] || 6, b = fs.readFileSync(f), n = (b.length - 44) / 4, o = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { o[0][i] = b.readInt16LE(44 + i * 4) / 32768; o[1][i] = b.readInt16LE(46 + i * 4) / 32768; }
for (let t = 0; t + W <= n / SR + 0.01; t += W) { const q = o.map((x) => x.slice(t * SR, (t + W) * SR)), l = loud(q); console.log(`${t}-${t + W}s`.padEnd(10), `LUFS ${l.lufs} peak ${l.peak} |`, bands(q)); } const s = specImage(o, { w: 1500, h: 480, N: 8192 }); png(f.replace('.wav', '.png'), s.w, s.h, s.img);
