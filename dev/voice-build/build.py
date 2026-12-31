"""Stage 2: treatment, MP3, timing. Turns the kept takes into src/voice-data.bin (all lines, one small MP3 each, end to end) and src/voice-data.js (when every sound happens).
   python build.py            run takes.py first; this stage takes about a minute."""
import sys, os, json, base64, subprocess, tempfile, re, hashlib
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, sosfreqz, fftconvolve, lfilter
from engine import SR, ROOT, CACHE; from measure import lufs, clicks; from direction import D, SPEAKERS; import align as AL
from takes import lines, OUT, PUN, VOW
SRC = f'{ROOT}/src'; SAMPLES = f'{ROOT}/dev/out/voice'; TAIL = .32                 # every line is kept dry: walls, microphones and metal are added by src/voice.js while it plays
def rbj(kind, f, gain=0, q=.707):
    A = 10 ** (gain / 40); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / 2 / q
    if kind == 'peak': b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'low': r = 2 * np.sqrt(A) * al; b, a = [A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)], [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]
    elif kind == 'high': r = 2 * np.sqrt(A) * al; b, a = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)], [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    return np.array([np.r_[b, a] / a[0]])
def follow(x, atk, rel):
    """Peak-ish envelope: quick up, slow down."""
    e = np.abs(x); ka, kr = np.exp(-1 / (atk * SR)), np.exp(-1 / (rel * SR)); hop = 24; m = np.sqrt(np.add.reduceat(e ** 2, np.arange(0, len(e), hop)) / hop); ka, kr = ka ** hop, kr ** hop; y = np.zeros(len(m)); s = 0
    for i, v in enumerate(m): k = ka if v > s else kr; s = v + (s - v) * k; y[i] = s
    return np.interp(np.arange(len(x)), np.arange(len(m)) * hop + hop / 2, y)
def treat(x, who, gain=0.0):
    """Closeness and body, different for each speaker (direction.py). Every step is small."""
    S = SPEAKERS[who]; x = np.concatenate([x.astype(np.float64), np.zeros(int((TAIL - .09) * SR))]); x = sosfilt(butter(2, 55 if who == 'halloran' else 75, 'high', fs=SR, output='sos'), x)
    for k, f, g, q in S['eq']: x = sosfilt(rbj(k, f, g, q), x)
    x *= 10 ** ((-20 - lufs(x)) / 20); hf = sosfiltfilt(butter(2, 5200, 'high', fs=SR, output='sos'), x); e = follow(hf, .001, .04); g = np.minimum(1, (np.maximum(e, 1e-5) / .030) ** -.6); x = x - hf * (1 - np.maximum(g, .45))        # de-ess
    e = np.maximum(follow(x, .010, .16), 1e-4); x = x * np.minimum(1.6, (np.maximum(e, .02) / .10) ** -S['squash']); x = .8 * x + .2 * np.tanh(1.8 * x) / 1.8
    return level(x, -19.7 + gain)
def neat_start(t):
    """A scrap of breath or of the sentence that was cut away can sit alone just before the first word. Remove it."""
    x = t['audio'].astype(np.float64); e = rms(x, 120, 240); m = e.max(); k = int(np.argmax(e > .10 * m)); j = k
    while j > 0 and e[j] > .014 * m: j -= 1
    first = next(str(c) for c in t['chars'] if c not in 'ˈˌ')
    eh = rms(sosfiltfilt(butter(4, 1000, 'high', fs=SR, output='sos'), x), 120, 240); kh = int(np.argmax(eh > .10 * eh.max()))
    if first in VOW and kh - j > 9:                              # a hum that leans into an opening vowel: keep the last 40 ms of it
        c = max(0, kh * 120 - int(.045 * SR)); f = int(.03 * SR); x[:c] = 0; x[c:c + f] *= np.linspace(0, 1, f) ** 2; cut = max(0, c - int(.05 * SR)); t['audio'] = x[cut:]; t['edges'] = np.maximum(0, t['edges'] - cut / SR); t['on'] = (c - cut) / SR; t['off'] = float(t['off']) - cut / SR; return t
    if j < 8 or e[:j].max() < .014 * m or k - j > 60: return t
    c = j * 120; f = 240; x[:c] = 0; x[c:c + f] *= np.linspace(0, 1, f); cut = max(0, c - int(.05 * SR)); t['audio'] = x[cut:]; t['edges'] = np.maximum(0, t['edges'] - cut / SR); t['on'] = (c - cut) / SR; t['off'] = float(t['off']) - cut / SR; return t
def neat_end(t):
    """Kokoro likes to breathe out for a quarter of a second after a final t, k or p. Nobody talks like that: let go sooner."""
    ch = [str(c) for c in t['chars']]; k = max(i for i, c in enumerate(ch) if c not in PUN and c not in ' ˈˌ')
    x = t['audio'].astype(np.float64)
    if ch[k] in VOW or ch[k] in 'nmŋlː':                              # the same after a vowel or a hum, where it sounds like a stray s
        lo = rms(sosfiltfilt(butter(2, [80, 800], 'band', fs=SR, output='sos'), x), 60, 480); e = int(np.where(lo > .055 * lo.max())[0][-1]) * 60 + int(.02 * SR); f = int(.09 * SR)
        if e + f >= len(x): return t
        x[e:e + f] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; t['audio'] = x[:e + f + int(.05 * SR)]; t['audio'][e + f:] = 0; t['off'] = min(float(t['off']), (e + f * .6) / SR); t['edges'] = np.minimum(t['edges'], len(t['audio']) / SR); return t
    if ch[k] in 'szfvθʃ':                                             # and a last s or z is not held for half a second
        a = max(0, int((t['edges'][k] - .12) * SR)); h = rms(sosfiltfilt(butter(3, 3000, 'high', fs=SR, output='sos'), x)[a:], 60, 360); e = a + int(np.argmax(h > .3 * h.max())) * 60 + int(.115 * SR); f = int(.13 * SR)
        if e + f >= len(x): return t
        x[e:e + f] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; t['audio'] = x[:e + f + int(.05 * SR)]; t['audio'][e + f:] = 0; t['off'] = min(float(t['off']), (e + f * .7) / SR); t['edges'] = np.minimum(t['edges'], len(t['audio']) / SR); return t
    if ch[k] not in 'ptk': return t
    a = max(0, int((t['edges'][k] - .03) * SR)); h = rms(sosfiltfilt(butter(2, 2000, 'high', fs=SR, output='sos'), x)[a:], 60, 240); p = a + int(np.argmax(h)) * 60; e = p + int(.050 * SR); f = int(.070 * SR)
    if e + f >= len(x): return t
    x[e:e + f] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; t['audio'] = x[:e + f + int(.05 * SR)]; t['audio'][e + f:] = 0; t['off'] = min(float(t['off']), (e + f * .6) / SR); t['edges'] = np.minimum(t['edges'], len(t['audio']) / SR); return t
def level(x, target=-19.7):
    for _ in range(3): x = x * 10 ** ((target - lufs(x)) / 20); p = .79; e = np.abs(x).max(); x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + (p - .6) * np.tanh((np.abs(x) - .6) / (p - .6))), x) if e > .6 else x
    x[-1200:] *= np.linspace(1, 0, 1200) ** 1.5; x[:120] *= np.linspace(0, 1, 120); return x
def encode(x, f):                                    # VBR 4: a little better than EPOCH 2's 6, because the runtime filters and lifts parts of it
    p = np.clip(x, -1, 1); p = (p * 32767 + (np.random.RandomState(0).rand(len(p)) - np.random.RandomState(1).rand(len(p))) * .5).round().astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', '-compression_level', '0', '-id3v2_version', '0', '-write_id3v1', '0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact', '-f', 'mp3', f], input=p, check=True); return open(f, 'rb').read()
def decode(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True).stdout, np.float32)
def offset(a, b, m=4000):
    """How late b is compared with a, in samples."""
    n = 1 << int(np.ceil(np.log2(len(a) + len(b)))); c = np.fft.irfft(np.conj(np.fft.rfft(a, n)) * np.fft.rfft(b, n)); c = np.r_[c[-m:], c[:m]]; return int(np.argmax(c)) - m
def rms(x, hop, w): e = np.convolve(np.asarray(x, np.float64) ** 2, np.ones(w) / w, 'same'); return np.sqrt(np.maximum(e[::hop], 0))
def phones(t, shift, x):
    """Kokoro's characters -> sounding phones with their expected starts, stress folded into the vowel, and a '_' wherever the audio is really silent."""
    ch, ed, wid = [str(c) for c in t['chars']], t['edges'] + shift, t['wid']; out = []; st = ''; s0 = None
    for i, c in enumerate(ch):
        if c in 'ˈˌ': st = c; s0 = ed[i]; continue
        if c == 'ː': out[-1][0] += 'ː'; continue
        if c == ' ' or c in PUN: out.append(['|' if c == ' ' else '_', ed[i], -1]); continue
        out.append([(st if c in VOW else '') + c, s0 if s0 is not None else ed[i], int(wid[i])]); st = '' if c in VOW else st; s0 = None
    e = rms(x, 120, 240); q = max(e.max() * .016, 2.2e-3); res = [['_', 0.0, -1]]; end = float(t['off']) + shift
    for i, (c, a, w) in enumerate(out):
        if c == '|': continue
        if c == '_':
            nx = next((o for o in out[i + 1:] if o[2] >= 0), None)
            if nx is None: continue
            a0, a1 = int(max(0, a - .16) * 200), int((nx[1] + .06) * 200); low = e[a0:a1] < q; best = run = 0; k1 = 0
            for k, v in enumerate(low):
                run = run + 1 if v else 0
                if run > best: best, k1 = run, k
            if best < 9: continue
            res.append(['_', (a0 + k1 - best + 1) / 200, -1]); nx[1] = max(nx[1], (a0 + k1 + 1) / 200); continue
        res.append([c, max(a, res[-1][1] + .01), w])
    res[1][1] = max(res[1][1], float(t['on']) + shift); res.append(['_', end, -1]); return res
base = lambda c: re.sub('[ˈˌ]', '', c)
def main():
    L = lines(); os.makedirs(SAMPLES, exist_ok=True); tmp = tempfile.mkdtemp(); blob = b''; items = []; rep = {}
    cal = np.zeros(int(.5 * SR)); cal[int(.2 * SR)] = .9; cal = sosfiltfilt(butter(2, 9000, 'low', fs=SR, output='sos'), cal); cal *= .8 / np.abs(cal).max(); c = encode(cal, f'{tmp}/cal.mp3'); dc = decode(f'{tmp}/cal.mp3'); mark = float(np.argmax(np.abs(dc))) / SR; blob += c; calib = [0, len(c), .2]; print('calibration click decoded at %.4f s' % mark)
    for l in L:
        f = f'{OUT}/{l["id"]}.npz'
        if not os.path.exists(f): print('!! no take for', l['id']); continue
        d = D.get(l['id'], {}); t = neat_start(dict(np.load(f))); t = t if d.get('whisper', 0) > .5 else neat_end(t); x = treat(t['audio'], l['who'], d.get('gain', 0)); shift = 0
        m = encode(x, f'{tmp}/{l["id"]}.mp3'); y = decode(f'{tmp}/{l["id"]}.mp3'); off = offset(x, y); y = y[max(0, off):][:len(x)]; ph = phones(t, shift, y); items.append(dict(l=l, x=x, y=y, t=t, mp3=m, ph=ph, off=off, shift=shift, at=len(blob))); blob += m
    data = [(AL.feats(i['y']), [base(p[0]) for p in i['ph']], np.array([p[1] for p in i['ph']]), len(i['y']) / SR) for i in items]; B = AL.align(data); out = {}; moved = []
    for it, b in zip(items, B):
        l, y, ph = it['l'], it['y'], it['ph']; end = float(b[-1]); dur = round(min(len(y) / SR, end + .10), 3); e = rms(y, 480, 480); q = [min(255, int(round(v * 1000))) for v in e[:int(np.ceil(dur * 50))]]; moved += [bb - p[1] for bb, p in zip(b, ph) if p[2] >= 0]; r = lambda v: round(float(v), 3)
        P = [[r(b[i]), r(b[i + 1]) if i + 1 < len(ph) else dur, ph[i][0]] for i in range(len(ph))]; cap = l['text'].split(); say = [str(w) for w in it['t']['words']]; words = cap if len(cap) == len(say) else say; W = []
        for w in range(len(words)): idx = [i for i in range(len(ph)) if ph[i][2] == w]; W.append([P[idx[0]][0], P[idx[-1]][1], words[w]])
        out[l['id']] = dict(who=l['who'], ch=l['ch'], at=it['at'], n=len(it['mp3']), dur=dur, text=l['text'], ph=P, words=W, env=base64.b64encode(bytes(q)).decode()); it.update(P=P, W=W, dur=dur)
        me = json.loads(str(it['t']['measures'])); on = np.where(rms(y, 120, 240) > max(rms(y, 120, 240).max() * .02, 2.5e-3))[0]; rep[l['id']] = dict(me, lufs=round(lufs(y), 1), peak=round(float(np.abs(y).max()), 2), click=round(clicks(y)[0], 1), secs=round(len(y) / SR, 2), lead=round(on[0] / 200, 3), trail=round(dur - on[-1] / 200, 3), codec_ms=round(it['off'] / SR * 1000, 2))
    open(f'{SRC}/voice-data.bin', 'wb').write(blob); js = ',\n'.join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in out.items())
    open(f'{SRC}/voice-data.js', 'w').write(f"// Made by dev/voice-build/build.py. Do not edit. The {len(out)} spoken lines: where each MP3 sits in voice-data.bin, and when every sound in it happens (seconds, measured on the encoded audio).\n// ph: [start, end, Kokoro/misaki symbol with its stress mark, '_' = silence]; words: as in the caption; env: loudness at 50 Hz, base64 bytes, 255 = 0.255 RMS.\nexport const CALIBRATION = {json.dumps(calib)};   // a click to measure how late this browser's MP3 decoder is: offset, length, true time of the click\nexport const LINES = {{\n{js}\n}};\n")
    import soundfile as sf
    for it in items: open(f'{SAMPLES}/{it["l"]["id"]}.mp3', 'wb').write(it['mp3'])
    allx = np.concatenate([np.concatenate([i['y'], np.zeros(int(.7 * SR))]) for i in items])
    for name, a in [('all-lines', allx)] + [(w, np.concatenate([np.concatenate([i['y'], np.zeros(int(.7 * SR))]) for i in items if i['l']['who'] == w])) for w in SPEAKERS if any(i['l']['who'] == w for i in items)]: sf.write(f'{tmp}/{name}.wav', a, SR); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{tmp}/{name}.wav', '-c:a', 'aac', '-b:a', '96k', f'{SAMPLES}/{name}.m4a'], check=True)
    np.savez_compressed(f'{CACHE}/final.npz', **{'x_' + i['l']['id']: i['y'] for i in items}); json.dump(rep, open(f'{CACHE}/report.json', 'w'), indent=1, ensure_ascii=False)
    print(f'{len(out)} lines, {sum(len(i["y"]) for i in items) / SR:.0f} s, bin {len(blob) / 1e6:.2f} MB, js {os.path.getsize(f"{SRC}/voice-data.js") / 1e3:.0f} kB, boundaries moved by {np.median(np.abs(moved)) * 1000:.0f} ms (median), {np.mean(moved) * 1000:.0f} ms (mean)')
if __name__ == '__main__': main()
