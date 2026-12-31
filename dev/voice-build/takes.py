"""Stage 1: performs every line several times, measures each take and keeps the best.
   python takes.py [id ...] [--force] [--batch 12]      Only lines whose words or direction changed are performed again, at most --batch of them; the exit code is 3 while some are left.
Kept takes: dev/cache/voice/takes/<id>.npz (audio, phone times, words, measurements)."""
import sys, json, re, hashlib, subprocess, time, os
from engine import *; from measure import asr, wer, voice_stats, clicks; from direction import SPEAKERS, D, directed
OUT = f'{CACHE}/takes'; os.makedirs(OUT, exist_ok=True); LEAD = .054          # Kokoro's sound runs 54 ms ahead of its own alignment (measured on s, z, sh)
VOW = set('AIWYQOaiuæɑɒɔəɛɜɪʊʌᵊɐ'); PUN = set('.,?!…;:'); plain = lambda w: re.sub(r"[^a-z0-9]", '', w.lower())
WH = {'who', 'what', 'why', 'how', 'when', 'where', 'then', 'and'}                 # questions that open with these fall at the end
SMALL = set("a an the of to it its is in i i'm it's was that's you'd she'd i'd and so if when with for but them they on".split())
def ending(line, d): t = line['say'].split(); return d.get('end') or ('rise' if t[-1].endswith('?') and plain(t[0]) not in WH else 'fall')
def lines(): return json.loads(subprocess.check_output(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lines.mjs')]))
def keys(words):
    n, out = {}, []
    for w in words: k = plain(w); n[k] = n.get(k, 0) + 1; out.append((k, n[k]))
    return out
def find(words, key):
    k, _, n = key.partition('#'); n = int(n or 1)
    for i, (a, b) in enumerate(keys(words)):
        if a == k and b == n: return i
    raise KeyError(f'no word "{key}" in: {" ".join(words)}')
def score_line(E, line, d, british):
    """The line as phonemes: [(char, word index)]"""
    words = line['say'].split(); force = {find(words, k): p for k, p in d.get('ps', {}).items()}; brk = {find(words, k) for k in d.get('pause', {})}; toks = E.g2p(line['say'], british); out = []; wi = 0; got = ''; done = set()
    for text, ps, ws in toks:
        is_p = all(c in PUN or c in '"“”' for c in text)
        if wi in force and not is_p:
            if wi not in done: out += [(c, wi) for c in force[wi]]; done.add(wi)
        else: out += [(c, wi) for c in ps]
        got += text
        if len(got) >= len(words[wi]):
            if wi in brk and out[-1][0] not in PUN: out.append((',', wi))
            got = ''; wi += 1
            if wi < len(words): out.append((' ', wi - 1))
    assert wi == len(words), line['id']; return words, out
def perform(E, line, d, take):
    S = SPEAKERS[line['who']]; VOICE = S['voice']; mood = directed(line); words, sc = score_line(E, line, d, S['british']); chars = [c for c, _ in sc if c in E.vocab]; wid = [w for c, w in sc if c in E.vocab]; base = 0
    speed = mood['speed'] * take['speed']; target = mood['pitch'] * take['pitch']; rng = mood['range'] * take['range']; emph = {find(words, k) for k in d.get('emph', [])}
    rs = np.random.RandomState(take['seed']); wob = 1 + S['loose'] * np.convolve(rs.randn(len(words) + 2), [.3, .6, .3], 'valid'); small = [w not in emph and w < len(words) - 1 and words[w].lower() in SMALL for w in range(len(words))]
    pre = ''
    if take['carry'] and d.get('carry'): pre = ''.join(p + (' ' if w else '') for _, p, w in E.g2p(d['carry'], S['british'])).strip() + ' '; pre = ''.join(c for c in pre if c in E.vocab)
    base = 1 + len(pre); n = len(chars); last_v = max([i for i in range(n) if chars[i] in VOW], default=0); stress = [i for i in range(n) if chars[i] in VOW and i and chars[i - 1] in 'ˈ']
    def stretch(cs, dur):
        for i in range(n):
            j = base + i; f = 1.0
            if chars[i] in VOW or chars[i] in 'ˈː': f = 1.06 if (i in stress or chars[i] in 'ˈː') else .97
            if wid[i] in emph and chars[i] not in PUN: f *= 1.2 if (chars[i] in VOW or chars[i] in 'ˈː') else 1.06
            if i == last_v: f *= d.get('tail', 1.08)
            if chars[i] not in PUN and chars[i] != ' ': f *= float(np.clip(wob[wid[i]], .8, 1.25)) * (S['throw'] if small[wid[i]] else 1)
            dur[j] *= f
        return dur
    def f0(F, dur, N):
        t = np.r_[0, np.cumsum(dur)] * 2; lag = int(round(LEAD * 80)); at = lambda i: max(0, int(t[base + i]) - lag); a0 = at(0) if pre else 0; T = np.arange(len(F)); v = (F > 62) & (T >= a0)
        if v.sum() < 4: return F
        lf = np.log2(np.maximum(F, 40)); med = np.median(lf[v]); new = np.log2(target) + (lf - med) * rng
        for i in stress:
            if wid[i] in emph: c = (at(i) + at(i + 1)) / 2; new += 1.25 / 12 * min(1.2, rng) * np.exp(-.5 * ((T - c) / 7) ** 2)
        if mood['shake']: new += mood['shake'] / 12 * (.55 * np.sin(2 * np.pi * (5.4 * T / 80 + rs.rand())) + np.convolve(rs.randn(len(F) + 14), np.hanning(15) / 2.8, 'valid')[:len(F)])       # fear is in the throat, not in the words
        ve = np.where(v & (N > .8))[0]; b = ve[-1]; tail = ve[ve > b - 32]; drop = (np.median(new[tail[-8:]]) - np.median(new[tail[:10]])) * 12 if len(tail) > 20 else 0; ramp = np.clip((T - (b - 34)) / 34, 0, 1) ** 1.4
        if d.get('end') == 'fall' and drop > -3.0: new -= ramp * (3.0 + drop) / 12 * .8
        if d.get('end') == 'rise' and drop < 3.4: u = np.clip((T - (b - 24)) / 20, 0, 1); new += u * u * (3 - 2 * u) * max(0, 4.6 - drop) / 12 * .85
        new = np.clip(new, np.log2(S['lo']), np.log2(S['hi'])); k = np.convolve(np.pad(new, 1, 'edge'), [.22, .56, .22], 'valid'); return np.where(v, 2 ** k, F)
    r = E.render(pre + ''.join(chars), VOICE, speed, row=take['row'], stretch=stretch, f0=f0); t = np.r_[0, np.cumsum(r['dur'])] * .025 - LEAD
    edges = t[base:base + n + 1].copy(); xs = r['outs']; x = xs[0]
    env = lambda y: np.sqrt(np.convolve(y ** 2, np.ones(120) / 120, 'same')); e = env(x); quiet = max(e.max() * .012, 4e-4)
    if pre:                                         # leave the carrier behind, at the quietest point before the line
        a, b = int(max(0, t[base - 2] - .05) * SR), int((edges[0] + .06) * SR); c = a + int(np.argmin(np.convolve(e[a:b], np.ones(240) / 240, 'same'))); carry_leak = float(e[c] / e.max()); xs = [y[c:] for y in xs]; edges = edges - c / SR
    else: carry_leak = 0
    x = xs[0].copy()
    # silences: exactly as long as directed
    pauses = {find(words, k): p for k, p in d.get('pause', {}).items()}
    for w in range(len(words) - 1):
        if w not in pauses and words[w][-1] in '.?!': pauses[w] = mood['stop'] * (1 + 3 * S['loose'] * rs.uniform(-1, 1))
        elif w not in pauses and words[w][-1] in ',;:': pauses[w] = mood['comma'] * (1 + 3 * S['loose'] * rs.uniform(-1, 1))
    for w in sorted(pauses):
        if w >= len(words) - 1: continue
        i1 = wid.index(w + 1); i0 = max(i for i in range(n) if wid[i] == w and chars[i] not in PUN and chars[i] != ' '); e = env(x); a, b = int((edges[i0 + 1] - .12) * SR), int((edges[i1] + .07) * SR); a = max(a, 0); low = e[a:b] < quiet * 1.6; run = best = 0; end = 0
        for k, q in enumerate(low):
            run = run + 1 if q else 0
            if run > best: best, end = run, k
        want = int(pauses[w] * SR)
        if best > 480: c0, c1 = a + end - best + 1, a + end; c = (c0 + c1) // 2; have = c1 - c0
        else: c = a + int(np.argmin(np.convolve(e[a:b], np.ones(120) / 120, 'same'))); have = 0
        delta = want - have; f = 160; g = np.cos(np.linspace(0, np.pi / 2, f))
        if delta > 0: l, r_ = x[:c].copy(), x[c:].copy(); l[-f:] *= g; r_[:f] *= g[::-1]; x = np.concatenate([l, np.zeros(delta), r_])
        elif delta < -240: l, r_ = x[:c + delta // 2].copy(), x[c - delta // 2 - (delta % 2):].copy(); l[-f:] *= g; r_[:f] *= g[::-1]; delta = len(l) + len(r_) - len(x); x = np.concatenate([l, r_])
        else: delta = 0
        edges[i1:] += delta / SR; 
        for i in range(i0 + 1, i1): edges[i] = min(max(edges[i], edges[i0]), edges[i1])
    e = env(x); on = np.where(e > quiet * 1.8)[0]; a, b = on[0], on[-1]; lead, trail = int(.05 * SR), int(.09 * SR); a0 = a - lead
    x = np.concatenate([np.zeros(max(0, -a0)), x[max(0, a0):min(len(x), b + trail)], np.zeros(max(0, b + trail - len(x)))]); f = 240; x[:f] *= np.linspace(0, 1, f); x[-f * 3:] *= np.linspace(1, 0, f * 3); edges = np.clip(edges - a0 / SR, 0, len(x) / SR)
    if d.get('whisper'): x = breathe(x, d['whisper'])
    return dict(audio=x.astype(np.float32), chars=chars, wid=wid, edges=edges, words=words, leak=carry_leak, target=target, on=lead / SR, off=(b - a + lead) / SR)
def breathe(x, w):
    """Whisper: the same mouth, but the vocal cords let go. Voiced frames keep their spectral envelope (LPC) and get noise instead of a pulse. w = how much of the voice is replaced."""
    from scipy.linalg import solve_toeplitz; from scipy.signal import lfilter, butter, sosfilt
    x = np.asarray(x, np.float64); N = 720; H = N // 4; win = np.hanning(N + 1)[:N]; y = np.pad(x, (N, 2 * N)); out = np.zeros(len(y)); nz = np.random.RandomState(7).randn(len(y)); pe = np.append(y[0], y[1:] - .86 * y[:-1])
    for a in range(0, len(y) - N, H):
        f = pe[a:a + N] * win; r = np.correlate(f, f, 'full')[N - 1:N + 28]
        if r[0] < 1e-7: continue
        r = r * np.exp(-.5 * (2 * np.pi * 55 / SR * np.arange(29)) ** 2); r[0] *= 1.0005; c = solve_toeplitz(r[:28], r[1:29]); g = np.sqrt(max(1e-12, r[0] - c @ r[1:29]) / (win ** 2).sum())
        out[a:a + N] += lfilter([g], np.r_[1, -c], nz[a:a + N] * win) * win
    air = sosfilt(butter(2, 260, 'high', fs=SR, output='sos'), out / 1.5)[N:N + len(x)]; F, _ = f0_track(x); v = np.interp(np.arange(len(x)) / SR, np.arange(len(F)) * .01, np.convolve((F > 0).astype(float), np.ones(5) / 5, 'same')); k = w * v
    e = lambda s: np.sqrt((s ** 2).mean()) + 1e-9; m = v > .5; air *= .8 * e(x[m]) / e(air[m]) if m.sum() > 100 else 1
    return x * np.sqrt(1 - np.minimum(k, 1)) * (1 - .5 * k) + air * k
def plan(d, line):
    """The takes to try: different prosody rows, pace, liveliness, with and without a sentence before."""
    L = len(line['say']); n = d.get('takes', 6); rows = [max(8, L), 60, 110, 30, 85, 150, 45]; rs = np.random.RandomState(int(hashlib.md5(line['id'].encode()).hexdigest()[:6], 16)); out = []
    for i in range(n): out.append(dict(row=rows[i % 7], speed=float(1 + rs.uniform(-.045, .045)) if i else 1.0, range=float(1 + rs.uniform(-.14, .22)) if i else 1.0, pitch=float(1 + rs.uniform(-.015, .015)) if i else 1.0, carry=bool(d.get('carry')) and i % 3 != 2, seed=int(rs.randint(1 << 30))))
    return out
def judge(t, d, line, listen=True):
    v = voice_stats(t['audio']); c = clicks(t['audio'])[0]; F = v['F']; ve = F[F > 0]; md = np.median(ve) if len(ve) else 0; ve = np.where(ve < md / 1.55, ve * 2, np.where(ve > md * 1.9, ve / 2, ve));        # octave slips of the tracker are not melody
    want = ending(line, d); end = (12 * np.log2(np.median(ve[-5:]) / np.percentile(ve[-34:-3], 12)) if want == 'rise' else 12 * np.log2(np.median(ve[-6:]) / np.median(ve[-34:-20]))) if len(ve) > 40 else 0
    m = dict(f0=round(float(v['f0']), 1), range=round(v['st'], 1), clar=round(v['clar'], 3), rough=round(v['rough'], 3), end=round(float(end), 1), click=round(c, 1), dur=round(len(t['audio']) / SR, 2)); s = 8 * v['clar'] - 6 * v['rough'] - (0 if d.get('whisper', 0) > .5 else 3 if want == 'rise' else 10) * abs(np.log2(max(v['f0'], 50) / t['target'])) - .25 * max(0, c - 9) - 30 * max(0, t['leak'] - .01)
    s -= .12 * max(0, 4.5 - v['st']) + .05 * max(0, v['st'] - 13); s -= 0 if d.get('whisper', 0) > .5 else .12 * max(0, end + .5) if want == 'fall' else .4 * max(0, 4 - end) if want == 'rise' else .3 * abs(end); m['score'] = round(float(s), 3)
    if listen:
        text, lp, ns, w = asr(t['audio']); m.update(heard=text, wer=round(float(wer(line['say'], text)), 3), lp=round(lp, 3), wmin=round(min([q[3] for q in w], default=0), 2)); m['score'] = round(float(s + 2.2 * lp - 7 * m['wer'] + .8 * m['wmin']), 3)
    return m
if __name__ == '__main__':
    import argparse; ap = argparse.ArgumentParser(); ap.add_argument('ids', nargs='*'); ap.add_argument('--force', action='store_true'); ap.add_argument('--batch', type=int, default=999); A = ap.parse_args(); E = None; done = 0; L = lines()
    for line in L:                                   # a direction that names a word the line no longer has must be put right first
        d = D.get(line['id'], {}); [find(line['say'].split(), k) for k in [*d.get('ps', {}), *d.get('pause', {}), *d.get('emph', [])]]
    for i in set(D) - {l['id'] for l in L}: print('direction for a line that does not exist:', i)
    for line in L:
        if A.ids and line['id'] not in A.ids: continue
        d = D.get(line['id'], {}); own = {k: v for k, v in d.items() if k != 'gain'}; S = {k: v for k, v in SPEAKERS[line['who']].items() if k not in ('eq', 'squash')}; h = hashlib.sha1(json.dumps([line['say'], own, S, directed(line), 5], sort_keys=True).encode()).hexdigest()[:12]; f = f'{OUT}/{line["id"]}.npz'
        if not A.force and os.path.exists(f) and str(np.load(f)['hash']) == h: continue
        if done >= A.batch: sys.exit(3)
        done += 1; E = E or Engine(); t0 = time.time(); ts = [perform(E, line, d, p) for p in plan(d, line)]; q = [judge(t, d, line, False) for t in ts]; order = np.argsort([-m['score'] for m in q])[:2 if len(ts) < 9 else 3]
        q2 = {int(i): judge(ts[i], d, line) for i in order}; bi = max(q2, key=lambda i: q2[i]['score']); b, m = ts[bi], q2[bi]
        np.savez_compressed(f, hash=h, audio=b['audio'], chars=np.array(b['chars']), wid=np.array(b['wid']), edges=np.array(b['edges']), words=np.array(b['words']), on=b['on'], off=b['off'], measures=json.dumps(m, ensure_ascii=False, default=float))
        print(f"{line['who'][:4]} {line['id']:12s} take {bi + 1}/{len(ts)} {time.time() - t0:4.0f}s", ' '.join(f'{k}={v}' for k, v in m.items() if k != 'fray'), flush=True)
