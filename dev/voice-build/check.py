"""Stage 3: listens to the finished, encoded lines once more.   python check.py [id ...]   -> dev/cache/voice/check.json and a table
Every line: what a recogniser hears, loudness, peak, clicks, silence at both ends, pitch. Whole set: do s, z and sh really happen where the phoneme track says?
And the four speakers side by side: pitch, vocal tract, brightness, pace, loudness, and whether a line can be given to the right person from its sound alone."""
import sys, re, json
from engine import *; from measure import *; from takes import lines; from scipy.signal import butter, sosfiltfilt
src = open(f'{ROOT}/src/voice-data.js').read(); L = json.loads(re.search(r'LINES = (\{.*\});', src, re.S)[1]); Y = np.load(f'{CACHE}/final.npz'); S = lines(); want = {l['id']: l for l in S}; ids = [i for i in L if i in want and (len(sys.argv) < 2 or i in sys.argv[1:])]; out = {}
hp = butter(4, 4500, 'high', fs=SR, output='sos'); lag = []; bil = []
for i in L:
    x = Y['x_' + i]; m = np.zeros(int(len(x) / 24)); e = np.sqrt(np.convolve(sosfiltfilt(hp, x) ** 2, np.ones(240) / 240, 'same'))[::24][:len(m)]; e = np.log(e + 1e-4)
    for a, b, s in L[i]['ph']:
        if s in ('s', 'z', 'ʃ', 'ʧ'): m[int(a * 1000):int(b * 1000)] = 1
    if m.sum() < 60: continue
    m -= m.mean(); e -= e.mean(); c = [float((np.roll(m, k) * e).sum() / np.sqrt((m ** 2).sum() * (e ** 2).sum())) for k in range(-80, 81)]; lag.append((int(np.argmax(c)) - 80, max(c), i))
v = np.array([l[0] for l in lag]); print(f'hissing sounds against the track: median {np.median(v):.0f} ms, half within {np.percentile(np.abs(v), 50):.0f} ms, nine in ten within {np.percentile(np.abs(v), 90):.0f} ms, mean match {np.mean([l[1] for l in lag]):.2f}; worst', sorted(lag, key=lambda l: -abs(l[0]))[:4])
missing = [i for i in want if i not in L]; stale = [i for i in L if i not in want or want[i]['text'] != L[i]['text']]; print('missing', missing, 'stale', stale)
if '--quick' not in sys.argv:
    for i in ids:
        y = Y['x_' + i]; t, lp, ns, w = asr(y); vs = voice_stats(y); e = np.sqrt(np.convolve(y ** 2, np.ones(240) / 240, 'same')); on = np.where(e > max(e.max() * .02, 2.5e-3))[0]; r = dict(wer=round(float(wer(want[i]['say'], t)), 2), heard=t, lp=round(lp, 2), low=[(q[0], round(q[3], 2)) for q in w if q[3] < .45], lufs=round(float(lufs(y)), 1), peak=round(float(np.abs(y).max()), 2), click=round(clicks(y)[0], 1), lead=round(on[0] / SR, 3), trail=round(L[i]['dur'] - on[-1] / SR, 3), f0=round(float(vs['f0'])), range=round(vs['st'], 1), dur=L[i]['dur'], wpm=round(len(L[i]['words']) / L[i]['dur'] * 60))
        out[i] = r; print(f"{'!! ' if r['wer'] else '   '}{L[i]['who'][:4]} {i:12s} {r['dur']:5.2f}s {r['f0']:4d}Hz {r['range']:4.1f}st {r['lufs']:6.1f} pk {r['peak']:.2f} clk {r['click']:4.1f} lead {r['lead']:.2f} trail {r['trail']:5.2f} lp {r['lp']:5.2f} {r['wpm']:4d}wpm | {t} {r['low'] or ''}", flush=True)
    json.dump(out, open(f'{CACHE}/check.json', 'w'), indent=1, ensure_ascii=False)

import align as AL; from direction import D
who = {}; X = {}; P = {}
for i in L:
    y = Y['x_' + i]; v = voice_stats(y); f = AL.feats(y); f = f[:len(y) // 120]; e = np.sqrt(np.convolve(y ** 2, np.ones(480) / 480, 'same'))[::120][:len(f)]; X[i] = np.r_[f[e[:len(f)] > e.max() * .15, 1:13].mean(0), f[e[:len(f)] > e.max() * .15, 1:13].std(0)]; P[i] = np.log2(max(v['f0'], 60)) * 12
    who.setdefault(L[i]['who'], []).append((i, v['f0'], lufs(y), len(L[i]['words']) / max(.3, L[i]['words'][-1][1] - L[i]['words'][0][0]) * 60, tilt(y)[0], formants(y) if len(y) > SR else None))
for w, q in who.items():
    F = np.median([x[5] for x in q if x[5] is not None and x[5][0]], 0); lu = [x[2] for x in q if not D.get(x[0], {}).get('gain')]; print(f"{w:9s} {len(q):3d} lines  pitch {np.median([x[1] for x in q]):4.0f} Hz ({np.percentile([x[1] for x in q], 10):.0f} to {np.percentile([x[1] for x in q], 90):.0f})  formants {' '.join('%4.0f' % k for k in F)}  2-5k {np.median([x[4] for x in q]):4.0f} dB  {np.median([x[3] for x in q]):4.0f} words/min  loudness {np.median(lu):.1f} LUFS, spread {max(lu) - min(lu):.1f} dB, quietest directed {min(x[2] for x in q):.1f}")
ks = list(X); A = np.array([X[k] for k in ks]); A = (A - A.mean(0)) / A.std(0); W = np.array([L[k]['who'] for k in ks]); PP = np.array([P[k] for k in ks])
for name, B in (('timbre alone', A), ('timbre and pitch', np.c_[A, (PP - PP.mean())[:, None] / PP.std() * 3])):
    bad = []
    for n in range(len(ks)): keep = np.arange(len(ks)) != n; cent = {w: B[keep & (W == w)].mean(0) for w in who}; g = min(cent, key=lambda w: ((B[n] - cent[w]) ** 2).sum()); bad += [f'{ks[n]} ({W[n]}, taken for {g})'] if g != W[n] else []
    print(f'given to the right speaker by {name}: {len(ks) - len(bad)} of {len(ks)}', bad)
