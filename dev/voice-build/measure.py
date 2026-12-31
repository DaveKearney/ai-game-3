"""Ears for somebody who cannot hear: recognition, pitch, roughness, clicks, loudness, silence, formants."""
import os, re, json, subprocess, numpy as np
from engine import CACHE, SR, THREADS, f0_track
_asr = None
def asr(x, sr=SR, hint=None):
    """Transcribe with a local Whisper small.en. Returns (text, mean log probability, no-speech probability, [(word, t0, t1, p)])."""
    global _asr
    if _asr is None:
        from faster_whisper import WhisperModel; _asr = WhisperModel(f'{CACHE}/whisper/small.en', device='cpu', compute_type='int8', cpu_threads=THREADS)
    from scipy.signal import resample_poly
    y = resample_poly(np.pad(np.asarray(x, dtype=np.float32), (int(.3 * sr), int(.5 * sr))), 2, 3 * sr // 24000).astype(np.float32); m = np.abs(y).max() + 1e-9; y = y / m * 0.6
    segs, _ = _asr.transcribe(y, language='en', beam_size=3, temperature=0.0, word_timestamps=True, condition_on_previous_text=False, vad_filter=False, initial_prompt=hint)
    segs = list(segs)
    if not segs: return '', -9.0, 1.0, []
    n = sum(max(1, len(s.tokens)) for s in segs); return ' '.join(s.text.strip() for s in segs), sum(s.avg_logprob * max(1, len(s.tokens)) for s in segs) / n, max(s.no_speech_prob for s in segs), [(w.word.strip(), w.start - .3, w.end - .3, w.probability) for s in segs for w in (s.words or [])]
NUM = {'4117': 'four thousand a hundred and seventeen', '4000': 'four thousand', '130': 'a hundred and thirty', '30': 'thirty', '7': 'seven', '1': 'one'}
def norm(t):
    t = re.sub(r'(\d),(\d)', r'\1\2', t.lower().replace('’', "'")); t = re.sub(r'\d+', lambda m: NUM.get(m[0], m[0]), t); t = re.sub(r' +', ' ', re.sub(r"[^a-z' ]", ' ', t.replace('-', ' ')))
    for a, b in (("ok", "okay"), ("alright", "all right"), ("one hundred", "a hundred"), ("good night", "goodnight"), ("some one", "someone"), ("any body", "anybody"), ("everyone", "every one"), ("pasc", "pask")): t = re.sub(r'\b' + a + r'\b', b, t)
    return re.sub(r'\s+', ' ', t).split()
def wer(ref, hyp):
    a, b = norm(ref), norm(hyp); d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        p = d.copy(); d[0] = i
        for j, y in enumerate(b, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return d[-1] / max(1, len(a))
def lufs(x, sr=SR):
    import pyloudnorm as pyln
    if len(x) < .45 * sr: x = np.pad(x, (0, int(.45 * sr) - len(x)))
    return pyln.Meter(sr, block_size=.2 if len(x) < 1.2 * sr else .4).integrated_loudness(x.astype(np.float64))
def voice_stats(x, sr=SR):
    F, C = f0_track(x, sr); v = F > 0
    if v.sum() < 5: return dict(f0=0, st=0, clar=0, rough=1, vf=0, F=F)
    f = F[v]; med = np.median(f); st = 12 * np.log2(f / med); d = np.diff(12 * np.log2(np.where(v, F, np.nan))); d = d[~np.isnan(d)]
    return dict(f0=med, st=float(np.percentile(st, 90) - np.percentile(st, 10)), clar=float(np.mean(C[v])), rough=float(np.mean(np.abs(d) > 1.2)) if len(d) else 1, vf=float(v.mean()), F=F)
def flutter(x, sr=SR):
    """Fast unevenness of loudness in the second half: how frayed a long vowel gets."""
    e = np.sqrt(np.convolve(np.asarray(x, np.float64) ** 2, np.ones(240) / 240, 'same'))[::120]; s = np.convolve(e, np.ones(21) / 21, 'same'); v = s > s.max() * .12; r = (e - s)[v] / s[v]; return float(np.sqrt((r[len(r) // 2:] ** 2).mean()))
def clicks(x, sr=SR):
    """Isolated sample-level jumps: second difference compared with its own 10 ms neighbourhood. Speech stays under about 12."""
    d = np.abs(np.diff(x, 2)); w = int(.01 * sr); e = np.sqrt(np.convolve(d ** 2, np.ones(w) / w, 'same')) + 2e-4; r = d / e; return float(r.max()), int(r.argmax())
def formants(x, sr=SR):
    """Median F1..F4 over clear voiced frames, by LPC at 10 kHz: a proxy for how long the vocal tract sounds."""
    from scipy.signal import resample_poly
    from scipy.linalg import solve_toeplitz
    y = resample_poly(x, 5, 12); s = 10000; F, C = f0_track(x, sr); w = int(.03 * s); out = []
    y = np.append(y[0], y[1:] - .95 * y[:-1])
    for i in np.where((F > 0) & (C > .85))[0]:
        a = int(i * .01 * s) - w // 2
        if a < 0 or a + w > len(y): continue
        f = y[a:a + w] * np.hamming(w); r = np.correlate(f, f, 'full')[w - 1:w + 11]
        if r[0] < 1e-4: continue
        try: c = solve_toeplitz(r[:11] * np.r_[1.0001, np.ones(10)], r[1:12][:11] if len(r) > 11 else r[1:])
        except Exception: continue
        z = np.roots(np.r_[1, -c]); z = z[z.imag > .01]; fr = np.angle(z) * s / 2 / np.pi; bw = -np.log(np.abs(z)) * s / np.pi; k = np.sort(fr[(bw < 500) & (fr > 150)])
        if len(k) >= 4: out.append(k[:4])
    return np.median(np.array(out), 0) if out else np.zeros(4)
def tilt(x, sr=SR):
    """Level in dB of 2-5 kHz and 5-10 kHz against 100-1000 Hz."""
    P = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); b = lambda a, c: P[(f >= a) & (f < c)].sum() + 1e-12
    return 10 * np.log10(b(2000, 5000) / b(100, 1000)), 10 * np.log10(b(5000, 10000) / b(100, 1000))
